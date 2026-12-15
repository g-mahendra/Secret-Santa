import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { extractProductDisplayName } from '../lib/clueGenerator';
import {
  ClueGenerationError,
  fetchMyPrivateGift,
  generateCrypticClue,
  MAX_CLUE_GENERATIONS,
  recordClueGenerationCount,
  saveMyGiftAndJoinPool,
} from '../services/exchangeService';

const DEFAULT_GIFT = 'Sony WH-1000XM5 Headphones';
const DEFAULT_CLUE =
  '“I silence the chaos of open-office chatter and hug your ears in velvet quiet. What am I?”';

export function MyGiftPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const clueInputRef = useRef<HTMLTextAreaElement>(null);

  const [giftInput, setGiftInput] = useState(DEFAULT_GIFT);
  const [resolvedProduct, setResolvedProduct] = useState<{
    input: string;
    name: string;
  } | null>(null);
  const [clue, setClue] = useState(DEFAULT_CLUE);
  const [generationsUsed, setGenerationsUsed] = useState(0);
  const [isLocked, setIsLocked] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    let active = true;
    fetchMyPrivateGift(user.uid)
      .then((existing) => {
        if (!active || !existing) return;
        if (existing.giftName) {
          setGiftInput(existing.giftName);
          if (existing.resolvedName) {
            setResolvedProduct({
              input: existing.giftName,
              name: existing.resolvedName,
            });
          }
        }
        if (existing.clue) setClue(existing.clue);
        if (typeof existing.generationsUsed === 'number') {
          setGenerationsUsed(existing.generationsUsed);
        }
        if (existing.isLocked) {
          setIsLocked(true);
        }
      })
      .catch(() => {
        // Ignore initial load error; keep defaults
      });
    return () => {
      active = false;
    };
  }, [user]);

  const trimmedInput = giftInput.trim();
  const trimmedClue = clue.trim();
  const generationsRemaining = Math.max(0, MAX_CLUE_GENERATIONS - generationsUsed);
  const isGenerationDisabled = generating || isLocked || generationsRemaining === 0;

  const hiddenGiftDisplay =
    resolvedProduct && resolvedProduct.input === trimmedInput
      ? resolvedProduct.name
      : extractProductDisplayName(trimmedInput);

  const handleGenerateClue = async () => {
    if (isLocked) return;
    if (generationsRemaining === 0) {
      setError(
        `You have reached the limit of ${MAX_CLUE_GENERATIONS} AI clue generations. You can still write or edit your clue manually in the box.`
      );
      clueInputRef.current?.focus();
      return;
    }
    if (!trimmedInput) {
      setError('Enter a product name or link first so AI can craft a clue.');
      return;
    }

    setError(null);
    setGenerating(true);
    try {
      const nextCount = generationsUsed + 1;
      const result = await generateCrypticClue(trimmedInput, nextCount);
      setClue(result.clue);
      setGenerationsUsed(nextCount);
      if (result.productName) {
        setResolvedProduct({ input: trimmedInput, name: result.productName });
      }
      if (user) {
        void recordClueGenerationCount(user.uid, nextCount).catch((err) => {
          console.warn('[MyGiftPage] Failed to persist generation count:', err);
        });
      }
    } catch (err) {
      console.error('[MyGiftPage] Clue generation failed:', err);
      if (clue === DEFAULT_CLUE && trimmedInput !== DEFAULT_GIFT) {
        setClue('');
      }
      const code = err instanceof ClueGenerationError ? err.code : undefined;
      if (code === 'unresolvable_link') {
        setError(
          "We couldn't read the product details from that link. Try typing the product name instead, or write your own clue directly in the clue box."
        );
      } else {
        setError(
          "We couldn't generate an AI clue right now. No worries—you can type or edit your own clue directly in the clue box!"
        );
      }
      clueInputRef.current?.focus();
    } finally {
      setGenerating(false);
    }
  };

  const handleOpenSaveConfirm = () => {
    if (isLocked) return;
    if (!trimmedInput) {
      setError('Please enter your gift name or link before joining the pool.');
      return;
    }
    if (!trimmedClue) {
      setError('Please generate or type a clue before saving to the pool.');
      clueInputRef.current?.focus();
      return;
    }
    setError(null);
    setShowConfirmModal(true);
  };

  const handleConfirmSave = async () => {
    if (!user || isLocked) return;
    setError(null);
    setSaving(true);
    try {
      const resolvedName =
        resolvedProduct && resolvedProduct.input === trimmedInput
          ? resolvedProduct.name
          : extractProductDisplayName(trimmedInput);
      await saveMyGiftAndJoinPool(user, trimmedInput, trimmedClue, resolvedName, generationsUsed);
      setIsLocked(true);
      setShowConfirmModal(false);
    } catch (err) {
      console.error('[MyGiftPage] Failed to save gift:', err);
      setError('Something went wrong while saving your gift. Please try again.');
      setShowConfirmModal(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-page-margin py-section">
      <div className="mb-gutter-xl">
        <h1 className="font-headline text-headline-lg text-light-on-surface text-balance mb-gutter-xs">
          Add your secret gift
        </h1>
        <p className="font-body text-body-lg text-light-on-surface-variant text-pretty max-w-prose">
          Share what you are bringing to the exchange, and let AI wrap it in a playful riddle for
          your Secret Card.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-gutter-lg rounded-md bg-light-primary-container text-light-on-primary-container border border-light-outline px-gutter-md py-3 text-body-md flex items-start gap-gutter-sm"
        >
          <span className="material-symbols-outlined text-[20px] shrink-0 mt-0.5" aria-hidden="true">
            info
          </span>
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">
        {/* Left Column: Gift Input Form */}
        <section aria-labelledby="gift-form-heading" className="lg:col-span-5">
          <article className="bg-light-surface-container border border-light-outline rounded-xl p-gutter-xl shadow-[0_4px_16px_-2px_rgba(31,41,55,0.05)] flex flex-col gap-gutter-lg">
            <header className="flex items-center justify-between gap-gutter-sm">
              <h2
                id="gift-form-heading"
                className="font-title text-title-lg text-light-on-surface"
              >
                Gift details
              </h2>
              <span
                role="status"
                className="inline-flex items-center gap-gutter-xs px-gutter-md py-1 rounded-full bg-light-secondary-container text-light-on-secondary-container"
              >
                <span className="w-2 h-2 rounded-full bg-pine-green" aria-hidden="true" />
                <span className="font-label text-label-sm">
                  {isLocked ? 'Locked in Pool' : 'Ready to wrap'}
                </span>
              </span>
            </header>

            <form
              className="flex flex-col gap-gutter-lg"
              onSubmit={(e) => {
                e.preventDefault();
                void handleGenerateClue();
              }}
            >
              <label className="flex flex-col gap-gutter-xs w-full">
                <span className="font-label text-label-lg text-light-on-surface">
                  Product name or link
                </span>
                <div className="relative flex items-center">
                  <span
                    aria-hidden="true"
                    className="material-symbols-outlined text-light-on-surface-variant text-[18px] absolute left-3 pointer-events-none"
                  >
                    link
                  </span>
                  <input
                    id="gift-input"
                    type="text"
                    value={giftInput}
                    disabled={isLocked}
                    onChange={(e) => setGiftInput(e.target.value)}
                    placeholder="Paste a product URL or type a gift name"
                    aria-describedby="gift-input-hint"
                    className="w-full bg-light-surface-container text-light-on-surface placeholder:text-light-on-surface-variant border border-light-outline rounded-md pl-10 pr-gutter-md py-3 text-body-md focus:border-light-primary focus:ring-2 focus:ring-light-primary-container focus:outline-none disabled:bg-light-surface disabled:text-light-on-surface-variant disabled:cursor-not-allowed transition-colors duration-state-change ease-state-change"
                  />
                </div>
                <span
                  id="gift-input-hint"
                  className="font-label text-label-sm text-light-on-surface-variant"
                >
                  {isLocked
                    ? 'Your gift is locked for this exchange. Only your clue is visible in the pool.'
                    : 'Only your AI clue is visible in the Draw Pool until the reveal.'}
                </span>
              </label>

              <div className="flex flex-col gap-gutter-sm">
                <button
                  type="submit"
                  disabled={isGenerationDisabled}
                  className="w-full inline-flex items-center justify-center gap-gutter-sm bg-light-tertiary-container text-light-on-tertiary-container border border-light-outline px-gutter-lg py-3 rounded-md hover:opacity-90 hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-50 disabled:hover:translate-y-0 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 focus-visible:ring-offset-light-surface-container transition-transform duration-state-change ease-state-change"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    auto_awesome
                  </span>
                  <span className="font-label text-label-lg">
                    {generating ? 'Crafting Clue...' : 'Generate Cryptic Clue'}
                  </span>
                </button>

                <div
                  role="note"
                  className="flex items-start gap-gutter-xs rounded-md bg-light-surface border border-light-outline px-gutter-md py-2 text-light-on-surface-variant"
                >
                  <span
                    className="material-symbols-outlined text-[16px] text-light-tertiary shrink-0 mt-0.5"
                    aria-hidden="true"
                  >
                    warning
                  </span>
                  <p className="font-label text-label-sm">
                    {isLocked
                      ? 'Gift saved — AI clue generation is locked for this exchange.'
                      : generationsRemaining > 0
                        ? `Limit of ${MAX_CLUE_GENERATIONS} AI clue generations per person (${generationsRemaining} of ${MAX_CLUE_GENERATIONS} remaining).`
                        : `You've used all ${MAX_CLUE_GENERATIONS} AI clue generations. You can still write or edit your clue manually.`}
                  </p>
                </div>
              </div>
            </form>
          </article>
        </section>

        {/* Right Column: Live Secret Card Preview */}
        <section aria-labelledby="preview-heading" className="lg:col-span-7">
          <article className="bg-light-surface-container border border-light-outline rounded-xl p-gutter-xl shadow-[0_4px_16px_-2px_rgba(31,41,55,0.05)] flex flex-col gap-gutter-lg">
            <header className="flex items-center justify-between gap-gutter-md">
              <div className="flex items-center gap-gutter-sm">
                <span className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-primary-container text-light-on-primary-container">
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                    flip
                  </span>
                </span>
                <div>
                  <h2
                    id="preview-heading"
                    className="font-title text-title-lg text-light-on-surface"
                  >
                    Secret Card Preview
                  </h2>
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    Flipped to the back · What teammates see
                  </p>
                </div>
              </div>

              <span
                role="status"
                className="inline-flex items-center gap-gutter-xs px-gutter-md py-1 rounded-full bg-light-tertiary-container text-light-on-tertiary-container border border-light-outline"
              >
                <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                  auto_awesome
                </span>
                <span className="font-label text-label-sm">AI Clue</span>
              </span>
            </header>

            {/* Tactile Flipped Card Surface */}
            <div className="bg-light-surface border border-light-outline rounded-xl p-gutter-lg flex flex-col gap-gutter-md">
              <div className="flex items-center justify-between">
                <span className="font-mono text-mono-md text-light-on-surface-variant">
                  GIFT #04 · CLUE SIDE
                </span>
                <span
                  className="material-symbols-outlined text-light-secondary text-[20px]"
                  aria-hidden="true"
                >
                  ac_unit
                </span>
              </div>

              <label
                htmlFor="clue-input"
                className="block bg-light-tertiary-container text-light-on-tertiary-container border border-light-outline rounded-lg p-gutter-lg focus-within:ring-2 focus-within:ring-light-primary focus-within:border-light-primary transition-shadow"
              >
                <span className="sr-only">Secret Santa clue</span>
                <textarea
                  id="clue-input"
                  ref={clueInputRef}
                  rows={3}
                  value={clue}
                  disabled={isLocked}
                  onChange={(e) => setClue(e.target.value)}
                  placeholder="Write your own playful Secret Santa riddle here..."
                  className="w-full bg-transparent border-0 p-0 font-title text-title-lg text-light-on-tertiary-container placeholder:text-light-on-tertiary-container/60 focus:ring-0 focus:outline-none resize-y disabled:cursor-not-allowed"
                />
                {!isLocked && (
                  <span className="mt-gutter-xs flex items-center gap-1 font-label text-label-sm text-light-on-tertiary-container/75">
                    <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                      edit
                    </span>
                    <span>You can edit this clue directly or write your own.</span>
                  </span>
                )}
              </label>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Gift hidden:{' '}
                  <strong className="font-semibold text-light-on-surface">
                    {hiddenGiftDisplay}
                  </strong>
                </span>
                <span className="inline-flex items-center gap-gutter-xs text-light-secondary">
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    lock
                  </span>
                  <span className="font-label text-label-sm">Encrypted</span>
                </span>
              </div>
            </div>

            {/* Action Footer */}
            <footer className="flex flex-wrap items-center justify-between gap-gutter-md pt-gutter-xs">
              <button
                type="button"
                onClick={handleGenerateClue}
                disabled={isGenerationDisabled}
                className="inline-flex items-center justify-center gap-gutter-sm bg-light-surface-container text-light-on-surface border border-light-outline px-gutter-lg py-3 rounded-md shadow-sm hover:bg-light-surface hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-50 disabled:hover:translate-y-0 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-transform duration-state-change ease-state-change"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  refresh
                </span>
                <span className="font-label text-label-lg">
                  Regenerate Clue ({generationsRemaining}/{MAX_CLUE_GENERATIONS})
                </span>
              </button>

              {isLocked ? (
                <button
                  type="button"
                  onClick={() => navigate('/draw-pool')}
                  className="inline-flex items-center justify-center gap-gutter-sm bg-light-secondary text-light-on-secondary px-gutter-xl py-3 rounded-md shadow-sm hover:opacity-95 hover:-translate-y-0.5 active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-secondary transition-transform duration-state-change ease-state-change"
                >
                  <span>Saved · Go to Draw Pool</span>
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    arrow_forward
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleOpenSaveConfirm}
                  disabled={saving}
                  className="inline-flex items-center justify-center gap-gutter-sm bg-light-primary text-light-on-primary px-gutter-xl py-3 rounded-md shadow-sm hover:opacity-95 hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 focus-visible:ring-offset-light-surface-container transition-transform duration-state-change ease-state-change"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    redeem
                  </span>
                  <span className="font-label text-label-lg">
                    {saving ? 'Saving...' : 'Save & Join Pool'}
                  </span>
                </button>
              )}
            </footer>
          </article>
        </section>
      </div>

      {/* Confirmation Modal */}
      {showConfirmModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-save-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-deep-charcoal/40 backdrop-blur-[2px] p-4"
        >
          <div className="w-full max-w-md bg-light-surface-container border border-light-outline rounded-xl p-gutter-xl shadow-[0_10px_24px_-4px_rgba(31,41,55,0.16)] flex flex-col gap-gutter-lg">
            <div className="flex items-start gap-gutter-md">
              <span className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-primary-container text-light-on-primary-container shrink-0">
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  lock
                </span>
              </span>
              <div className="flex flex-col gap-gutter-xs">
                <h2
                  id="confirm-save-title"
                  className="font-title text-title-lg text-light-on-surface"
                >
                  Lock in your gift &amp; clue?
                </h2>
                <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
                  Once saved, you will not be able to change your product or generate another AI
                  clue. Your clue will be added to the Draw Pool.
                </p>
              </div>
            </div>

            <div className="bg-light-surface border border-light-outline rounded-lg p-gutter-md flex flex-col gap-gutter-xs">
              <p className="font-label text-label-sm text-light-on-surface-variant">
                Product:{' '}
                <strong className="text-light-on-surface">{hiddenGiftDisplay}</strong>
              </p>
              <p className="font-body text-body-md text-light-on-surface line-clamp-3">
                {trimmedClue}
              </p>
            </div>

            <div className="flex items-center justify-end gap-gutter-sm">
              <button
                type="button"
                disabled={saving}
                onClick={() => setShowConfirmModal(false)}
                className="px-gutter-lg py-2.5 rounded-md bg-light-surface text-light-on-surface border border-light-outline font-label text-label-lg hover:bg-light-surface-container disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleConfirmSave()}
                className="inline-flex items-center gap-gutter-xs px-gutter-lg py-2.5 rounded-md bg-light-primary text-light-on-primary font-label text-label-lg shadow-sm hover:opacity-95 disabled:opacity-60"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  redeem
                </span>
                <span>{saving ? 'Saving...' : 'Confirm & Join Pool'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
