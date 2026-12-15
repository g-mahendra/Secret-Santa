export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'SS';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

const IGNORED_URL_SEGMENTS = new Set([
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
]);

export function isProductUrlInput(rawInput: string): boolean {
  const trimmed = rawInput.trim();
  if (!trimmed || /\s/.test(trimmed)) return false;
  return /^https?:\/\//i.test(trimmed) || /^www\./i.test(trimmed);
}

export function extractProductDisplayName(rawInput: string): string {
  const trimmed = rawInput.trim();
  if (!trimmed) return 'Your secret gift';
  if (!isProductUrlInput(trimmed)) return trimmed;

  try {
    const url = new URL(/^www\./i.test(trimmed) ? `https://${trimmed}` : trimmed);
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
      if (IGNORED_URL_SEGMENTS.has(lower)) continue;
      if (lower.startsWith('ref=')) continue;
      if (/^B0[A-Z0-9]{8}$/i.test(cleaned)) continue;
      if (/^[0-9]+$/.test(cleaned)) continue;
      if (/^[0-9a-f-]{16,}$/i.test(cleaned)) continue;

      const words = cleaned.replace(/[-_+]+/g, ' ').replace(/\s+/g, ' ').trim();
      const alphaWords = words.split(' ').filter((w) => /[a-zA-Z]{2,}/.test(w));
      if (alphaWords.length >= 2 || (alphaWords.length === 1 && alphaWords[0].length >= 7)) {
        if (!bestSlug || words.length > bestSlug.length) {
          bestSlug = words;
        }
      }
    }

    return bestSlug || 'Product from link';
  } catch {
    return 'Product from link';
  }
}

const STOP_WORDS = new Set([
  'a',
  'an',
  'the',
  'of',
  'for',
  'with',
  'and',
  'or',
  'in',
  'on',
  'to',
  'my',
  'some',
  'pair',
  'set',
  'new',
]);

function tokenizeMeaningful(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
}

export function isManualGuessCorrect(
  guess: string,
  actualGiftName?: string,
  genericCorrectOption?: string
): boolean {
  const cleanGuess = guess.trim().toLowerCase();
  if (!cleanGuess) return false;

  const targets = [actualGiftName, genericCorrectOption]
    .filter((t): t is string => Boolean(t && t.trim()))
    .map((t) => t.trim().toLowerCase());

  if (targets.length === 0) return false;

  for (const target of targets) {
    if (target === cleanGuess) return true;
    if (cleanGuess.length >= 4 && (target.includes(cleanGuess) || cleanGuess.includes(target))) {
      return true;
    }
  }

  const guessTokens = tokenizeMeaningful(cleanGuess);
  if (guessTokens.length === 0) return false;

  for (const target of targets) {
    const targetTokens = tokenizeMeaningful(target);
    if (targetTokens.length === 0) continue;

    const overlapCount = guessTokens.filter((gt) =>
      targetTokens.some((tt) => tt === gt || (gt.length >= 4 && (tt.includes(gt) || gt.includes(tt))))
    ).length;

    if (overlapCount === guessTokens.length) return true;
    if (overlapCount >= Math.max(2, Math.ceil(targetTokens.length * 0.6))) return true;
  }

  return false;
}
