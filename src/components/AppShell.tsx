import { useEffect, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { TopBar } from './TopBar';
import { GameHudBar } from './GameHudBar';
import { AskAiFloatingWidget } from './tutor/AskAiFloatingWidget';
import { useGameStore } from '../game/store';

interface AppShellProps {
  children: ReactNode;
  showHud?: boolean;
}

export function AppShell({ children, showHud = true }: AppShellProps) {
  const location = useLocation();
  const initAuthListener = useGameStore((s) => s.initAuthListener);
  const authError = useGameStore((s) => s.authError);
  const clearAuthError = useGameStore((s) => s.clearAuthError);
  const pendingGuestMerge = useGameStore((s) => s.pendingGuestMerge);
  const acceptGuestMerge = useGameStore((s) => s.acceptGuestMerge);
  const declineGuestMerge = useGameStore((s) => s.declineGuestMerge);

  useEffect(() => {
    const unsub = initAuthListener();
    return () => unsub();
  }, [initAuthListener]);

  const mobileLinks = [
    { to: '/map', label: 'Map' },
    { to: '/syllabus', label: 'Syllabus' },
    { to: '/tutor', label: 'AI Tutor' },
    { to: '/leaderboard', label: 'Board' },
    { to: '/settings', label: 'Settings' },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-[#080c14] text-slate-100">
      <TopBar />
      {showHud && <GameHudBar />}

      {authError && (
        <div className="mx-auto mt-3 max-w-6xl w-full px-4 sm:px-6">
          <div className="flex items-center justify-between gap-3 rounded-lg border border-amber-400/35 bg-amber-400/10 px-4 py-2.5 text-xs text-amber-100">
            <span>{authError}</span>
            <button type="button" onClick={clearAuthError} className="text-amber-300 hover:underline cursor-pointer">
              Dismiss
            </button>
          </div>
        </div>
      )}

      {pendingGuestMerge && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
          <div className="max-w-md w-full rounded-xl border border-[#1e2a3d] bg-[#0f1623] p-6 space-y-4">
            <h2 className="font-display text-xl font-bold text-slate-50">
              Merge your guest progress into your account?
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              You have local guest progress ({pendingGuestMerge.guestLevelsCount} levels cleared, {pendingGuestMerge.guestXp.toLocaleString()} XP). Merging keeps your best stars and highest XP for every level.
            </p>
            <div className="flex justify-end gap-3 pt-1">
              <button
                type="button"
                onClick={() => void declineGuestMerge()}
                className="rounded-lg border border-[#1e2a3d] px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 cursor-pointer"
              >
                Use Cloud Only
              </button>
              <button
                type="button"
                onClick={() => void acceptGuestMerge()}
                className="rounded-lg bg-cyan-400 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-300 cursor-pointer"
              >
                Merge Progress
              </button>
            </div>
          </div>
        </div>
      )}

      <main className="flex-1 signal-grid-bg">
        <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">{children}</div>
      </main>

      {/* Mobile secondary nav strip (only visible below md) */}
      <nav
        className="sticky bottom-0 z-30 flex md:hidden items-center justify-around border-t border-[#1e2a3d] bg-[#080c14]/95 px-2 py-2 backdrop-blur-md"
        aria-label="Mobile navigation"
      >
        {mobileLinks.map((link) => {
          const active = location.pathname === link.to;
          return (
            <Link
              key={link.to}
              to={link.to}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                active ? 'text-cyan-300 bg-cyan-400/10' : 'text-slate-400'
              }`}
            >
              {link.label}
            </Link>
          );
        })}
      </nav>

      <footer className="hidden md:block border-t border-[#1e2a3d] bg-[#080c14]">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5 text-xs text-slate-500">
          <span>SignalQuest · Pure client-side Signals & Systems learning game</span>
          <div className="flex items-center gap-4">
            <Link to="/map" className="hover:text-slate-300 transition-colors">
              World Map
            </Link>
            <Link to="/sandbox" className="hover:text-slate-300 transition-colors">
              Sandbox
            </Link>
            <Link to="/tutor" className="hover:text-slate-300 transition-colors">
              AI Tutor
            </Link>
            <Link to="/badges" className="hover:text-slate-300 transition-colors">
              Badges
            </Link>
            <Link to="/settings" className="hover:text-slate-300 transition-colors">
              Settings
            </Link>
          </div>
        </div>
      </footer>

      <AskAiFloatingWidget />
    </div>
  );
}
