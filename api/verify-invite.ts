import { createHash, timingSafeEqual } from 'node:crypto';

function safeCompare(a: string, b: string): boolean {
  const hashA = createHash('sha256').update(a).digest();
  const hashB = createHash('sha256').update(b).digest();
  return timingSafeEqual(hashA, hashB);
}

export async function POST(request: Request): Promise<Response> {
  const expectedCode = process.env.TEAM_INVITE_CODE?.trim();
  if (!expectedCode) {
    return Response.json({ valid: true, configured: false });
  }

  let body: { inviteCode?: unknown };
  try {
    body = (await request.json()) as { inviteCode?: unknown };
  } catch {
    return Response.json({ valid: false, error: 'Invalid JSON body.' }, { status: 400 });
  }

  const provided = typeof body.inviteCode === 'string' ? body.inviteCode.trim() : '';
  if (!provided || !safeCompare(provided, expectedCode)) {
    return Response.json(
      { valid: false, error: 'Invalid team invite code.' },
      { status: 403 }
    );
  }

  return Response.json({ valid: true, configured: true });
}
