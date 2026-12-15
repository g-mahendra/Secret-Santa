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

const CATEGORY_DECOYS: Array<{ keywords: string[]; decoys: [string, string] }> = [
  {
    keywords: ['coffee', 'espresso', 'pour', 'dripper', 'kettle', 'bean', 'roast', 'matcha', 'tea', 'mug'],
    decoys: ['French Press Carafe', 'Electric Milk Frother'],
  },
  {
    keywords: ['headphone', 'earbud', 'airpod', 'audio', 'speaker', 'sony'],
    decoys: ['Portable Bluetooth Speaker', 'Wireless Charging Pad'],
  },
  {
    keywords: ['candle', 'blanket', 'scarf', 'wool', 'knit', 'slipper', 'sock', 'hygge'],
    decoys: ['Cashmere Winter Scarf', 'Cedarwood Soy Candle'],
  },
  {
    keywords: ['notebook', 'journal', 'pen', 'sketch', 'book', 'diary'],
    decoys: ['Brass Fountain Pen', 'Hardcover Sketchbook'],
  },
  {
    keywords: ['camera', 'lens', 'polaroid', 'instant', 'photo'],
    decoys: ['Clip-On Phone Lens', 'Leather Photo Album'],
  },
  {
    keywords: ['keyboard', 'mouse', 'desk', 'lamp', 'charger'],
    decoys: ['Warm LED Desk Lamp', 'Braided USB-C Dock'],
  },
];

export function toGenericGiftLabel(giftName: string): string {
  const lower = giftName.toLowerCase();
  if (lower.includes('earbud') || lower.includes('buds') || lower.includes('airpod')) {
    return 'Noise Cancelling Earbuds';
  }
  if (lower.includes('headphone')) {
    return 'Wireless Over-Ear Headphones';
  }
  if (lower.includes('pour-over') || lower.includes('dripper')) {
    return 'Pour-Over Coffee Maker';
  }
  if (lower.includes('espresso') || lower.includes('coffee')) {
    return 'Artisan Coffee Maker';
  }
  if (lower.includes('matcha')) {
    return 'Matcha Tea Whisk Set';
  }
  if (lower.includes('candle')) {
    return 'Scented Soy Candle';
  }
  if (lower.includes('journal') || lower.includes('sketchbook') || lower.includes('notebook')) {
    return 'Hardcover Sketchbook Journal';
  }
  if (lower.includes('scarf')) {
    return 'Cozy Merino Scarf';
  }
  if (lower.includes('mug')) {
    return 'Handcrafted Ceramic Mug';
  }
  if (lower.includes('keyboard')) {
    return 'Wireless Mechanical Keyboard';
  }
  if (lower.includes('camera')) {
    return 'Instant Film Camera';
  }
  if (lower.includes('sock')) {
    return 'Warm Wool Cabin Socks';
  }
  return giftName.trim() || 'Festive Mystery Gift';
}

export function buildFallbackClueOptions(
  giftName: string,
  clue: string
): { options: string[]; correctOption: string } {
  const genericGift = toGenericGiftLabel(giftName);
  const searchSpace = `${giftName} ${genericGift} ${clue}`.toLowerCase();

  let decoys: [string, string] = ['Artisanal Hot Cocoa Set', 'Nordic Wool Throw Blanket'];
  for (const entry of CATEGORY_DECOYS) {
    if (entry.keywords.some((kw) => searchSpace.includes(kw))) {
      decoys = entry.decoys;
      break;
    }
  }

  const filtered = decoys.filter((d) => d.toLowerCase() !== genericGift.toLowerCase());
  const finalDecoys =
    filtered.length === 2 ? filtered : ['Cozy Winter Gift Box', 'Handcrafted Ceramic Mug'];

  const options = [genericGift, finalDecoys[0], finalDecoys[1]];
  for (let i = options.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [options[i], options[j]] = [options[j], options[i]];
  }

  return { options, correctOption: genericGift };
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
