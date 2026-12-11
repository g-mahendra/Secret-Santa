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
