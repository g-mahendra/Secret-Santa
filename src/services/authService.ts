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
import { demoStore } from '../lib/demoStore';
import type { UserProfile } from '../types';

export function subscribeToAuth(callback: (user: UserProfile | null) => void): () => void {
  if (!isFirebaseConfigured || !auth) {
    callback(demoStore.getState().user);
    const handler = () => callback(demoStore.getState().user);
    window.addEventListener('demo-store-updated', handler);
    return () => window.removeEventListener('demo-store-updated', handler);
  }

  return onAuthStateChanged(auth, (fbUser) => {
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
}

export async function signIn(email: string, password: string): Promise<UserProfile> {
  if (!isFirebaseConfigured || !auth) {
    return demoStore.signIn(email);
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

export async function signUp(name: string, email: string, password: string): Promise<UserProfile> {
  if (!isFirebaseConfigured || !auth || !db) {
    return demoStore.signUp(name, email);
  }

  const cred = await createUserWithEmailAndPassword(auth, email, password);
  const displayName = name.trim() || email.split('@')[0];
  const initials = getInitials(displayName);

  await updateProfile(cred.user, { displayName });

  await setDoc(doc(db, 'participants', cred.user.uid), {
    uid: cred.user.uid,
    displayName,
    initials,
    hasGift: false,
    isTaken: false,
    giftNumber: Math.floor(Math.random() * 90) + 10,
    clue: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return {
    uid: cred.user.uid,
    email: cred.user.email || email,
    displayName,
    initials,
  };
}

export async function signOut(): Promise<void> {
  if (!isFirebaseConfigured || !auth) {
    demoStore.signOut();
    return;
  }
  await firebaseSignOut(auth);
}
