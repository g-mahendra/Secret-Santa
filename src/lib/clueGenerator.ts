const HEADPHONE_CLUES = [
  '“I silence the chaos of open-office chatter and hug your ears in velvet quiet. What am I?”',
  '“Two cushioned halos that turn a noisy commute into a private acoustic sanctuary. What am I?”',
  '“No cords, no static—just thirty hours of hush and your favorite winter playlist. What am I?”',
];

const COFFEE_CLUES = [
  '“I brew patience one slow drop at a time, turning roasted beans into a quiet morning ritual. What am I?”',
  '“Steaming warmth at sunrise, coaxing bold aroma from dark ground treasures. What am I?”',
];

const COZY_CLUES = [
  '“I bring hygge to cold December evenings with soft warmth and cozy stillness. What am I?”',
  '“When frost taps at the windowpane, I wrap the room in amber comfort. What am I?”',
];

const GENERIC_CLUES = [
  '“Wrapped in winter paper and quiet curiosity, I wait beneath the pines until the reveal. What am I?”',
  '“Practical enough for crisp Monday mornings, yet special enough for a holiday toast. What am I?”',
  '“No ribbon gives me away—only a hint of festive surprise tucked inside a box. What am I?”',
];

export function generateFallbackClue(giftInput: string, attempt = 0): string {
  const lower = giftInput.toLowerCase();
  if (
    lower.includes('headphone') ||
    lower.includes('earbud') ||
    lower.includes('sony') ||
    lower.includes('audio') ||
    lower.includes('airpod')
  ) {
    return HEADPHONE_CLUES[attempt % HEADPHONE_CLUES.length];
  }
  if (
    lower.includes('coffee') ||
    lower.includes('espresso') ||
    lower.includes('pour') ||
    lower.includes('kettle') ||
    lower.includes('bean')
  ) {
    return COFFEE_CLUES[attempt % COFFEE_CLUES.length];
  }
  if (
    lower.includes('candle') ||
    lower.includes('blanket') ||
    lower.includes('mug') ||
    lower.includes('tea') ||
    lower.includes('scarf')
  ) {
    return COZY_CLUES[attempt % COZY_CLUES.length];
  }
  return GENERIC_CLUES[attempt % GENERIC_CLUES.length];
}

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
