import type { ReactNode } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { isFirebaseConfigured } from '../lib/firebase';
import { LogoMark } from './LogoMark';

export function AppShell({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/auth');
  };

  return (
    <div className="min-h-screen w-full flex flex-col bg-light-surface text-light-on-surface">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-20 w-full bg-light-surface-container border-b border-light-outline">
        <div className="max-w-6xl mx-auto px-4 sm:px-page-margin h-16 flex items-center justify-between gap-gutter-md sm:gap-gutter-lg">
          {/* Brand Logo */}
          <NavLink
            to="/my-gift"
            className="flex items-center gap-gutter-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary rounded-md"
          >
            <LogoMark variant="nav" />
            <span className="font-title text-title-md text-light-on-surface hidden sm:inline">
              Secret Santa
            </span>
          </NavLink>

          {/* Primary Navigation */}
          <nav aria-label="Main navigation" className="flex items-center gap-gutter-sm">
            <NavLink
              to="/my-gift"
              className={({ isActive }) =>
                `inline-flex items-center gap-gutter-xs px-gutter-md py-2 rounded-md transition-colors duration-state-change ease-state-change ${
                  isActive
                    ? 'bg-light-primary text-light-on-primary shadow-sm'
                    : 'text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface'
                }`
              }
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                redeem
              </span>
              <span className="font-label text-label-lg">My Gift</span>
            </NavLink>

            <NavLink
              to="/draw-pool"
              className={({ isActive }) =>
                `inline-flex items-center gap-gutter-xs px-gutter-md py-2 rounded-md transition-colors duration-state-change ease-state-change ${
                  isActive
                    ? 'bg-light-primary text-light-on-primary shadow-sm'
                    : 'text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface'
                }`
              }
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                ac_unit
              </span>
              <span className="font-label text-label-lg">Draw Pool</span>
            </NavLink>
          </nav>

          {/* User Avatar & Logout */}
          <div className="flex items-center gap-gutter-sm">
            <div className="flex items-center gap-gutter-sm px-gutter-sm py-1.5 rounded-full bg-light-surface border border-light-outline">
              <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-light-secondary-container text-light-on-secondary-container">
                <span className="font-label text-label-sm">{user?.initials || 'SS'}</span>
              </span>
              <span className="font-label text-label-lg text-light-on-surface pr-gutter-xs hidden sm:inline">
                {user?.displayName || 'Participant'}
              </span>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              aria-label="Log out"
              title="Log out"
              className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface-container border border-light-outline text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-colors duration-state-change ease-state-change"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                logout
              </span>
            </button>
          </div>
        </div>
      </header>

      {!isFirebaseConfigured && (
        <div className="bg-light-primary-container/60 border-b border-light-outline px-4 py-2 text-center">
          <p className="font-label text-label-sm text-light-on-primary-container">
            Firebase is not configured — fill in <code className="font-mono">VITE_FIREBASE_*</code>{' '}
            in <code className="font-mono">.env</code> and restart the server.
          </p>
        </div>
      )}

      <div className="flex-1 flex flex-col">{children}</div>
    </div>
  );
}
