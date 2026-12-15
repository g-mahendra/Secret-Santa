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
import { buildFallbackClueOptions, generateFallbackClue } from '../lib/clueGenerator';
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
  const giftRevealRef = doc(db, 'giftReveals', user.uid);
  const participantRef = doc(db, 'participants', user.uid);
  const cleanGiftInput = giftName.trim();
  const cleanDisplayName = resolvedName?.trim() || cleanGiftInput;
  const cleanClue = clue.trim();

  await setDoc(
    giftRef,
    {
      giftName: cleanGiftInput,
      ...(resolvedName?.trim() ? { resolvedName: resolvedName.trim() } : {}),
      clue: cleanClue,
      ...(typeof generationsUsed === 'number' ? { generationsUsed } : {}),
      isLocked: true,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );

  await setDoc(
    giftRevealRef,
    {
      giftName: cleanGiftInput,
      resolvedName: cleanDisplayName,
      clue: cleanClue,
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
      clue: cleanClue,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}

function mapDrawDoc(data: Record<string, unknown>): DrawMatch {
  return {
    targetUid: String(data.targetUid || ''),
    targetName: String(data.targetName || ''),
    targetInitials: String(data.targetInitials || ''),
    targetClue: String(data.targetClue || ''),
    targetGiftName:
      typeof data.targetGiftName === 'string' && data.targetGiftName.trim()
        ? data.targetGiftName.trim()
        : undefined,
    targetGiftInput:
      typeof data.targetGiftInput === 'string' && data.targetGiftInput.trim()
        ? data.targetGiftInput.trim()
        : undefined,
    quizOptions: Array.isArray(data.quizOptions)
      ? data.quizOptions.filter((v): v is string => typeof v === 'string')
      : undefined,
    correctOption:
      typeof data.correctOption === 'string' ? data.correctOption : undefined,
    selectedOption:
      typeof data.selectedOption === 'string' ? data.selectedOption : undefined,
    isGuessCorrect:
      typeof data.isGuessCorrect === 'boolean' ? data.isGuessCorrect : undefined,
    notes: String(data.notes || ''),
  };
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
    callback(mapDrawDoc(snap.data() as Record<string, unknown>));
  });
}

export async function drawRandomParticipant(
  callerUid: string,
  availableCandidates: PoolParticipant[]
): Promise<DrawMatch> {
  if (!isFirebaseConfigured || !db) {
    return demoStore.drawParticipant();
  }

  const firestore = db;
  const drawRef = doc(firestore, 'draws', callerUid);
  const pool = availableCandidates.filter((p) => !p.isTaken && p.uid !== callerUid);
  if (pool.length === 0) {
    throw new Error('No available teammates left in the draw pool.');
  }

  const chosenUid = pool[Math.floor(Math.random() * pool.length)].uid;

  const match = await runTransaction(firestore, async (tx) => {
    const existingDraw = await tx.get(drawRef);
    if (existingDraw.exists()) {
      return mapDrawDoc(existingDraw.data() as Record<string, unknown>);
    }

    const targetRef = doc(firestore, 'participants', chosenUid);
    const targetSnap = await tx.get(targetRef);
    if (!targetSnap.exists()) {
      throw new Error('Selected teammate was not found.');
    }

    const targetData = targetSnap.data();
    if (targetData.isTaken) {
      throw new Error('That teammate was just drawn by someone else. Please try again!');
    }

    tx.update(targetRef, {
      isTaken: true,
      updatedAt: serverTimestamp(),
    });

    const newMatch: DrawMatch = {
      targetUid: targetSnap.id,
      targetName: String(targetData.displayName || 'Teammate'),
      targetInitials: String(targetData.initials || 'TM'),
      targetClue: String(
        targetData.clue || '“A winter surprise awaits beneath the pines. What am I?”'
      ),
      notes: '',
    };

    tx.set(drawRef, {
      ...newMatch,
      drawnAt: serverTimestamp(),
    });

    return newMatch;
  });

  // Now that draws/{callerUid} exists, Firestore rules permit reading giftReveals/{targetUid}
  if (!match.targetGiftName) {
    try {
      const revealSnap = await getDoc(doc(firestore, 'giftReveals', match.targetUid));
      if (revealSnap.exists()) {
        const revealData = revealSnap.data();
        const targetGiftName = String(
          revealData.resolvedName || revealData.giftName || 'Mystery Holiday Gift'
        ).trim();
        const targetGiftInput = String(revealData.giftName || targetGiftName).trim();
        await updateDoc(drawRef, { targetGiftName, targetGiftInput });
        return { ...match, targetGiftName, targetGiftInput };
      }
    } catch (err) {
      console.warn('[drawRandomParticipant] Could not read giftReveals:', err);
    }
  }

  return match;
}

export interface QuizOptionsResult {
  options: string[];
  correctOption?: string;
  failed: boolean;
}

export async function ensureDrawQuizOptions(
  uid: string,
  match: DrawMatch
): Promise<QuizOptionsResult> {
  if (match.quizOptions && match.quizOptions.length === 3 && match.correctOption) {
    return {
      options: match.quizOptions,
      correctOption: match.correctOption,
      failed: false,
    };
  }

  let giftName = match.targetGiftName;
  let giftInput = match.targetGiftInput;

  if (!giftName && isFirebaseConfigured && db) {
    try {
      const revealSnap = await getDoc(doc(db, 'giftReveals', match.targetUid));
      if (revealSnap.exists()) {
        const revealData = revealSnap.data();
        giftName = String(
          revealData.resolvedName || revealData.giftName || 'Mystery Holiday Gift'
        ).trim();
        giftInput = String(revealData.giftName || giftName).trim();
      }
    } catch {
      // Continue below
    }
  }

  const finalGiftName = giftName || 'Mystery Holiday Gift';

  if (isFirebaseConfigured && db && (!match.targetGiftName || !match.targetGiftInput)) {
    try {
      await updateDoc(doc(db, 'draws', uid), {
        targetGiftName: finalGiftName,
        ...(giftInput ? { targetGiftInput: giftInput } : {}),
      });
    } catch {
      // Non-fatal
    }
  }

  let result: { options: string[]; correctOption: string } | null = null;
  let apiErrored = false;

  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (isFirebaseConfigured && auth?.currentUser) {
      headers.Authorization = `Bearer ${await auth.currentUser.getIdToken()}`;
    }

    const res = await fetch('/api/generate-clue-options', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        giftName: finalGiftName,
        clue: match.targetClue,
      }),
    });

    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      if (!isFirebaseConfigured) {
        result = buildFallbackClueOptions(finalGiftName, match.targetClue);
      } else {
        apiErrored = true;
      }
    } else if (res.ok) {
      const data = (await res.json()) as { options?: unknown; correctOption?: unknown };
      if (
        Array.isArray(data.options) &&
        data.options.length === 3 &&
        data.options.every((o) => typeof o === 'string') &&
        typeof data.correctOption === 'string'
      ) {
        result = { options: data.options, correctOption: data.correctOption };
      } else {
        apiErrored = true;
      }
    } else {
      apiErrored = true;
    }
  } catch {
    if (!isFirebaseConfigured) {
      result = buildFallbackClueOptions(finalGiftName, match.targetClue);
    } else {
      apiErrored = true;
    }
  }

  if (!result || apiErrored) {
    return { options: [], correctOption: undefined, failed: true };
  }

  if (!isFirebaseConfigured || !db) {
    demoStore.saveQuizOptions(result.options, result.correctOption);
  } else {
    await updateDoc(doc(db, 'draws', uid), {
      targetGiftName: finalGiftName,
      ...(giftInput ? { targetGiftInput: giftInput } : {}),
      quizOptions: result.options,
      correctOption: result.correctOption,
    });
  }

  return {
    options: result.options,
    correctOption: result.correctOption,
    failed: false,
  };
}

export async function submitDrawGuess(
  uid: string,
  selectedOption: string,
  isGuessCorrect: boolean
): Promise<void> {
  if (!isFirebaseConfigured || !db) {
    demoStore.saveSelectedGuess(selectedOption, isGuessCorrect);
    return;
  }
  await updateDoc(doc(db, 'draws', uid), {
    selectedOption,
    isGuessCorrect,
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
