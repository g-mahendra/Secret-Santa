import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  updateProfile,
} from 'firebase/auth';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db, isFirebaseConfigured } from '../lib/firebase';
import { getInitials } from '../lib/clueGenerator';
import type { UserProfile } from '../types';

const FIREBASE_NOT_CONFIGURED_MSG =
  'Firebase is not configured. Please fill in your VITE_FIREBASE_* values in .env and restart the server.';

const authSubscribers = new Set<(user: UserProfile | null) => void>();

export function subscribeToAuth(callback: (user: UserProfile | null) => void): () => void {
  if (!isFirebaseConfigured || !auth) {
    callback(null);
    return () => {};
  }

  authSubscribers.add(callback);
  const unsubscribe = onAuthStateChanged(auth, (fbUser) => {
    if (!fbUser) {
      callback(null);
      return;
    }
    const displayName = fbUser.displayName || fbUser.email?.split('@')[0] || 'Participant';
    callback({
      uid: fbUser.uid,
      email: fbUser.email || '',
      displayName,
      initials: getInitials(displayName),
    });
  });

  return () => {
    authSubscribers.delete(callback);
    unsubscribe();
  };
}

export async function signIn(email: string, password: string): Promise<UserProfile> {
  if (!isFirebaseConfigured || !auth) {
    throw new Error(FIREBASE_NOT_CONFIGURED_MSG);
  }
  const cred = await signInWithEmailAndPassword(auth, email, password);
  const displayName = cred.user.displayName || email.split('@')[0] || 'Participant';
  return {
    uid: cred.user.uid,
    email: cred.user.email || email,
    displayName,
    initials: getInitials(displayName),
  };
}

async function verifyInviteCode(inviteCode: string): Promise<void> {
  let res: Response;
  try {
    res = await fetch('/api/verify-invite', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ inviteCode }),
    });
  } catch {
    if (import.meta.env.DEV) return;
    throw new Error('Unable to verify team invite code. Please try again.');
  }

  if (res.status === 404 && import.meta.env.DEV) {
    return;
  }

  if (!res.ok) {
    let errorMessage = 'Invalid team invite code.';
    try {
      const data = (await res.json()) as { error?: string };
      if (data.error) errorMessage = data.error;
    } catch {
      // Keep default error message
    }
    throw new Error(errorMessage);
  }
}

export async function signUp(
  name: string,
  email: string,
  password: string,
  inviteCode: string
): Promise<UserProfile> {
  if (!isFirebaseConfigured || !auth || !db) {
    throw new Error(FIREBASE_NOT_CONFIGURED_MSG);
  }

  await verifyInviteCode(inviteCode);

  const cred = await createUserWithEmailAndPassword(auth, email, password);
  const displayName = name.trim() || email.split('@')[0];
  const initials = getInitials(displayName);

  await updateProfile(cred.user, { displayName });

  await setDoc(doc(db, 'participants', cred.user.uid), {
    uid: cred.user.uid,
    displayName,
    initials,
    role: email.trim().toLowerCase() === 'mahendra@admin.com' ? 'admin' : 'participant',
    hasGift: false,
    isTaken: false,
    hasDrawn: false,
    giftNumber: Math.floor(Math.random() * 90) + 10,
    clue: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const profile: UserProfile = {
    uid: cred.user.uid,
    email: cred.user.email || email,
    displayName,
    initials,
  };

  for (const subscriber of authSubscribers) {
    subscriber(profile);
  }

  return profile;
}

export async function signOut(): Promise<void> {
  if (!isFirebaseConfigured || !auth) {
    return;
  }
  await firebaseSignOut(auth);
}
