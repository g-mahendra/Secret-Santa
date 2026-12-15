import type { DrawMatch, PoolParticipant, PrivateGift, UserProfile } from '../types';
import { getInitials } from './clueGenerator';

const DEMO_GIFT_NAMES: Record<string, string> = {
  'p-1': 'Ceramic Pour-Over Coffee Dripper',
  'p-2': 'Cedarwood & Cinnamon Soy Candle',
  'p-3': 'Linen-Bound Sketchbook & Journal',
  'p-4': 'Ceremonial Matcha Whisk Set',
  'p-5': 'Brass & Walnut Desk Puzzle',
  'p-6': 'Merino Wool Winter Scarf',
  'p-7': 'Compact Rechargeable Flashlight',
  'p-8': 'Spiced Nordic Gingerbread Tin',
  'p-9': 'Insulated Stainless Travel Tumbler',
  'p-10': 'Nordic Forest Strategy Board Game',
  'p-11': 'Speckled Stoneware Tea Mug',
  'p-12': 'Wireless Mechanical Mini Keyboard',
  'p-13': 'Roasted Sea-Salt Pistachio Trio',
  'p-14': 'Handcrafted Felt & Brass Ornaments',
  'p-15': 'Instant Film Pocket Camera',
  'p-16': 'Bergamot & Pine Eau de Parfum',
  'p-17': 'Heavyweight Nordic Wool Cabin Socks',
  'p-18': 'Pocket Brass Vintage Compass',
};

const STORAGE_KEY = 'nordic_secret_santa_demo_v1';

interface DemoState {
  user: UserProfile | null;
  participants: PoolParticipant[];
  privateGift: PrivateGift;
  drawMatch: DrawMatch | null;
}

const INITIAL_PARTICIPANTS: PoolParticipant[] = [
  {
    uid: 'p-1',
    displayName: 'Freja Lindqvist',
    initials: 'FL',
    hasGift: true,
    isTaken: false,
    giftNumber: 1,
    clue: '“I brew patience one slow drop at a time, turning roasted beans into a quiet morning ritual. What am I?”',
    colorVariant: 'secondary',
  },
  {
    uid: 'p-2',
    displayName: 'Marcus Olsen',
    initials: 'MO',
    hasGift: true,
    isTaken: true,
    giftNumber: 2,
    clue: '“I cast a cedar-and-cinnamon glow across dark December nights. What am I?”',
    colorVariant: 'tertiary',
  },
  {
    uid: 'p-3',
    displayName: 'Soren Halvorsen',
    initials: 'SH',
    hasGift: true,
    isTaken: false,
    giftNumber: 3,
    clue: '“Pages stitched together for morning thoughts, lists, and winter sketches. What am I?”',
    colorVariant: 'tertiary',
  },
  {
    uid: 'p-4',
    displayName: 'Mina Takahashi',
    initials: 'MT',
    hasGift: true,
    isTaken: false,
    giftNumber: 4,
    clue: '“Whisked emerald leaves that wake you gently without the jitters. What am I?”',
    colorVariant: 'primary',
  },
  {
    uid: 'p-5',
    displayName: 'Devon Carter',
    initials: 'DC',
    hasGift: true,
    isTaken: true,
    giftNumber: 5,
    clue: '“Built of wood and brass to puzzle restless desk hands between meetings. What am I?”',
    colorVariant: 'secondary',
  },
  {
    uid: 'p-6',
    displayName: 'Elena Rostova',
    initials: 'ER',
    hasGift: true,
    isTaken: false,
    giftNumber: 6,
    clue: '“Woven in soft merino to outsmart icy platform winds. What am I?”',
    colorVariant: 'secondary',
  },
  {
    uid: 'p-7',
    displayName: 'Jonas Berg',
    initials: 'JB',
    hasGift: true,
    isTaken: false,
    giftNumber: 7,
    clue: '“A pocket-sized glow that rescues snowy evening walks and power outages alike. What am I?”',
    colorVariant: 'tertiary',
  },
  {
    uid: 'p-8',
    displayName: 'Nadia Patel',
    initials: 'NP',
    hasGift: true,
    isTaken: true,
    giftNumber: 8,
    clue: '“Sweet, spiced, and snapped in crisp Scandinavian shapes. What am I?”',
    colorVariant: 'primary',
  },
  {
    uid: 'p-9',
    displayName: 'Lucas Meyer',
    initials: 'LM',
    hasGift: true,
    isTaken: false,
    giftNumber: 9,
    clue: '“Double-walled steel that keeps cocoa steaming from dawn until dusk. What am I?”',
    colorVariant: 'primary',
  },
  {
    uid: 'p-10',
    displayName: 'Clara Nyman',
    initials: 'CN',
    hasGift: true,
    isTaken: false,
    giftNumber: 10,
    clue: '“A tabletop forest of strategy where tiles build winter kingdoms. What am I?”',
    colorVariant: 'secondary',
  },
  {
    uid: 'p-11',
    displayName: 'Theo Brooks',
    initials: 'TB',
    hasGift: true,
    isTaken: true,
    giftNumber: 11,
    clue: '“Glazed stoneware waiting for peppermint tea and rainy-day reading. What am I?”',
    colorVariant: 'tertiary',
  },
  {
    uid: 'p-12',
    displayName: 'Hana Novak',
    initials: 'HN',
    hasGift: true,
    isTaken: false,
    giftNumber: 12,
    clue: '“Clicks smoothly at your fingertips and glows softly under late-night deadlines. What am I?”',
    colorVariant: 'tertiary',
  },
  {
    uid: 'p-13',
    displayName: 'Mateo Silva',
    initials: 'MS',
    hasGift: true,
    isTaken: false,
    giftNumber: 13,
    clue: '“Cracked, roasted, and dusted with sea salt for festive movie nights. What am I?”',
    colorVariant: 'secondary',
  },
  {
    uid: 'p-14',
    displayName: 'Iris Lind',
    initials: 'IL',
    hasGift: true,
    isTaken: true,
    giftNumber: 14,
    clue: '“Tiny brass bells and felt stars ready to brighten any window sill. What am I?”',
    colorVariant: 'primary',
  },
  {
    uid: 'p-15',
    displayName: 'Owen Gallagher',
    initials: 'OG',
    hasGift: true,
    isTaken: false,
    giftNumber: 15,
    clue: '“A pocket lens for turning crisp winter light into instant keepsakes. What am I?”',
    colorVariant: 'tertiary',
  },
  {
    uid: 'p-16',
    displayName: 'Yuna Park',
    initials: 'YP',
    hasGift: true,
    isTaken: false,
    giftNumber: 16,
    clue: '“Layered velvet notes of bergamot and pine in a glass flacon. What am I?”',
    colorVariant: 'primary',
  },
  {
    uid: 'p-17',
    displayName: 'Emil Korhonen',
    initials: 'EK',
    hasGift: true,
    isTaken: true,
    giftNumber: 17,
    clue: '“Thick Nordic wool crafted solely for cold floors and warm hearths. What am I?”',
    colorVariant: 'secondary',
  },
  {
    uid: 'p-18',
    displayName: 'Zoe Vance',
    initials: 'ZV',
    hasGift: true,
    isTaken: false,
    giftNumber: 18,
    clue: '“A small brass compass pointing nowhere, reminding you to wander anyway. What am I?”',
    colorVariant: 'primary',
  },
];

const DEFAULT_STATE: DemoState = {
  user: null,
  participants: INITIAL_PARTICIPANTS,
  privateGift: {
    giftName: 'Sony WH-1000XM5 Headphones',
    clue: '“I silence the chaos of open-office chatter and hug your ears in velvet quiet. What am I?”',
  },
  drawMatch: null,
};

function readState(): DemoState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_STATE);
    const parsed = JSON.parse(raw) as DemoState;
    return {
      user: parsed.user ?? null,
      participants:
        Array.isArray(parsed.participants) && parsed.participants.length > 0
          ? parsed.participants
          : INITIAL_PARTICIPANTS,
      privateGift: parsed.privateGift ?? DEFAULT_STATE.privateGift,
      drawMatch: parsed.drawMatch ?? null,
    };
  } catch {
    return structuredClone(DEFAULT_STATE);
  }
}

function writeState(next: DemoState): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  window.dispatchEvent(new CustomEvent('demo-store-updated'));
}

export const demoStore = {
  getState: readState,

  signIn(email: string): UserProfile {
    const state = readState();
    const localPart = email.split('@')[0] || 'Astrid K.';
    const formattedName = localPart
      .replace(/[._-]+/g, ' ')
      .replace(/\b\w/g, (c) => c.toUpperCase());
    const user: UserProfile = state.user ?? {
      uid: 'demo-user-ak',
      email,
      displayName: formattedName.length > 1 ? formattedName : 'Astrid K.',
      initials: getInitials(formattedName.length > 1 ? formattedName : 'Astrid K.'),
    };
    writeState({ ...state, user });
    return user;
  },

  signUp(name: string, email: string): UserProfile {
    const state = readState();
    const displayName = name.trim() || 'Astrid K.';
    const user: UserProfile = {
      uid: 'demo-user-ak',
      email,
      displayName,
      initials: getInitials(displayName),
    };
    writeState({ ...state, user });
    return user;
  },

  signOut(): void {
    const state = readState();
    writeState({ ...state, user: null });
  },

  recordClueGeneration(generationsUsed: number): void {
    const state = readState();
    writeState({
      ...state,
      privateGift: {
        ...state.privateGift,
        generationsUsed,
        updatedAt: new Date().toISOString(),
      },
    });
  },

  saveGift(
    giftName: string,
    clue: string,
    resolvedName?: string,
    generationsUsed?: number
  ): PrivateGift {
    const state = readState();
    const privateGift: PrivateGift = {
      giftName,
      ...(resolvedName ? { resolvedName } : {}),
      clue,
      generationsUsed: generationsUsed ?? state.privateGift.generationsUsed ?? 0,
      isLocked: true,
      updatedAt: new Date().toISOString(),
    };
    writeState({ ...state, privateGift });
    return privateGift;
  },

  drawParticipant(): DrawMatch {
    const state = readState();
    if (state.drawMatch) return state.drawMatch;

    const available = state.participants.filter(
      (p) => !p.isTaken && p.uid !== state.user?.uid
    );
    const chosen = available[Math.floor(Math.random() * available.length)];

    if (!chosen) {
      throw new Error('No available teammates left to draw.');
    }

    const updatedParticipants = state.participants.map((p) =>
      p.uid === chosen.uid ? { ...p, isTaken: true } : p
    );

    const giftName = DEMO_GIFT_NAMES[chosen.uid] || 'Festive Mystery Gift';
    const match: DrawMatch = {
      targetUid: chosen.uid,
      targetName: chosen.displayName,
      targetInitials: chosen.initials,
      targetClue: chosen.clue,
      targetGiftName: giftName,
      targetGiftInput: giftName,
      notes: '',
      drawnAt: new Date().toISOString(),
    };

    writeState({
      ...state,
      participants: updatedParticipants,
      drawMatch: match,
    });

    return match;
  },

  saveQuizOptions(quizOptions: string[], correctOption: string): DrawMatch | null {
    const state = readState();
    if (!state.drawMatch) return null;
    const updated: DrawMatch = {
      ...state.drawMatch,
      quizOptions,
      correctOption,
    };
    writeState({ ...state, drawMatch: updated });
    return updated;
  },

  saveSelectedGuess(selectedOption: string, isGuessCorrect: boolean): DrawMatch | null {
    const state = readState();
    if (!state.drawMatch) return null;
    const updated: DrawMatch = {
      ...state.drawMatch,
      selectedOption,
      isGuessCorrect,
    };
    writeState({ ...state, drawMatch: updated });
    return updated;
  },

  updateDrawNotes(notes: string): DrawMatch | null {
    const state = readState();
    if (!state.drawMatch) return null;
    const updated: DrawMatch = { ...state.drawMatch, notes };
    writeState({ ...state, drawMatch: updated });
    return updated;
  },

  resetDrawForDemo(): void {
    const state = readState();
    if (!state.drawMatch) return;
    const releasedUid = state.drawMatch.targetUid;
    const updatedParticipants = state.participants.map((p) =>
      p.uid === releasedUid ? { ...p, isTaken: false } : p
    );
    writeState({
      ...state,
      participants: updatedParticipants,
      drawMatch: null,
    });
  },
};
