import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  fetchMyPrivateGift,
  generateCrypticClue,
  saveMyGiftAndJoinPool,
} from '../services/exchangeService';

const DEFAULT_GIFT = 'Sony WH-1000XM5 Headphones';
const DEFAULT_CLUE =
  '“I silence the chaos of open-office chatter and hug your ears in velvet quiet. What am I?”';

export function MyGiftPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [giftInput, setGiftInput] = useState(DEFAULT_GIFT);
  const [clue, setClue] = useState(DEFAULT_CLUE);
  const [attempt, setAttempt] = useState(0);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    let active = true;
    fetchMyPrivateGift(user.uid)
      .then((existing) => {
        if (!active || !existing) return;
        if (existing.giftName) setGiftInput(existing.giftName);
        if (existing.clue) setClue(existing.clue);
      })
      .catch(() => {
        // Ignore initial load error; keep defaults
      });
    return () => {
      active = false;
    };
  }, [user]);

  const handleGenerateClue = async () => {
    const trimmed = giftInput.trim();
    if (!trimmed) {
      setError('Enter a product name or link first so AI can craft a clue.');
      return;
    }
    setError(null);
    setGenerating(true);
    try {
      const nextAttempt = attempt + 1;
      const nextClue = await generateCrypticClue(trimmed, nextAttempt);
      setClue(nextClue);
      setAttempt(nextAttempt);
    } finally {
      setGenerating(false);
    }
  };

  const handleSave = async () => {
    if (!user) return;
    const trimmed = giftInput.trim();
    if (!trimmed) {
      setError('Please enter your gift name or link before joining the pool.');
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await saveMyGiftAndJoinPool(user, trimmed, clue);
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 3500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save your gift.');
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
          className="mb-gutter-lg rounded-md bg-light-primary-container text-light-on-primary-container border border-light-outline px-gutter-md py-3 text-body-md"
        >
          {error}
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
                  {savedNotice ? 'Joined Pool' : 'Ready to wrap'}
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
                    onChange={(e) => setGiftInput(e.target.value)}
                    placeholder="Paste a product URL or type a gift name"
                    aria-describedby="gift-input-hint"
                    className="w-full bg-light-surface-container text-light-on-surface placeholder:text-light-on-surface-variant border border-light-outline rounded-md pl-10 pr-gutter-md py-3 text-body-md focus:border-light-primary focus:ring-2 focus:ring-light-primary-container focus:outline-none transition-colors duration-state-change ease-state-change"
                  />
                </div>
                <span
                  id="gift-input-hint"
                  className="font-label text-label-sm text-light-on-surface-variant"
                >
                  Only your AI clue is visible in the Draw Pool until the reveal.
                </span>
              </label>

              <button
                type="submit"
                disabled={generating}
                className="w-full inline-flex items-center justify-center gap-gutter-sm bg-light-tertiary-container text-light-on-tertiary-container border border-light-outline px-gutter-lg py-3 rounded-md hover:opacity-90 hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 focus-visible:ring-offset-light-surface-container transition-transform duration-state-change ease-state-change"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  auto_awesome
                </span>
                <span className="font-label text-label-lg">
                  {generating ? 'Crafting Clue...' : 'Generate Cryptic Clue'}
                </span>
              </button>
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

              <div className="bg-light-tertiary-container text-light-on-tertiary-container border border-light-outline rounded-lg p-gutter-lg">
                <p className="font-title text-title-lg text-light-on-tertiary-container text-pretty">
                  {clue}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Gift hidden:{' '}
                  <strong className="font-semibold text-light-on-surface">
                    {giftInput.trim() || 'Your secret gift'}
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
                disabled={generating}
                className="inline-flex items-center justify-center gap-gutter-sm bg-light-surface-container text-light-on-surface border border-light-outline px-gutter-lg py-3 rounded-md shadow-sm hover:bg-light-surface hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-transform duration-state-change ease-state-change"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  refresh
                </span>
                <span className="font-label text-label-lg">Regenerate Clue</span>
              </button>

              <div className="flex items-center gap-gutter-sm">
                {savedNotice && (
                  <button
                    type="button"
                    onClick={() => navigate('/draw-pool')}
                    className="inline-flex items-center gap-1 px-gutter-md py-3 rounded-md bg-light-secondary-container text-light-on-secondary-container font-label text-label-lg hover:opacity-90 transition-opacity"
                  >
                    <span>Go to Draw Pool</span>
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      arrow_forward
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleSave}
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
              </div>
            </footer>
          </article>
        </section>
      </div>
    </main>
  );
}
