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
  role?: 'admin' | 'participant';
  hasGift: boolean;
  isTaken: boolean;
  hasDrawn?: boolean;
  giftNumber: number;
  clue: string;
  colorVariant?: 'secondary' | 'tertiary' | 'primary';
}

export interface ExchangeConfig {
  drawStarted: boolean;
  adminUid?: string;
  adminEmail?: string;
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
  targetGiftName?: string;
  targetGiftInput?: string;
  quizOptions?: string[];
  correctOption?: string;
  selectedOption?: string;
  isGuessCorrect?: boolean;
  notes: string;
  drawnAt?: string;
}
