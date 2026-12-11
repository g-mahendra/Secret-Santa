import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  drawParticipant,
  subscribeToMyDraw,
  subscribeToPool,
} from '../services/exchangeService';
import type { DrawMatch, PoolParticipant } from '../types';

const CARD_BG_MAP: Record<NonNullable<PoolParticipant['colorVariant']>, string> = {
  secondary: 'bg-light-secondary-container',
  tertiary: 'bg-light-tertiary-container',
  primary: 'bg-light-primary-container',
};

export function DrawPoolPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [participants, setParticipants] = useState<PoolParticipant[]>([]);
  const [myDraw, setMyDraw] = useState<DrawMatch | null>(null);
  const [selectedUid, setSelectedUid] = useState<string | null>(null);
  const [drawing, setDrawing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const unsubPool = subscribeToPool(setParticipants);
    return unsubPool;
  }, []);

  useEffect(() => {
    if (!user) return;
    const unsubDraw = subscribeToMyDraw(user.uid, setMyDraw);
    return unsubDraw;
  }, [user]);

  const remainingCount = useMemo(
    () => participants.filter((p) => !p.isTaken).length,
    [participants]
  );

  const selectedParticipant = useMemo(
    () => participants.find((p) => p.uid === selectedUid && !p.isTaken) || null,
    [participants, selectedUid]
  );

  const handleConfirmDraw = async (targetUid?: string) => {
    if (!user || drawing) return;
    setError(null);
    setDrawing(true);
    try {
      await drawParticipant(user.uid, targetUid, participants);
      navigate('/reveal');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete the draw.');
    } finally {
      setDrawing(false);
    }
  };

  return (
    <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-page-margin py-section flex flex-col gap-gutter-xl">
      {/* Header Section */}
      <section className="flex flex-wrap items-end justify-between gap-gutter-lg">
        <div className="flex flex-col gap-gutter-sm">
          <div className="flex flex-wrap items-center gap-gutter-md">
            <h1 className="font-headline text-headline-lg text-light-on-surface text-balance">
              Pick your Secret Santa match
            </h1>
            <span
              role="status"
              className="inline-flex items-center gap-gutter-xs px-gutter-md py-1.5 rounded-full bg-light-secondary-container text-light-on-secondary-container"
            >
              <span className="w-2 h-2 rounded-full bg-pine-green" aria-hidden="true" />
              <span className="font-label text-label-sm tabular-nums">
                {remainingCount} of {participants.length} names remaining
              </span>
            </span>
          </div>
          <p className="font-body text-body-lg text-light-on-surface-variant text-pretty max-w-prose">
            Click any available teammate card to draw their name, or let fate decide with a random
            pick.
          </p>
        </div>

        {myDraw ? (
          <button
            type="button"
            onClick={() => navigate('/reveal')}
            className="inline-flex items-center justify-center gap-gutter-sm bg-light-primary text-light-on-primary px-gutter-xl py-3.5 rounded-md shadow-sm hover:opacity-95 hover:-translate-y-0.5 active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 focus-visible:ring-offset-light-surface transition-transform duration-state-change ease-state-change"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              redeem
            </span>
            <span className="font-label text-label-lg">View My Match ({myDraw.targetName})</span>
          </button>
        ) : (
          <button
            type="button"
            disabled={drawing || remainingCount === 0}
            onClick={() => handleConfirmDraw()}
            className="inline-flex items-center justify-center gap-gutter-sm bg-light-primary text-light-on-primary px-gutter-xl py-3.5 rounded-md shadow-sm hover:opacity-95 hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 focus-visible:ring-offset-light-surface transition-transform duration-state-change ease-state-change"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              casino
            </span>
            <span className="font-label text-label-lg">
              {drawing ? 'Drawing...' : 'Draw a Random Name'}
            </span>
          </button>
        )}
      </section>

      {error && (
        <div
          role="alert"
          className="rounded-md bg-light-primary-container text-light-on-primary-container border border-light-outline px-gutter-md py-3 text-body-md"
        >
          {error}
        </div>
      )}

      {/* Selected Card Confirmation Bar */}
      {selectedParticipant && !myDraw && (
        <section className="bg-light-surface-container border border-light-outline rounded-xl p-gutter-lg shadow-[0_4px_16px_-2px_rgba(31,41,55,0.05)] flex flex-wrap items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-md">
            <span className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-primary-container text-light-on-primary-container font-label text-label-lg">
              {selectedParticipant.initials}
            </span>
            <div>
              <p className="font-title text-title-md text-light-on-surface">
                Draw {selectedParticipant.displayName}?
              </p>
              <p className="font-body text-body-md text-light-on-surface-variant">
                Once confirmed, this match locks for the exchange and reveals their AI gift clue.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-gutter-sm">
            <button
              type="button"
              onClick={() => setSelectedUid(null)}
              className="px-gutter-md py-2.5 rounded-md bg-light-surface text-light-on-surface border border-light-outline font-label text-label-lg hover:bg-light-surface-container"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={drawing}
              onClick={() => handleConfirmDraw(selectedParticipant.uid)}
              className="inline-flex items-center gap-gutter-xs px-gutter-lg py-2.5 rounded-md bg-light-primary text-light-on-primary font-label text-label-lg shadow-sm hover:opacity-95 disabled:opacity-60"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                lock
              </span>
              <span>{drawing ? 'Locking...' : 'Lock Match & Reveal'}</span>
            </button>
          </div>
        </section>
      )}

      {/* 4-Column Responsive Grid of Team Member Name Cards */}
      <section aria-label="Team draw pool">
        {participants.length === 0 ? (
          <div className="bg-light-surface-container border border-light-outline rounded-xl p-gutter-xl text-center">
            <p className="font-title text-title-md text-light-on-surface mb-1">
              The pool is waiting for teammates
            </p>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Invite your team to sign up and add their secret gifts to start drawing.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-lg items-stretch">
            {participants.map((member) => {
              const isSelf = member.uid === user?.uid;
              const isDisabled = member.isTaken || isSelf || Boolean(myDraw);
              const isSelected = selectedUid === member.uid;
              const bgClass = CARD_BG_MAP[member.colorVariant || 'secondary'];

              if (member.isTaken) {
                return (
                  <div
                    key={member.uid}
                    aria-disabled="true"
                    className="h-full bg-light-surface border border-light-outline rounded-xl p-gutter-lg opacity-75 flex flex-col justify-between gap-gutter-md"
                  >
                    <div className="w-full flex items-center justify-between">
                      <span className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface-container border border-light-outline text-light-on-surface">
                        <span className="font-label text-label-lg">{member.initials}</span>
                      </span>
                      <span className="inline-flex items-center px-gutter-sm py-0.5 rounded-full bg-light-surface-container border border-light-outline">
                        <span className="font-label text-label-sm text-light-on-surface">Taken</span>
                      </span>
                    </div>
                    <span className="font-title text-title-md text-light-on-surface line-through">
                      {member.displayName}
                    </span>
                  </div>
                );
              }

              return (
                <button
                  key={member.uid}
                  type="button"
                  disabled={isDisabled}
                  onClick={() => setSelectedUid(member.uid)}
                  className={`h-full text-left ${bgClass} border border-light-outline rounded-xl p-gutter-lg shadow-[0_4px_16px_-2px_rgba(31,41,55,0.05)] transition-all duration-state-change ease-state-change flex flex-col justify-between gap-gutter-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary ${
                    isSelected ? 'ring-2 ring-light-primary -translate-y-0.5' : ''
                  } ${
                    isDisabled
                      ? 'opacity-80 cursor-default'
                      : 'hover:-translate-y-0.5 hover:shadow-[0_10px_24px_-4px_rgba(31,41,55,0.08)]'
                  }`}
                >
                  <div className="w-full flex items-center justify-between">
                    <span className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface border border-light-outline text-light-on-surface">
                      <span className="font-label text-label-lg">{member.initials}</span>
                    </span>
                    <span
                      className="w-2.5 h-2.5 rounded-full bg-pine-green"
                      aria-label={isSelf ? 'You' : 'Available'}
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2 w-full">
                    <span className="font-title text-title-md text-light-on-surface">
                      {member.displayName}
                    </span>
                    {isSelf && (
                      <span className="font-label text-label-sm text-light-on-surface-variant">
                        (You)
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}
