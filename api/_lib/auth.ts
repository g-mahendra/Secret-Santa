export async function verifyFirebaseIdToken(authHeader: string | null): Promise<boolean> {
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

export function sanitizeErrorDetail(err: unknown): string | undefined {
  if (!(err instanceof Error) || !err.message) return undefined;
  return err.message.replace(/AIza[0-9A-Za-z_-]{10,}/g, '[REDACTED]');
}
