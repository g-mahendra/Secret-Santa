import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogoMark } from '../components/LogoMark';
import { isFirebaseConfigured } from '../lib/firebase';
import { signIn, signUp } from '../services/authService';
import { isAdminUser } from '../services/exchangeService';

type AuthMode = 'login' | 'signup';

export function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<AuthMode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const isLogin = mode === 'login';

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!isLogin && !name.trim()) {
      setError('Please enter your name so teammates can recognize you in the pool.');
      return;
    }
    if (!isLogin && !inviteCode.trim()) {
      setError('Please enter the team invite code to join this exchange.');
      return;
    }
    if (!email.trim() || !password.trim()) {
      setError('Please enter both your email and password.');
      return;
    }

    setSubmitting(true);
    try {
      const profile = isLogin
        ? await signIn(email.trim(), password)
        : await signUp(name.trim(), email.trim(), password, inviteCode.trim());
      navigate(isAdminUser(profile) ? '/draw-pool' : '/my-gift');
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to authenticate. Please try again.';
      setError(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="relative min-h-screen w-full overflow-hidden bg-light-surface flex flex-col lg:flex-row lg:items-center">
      {/* Right / Background Layer: Full-Height Illustration with Left-Edge Fade */}
      <div className="order-2 lg:order-none lg:absolute lg:inset-y-0 lg:right-0 lg:w-3/5 w-full min-h-[340px] lg:min-h-screen overflow-hidden">
        <img
          src="/images/nordic-holiday-hero.png"
          alt="Festive Scandinavian winter village celebration"
          className="h-full w-full object-cover object-center"
        />
        <div
          aria-hidden="true"
          className="hidden lg:block absolute inset-y-0 left-0 w-64 bg-gradient-to-r from-light-surface via-light-surface/80 to-transparent pointer-events-none"
        />
        <div
          aria-hidden="true"
          className="lg:hidden absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-light-surface to-transparent pointer-events-none"
        />
      </div>

      {/* Left Column: Logo Mark + Frameless Auth Controls + Helper Text */}
      <div className="order-1 lg:order-none relative z-10 w-full lg:w-1/2 flex items-center justify-center lg:justify-end px-page-margin py-section lg:pr-gutter-xl">
        <div className="w-full max-w-md flex flex-col items-start gap-gutter-lg">
          {/* Logo Mark */}
          <div className="flex items-center gap-gutter-md">
            <LogoMark variant="auth" />
            <h1 className="font-headline text-headline-md text-light-on-surface text-balance">
              Secret Santa
            </h1>
          </div>

          <div className="w-full flex flex-col gap-gutter-lg">
            {/* Toggle tabs: Log In / Sign Up */}
            <div
              role="tablist"
              aria-label="Account mode"
              className="grid grid-cols-2 gap-gutter-xs p-gutter-xs bg-light-surface-container border border-light-outline rounded-lg"
            >
              <button
                type="button"
                role="tab"
                aria-selected={isLogin}
                onClick={() => {
                  setMode('login');
                  setError(null);
                }}
                className={`py-2.5 px-gutter-md rounded-md transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary ${
                  isLogin
                    ? 'bg-light-surface text-light-on-surface shadow-sm'
                    : 'bg-transparent text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                <span className="font-label text-label-lg">Log In</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={!isLogin}
                onClick={() => {
                  setMode('signup');
                  setError(null);
                }}
                className={`py-2.5 px-gutter-md rounded-md transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary ${
                  !isLogin
                    ? 'bg-light-surface text-light-on-surface shadow-sm'
                    : 'bg-transparent text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                <span className="font-label text-label-lg">Sign Up</span>
              </button>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-md bg-light-primary-container text-light-on-primary-container border border-light-outline px-gutter-md py-2.5 text-body-md"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md" noValidate>
              {!isLogin && (
                <label className="flex flex-col gap-gutter-xs w-full">
                  <span className="font-label text-label-lg text-light-on-surface">Name</span>
                  <div className="relative flex items-center">
                    <span
                      aria-hidden="true"
                      className="material-symbols-outlined text-light-on-surface-variant text-[18px] absolute left-3 pointer-events-none"
                    >
                      person
                    </span>
                    <input
                      type="text"
                      name="name"
                      autoComplete="name"
                      placeholder="Your full name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                      className="w-full bg-light-surface-container text-light-on-surface placeholder:text-light-on-surface-variant border border-light-outline rounded-md pl-10 pr-gutter-md py-2.5 text-body-md focus:border-light-primary focus:ring-2 focus:ring-light-primary-container focus:outline-none transition-colors duration-state-change ease-state-change"
                    />
                  </div>
                </label>
              )}

              <label className="flex flex-col gap-gutter-xs w-full">
                <span className="font-label text-label-lg text-light-on-surface">Email</span>
                <div className="relative flex items-center">
                  <span
                    aria-hidden="true"
                    className="material-symbols-outlined text-light-on-surface-variant text-[18px] absolute left-3 pointer-events-none"
                  >
                    mail
                  </span>
                  <input
                    type="email"
                    name="email"
                    autoComplete="email"
                    inputMode="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className="w-full bg-light-surface-container text-light-on-surface placeholder:text-light-on-surface-variant border border-light-outline rounded-md pl-10 pr-gutter-md py-2.5 text-body-md focus:border-light-primary focus:ring-2 focus:ring-light-primary-container focus:outline-none transition-colors duration-state-change ease-state-change"
                  />
                </div>
              </label>

              <label className="flex flex-col gap-gutter-xs w-full">
                <span className="font-label text-label-lg text-light-on-surface">Password</span>
                <div className="relative flex items-center">
                  <span
                    aria-hidden="true"
                    className="material-symbols-outlined text-light-on-surface-variant text-[18px] absolute left-3 pointer-events-none"
                  >
                    lock
                  </span>
                  <input
                    type="password"
                    name="password"
                    autoComplete={isLogin ? 'current-password' : 'new-password'}
                    placeholder={isLogin ? 'Enter your password' : 'Create a password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    className="w-full bg-light-surface-container text-light-on-surface placeholder:text-light-on-surface-variant border border-light-outline rounded-md pl-10 pr-gutter-md py-2.5 text-body-md focus:border-light-primary focus:ring-2 focus:ring-light-primary-container focus:outline-none transition-colors duration-state-change ease-state-change"
                  />
                </div>
              </label>

              {!isLogin && (
                <label className="flex flex-col gap-gutter-xs w-full">
                  <span className="font-label text-label-lg text-light-on-surface">
                    Team Invite Code
                  </span>
                  <div className="relative flex items-center">
                    <span
                      aria-hidden="true"
                      className="material-symbols-outlined text-light-on-surface-variant text-[18px] absolute left-3 pointer-events-none"
                    >
                      key
                    </span>
                    <input
                      type="password"
                      name="inviteCode"
                      autoComplete="off"
                      placeholder="Enter team passcode"
                      value={inviteCode}
                      onChange={(e) => setInviteCode(e.target.value)}
                      required
                      className="w-full bg-light-surface-container text-light-on-surface placeholder:text-light-on-surface-variant border border-light-outline rounded-md pl-10 pr-gutter-md py-2.5 text-body-md focus:border-light-primary focus:ring-2 focus:ring-light-primary-container focus:outline-none transition-colors duration-state-change ease-state-change"
                    />
                  </div>
                </label>
              )}

              <div className="pt-gutter-xs">
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-gutter-sm bg-light-primary text-light-on-primary px-gutter-lg py-3 rounded-md shadow-sm hover:opacity-95 hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 focus-visible:ring-offset-light-surface transition-transform duration-state-change ease-state-change"
                >
                  <span className="text-label-lg font-label">
                    {submitting
                      ? 'Entering...'
                      : isLogin
                        ? 'Enter the Exchange'
                        : 'Create Account'}
                  </span>
                </button>
              </div>
            </form>
          </div>

          <div className="flex flex-col gap-gutter-xs max-w-sm">
            <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
              Please do not use your organization&apos;s email for this. Prefer a secondary or
              disposable email instead.
            </p>
            {!isFirebaseConfigured && (
              <p className="font-label text-label-sm text-light-primary">
                Firebase is not configured yet. Add your <code className="font-mono">VITE_FIREBASE_*</code>{' '}
                values to <code className="font-mono">.env</code> and restart the server.
              </p>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
