import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ConfettiBurst } from '../components/ConfettiBurst';
import { useAuth } from '../context/AuthContext';
import { isManualGuessCorrect } from '../lib/clueGenerator';
import {
  ensureDrawQuizOptions,
  saveDrawNotes,
  submitDrawGuess,
  subscribeToMyDraw,
} from '../services/exchangeService';
import type { DrawMatch } from '../types';

const OPTION_LETTERS = ['A', 'B', 'C'] as const;

export function RevealCardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const fetchedQuizTargetRef = useRef<string | null>(null);

  const [match, setMatch] = useState<DrawMatch | null>(null);
  const [loading, setLoading] = useState(true);
  const [isFlipped, setIsFlipped] = useState(false);
  const [quizOptions, setQuizOptions] = useState<string[]>([]);
  const [correctOption, setCorrectOption] = useState<string | undefined>(undefined);
  const [loadingOptions, setLoadingOptions] = useState(false);
  const [optionsFailed, setOptionsFailed] = useState(false);
  const [manualGuess, setManualGuess] = useState('');
  const [guessValidationError, setGuessValidationError] = useState<string | null>(null);
  const [submittingGuess, setSubmittingGuess] = useState(false);
  const [showConfetti, setShowConfetti] = useState(false);
  const [notes, setNotes] = useState('');
  const [notesSaved, setNotesSaved] = useState(false);

  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!user) return;
    const unsub = subscribeToMyDraw(user.uid, (nextMatch) => {
      setMatch(nextMatch);
      setNotes(nextMatch?.notes ?? '');
      if (nextMatch?.quizOptions && nextMatch.quizOptions.length === 3) {
        setQuizOptions(nextMatch.quizOptions);
        setCorrectOption(nextMatch.correctOption);
        setOptionsFailed(false);
        setLoadingOptions(false);
      }
      setLoading(false);
    });
    return unsub;
  }, [user]);

  const targetUid = match?.targetUid ?? null;
  const hasSavedOptions = Boolean(
    match?.quizOptions && match.quizOptions.length === 3 && match.correctOption
  );

  useEffect(() => {
    if (!user || !match || !targetUid || hasSavedOptions) {
      return;
    }
    if (fetchedQuizTargetRef.current === targetUid) {
      return;
    }

    fetchedQuizTargetRef.current = targetUid;
    setLoadingOptions(true);
    setOptionsFailed(false);

    ensureDrawQuizOptions(user.uid, match)
      .then((res) => {
        if (!isMountedRef.current || fetchedQuizTargetRef.current !== targetUid) return;
        if (res.failed || res.options.length !== 3) {
          setOptionsFailed(true);
          setQuizOptions([]);
        } else {
          setQuizOptions(res.options);
          setCorrectOption(res.correctOption);
          setOptionsFailed(false);
        }
      })
      .catch(() => {
        if (isMountedRef.current && fetchedQuizTargetRef.current === targetUid) {
          setOptionsFailed(true);
        }
      })
      .finally(() => {
        if (isMountedRef.current && fetchedQuizTargetRef.current === targetUid) {
          setLoadingOptions(false);
        }
      });
  }, [user, targetUid, hasSavedOptions, match]);

  const handleSelectOption = async (option: string) => {
    if (!user || !match || match.selectedOption || submittingGuess) return;
    setGuessValidationError(null);
    setSubmittingGuess(true);
    const isCorrect = Boolean(correctOption && option === correctOption);
    try {
      await submitDrawGuess(user.uid, option, isCorrect);
      if (isCorrect) {
        setShowConfetti(true);
      }
    } finally {
      setSubmittingGuess(false);
    }
  };

  const handleValidateManualGuess = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !match || match.selectedOption || submittingGuess) return;

    const trimmed = manualGuess.trim();
    if (!trimmed) {
      setGuessValidationError('Please enter your guess before validating.');
      return;
    }

    setGuessValidationError(null);
    setSubmittingGuess(true);
    const isCorrect = isManualGuessCorrect(
      trimmed,
      match.targetGiftName,
      correctOption || match.correctOption
    );
    try {
      await submitDrawGuess(user.uid, trimmed, isCorrect);
      if (isCorrect) {
        setShowConfetti(true);
      }
    } finally {
      setSubmittingGuess(false);
    }
  };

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
            Head over to the Draw Pool and click Draw a Random Name to reveal your Secret Santa
            match.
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

  const selectedOption = match.selectedOption;
  const hasGuessed = Boolean(selectedOption);
  const actualCorrectOption = correctOption || match.correctOption;
  const actualGift = match.targetGiftName || actualCorrectOption || 'Mystery Holiday Gift';
  const isCorrectGuess = hasGuessed
    ? typeof match.isGuessCorrect === 'boolean'
      ? match.isGuessCorrect
      : selectedOption === actualCorrectOption
    : false;
  const guessedManually =
    hasGuessed && selectedOption && !quizOptions.includes(selectedOption);
  const rawGiftLink =
    match.targetGiftInput && /^https?:\/\//i.test(match.targetGiftInput)
      ? match.targetGiftInput
      : null;

  return (
    <main className="flex-1 w-full max-w-2xl mx-auto px-4 sm:px-page-margin py-section flex flex-col items-center justify-center gap-gutter-xl">
      <ConfettiBurst active={showConfetti} />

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

      {/* 3-Option Clue Guessing Game, Manual Guess Box & Gift Reveal */}
      <section
        aria-label="Guess the gift"
        className="w-full bg-light-surface-container border border-light-outline rounded-xl p-gutter-xl shadow-[0_4px_16px_-2px_rgba(31,41,55,0.05)] flex flex-col gap-gutter-lg"
      >
        <header className="flex items-start justify-between gap-gutter-md">
          <div>
            <h2 className="font-title text-title-lg text-light-on-surface">
              Decode {firstName}&apos;s Gift Clue
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              {hasGuessed
                ? 'Here is the reveal for your Secret Santa match.'
                : 'Pick one of the 3 generic options or type your own guess below to reveal the gift!'}
            </p>
          </div>
          {!optionsFailed && (
            <span className="inline-flex items-center gap-gutter-xs px-gutter-md py-1 rounded-full bg-light-tertiary-container text-light-on-tertiary-container border border-light-outline shrink-0">
              <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                auto_awesome
              </span>
              <span className="font-label text-label-sm">3 Choices</span>
            </span>
          )}
        </header>

        {/* Clue reminder when card is on front face */}
        {!isFlipped && (
          <div className="bg-light-tertiary-container/60 border border-light-outline rounded-lg px-gutter-md py-3">
            <p className="font-body text-body-md text-light-on-tertiary-container italic">
              {match.targetClue}
            </p>
          </div>
        )}

        {/* Options Loading / Failure Notice / 3 Generic Option Buttons */}
        {loadingOptions && quizOptions.length === 0 ? (
          <div className="flex flex-col gap-gutter-sm">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="h-14 rounded-lg bg-light-surface border border-light-outline animate-pulse"
              />
            ))}
          </div>
        ) : optionsFailed && !hasGuessed ? (
          <div
            role="note"
            className="rounded-lg bg-light-surface border border-light-outline px-gutter-md py-3 text-body-md text-light-on-surface-variant flex items-start gap-gutter-sm"
          >
            <span
              className="material-symbols-outlined text-[18px] text-light-tertiary shrink-0 mt-0.5"
              aria-hidden="true"
            >
              info
            </span>
            <span>
              We couldn&apos;t load the quick-pick options right now—no problem! Type your guess
              below and click <strong>Validate Guess</strong> to reveal the gift.
            </span>
          </div>
        ) : quizOptions.length > 0 ? (
          <div className="flex flex-col gap-gutter-sm">
            {quizOptions.map((option, idx) => {
              const isSelected = selectedOption === option;
              const isRightOption = option === actualCorrectOption;

              let styleClasses =
                'bg-light-surface text-light-on-surface border-light-outline hover:bg-light-tertiary-container/40 hover:-translate-y-0.5';
              if (hasGuessed) {
                if (isRightOption) {
                  styleClasses =
                    'bg-light-secondary-container text-light-on-secondary-container border-light-secondary ring-2 ring-light-secondary';
                } else if (isSelected) {
                  styleClasses =
                    'bg-light-primary-container text-light-on-primary-container border-light-primary';
                } else {
                  styleClasses =
                    'bg-light-surface text-light-on-surface-variant border-light-outline opacity-60';
                }
              }

              return (
                <button
                  key={option}
                  type="button"
                  disabled={hasGuessed || submittingGuess}
                  onClick={() => void handleSelectOption(option)}
                  className={`w-full text-left border rounded-lg px-gutter-md py-3.5 flex items-center justify-between gap-gutter-md transition-all duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary disabled:cursor-default disabled:hover:translate-y-0 ${styleClasses}`}
                >
                  <div className="flex items-center gap-gutter-md">
                    <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-light-surface-container border border-light-outline font-mono text-mono-md text-light-on-surface shrink-0">
                      {OPTION_LETTERS[idx] || idx + 1}
                    </span>
                    <span className="font-title text-title-md">{option}</span>
                  </div>

                  {hasGuessed && isRightOption && (
                    <span
                      className="material-symbols-outlined text-[20px] text-light-secondary shrink-0"
                      aria-label="Correct option"
                    >
                      check_circle
                    </span>
                  )}
                  {hasGuessed && isSelected && !isRightOption && (
                    <span
                      className="material-symbols-outlined text-[20px] text-light-primary shrink-0"
                      aria-label="Your guess"
                    >
                      cancel
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ) : null}

        {/* Empty Manual Guess Text Box + Validate Button */}
        {!hasGuessed && (
          <form
            onSubmit={(e) => void handleValidateManualGuess(e)}
            className="flex flex-col gap-gutter-sm pt-gutter-xs border-t border-light-outline"
          >
            <label htmlFor="manual-guess-input" className="font-label text-label-lg text-light-on-surface">
              {quizOptions.length > 0 ? 'Or write your own guess' : 'Your guess'}
            </label>
            <div className="flex flex-col sm:flex-row gap-gutter-sm">
              <input
                id="manual-guess-input"
                type="text"
                value={manualGuess}
                onChange={(e) => {
                  setManualGuess(e.target.value);
                  if (guessValidationError) setGuessValidationError(null);
                }}
                placeholder="Type what you think the gift is..."
                className="flex-1 bg-light-surface text-light-on-surface placeholder:text-light-on-surface-variant border border-light-outline rounded-md px-gutter-md py-2.5 text-body-md focus:border-light-primary focus:ring-2 focus:ring-light-primary-container focus:outline-none transition-colors duration-state-change ease-state-change"
              />
              <button
                type="submit"
                disabled={submittingGuess}
                className="inline-flex items-center justify-center gap-gutter-xs bg-light-primary text-light-on-primary px-gutter-lg py-2.5 rounded-md shadow-sm hover:opacity-95 disabled:opacity-60 font-label text-label-lg shrink-0"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  check
                </span>
                <span>{submittingGuess ? 'Checking...' : 'Validate Guess'}</span>
              </button>
            </div>
            {guessValidationError && (
              <p role="alert" className="font-label text-label-sm text-light-primary">
                {guessValidationError}
              </p>
            )}
          </form>
        )}

        {/* Result Banner & Gift Reveal */}
        {hasGuessed && (
          <div className="flex flex-col gap-gutter-md pt-gutter-xs">
            {guessedManually && (
              <p className="font-label text-label-sm text-light-on-surface-variant">
                Your guess:{' '}
                <strong className="text-light-on-surface">{selectedOption}</strong>
              </p>
            )}

            {isCorrectGuess ? (
              <div
                role="status"
                className="rounded-lg bg-light-secondary-container text-light-on-secondary-container border border-light-outline p-gutter-md flex items-start gap-gutter-md"
              >
                <span
                  className="material-symbols-outlined text-[22px] text-light-secondary shrink-0 mt-0.5"
                  aria-hidden="true"
                >
                  celebration
                </span>
                <div>
                  <p className="font-title text-title-md">Spot on! You nailed it!</p>
                  <p className="font-body text-body-md">
                    Brilliant detective work—you decoded {firstName}&apos;s riddle and guessed the
                    gift!
                  </p>
                </div>
              </div>
            ) : (
              <div
                role="status"
                className="rounded-lg bg-light-tertiary-container text-light-on-tertiary-container border border-light-outline p-gutter-md flex items-start gap-gutter-md"
              >
                <span
                  className="material-symbols-outlined text-[22px] text-light-tertiary shrink-0 mt-0.5"
                  aria-hidden="true"
                >
                  sentiment_satisfied
                </span>
                <div>
                  <p className="font-title text-title-md">
                    Great guess! That riddle was a tricky one.
                  </p>
                  <p className="font-body text-body-md">
                    Even the sharpest elves get stumped by festive clues—no worries, the secret gift
                    is still revealed for you below!
                  </p>
                </div>
              </div>
            )}

            <div className="rounded-xl bg-light-surface border border-light-outline p-gutter-lg flex flex-wrap items-center justify-between gap-gutter-md">
              <div className="flex items-center gap-gutter-md">
                <span className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-light-primary-container text-light-on-primary-container shrink-0">
                  <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                    redeem
                  </span>
                </span>
                <div>
                  <p className="font-label text-label-sm text-light-on-surface-variant">
                    {firstName}&apos;s Revealed Gift
                  </p>
                  <p className="font-title text-title-lg text-light-on-surface">{actualGift}</p>
                </div>
              </div>

              {rawGiftLink && (
                <a
                  href={rawGiftLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-gutter-md py-2 rounded-md bg-light-surface-container border border-light-outline font-label text-label-lg text-light-primary hover:bg-light-primary-container/30 transition-colors"
                >
                  <span>View Link</span>
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    open_in_new
                  </span>
                </a>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Below the card: My Notes scratchpad & Back to Team Pool */}
      <section className="w-full bg-light-surface-container border border-light-outline rounded-xl p-gutter-lg shadow-[0_4px_16px_-2px_rgba(31,41,55,0.05)] flex flex-col gap-gutter-md">
        <label className="flex flex-col gap-gutter-xs w-full">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-lg text-light-on-surface">
              My Notes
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
            placeholder={`Jot down gift ideas or reminders for ${firstName}...`}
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
