import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { saveDrawNotes, subscribeToMyDraw } from '../services/exchangeService';
import type { DrawMatch } from '../types';

export function RevealCardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [match, setMatch] = useState<DrawMatch | null>(null);
  const [loading, setLoading] = useState(true);
  const [isFlipped, setIsFlipped] = useState(false);
  const [notes, setNotes] = useState('');
  const [notesSaved, setNotesSaved] = useState(false);

  useEffect(() => {
    if (!user) return;
    const unsub = subscribeToMyDraw(user.uid, (nextMatch) => {
      setMatch(nextMatch);
      setNotes(nextMatch?.notes ?? '');
      setLoading(false);
    });
    return unsub;
  }, [user]);

  const handleNotesBlur = async () => {
    if (!user || !match) return;
    if (notes === match.notes) return;
    await saveDrawNotes(user.uid, notes);
    setNotesSaved(true);
    setTimeout(() => setNotesSaved(false), 2000);
  };

  if (loading) {
    return (
      <main className="flex-1 w-full max-w-2xl mx-auto px-4 sm:px-page-margin py-section flex items-center justify-center">
        <p className="font-body text-body-lg text-light-on-surface-variant">
          Loading your Secret Santa card...
        </p>
      </main>
    );
  }

  if (!match) {
    return (
      <main className="flex-1 w-full max-w-2xl mx-auto px-4 sm:px-page-margin py-section flex flex-col items-center justify-center gap-gutter-lg text-center">
        <div className="bg-light-surface-container border border-light-outline rounded-xl p-gutter-xl shadow-[0_10px_24px_-4px_rgba(31,41,55,0.08)] flex flex-col items-center gap-gutter-md w-full">
          <span className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-light-tertiary-container border border-light-outline text-light-on-tertiary-container">
            <span className="material-symbols-outlined text-[28px]" aria-hidden="true">
              ac_unit
            </span>
          </span>
          <h1 className="font-headline text-headline-md text-light-on-surface">
            No match drawn yet
          </h1>
          <p className="font-body text-body-lg text-light-on-surface-variant max-w-md">
            Head over to the Draw Pool to pick a teammate or draw a random Secret Santa name.
          </p>
          <button
            type="button"
            onClick={() => navigate('/draw-pool')}
            className="inline-flex items-center justify-center gap-gutter-sm bg-light-primary text-light-on-primary px-gutter-xl py-3 rounded-md shadow-sm hover:opacity-95 transition-opacity"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              casino
            </span>
            <span className="font-label text-label-lg">Go to Team Draw Pool</span>
          </button>
        </div>
      </main>
    );
  }

  const firstName = match.targetName.split(' ')[0] || 'your match';
  const shortLabel = (() => {
    const parts = match.targetName.trim().split(/\s+/);
    if (parts.length < 2) return match.targetName.toUpperCase();
    return `${parts[0].toUpperCase()} ${parts[parts.length - 1][0].toUpperCase()}.`;
  })();

  return (
    <main className="flex-1 w-full max-w-2xl mx-auto px-4 sm:px-page-margin py-section flex flex-col items-center justify-center gap-gutter-xl">
      {/* Centerpiece: Large Tactile 3D Flip-Card UI */}
      <section aria-label="Secret Santa match reveal" className="w-full flip-scene">
        <div
          className={`flip-card relative grid w-full min-h-[380px] ${
            isFlipped ? 'is-flipped' : ''
          }`}
        >
          {/* Front Face: Match Reveal */}
          <article
            aria-hidden={isFlipped}
            className="[grid-area:1/1] flip-face w-full min-h-[380px] bg-light-surface-container border border-light-outline rounded-xl p-gutter-xl shadow-[0_10px_24px_-4px_rgba(31,41,55,0.08)] flex flex-col items-center justify-between text-center gap-gutter-lg"
          >
            <div className="w-full flex items-center justify-between">
              <span
                role="status"
                className="inline-flex items-center gap-gutter-xs px-gutter-md py-1 rounded-full bg-light-secondary-container text-light-on-secondary-container"
              >
                <span className="w-2 h-2 rounded-full bg-pine-green" aria-hidden="true" />
                <span className="font-label text-label-sm">Match Locked</span>
              </span>
              <span
                className="material-symbols-outlined text-light-secondary text-[22px]"
                aria-hidden="true"
              >
                ac_unit
              </span>
            </div>

            <div className="flex flex-col items-center gap-gutter-md py-gutter-sm">
              <p className="font-body text-body-lg text-light-on-surface-variant">
                You are Secret Santa for...
              </p>

              <div className="relative inline-flex items-center justify-center w-20 h-20 rounded-full bg-light-primary-container border border-light-outline text-light-on-primary-container">
                <span className="font-headline text-headline-md">{match.targetInitials}</span>
                <span className="absolute -bottom-1 -right-1 inline-flex items-center justify-center w-7 h-7 rounded-full bg-light-tertiary-container border border-light-outline text-light-on-tertiary-container">
                  <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                    redeem
                  </span>
                </span>
              </div>

              <h1 className="font-display text-display-lg-mobile sm:text-display-lg text-light-on-surface text-balance">
                {match.targetName}
              </h1>
            </div>

            <button
              type="button"
              tabIndex={isFlipped ? -1 : 0}
              onClick={() => setIsFlipped(true)}
              className="inline-flex items-center justify-center gap-gutter-sm bg-light-primary text-light-on-primary px-gutter-xl py-3.5 rounded-md shadow-sm hover:opacity-95 hover:-translate-y-0.5 active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 focus-visible:ring-offset-light-surface-container transition-transform duration-state-change ease-state-change"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                flip
              </span>
              <span className="font-label text-label-lg">Flip for Gift Clue</span>
            </button>
          </article>

          {/* Back Face: Butter-Yellow AI Gift Clue */}
          <article
            aria-hidden={!isFlipped}
            className="[grid-area:1/1] flip-face flip-face-back w-full min-h-[380px] bg-light-tertiary-container border border-light-outline rounded-xl p-gutter-xl shadow-[0_10px_24px_-4px_rgba(31,41,55,0.08)] flex flex-col items-center justify-between text-center gap-gutter-lg"
          >
            <div className="w-full flex items-center justify-between">
              <span
                role="status"
                className="inline-flex items-center gap-gutter-xs px-gutter-md py-1 rounded-full bg-light-surface-container text-light-on-surface border border-light-outline"
              >
                <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                  auto_awesome
                </span>
                <span className="font-label text-label-sm">AI Gift Clue</span>
              </span>
              <span className="font-mono text-mono-md text-light-on-tertiary-container">
                FOR {shortLabel}
              </span>
            </div>

            <div className="max-w-lg py-gutter-md">
              <p className="font-headline text-headline-md text-light-on-tertiary-container text-pretty">
                {match.targetClue}
              </p>
            </div>

            <button
              type="button"
              tabIndex={isFlipped ? 0 : -1}
              onClick={() => setIsFlipped(false)}
              className="inline-flex items-center justify-center gap-gutter-sm bg-light-surface-container text-light-on-surface border border-light-outline px-gutter-xl py-3 rounded-md shadow-sm hover:bg-light-surface hover:-translate-y-0.5 active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-transform duration-state-change ease-state-change"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                flip
              </span>
              <span className="font-label text-label-lg">Flip to Match</span>
            </button>
          </article>
        </div>
      </section>

      {/* Below the card: My Guess / Notes scratchpad & Back to Team Pool */}
      <section className="w-full bg-light-surface-container border border-light-outline rounded-xl p-gutter-lg shadow-[0_4px_16px_-2px_rgba(31,41,55,0.05)] flex flex-col gap-gutter-md">
        <label className="flex flex-col gap-gutter-xs w-full">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-lg text-light-on-surface">
              My Guess / Notes
            </span>
            {notesSaved && (
              <span className="font-label text-label-sm text-light-secondary">Saved</span>
            )}
          </div>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            onBlur={() => void handleNotesBlur()}
            placeholder={`Jot down what you think ${firstName}'s gift might be...`}
            aria-describedby="notes-hint"
            className="w-full bg-light-surface text-light-on-surface placeholder:text-light-on-surface-variant border border-light-outline rounded-md px-gutter-md py-3 text-body-md focus:border-light-primary focus:ring-2 focus:ring-light-primary-container focus:outline-none transition-colors duration-state-change ease-state-change"
          />
          <span
            id="notes-hint"
            className="font-label text-label-sm text-light-on-surface-variant"
          >
            Private to you—only visible while planning your gift.
          </span>
        </label>

        <div className="flex items-center justify-between pt-gutter-xs">
          <button
            type="button"
            onClick={() => navigate('/draw-pool')}
            className="inline-flex items-center justify-center gap-gutter-sm bg-light-surface-container text-light-on-surface border border-light-outline px-gutter-lg py-2.5 rounded-md shadow-sm hover:bg-light-surface hover:-translate-y-0.5 active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-transform duration-state-change ease-state-change"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              arrow_back
            </span>
            <span className="font-label text-label-lg">Back to Team Pool</span>
          </button>
        </div>
      </section>
    </main>
  );
}
