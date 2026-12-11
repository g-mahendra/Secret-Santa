import { GoogleGenAI } from '@google/genai';

const FALLBACK_TEMPLATES = [
  () =>
    '“Wrapped in winter warmth and quiet wonder, I am a secret surprise waiting beneath the pines. What am I?”',
  () =>
    '“I arrive disguised in festive paper, promising comfort and a small spark of joy when the snow falls. What am I?”',
  () =>
    '“I wait patiently for the big reveal—practical enough for weekdays, special enough for the holidays. What am I?”',
];

function buildFallbackClue(giftInput: string, attempt = 0): string {
  const lower = giftInput.toLowerCase();
  if (
    lower.includes('headphone') ||
    lower.includes('earbud') ||
    lower.includes('sony') ||
    lower.includes('audio') ||
    lower.includes('airpod')
  ) {
    const options = [
      '“I silence the chaos of open-office chatter and hug your ears in velvet quiet. What am I?”',
      '“Two cushioned halos that turn a noisy commute into a private acoustic sanctuary. What am I?”',
      '“No cords, no static—just thirty hours of hush and your favorite winter playlist. What am I?”',
    ];
    return options[attempt % options.length];
  }
  if (
    lower.includes('coffee') ||
    lower.includes('espresso') ||
    lower.includes('pour') ||
    lower.includes('kettle') ||
    lower.includes('bean')
  ) {
    const options = [
      '“I brew patience one slow drop at a time, turning roasted beans into a quiet morning ritual. What am I?”',
      '“Steaming warmth at sunrise, coaxing bold aroma from dark ground treasures. What am I?”',
    ];
    return options[attempt % options.length];
  }
  if (
    lower.includes('candle') ||
    lower.includes('blanket') ||
    lower.includes('mug') ||
    lower.includes('tea') ||
    lower.includes('scarf')
  ) {
    return '“I bring hygge to cold December evenings with soft warmth and cozy stillness. What am I?”';
  }
  return FALLBACK_TEMPLATES[attempt % FALLBACK_TEMPLATES.length]();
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

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return Response.json({
      clue: buildFallbackClue(giftName, attempt),
      source: 'fallback',
    });
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: `Write one playful yet simple, cryptic 1-to-2 sentence Secret Santa riddle for this gift without naming the brand or exact product: "${giftName}". End with "What am I?" and wrap the entire riddle in curly quotes “...”. Variation seed: ${attempt}.`,
    });

    const clueText = response.text?.trim();
    if (!clueText) {
      return Response.json({
        clue: buildFallbackClue(giftName, attempt),
        source: 'fallback',
      });
    }

    return Response.json({ clue: clueText, source: 'gemini' });
  } catch {
    return Response.json({
      clue: buildFallbackClue(giftName, attempt),
      source: 'fallback',
    });
  }
}
