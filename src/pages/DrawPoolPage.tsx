import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  drawRandomParticipant,
  isAdminUser,
  startExchangeDraw,
  subscribeToExchangeConfig,
  subscribeToMyDraw,
  subscribeToPool,
} from '../services/exchangeService';
import type { DrawMatch, ExchangeConfig, PoolParticipant } from '../types';

const CARD_BG_MAP: Record<NonNullable<PoolParticipant['colorVariant']>, string> = {
  secondary: 'bg-light-secondary-container',
  tertiary: 'bg-light-tertiary-container',
  primary: 'bg-light-primary-container',
};

export function DrawPoolPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [participants, setParticipants] = useState<PoolParticipant[]>([]);
  const [exchangeConfig, setExchangeConfig] = useState<ExchangeConfig>({
    drawStarted: false,
  });
  const [myDraw, setMyDraw] = useState<DrawMatch | null>(null);
  const [drawing, setDrawing] = useState(false);
  const [startingDraw, setStartingDraw] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const unsubPool = subscribeToPool(setParticipants);
    const unsubConfig = subscribeToExchangeConfig(setExchangeConfig);
    return () => {
      unsubPool();
      unsubConfig();
    };
  }, []);

  useEffect(() => {
    if (!user) return;
    const unsubDraw = subscribeToMyDraw(user.uid, setMyDraw);
    return unsubDraw;
  }, [user]);

  const poolMembers = useMemo(
    () => participants.filter((p) => p.role !== 'admin'),
    [participants]
  );

  const isAdmin = isAdminUser(user, exchangeConfig);
  const drawStarted = exchangeConfig.drawStarted;

  const remainingCount = useMemo(
    () => poolMembers.filter((p) => !p.isTaken).length,
    [poolMembers]
  );

  const giftedCount = useMemo(
    () => poolMembers.filter((p) => p.hasGift).length,
    [poolMembers]
  );

  const availableForMeCount = useMemo(
    () => poolMembers.filter((p) => !p.isTaken && p.uid !== user?.uid).length,
    [poolMembers, user?.uid]
  );

  const handleRandomDraw = async () => {
    if (!user || drawing || isAdmin || !drawStarted) return;
    setError(null);
    setDrawing(true);
    try {
      await drawRandomParticipant(user.uid, poolMembers);
      navigate('/reveal');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete the draw.');
    } finally {
      setDrawing(false);
    }
  };

  const handleStartDraw = async () => {
    if (!user || !isAdmin || startingDraw || drawStarted) return;
    setError(null);
    setStartingDraw(true);
    try {
      await startExchangeDraw(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start the draw.');
    } finally {
      setStartingDraw(false);
    }
  };

  return (
    <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-page-margin py-section flex flex-col gap-gutter-xl">
      {/* Header Section */}
      <section className="flex flex-wrap items-end justify-between gap-gutter-lg">
        <div className="flex flex-col gap-gutter-sm">
          <div className="flex flex-wrap items-center gap-gutter-md">
            <h1 className="font-headline text-headline-lg text-light-on-surface text-balance">
              Secret Santa Draw Pool
            </h1>
            <span
              role="status"
              className="inline-flex items-center gap-gutter-xs px-gutter-md py-1.5 rounded-full bg-light-secondary-container text-light-on-secondary-container"
            >
              <span className="w-2 h-2 rounded-full bg-pine-green" aria-hidden="true" />
              <span className="font-label text-label-sm tabular-nums">
                {remainingCount} of {poolMembers.length} names remaining
              </span>
            </span>
          </div>
          <p className="font-body text-body-lg text-light-on-surface-variant text-pretty max-w-prose">
            {isAdmin
              ? 'Manage when the exchange opens so all teammates can finish signing up before drawing begins.'
              : drawStarted
                ? 'All draws are completely random—click Draw a Random Name to let fate pick your Secret Santa match.'
                : 'Waiting for the Admin to start the draw once everyone has signed up.'}
          </p>
        </div>

        {!isAdmin && (
          <div className="flex flex-wrap items-center gap-gutter-sm">
            {myDraw && (
              <button
                type="button"
                onClick={() => navigate('/reveal')}
                className="inline-flex items-center justify-center gap-gutter-sm bg-light-secondary text-light-on-secondary px-gutter-lg py-3.5 rounded-md shadow-sm hover:opacity-95 hover:-translate-y-0.5 active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-secondary focus-visible:ring-offset-2 focus-visible:ring-offset-light-surface transition-transform duration-state-change ease-state-change"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  redeem
                </span>
                <span className="font-label text-label-lg">
                  View My Match ({myDraw.targetName})
                </span>
              </button>
            )}

            <button
              type="button"
              disabled={
                !drawStarted || Boolean(myDraw) || drawing || availableForMeCount === 0
              }
              onClick={() => void handleRandomDraw()}
              className="inline-flex items-center justify-center gap-gutter-sm bg-light-primary text-light-on-primary px-gutter-xl py-3.5 rounded-md shadow-sm hover:opacity-95 hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 focus-visible:ring-offset-light-surface transition-transform duration-state-change ease-state-change"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                {drawStarted ? 'casino' : 'lock'}
              </span>
              <span className="font-label text-label-lg">
                {!drawStarted
                  ? 'Waiting for Admin to Start'
                  : myDraw
                    ? 'Match Already Drawn'
                    : drawing
                      ? 'Drawing...'
                      : 'Draw a Random Name'}
              </span>
            </button>
          </div>
        )}
      </section>

      {/* Admin Start Draw Control Panel */}
      {isAdmin && (
        <section
          aria-label="Admin draw controls"
          className="bg-light-surface-container border border-light-outline rounded-xl p-gutter-xl shadow-[0_4px_16px_-2px_rgba(31,41,55,0.05)] flex flex-wrap items-center justify-between gap-gutter-lg"
        >
          <div className="flex items-start gap-gutter-md">
            <span
              className={`inline-flex items-center justify-center w-11 h-11 rounded-full shrink-0 ${
                drawStarted
                  ? 'bg-light-secondary-container text-light-on-secondary-container'
                  : 'bg-light-tertiary-container text-light-on-tertiary-container'
              }`}
            >
              <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                {drawStarted ? 'check_circle' : 'admin_panel_settings'}
              </span>
            </span>
            <div className="flex flex-col gap-gutter-xs">
              <div className="flex flex-wrap items-center gap-gutter-sm">
                <h2 className="font-title text-title-lg text-light-on-surface">
                  {drawStarted ? 'Draw is Active' : 'Admin Controls · Draw Locked'}
                </h2>
                <span
                  className={`inline-flex items-center px-gutter-sm py-0.5 rounded-full font-label text-label-sm ${
                    drawStarted
                      ? 'bg-light-secondary-container text-light-on-secondary-container'
                      : 'bg-light-tertiary-container text-light-on-tertiary-container'
                  }`}
                >
                  {drawStarted ? 'Live' : 'Waiting to Start'}
                </span>
              </div>
              <p className="font-body text-body-md text-light-on-surface-variant">
                {poolMembers.length} participant{poolMembers.length === 1 ? '' : 's'} signed up ·{' '}
                {giftedCount} {giftedCount === 1 ? 'has' : 'have'} saved a gift clue.
              </p>
              {!drawStarted && poolMembers.length < 2 && (
                <p className="font-label text-label-sm text-light-primary">
                  At least 2 non-admin participants must sign up before you can start the draw.
                </p>
              )}
              {!drawStarted && poolMembers.length >= 2 && giftedCount < poolMembers.length && (
                <p className="font-label text-label-sm text-light-tertiary">
                  Heads up: {poolMembers.length - giftedCount} participant(s) haven&apos;t added a
                  gift yet.
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            disabled={drawStarted || startingDraw || poolMembers.length < 2}
            onClick={() => void handleStartDraw()}
            className="inline-flex items-center justify-center gap-gutter-sm bg-light-primary text-light-on-primary px-gutter-xl py-3.5 rounded-md shadow-sm hover:opacity-95 hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 focus-visible:ring-offset-light-surface-container transition-transform duration-state-change ease-state-change"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              {drawStarted ? 'done_all' : 'play_arrow'}
            </span>
            <span className="font-label text-label-lg">
              {drawStarted
                ? 'Draw Started'
                : startingDraw
                  ? 'Starting...'
                  : 'Start Draw'}
            </span>
          </button>
        </section>
      )}

      {/* Participant Waiting Banner when Draw Hasn't Started */}
      {!isAdmin && !drawStarted && (
        <section
          role="status"
          className="rounded-xl bg-light-tertiary-container/70 text-light-on-tertiary-container border border-light-outline p-gutter-lg flex items-start gap-gutter-md"
        >
          <span className="material-symbols-outlined text-[22px] shrink-0 mt-0.5" aria-hidden="true">
            hourglass_top
          </span>
          <div>
            <p className="font-title text-title-md">Waiting for Admin to start the draw</p>
            <p className="font-body text-body-md">
              Drawing is paused until all teammates have signed up and Admin clicks{' '}
              <strong>Start Draw</strong>. Make sure your own gift and clue are saved under{' '}
              <strong>My Gift</strong>!
            </p>
          </div>
        </section>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-md bg-light-primary-container text-light-on-primary-container border border-light-outline px-gutter-md py-3 text-body-md"
        >
          {error}
        </div>
      )}

      {/* 4-Column Responsive Grid of Team Member Name Cards (Read-only Status) */}
      <section aria-label="Team draw pool">
        {poolMembers.length === 0 ? (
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
            {poolMembers.map((member) => {
              const isSelf = member.uid === user?.uid;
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
                    <div className="flex items-center justify-between gap-2 w-full">
                      <span className="font-title text-title-md text-light-on-surface line-through">
                        {member.displayName}
                      </span>
                      {isSelf && (
                        <span className="font-label text-label-sm text-light-on-surface-variant">
                          (You)
                        </span>
                      )}
                    </div>
                  </div>
                );
              }

              return (
                <div
                  key={member.uid}
                  className={`h-full text-left ${bgClass} border border-light-outline rounded-xl p-gutter-lg shadow-[0_4px_16px_-2px_rgba(31,41,55,0.05)] flex flex-col justify-between gap-gutter-md`}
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
                </div>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}
