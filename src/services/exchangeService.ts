import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { auth, db, isFirebaseConfigured } from '../lib/firebase';
import { generateFallbackClue } from '../lib/clueGenerator';
import { demoStore } from '../lib/demoStore';
import type { DrawMatch, PoolParticipant, PrivateGift, UserProfile } from '../types';

const COLOR_CYCLE: Array<'secondary' | 'tertiary' | 'primary'> = [
  'secondary',
  'tertiary',
  'primary',
];

export const MAX_CLUE_GENERATIONS = 2;

export class ClueGenerationError extends Error {
  code?: string;
  constructor(message: string, code?: string) {
    super(message);
    this.name = 'ClueGenerationError';
    this.code = code;
  }
}

export interface GeneratedClueResult {
  clue: string;
  productName?: string;
}

export async function generateCrypticClue(
  giftName: string,
  attempt: number
): Promise<GeneratedClueResult> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (isFirebaseConfigured && auth?.currentUser) {
    const idToken = await auth.currentUser.getIdToken();
    headers.Authorization = `Bearer ${idToken}`;
  }

  let res: Response;
  try {
    res = await fetch('/api/generate-clue', {
      method: 'POST',
      headers,
      body: JSON.stringify({ giftName, attempt }),
    });
  } catch (err) {
    if (!isFirebaseConfigured) {
      return { clue: generateFallbackClue(giftName, attempt) };
    }
    throw new ClueGenerationError(
      err instanceof Error ? err.message : 'Network error calling /api/generate-clue.',
      'network_error'
    );
  }

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    if (!isFirebaseConfigured) {
      return { clue: generateFallbackClue(giftName, attempt) };
    }
    throw new ClueGenerationError(
      `Unexpected non-JSON response (${res.status}) from /api/generate-clue.`,
      'invalid_response'
    );
  }

  const data = (await res.json()) as {
    clue?: string;
    productName?: string;
    error?: string;
    code?: string;
  };

  if (!res.ok) {
    throw new ClueGenerationError(
      data.error || `Clue generation failed with status ${res.status}.`,
      data.code
    );
  }

  if (!data.clue) {
    throw new ClueGenerationError('Clue generation succeeded without returning a clue.', 'empty_clue');
  }

  return {
    clue: data.clue,
    productName: data.productName,
  };
}

export function subscribeToPool(callback: (participants: PoolParticipant[]) => void): () => void {
  if (!isFirebaseConfigured || !db) {
    callback(demoStore.getState().participants);
    const handler = () => callback(demoStore.getState().participants);
    window.addEventListener('demo-store-updated', handler);
    return () => window.removeEventListener('demo-store-updated', handler);
  }

  const q = query(collection(db, 'participants'), orderBy('createdAt', 'asc'));
  return onSnapshot(q, (snapshot) => {
    const items: PoolParticipant[] = snapshot.docs.map((snap, idx) => {
      const data = snap.data();
      return {
        uid: snap.id,
        displayName: String(data.displayName || 'Teammate'),
        initials: String(data.initials || 'TM'),
        hasGift: Boolean(data.hasGift),
        isTaken: Boolean(data.isTaken),
        giftNumber: Number(data.giftNumber || idx + 1),
        clue: String(data.clue || ''),
        colorVariant: COLOR_CYCLE[idx % COLOR_CYCLE.length],
      };
    });
    callback(items);
  });
}

export async function fetchMyPrivateGift(uid: string): Promise<PrivateGift | null> {
  if (!isFirebaseConfigured || !db) {
    return demoStore.getState().privateGift;
  }

  const snap = await getDoc(doc(db, 'privateGifts', uid));
  if (!snap.exists()) return null;
  const data = snap.data();
  return {
    giftName: String(data.giftName || ''),
    resolvedName:
      typeof data.resolvedName === 'string' && data.resolvedName.trim()
        ? data.resolvedName.trim()
        : undefined,
    clue: String(data.clue || ''),
    generationsUsed:
      typeof data.generationsUsed === 'number' ? data.generationsUsed : 0,
    isLocked: Boolean(data.isLocked),
  };
}

export async function recordClueGenerationCount(
  uid: string,
  generationsUsed: number
): Promise<void> {
  if (!isFirebaseConfigured || !db) {
    demoStore.recordClueGeneration(generationsUsed);
    return;
  }

  await setDoc(
    doc(db, 'privateGifts', uid),
    {
      generationsUsed,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}

export async function saveMyGiftAndJoinPool(
  user: UserProfile,
  giftName: string,
  clue: string,
  resolvedName?: string,
  generationsUsed?: number
): Promise<void> {
  if (!isFirebaseConfigured || !db) {
    demoStore.saveGift(giftName, clue, resolvedName, generationsUsed);
    return;
  }

  const giftRef = doc(db, 'privateGifts', user.uid);
  const participantRef = doc(db, 'participants', user.uid);

  await setDoc(
    giftRef,
    {
      giftName: giftName.trim(),
      ...(resolvedName?.trim() ? { resolvedName: resolvedName.trim() } : {}),
      clue: clue.trim(),
      ...(typeof generationsUsed === 'number' ? { generationsUsed } : {}),
      isLocked: true,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );

  await setDoc(
    participantRef,
    {
      uid: user.uid,
      displayName: user.displayName,
      initials: user.initials,
      hasGift: true,
      clue: clue.trim(),
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}

export function subscribeToMyDraw(
  uid: string,
  callback: (match: DrawMatch | null) => void
): () => void {
  if (!isFirebaseConfigured || !db) {
    callback(demoStore.getState().drawMatch);
    const handler = () => callback(demoStore.getState().drawMatch);
    window.addEventListener('demo-store-updated', handler);
    return () => window.removeEventListener('demo-store-updated', handler);
  }

  return onSnapshot(doc(db, 'draws', uid), (snap) => {
    if (!snap.exists()) {
      callback(null);
      return;
    }
    const data = snap.data();
    callback({
      targetUid: String(data.targetUid || ''),
      targetName: String(data.targetName || ''),
      targetInitials: String(data.targetInitials || ''),
      targetClue: String(data.targetClue || ''),
      notes: String(data.notes || ''),
    });
  });
}

export async function drawParticipant(
  callerUid: string,
  targetUid?: string,
  availableCandidates?: PoolParticipant[]
): Promise<DrawMatch> {
  if (!isFirebaseConfigured || !db) {
    return demoStore.drawParticipant(targetUid);
  }

  const firestore = db;
  const drawRef = doc(firestore, 'draws', callerUid);

  const chosenUid =
    targetUid ||
    (() => {
      const pool = (availableCandidates || []).filter((p) => !p.isTaken && p.uid !== callerUid);
      if (pool.length === 0) {
        throw new Error('No available teammates left in the draw pool.');
      }
      return pool[Math.floor(Math.random() * pool.length)].uid;
    })();

  if (chosenUid === callerUid) {
    throw new Error('You cannot draw your own name.');
  }

  return runTransaction(firestore, async (tx) => {
    const existingDraw = await tx.get(drawRef);
    if (existingDraw.exists()) {
      const data = existingDraw.data();
      return {
        targetUid: String(data.targetUid),
        targetName: String(data.targetName),
        targetInitials: String(data.targetInitials),
        targetClue: String(data.targetClue),
        notes: String(data.notes || ''),
      };
    }

    const targetRef = doc(firestore, 'participants', chosenUid);
    const targetSnap = await tx.get(targetRef);
    if (!targetSnap.exists()) {
      throw new Error('Selected teammate was not found.');
    }

    const targetData = targetSnap.data();
    if (targetData.isTaken) {
      throw new Error('That teammate was just drawn by someone else. Try another!');
    }

    tx.update(targetRef, {
      isTaken: true,
      updatedAt: serverTimestamp(),
    });

    const match: DrawMatch = {
      targetUid: targetSnap.id,
      targetName: String(targetData.displayName || 'Teammate'),
      targetInitials: String(targetData.initials || 'TM'),
      targetClue: String(
        targetData.clue || '“A winter surprise awaits beneath the pines. What am I?”'
      ),
      notes: '',
    };

    tx.set(drawRef, {
      ...match,
      drawnAt: serverTimestamp(),
    });

    return match;
  });
}

export async function saveDrawNotes(uid: string, notes: string): Promise<void> {
  if (!isFirebaseConfigured || !db) {
    demoStore.updateDrawNotes(notes);
    return;
  }
  await updateDoc(doc(db, 'draws', uid), {
    notes,
  });
}
