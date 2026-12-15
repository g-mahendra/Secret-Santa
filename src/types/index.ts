export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  initials: string;
}

export interface PoolParticipant {
  uid: string;
  displayName: string;
  initials: string;
  hasGift: boolean;
  isTaken: boolean;
  giftNumber: number;
  clue: string;
  colorVariant?: 'secondary' | 'tertiary' | 'primary';
}

export interface PrivateGift {
  giftName: string;
  resolvedName?: string;
  clue: string;
  generationsUsed?: number;
  isLocked?: boolean;
  updatedAt?: string;
}

export interface DrawMatch {
  targetUid: string;
  targetName: string;
  targetInitials: string;
  targetClue: string;
  notes: string;
  drawnAt?: string;
}
