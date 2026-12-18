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
import type {
  DrawMatch,
  ExchangeConfig,
  PoolParticipant,
  PrivateGift,
  UserProfile,
} from '../types';

export const MAX_CLUE_GENERATIONS = 2;
export const ADMIN_EMAIL = 'mahendra@admin.com';

export function isAdminUser(
  user?: UserProfile | null,
  config?: ExchangeConfig | null
): boolean {
  if (!user) return false;
  if (user.email.trim().toLowerCase() === ADMIN_EMAIL) return true;
  return Boolean(config?.adminUid && user.uid === config.adminUid);
}

const FIREBASE_REQUIRED_MSG =
  'Firebase is not configured. Please add your VITE_FIREBASE_* keys to .env.';

function withFirestoreTimeout<T>(promise: Promise<T>, label: string, ms = 12000): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(
        new Error(
          `${label} timed out. Check that Cloud Firestore (default database) is created and Firestore rules are published in Firebase Console.`
        )
      );
    }, ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

const COLOR_CYCLE: Array<'secondary' | 'tertiary' | 'primary'> = [
  'secondary',
  'tertiary',
  'primary',
];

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
    throw new ClueGenerationError(
      err instanceof Error ? err.message : 'Network error calling /api/generate-clue.',
      'network_error'
    );
  }

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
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
    callback([]);
    return () => {};
  }

  const q = query(collection(db, 'participants'), orderBy('createdAt', 'asc'));
  return onSnapshot(q, (snapshot) => {
    const items: PoolParticipant[] = snapshot.docs.map((snap, idx) => {
      const data = snap.data();
      return {
        uid: snap.id,
        displayName: String(data.displayName || 'Teammate'),
        initials: String(data.initials || 'TM'),
        role: data.role === 'admin' ? 'admin' : 'participant',
        hasGift: Boolean(data.hasGift),
        isTaken: Boolean(data.isTaken),
        hasDrawn: Boolean(data.hasDrawn),
        giftNumber: Number(data.giftNumber || idx + 1),
        clue: String(data.clue || ''),
        colorVariant: COLOR_CYCLE[idx % COLOR_CYCLE.length],
      };
    });
    callback(items);
  });
}

export function subscribeToExchangeConfig(
  callback: (config: ExchangeConfig) => void
): () => void {
  if (!isFirebaseConfigured || !db) {
    callback({ drawStarted: false });
    return () => {};
  }

  return onSnapshot(
    doc(db, 'exchangeConfig', 'settings'),
    (snap) => {
      if (!snap.exists()) {
        callback({ drawStarted: false });
        return;
      }
      const data = snap.data();
      callback({
        drawStarted: Boolean(data.drawStarted),
        adminUid: typeof data.adminUid === 'string' ? data.adminUid : undefined,
        adminEmail: typeof data.adminEmail === 'string' ? data.adminEmail : undefined,
      });
    },
    () => {
      callback({ drawStarted: false });
    }
  );
}

export async function startExchangeDraw(adminUser: UserProfile): Promise<void> {
  if (!isFirebaseConfigured || !db) {
    throw new Error(FIREBASE_REQUIRED_MSG);
  }
  await withFirestoreTimeout(
    setDoc(
      doc(db, 'exchangeConfig', 'settings'),
      {
        drawStarted: true,
        adminUid: adminUser.uid,
        adminEmail: adminUser.email,
        startedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    ),
    'Starting Secret Santa draw'
  );
}

export async function fetchMyPrivateGift(uid: string): Promise<PrivateGift | null> {
  if (!isFirebaseConfigured || !db) {
    return null;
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
    throw new Error(FIREBASE_REQUIRED_MSG);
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
    throw new Error(FIREBASE_REQUIRED_MSG);
  }

  const giftRef = doc(db, 'privateGifts', user.uid);
  const giftRevealRef = doc(db, 'giftReveals', user.uid);
  const participantRef = doc(db, 'participants', user.uid);
  const cleanGiftInput = giftName.trim();
  const cleanDisplayName = resolvedName?.trim() || cleanGiftInput;
  const cleanClue = clue.trim();

  await withFirestoreTimeout(
    Promise.all([
      setDoc(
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
      ),
      setDoc(
        giftRevealRef,
        {
          giftName: cleanGiftInput,
          resolvedName: cleanDisplayName,
          clue: cleanClue,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      ),
      (async () => {
        const existingSnap = await getDoc(participantRef);
        if (!existingSnap.exists()) {
          await setDoc(participantRef, {
            uid: user.uid,
            displayName: user.displayName,
            initials: user.initials,
            hasGift: true,
            isTaken: false,
            hasDrawn: false,
            giftNumber: Math.floor(Math.random() * 90) + 10,
            clue: cleanClue,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          const existingData = existingSnap.data();
          const hasStoredName =
            typeof existingData.displayName === 'string' && existingData.displayName.trim().length > 0;
          await setDoc(
            participantRef,
            {
              uid: user.uid,
              ...(hasStoredName
                ? {}
                : { displayName: user.displayName, initials: user.initials }),
              hasGift: true,
              clue: cleanClue,
              updatedAt: serverTimestamp(),
            },
            { merge: true }
          );
        }
      })(),
    ]),
    'Saving gift to Firestore'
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
    callback(null);
    return () => {};
  }

  return onSnapshot(doc(db, 'draws', uid), (snap) => {
    if (!snap.exists()) {
      callback(null);
      return;
    }
    callback(mapDrawDoc(snap.data() as Record<string, unknown>));
  });
}

interface EndgameParticipant {
  uid: string;
  displayName: string;
  initials: string;
  clue: string;
  isTaken: boolean;
  hasDrawn: boolean;
}

export function selectSafeTargetUid(
  callerUid: string,
  participants: EndgameParticipant[]
): EndgameParticipant {
  const remainingTargets = participants.filter((p) => !p.isTaken);
  const availableForCaller = remainingTargets.filter((p) => p.uid !== callerUid);

  if (availableForCaller.length === 0) {
    throw new Error('No available teammates left in the draw pool.');
  }

  // 2-Left Guard: when only 2 un-drawn targets remain, if the other waiting Santa
  // is still un-drawn, force drawing them so they aren't stranded with only themselves.
  if (remainingTargets.length === 2) {
    const remainingSantas = participants.filter((p) => !p.hasDrawn && p.uid !== callerUid);
    if (remainingSantas.length === 1) {
      const otherSanta = remainingSantas[0];
      const otherIsUndrawnTarget = availableForCaller.find((t) => t.uid === otherSanta.uid);
      if (otherIsUndrawnTarget) {
        return otherIsUndrawnTarget;
      }
    }
  }

  return availableForCaller[Math.floor(Math.random() * availableForCaller.length)];
}

export async function drawRandomParticipant(
  callerUid: string,
  availableCandidates: PoolParticipant[]
): Promise<DrawMatch> {
  if (!isFirebaseConfigured || !db) {
    throw new Error(FIREBASE_REQUIRED_MSG);
  }

  const firestore = db;
  const drawRef = doc(firestore, 'draws', callerUid);
  const configRef = doc(firestore, 'exchangeConfig', 'settings');
  const nonAdminCandidates = availableCandidates.filter((p) => p.role !== 'admin');
  const remainingTargets = nonAdminCandidates.filter((p) => !p.isTaken);
  const remainingSantas = nonAdminCandidates.filter((p) => !p.hasDrawn);
  const availableForCaller = remainingTargets.filter((p) => p.uid !== callerUid);
  if (availableForCaller.length === 0) {
    throw new Error('No available teammates left in the draw pool.');
  }

  const useEndgameGuard = remainingTargets.length <= 4;
  const preChosenUid = availableForCaller[Math.floor(Math.random() * availableForCaller.length)].uid;

  const match = await runTransaction(firestore, async (tx) => {
    const existingDraw = await tx.get(drawRef);
    if (existingDraw.exists()) {
      return mapDrawDoc(existingDraw.data() as Record<string, unknown>);
    }

    const configSnap = await tx.get(configRef);
    if (!configSnap.exists() || !configSnap.data()?.drawStarted) {
      throw new Error('The draw has not started yet. Please wait for Admin to start the draw.');
    }

    const callerRef = doc(firestore, 'participants', callerUid);
    const callerSnap = await tx.get(callerRef);

    let chosenTarget: EndgameParticipant;

    if (useEndgameGuard) {
      const uniqueIds = Array.from(
        new Set([...remainingTargets, ...remainingSantas].map((p) => p.uid))
      ).filter((id) => id !== callerUid);

      const snaps = await Promise.all(
        uniqueIds.map((id) => tx.get(doc(firestore, 'participants', id)))
      );

      const freshParticipants: EndgameParticipant[] = [];
      if (callerSnap.exists() && callerSnap.data().role !== 'admin') {
        const d = callerSnap.data();
        freshParticipants.push({
          uid: callerSnap.id,
          displayName: String(d.displayName || 'Teammate'),
          initials: String(d.initials || 'TM'),
          clue: String(d.clue || ''),
          isTaken: Boolean(d.isTaken),
          hasDrawn: Boolean(d.hasDrawn),
        });
      }
      for (const snap of snaps) {
        if (!snap.exists()) continue;
        const d = snap.data();
        if (d.role === 'admin') continue;
        freshParticipants.push({
          uid: snap.id,
          displayName: String(d.displayName || 'Teammate'),
          initials: String(d.initials || 'TM'),
          clue: String(d.clue || ''),
          isTaken: Boolean(d.isTaken),
          hasDrawn: Boolean(d.hasDrawn),
        });
      }

      chosenTarget = selectSafeTargetUid(callerUid, freshParticipants);
    } else {
      const targetRef = doc(firestore, 'participants', preChosenUid);
      const targetSnap = await tx.get(targetRef);
      if (!targetSnap.exists()) {
        throw new Error('Selected teammate was not found.');
      }
      const targetData = targetSnap.data();
      if (targetData.isTaken) {
        throw new Error('That teammate was just drawn by someone else. Please try again!');
      }
      chosenTarget = {
        uid: targetSnap.id,
        displayName: String(targetData.displayName || 'Teammate'),
        initials: String(targetData.initials || 'TM'),
        clue: String(targetData.clue || ''),
        isTaken: false,
        hasDrawn: Boolean(targetData.hasDrawn),
      };
    }

    tx.update(doc(firestore, 'participants', chosenTarget.uid), {
      isTaken: true,
      updatedAt: serverTimestamp(),
    });

    if (callerSnap.exists()) {
      tx.update(callerRef, {
        hasDrawn: true,
        updatedAt: serverTimestamp(),
      });
    }

    const newMatch: DrawMatch = {
      targetUid: chosenTarget.uid,
      targetName: chosenTarget.displayName,
      targetInitials: chosenTarget.initials,
      targetClue:
        chosenTarget.clue || '“A winter surprise awaits beneath the pines. What am I?”',
      notes: '',
    };

    tx.set(drawRef, {
      ...newMatch,
      drawnAt: serverTimestamp(),
    });

    return newMatch;
  });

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

  if (!isFirebaseConfigured || !db) {
    return { options: [], correctOption: undefined, failed: true };
  }

  let giftName = match.targetGiftName;
  let giftInput = match.targetGiftInput;

  if (!giftName) {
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

  let result: { options: string[]; correctOption: string } | null = null;

  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (auth?.currentUser) {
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
    if (res.ok && contentType.includes('application/json')) {
      const data = (await res.json()) as { options?: unknown; correctOption?: unknown };
      if (
        Array.isArray(data.options) &&
        data.options.length === 3 &&
        data.options.every((o) => typeof o === 'string') &&
        typeof data.correctOption === 'string'
      ) {
        result = { options: data.options, correctOption: data.correctOption };
      }
    }
  } catch {
    result = null;
  }

  if (!result) {
    if (!match.targetGiftName || !match.targetGiftInput) {
      try {
        await updateDoc(doc(db, 'draws', uid), {
          targetGiftName: finalGiftName,
          ...(giftInput ? { targetGiftInput: giftInput } : {}),
        });
      } catch {
        // Non-fatal
      }
    }
    return { options: [], correctOption: undefined, failed: true };
  }

  await updateDoc(doc(db, 'draws', uid), {
    targetGiftName: finalGiftName,
    ...(giftInput ? { targetGiftInput: giftInput } : {}),
    quizOptions: result.options,
    correctOption: result.correctOption,
  });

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
    throw new Error(FIREBASE_REQUIRED_MSG);
  }
  await updateDoc(doc(db, 'draws', uid), {
    selectedOption,
    isGuessCorrect,
  });
}

export async function saveDrawNotes(uid: string, notes: string): Promise<void> {
  if (!isFirebaseConfigured || !db) {
    throw new Error(FIREBASE_REQUIRED_MSG);
  }
  await updateDoc(doc(db, 'draws', uid), {
    notes,
  });
}
