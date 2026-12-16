import { GoogleGenAI } from '@google/genai';
import { sanitizeErrorDetail, verifyFirebaseIdToken } from './_lib/auth.mjs';

function shuffleOptions(items: string[]): string[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

interface ParsedOptionsPayload {
  correctOption: string;
  decoys: [string, string];
}

function cleanOptionLabel(val: unknown): string {
  if (typeof val !== 'string') return '';
  return val
    .trim()
    .replace(/^["'“”]+|["'“”]+$/g, '')
    .replace(/\s+/g, ' ');
}

function parseGenericOptionsPayload(rawText: string): ParsedOptionsPayload | null {
  const trimmed = rawText.trim();
  const jsonMatch = trimmed.match(/\{[\s\S]*\}/);
  if (!jsonMatch) return null;

  try {
    const parsed = JSON.parse(jsonMatch[0]) as {
      correctOption?: unknown;
      decoys?: unknown;
    };
    const correctOption = cleanOptionLabel(parsed.correctOption);
    if (!correctOption || !Array.isArray(parsed.decoys)) return null;

    const seen = new Set<string>([correctOption.toLowerCase()]);
    const uniqueDecoys: string[] = [];
    for (const item of parsed.decoys) {
      const cleaned = cleanOptionLabel(item);
      if (cleaned.length >= 2 && !seen.has(cleaned.toLowerCase())) {
        seen.add(cleaned.toLowerCase());
        uniqueDecoys.push(cleaned);
      }
      if (uniqueDecoys.length === 2) break;
    }

    if (uniqueDecoys.length !== 2) return null;
    return {
      correctOption,
      decoys: [uniqueDecoys[0], uniqueDecoys[1]],
    };
  } catch {
    return null;
  }
}

export async function POST(request: Request): Promise<Response> {
  const isAuthorized = await verifyFirebaseIdToken(request.headers.get('authorization'));
  if (!isAuthorized) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: { giftName?: unknown; clue?: unknown };
  try {
    body = (await request.json()) as { giftName?: unknown; clue?: unknown };
  } catch {
    return Response.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const giftName = typeof body.giftName === 'string' ? body.giftName.trim() : '';
  const clue = typeof body.clue === 'string' ? body.clue.trim() : '';

  if (!giftName || !clue) {
    return Response.json(
      { error: 'Both giftName and clue are required.' },
      { status: 400 }
    );
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return Response.json(
      { error: 'GEMINI_API_KEY is not configured on the server.', code: 'missing_api_key' },
      { status: 500 }
    );
  }

  const prompt = `You are creating a 3-choice Secret Santa guessing game.
Actual gift: "${giftName}"
Clue shown to the guesser: ${clue}

Create 3 GENERIC, UNBRANDED gift category labels (2 to 4 words each, Title Case, NO brand names, NO model numbers):
1. "correctOption": A generic description of the actual gift (for example, if actual gift is "Galaxy Buds 2 Pro", write "Noise Cancelling Earbuds"; if "Sony WH-1000XM5", write "Wireless Over-Ear Headphones"; if "Nespresso Vertuo", write "Pod Espresso Maker").
2. "decoys": Exactly 2 plausible WRONG generic gift labels in a similar gift vibe/price range that could tempt someone reading the clue, but are clearly different items from "correctOption".

Return ONLY valid JSON matching:
{"correctOption": "...", "decoys": ["...", "..."]}`;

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
        const text = response.text?.trim() || '';
        const payload = parseGenericOptionsPayload(text);
        if (payload) {
          return Response.json({
            options: shuffleOptions([
              payload.correctOption,
              payload.decoys[0],
              payload.decoys[1],
            ]),
            correctOption: payload.correctOption,
            source: 'gemini',
            model,
          });
        }
      } catch (err) {
        lastError = err;
        console.warn(`[generate-clue-options] Model ${model} failed:`, err);
      }
    }

    const detail = sanitizeErrorDetail(lastError) || 'Could not generate clue options.';
    return Response.json({ error: detail, code: 'gemini_error' }, { status: 502 });
  } catch (err) {
    return Response.json(
      {
        error: sanitizeErrorDetail(err) || 'Failed to initialize Gemini client.',
        code: 'client_init_error',
      },
      { status: 500 }
    );
  }
}
