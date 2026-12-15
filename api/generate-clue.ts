import { GoogleGenAI } from '@google/genai';

class LinkResolutionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'LinkResolutionError';
  }
}

const MAX_HTML_BYTES = 250_000;
const FETCH_TIMEOUT_MS = 6_000;
const MAX_REDIRECTS = 5;

const BOT_OR_GENERIC_PATTERNS = [
  'robot check',
  'captcha',
  'access denied',
  'just a moment',
  'attention required',
  'verify you are human',
  'are you a human',
  '403 forbidden',
  '404 not found',
  'page not found',
  'sorry! something went wrong',
  'something went wrong',
  'cloudflare',
  'sign in',
  'log in',
];

const IGNORED_SLUG_SEGMENTS = new Set([
  'dp',
  'gp',
  'aw',
  'd',
  'p',
  'pd',
  'ip',
  's',
  'item',
  'items',
  'product',
  'products',
  'shop',
  'store',
  'buy',
  'detail',
  'details',
  'listing',
  'en',
  'us',
  'uk',
  'in',
  'ca',
  'de',
  'fr',
]);

function parseHttpUrl(input: string): URL | null {
  const trimmed = input.trim();
  if (!trimmed || /\s/.test(trimmed)) return null;
  const candidate = /^www\./i.test(trimmed) ? `https://${trimmed}` : trimmed;
  if (!/^https?:\/\//i.test(candidate)) return null;
  try {
    const url = new URL(candidate);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    return url;
  } catch {
    return null;
  }
}

function isBlockedHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    !host ||
    host === 'localhost' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host === '::1' ||
    host.startsWith('fe80:') ||
    host.startsWith('fc') ||
    host.startsWith('fd')
  ) {
    return true;
  }

  const ipv4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const [, a, b] = ipv4.map(Number);
    if (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168)
    ) {
      return true;
    }
  }
  return false;
}

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    })
    .replace(/\s+/g, ' ')
    .trim();
}

function extractMetaContent(html: string, keys: string[]): string | undefined {
  const metaTags = html.match(/<meta\b[^>]*>/gi) || [];
  const lowerKeys = new Set(keys.map((k) => k.toLowerCase()));

  for (const tag of metaTags) {
    const propMatch = tag.match(/(?:property|name)\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
    const key = (propMatch?.[1] ?? propMatch?.[2] ?? '').trim().toLowerCase();
    if (!key || !lowerKeys.has(key)) continue;

    const contentMatch = tag.match(/content\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
    const content = decodeHtmlEntities(contentMatch?.[1] ?? contentMatch?.[2] ?? '');
    if (content) return content;
  }
  return undefined;
}

function extractTagTitle(html: string): string | undefined {
  const match = html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
  if (!match?.[1]) return undefined;
  const cleaned = decodeHtmlEntities(match[1]);
  return cleaned || undefined;
}

function findProductInJsonLd(node: unknown): { name?: string; description?: string } | null {
  if (!node || typeof node !== 'object') return null;
  if (Array.isArray(node)) {
    for (const item of node) {
      const found = findProductInJsonLd(item);
      if (found) return found;
    }
    return null;
  }

  const record = node as Record<string, unknown>;
  const typeVal = record['@type'];
  const isProduct =
    typeVal === 'Product' ||
    (Array.isArray(typeVal) && typeVal.includes('Product'));

  if (isProduct && typeof record.name === 'string' && record.name.trim()) {
    return {
      name: decodeHtmlEntities(record.name),
      description:
        typeof record.description === 'string' && record.description.trim()
          ? decodeHtmlEntities(record.description)
          : undefined,
    };
  }

  if (record['@graph']) {
    return findProductInJsonLd(record['@graph']);
  }
  return null;
}

function extractJsonLdProduct(html: string): { name?: string; description?: string } {
  const scripts = html.matchAll(
    /<script\b[^>]*type\s*=\s*(?:"application\/ld\+json"|'application\/ld\+json')[^>]*>([\s\S]*?)<\/script>/gi
  );
  for (const match of scripts) {
    const raw = match[1]?.trim();
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw) as unknown;
      const product = findProductInJsonLd(parsed);
      if (product?.name) return product;
    } catch {
      // Ignore malformed JSON-LD blocks
    }
  }
  return {};
}

function isGenericOrBotTitle(title: string, hostname: string): boolean {
  const lower = title.toLowerCase().trim();
  if (lower.length < 3) return true;

  const bareHost = hostname.toLowerCase().replace(/^www\./, '');
  const brandFromHost = bareHost.split('.')[0];
  if (lower === bareHost || lower === brandFromHost) return true;

  return BOT_OR_GENERIC_PATTERNS.some((pattern) => lower.includes(pattern));
}

function extractProductFromUrlSlug(url: URL): string | undefined {
  const segments = url.pathname
    .split('/')
    .map((seg) => {
      try {
        return decodeURIComponent(seg).trim();
      } catch {
        return seg.trim();
      }
    })
    .filter(Boolean);

  let bestSlug: string | undefined;

  for (const seg of segments) {
    const cleaned = seg.replace(/\.(html?|php|aspx?)$/i, '');
    const lower = cleaned.toLowerCase();
    if (IGNORED_SLUG_SEGMENTS.has(lower)) continue;
    if (lower.startsWith('ref=')) continue;
    if (/^B0[A-Z0-9]{8}$/i.test(cleaned)) continue; // Amazon ASIN
    if (/^[0-9]+$/.test(cleaned)) continue; // Numeric ID
    if (/^[0-9a-f-]{16,}$/i.test(cleaned)) continue; // Hex/UUID

    const words = cleaned
      .replace(/[-_+]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    const alphaWords = words.split(' ').filter((w) => /[a-zA-Z]{2,}/.test(w));
    if (alphaWords.length >= 2 || (alphaWords.length === 1 && alphaWords[0].length >= 7)) {
      if (!bestSlug || words.length > bestSlug.length) {
        bestSlug = words;
      }
    }
  }

  return bestSlug;
}

async function fetchPageWithSafeRedirects(initialUrl: URL): Promise<{ finalUrl: URL; html: string } | null> {
  let currentUrl = initialUrl;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    if (isBlockedHost(currentUrl.hostname)) {
      throw new LinkResolutionError(
        'That URL points to a private or unsupported address. Please paste a public product link or type the gift name.'
      );
    }

    const res = await fetch(currentUrl.toString(), {
      method: 'GET',
      redirect: 'manual',
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
      },
    });

    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get('location');
      if (!location) break;
      currentUrl = new URL(location, currentUrl);
      continue;
    }

    if (!res.ok) {
      return { finalUrl: currentUrl, html: '' };
    }

    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    if (!contentType.includes('text/html') && !contentType.includes('application/xhtml')) {
      return { finalUrl: currentUrl, html: '' };
    }

    const reader = res.body?.getReader();
    if (!reader) {
      return { finalUrl: currentUrl, html: (await res.text()).slice(0, MAX_HTML_BYTES) };
    }

    const chunks: Uint8Array[] = [];
    let totalBytes = 0;
    while (totalBytes < MAX_HTML_BYTES) {
      const { done, value } = await reader.read();
      if (done || !value) break;
      chunks.push(value);
      totalBytes += value.byteLength;
    }
    void reader.cancel();

    const html = new TextDecoder('utf-8', { fatal: false }).decode(
      Buffer.concat(chunks).subarray(0, MAX_HTML_BYTES)
    );
    return { finalUrl: currentUrl, html };
  }

  return { finalUrl: currentUrl, html: '' };
}

function cleanProductTitle(title: string): string {
  return title
    .replace(/^amazon\.[a-z.]+\s*:\s*/i, '')
    .replace(/\s*[-|:]\s*amazon\.[a-z.]+$/i, '')
    .trim();
}

async function resolveGiftInput(rawInput: string): Promise<{
  productName: string;
  giftDescription: string;
  resolvedFromUrl: boolean;
}> {
  const parsedUrl = parseHttpUrl(rawInput);
  if (!parsedUrl) {
    return {
      productName: rawInput.trim(),
      giftDescription: rawInput,
      resolvedFromUrl: false,
    };
  }

  let fetched: { finalUrl: URL; html: string } | null = null;
  try {
    fetched = await fetchPageWithSafeRedirects(parsedUrl);
  } catch (err) {
    if (err instanceof LinkResolutionError) throw err;
    console.warn('[generate-clue] Failed to fetch product URL:', err);
  }

  const finalUrl = fetched?.finalUrl ?? parsedUrl;
  const html = fetched?.html ?? '';

  if (html) {
    const jsonLd = extractJsonLdProduct(html);
    const metaTitle = extractMetaContent(html, ['og:title', 'twitter:title']);
    const tagTitle = extractTagTitle(html);

    const candidateTitle = [jsonLd.name, metaTitle, tagTitle].find(
      (t): t is string => Boolean(t && !isGenericOrBotTitle(t, finalUrl.hostname))
    );

    if (candidateTitle) {
      const cleanedTitle = cleanProductTitle(candidateTitle);
      const rawDesc =
        jsonLd.description ||
        extractMetaContent(html, ['og:description', 'description']);
      const cleanDesc =
        rawDesc && rawDesc.toLowerCase() !== cleanedTitle.toLowerCase()
          ? rawDesc.slice(0, 280)
          : undefined;

      return {
        productName: cleanedTitle,
        giftDescription: cleanDesc
          ? `${cleanedTitle} — ${cleanDesc}`
          : cleanedTitle,
        resolvedFromUrl: true,
      };
    }
  }

  const slugTitle = extractProductFromUrlSlug(finalUrl);
  if (slugTitle) {
    return {
      productName: slugTitle,
      giftDescription: slugTitle,
      resolvedFromUrl: true,
    };
  }

  throw new LinkResolutionError(
    'Could not read product details from that link (the store may block automated previews or require login). Please paste the product name instead.'
  );
}

async function verifyFirebaseIdToken(authHeader: string | null): Promise<boolean> {
  const firebaseApiKey = process.env.VITE_FIREBASE_API_KEY;
  if (!firebaseApiKey) {
    // Firebase Auth not configured on this deployment (demo mode)
    return true;
  }

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return false;
  }

  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken) return false;

  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(
        firebaseApiKey
      )}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    return resp.ok;
  } catch {
    return false;
  }
}

function sanitizeErrorDetail(err: unknown): string | undefined {
  if (!(err instanceof Error) || !err.message) return undefined;
  return err.message.replace(/AIza[0-9A-Za-z_-]{10,}/g, '[REDACTED]');
}

export async function POST(request: Request): Promise<Response> {
  const isAuthorized = await verifyFirebaseIdToken(request.headers.get('authorization'));
  if (!isAuthorized) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: { giftName?: unknown; attempt?: unknown };
  try {
    body = (await request.json()) as { giftName?: unknown; attempt?: unknown };
  } catch {
    return Response.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const giftName = typeof body.giftName === 'string' ? body.giftName.trim() : '';
  const attempt = typeof body.attempt === 'number' ? body.attempt : 0;

  if (!giftName) {
    return Response.json({ error: 'A gift name or link is required.' }, { status: 400 });
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    console.error('[generate-clue] GEMINI_API_KEY is not set.');
    return Response.json(
      {
        error: 'GEMINI_API_KEY is not configured on the server.',
        code: 'missing_api_key',
      },
      { status: 500 }
    );
  }

  let resolved: {
    productName: string;
    giftDescription: string;
    resolvedFromUrl: boolean;
  };
  try {
    resolved = await resolveGiftInput(giftName);
  } catch (err) {
    if (err instanceof LinkResolutionError) {
      return Response.json(
        {
          error: err.message,
          code: 'unresolvable_link',
        },
        { status: 422 }
      );
    }
    throw err;
  }

  const prompt = `Write one playful yet simple, cryptic 1-to-2 sentence Secret Santa riddle for this gift without naming the brand or exact product: "${resolved.giftDescription}". End with "What am I?" and wrap the entire riddle in curly quotes “...”. Variation seed: ${attempt}.`;
  const modelsToTry = ['gemini-3.5-flash-lite', 'gemini-3.8-flash'];
  let lastError: unknown = null;

  try {
    const ai = new GoogleGenAI({ apiKey });

    for (const model of modelsToTry) {
      try {
        const response = await ai.models.generateContent({
          model,
          contents: prompt,
        });

        const partText = response.candidates?.[0]?.content?.parts
          ?.map((part) => ('text' in part && typeof part.text === 'string' ? part.text : ''))
          .join('')
          .trim();
        const clueText = response.text?.trim() || partText;

        if (clueText) {
          return Response.json({
            clue: clueText,
            source: 'gemini',
            model,
            resolvedFromUrl: resolved.resolvedFromUrl,
            productName: resolved.productName,
          });
        }

        console.warn(`[generate-clue] Empty response from model ${model}.`);
      } catch (err) {
        lastError = err;
        console.error(`[generate-clue] Model ${model} failed:`, err);
      }
    }

    if (lastError) {
      const errStatus = (lastError as { status?: unknown })?.status;
      const status = typeof errStatus === 'number' && errStatus >= 400 ? errStatus : 502;
      const detail = sanitizeErrorDetail(lastError) || 'Gemini API request failed.';
      return Response.json(
        {
          error: detail,
          code: 'gemini_error',
        },
        { status }
      );
    }

    return Response.json(
      {
        error: 'Gemini returned an empty clue response.',
        code: 'empty_response',
      },
      { status: 502 }
    );
  } catch (err) {
    console.error('[generate-clue] Unexpected error initializing Gemini client:', err);
    return Response.json(
      {
        error: sanitizeErrorDetail(err) || 'Failed to initialize Gemini client.',
        code: 'client_init_error',
      },
      { status: 500 }
    );
  }
}
