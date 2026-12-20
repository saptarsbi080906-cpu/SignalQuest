import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { BookOpen, ChevronDown, Cloud, LogOut, Sparkles, Trophy, User } from 'lucide-react';
import { ALL_LEVELS } from '../data';
import { useGameStore } from '../game/store';
import { playSound } from '../lib/sound';

export function TopBar() {
  const location = useLocation();
  const navigate = useNavigate();
  const unlockedLevelIds = useGameStore((s) => s.unlockedLevelIds);
  const completedLevelIds = useGameStore((s) => s.completedLevelIds);
  const muted = useGameStore((s) => s.settings.muted);
  const user = useGameStore((s) => s.user);
  const cloudSyncStatus = useGameStore((s) => s.cloudSyncStatus);
  const signInWithGoogle = useGameStore((s) => s.signInWithGoogle);
  const signOutUser = useGameStore((s) => s.signOutUser);

  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const nextPlayable =
    ALL_LEVELS.find(
      (l) => unlockedLevelIds.includes(l.id) && !completedLevelIds.includes(l.id)
    ) ?? ALL_LEVELS[0];

  const navItems = [
    { to: '/map', label: 'World Map' },
    { to: '/syllabus', label: 'Syllabus' },
    { to: '/tutor', label: 'AI Tutor' },
    { to: '/leaderboard', label: 'Leaderboard' },
    { to: '/sandbox', label: 'Sandbox' },
    { to: '/badges', label: 'Badges' },
    { to: '/settings', label: 'Settings' },
  ];

  const handlePlay = () => {
    playSound('click', muted);
    navigate(`/level/${nextPlayable.id}`);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#1e2a3d] bg-[#080c14]/92 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link
          to="/"
          onClick={() => playSound('click', muted)}
          className="font-display text-lg font-bold tracking-tight text-slate-50 whitespace-nowrap shrink-0 hover:text-cyan-300 transition-colors"
        >
          SignalQuest
        </Link>

        <nav className="hidden lg:flex items-center gap-5 text-sm font-medium">
          {navItems.map((item) => {
            const active =
              location.pathname === item.to ||
              (item.to === '/map' &&
                (location.pathname.startsWith('/world/') ||
                  location.pathname.startsWith('/level/')));
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => playSound('click', muted)}
                className={`whitespace-nowrap shrink-0 py-1 transition-colors border-b-2 ${
                  active
                    ? 'border-cyan-400 text-slate-50'
                    : 'border-transparent text-slate-400 hover:text-slate-100'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2.5 shrink-0">
          {user && cloudSyncStatus !== 'idle' && (
            <span
              className={`hidden sm:inline-flex items-center gap-1 font-mono text-[11px] ${
                cloudSyncStatus === 'offline' ? 'text-amber-300' : 'text-emerald-300'
              }`}
              title="Cloud progress sync status"
            >
              <Cloud className="h-3.5 w-3.5" aria-hidden="true" />
              {cloudSyncStatus === 'saving'
                ? 'Saving'
                : cloudSyncStatus === 'offline'
                  ? 'Offline'
                  : 'Saved'}
            </span>
          )}

          {user ? (
            <div ref={menuRef} className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((o) => !o)}
                className="flex items-center gap-2 rounded-lg border border-[#1e2a3d] bg-[#0f1623] px-2 py-1 text-xs font-medium text-slate-200 hover:border-slate-500 cursor-pointer"
                aria-expanded={menuOpen}
              >
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName}
                    className="h-6 w-6 rounded-full"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-800 text-[11px] font-bold text-cyan-300">
                    {user.displayName.slice(0, 1).toUpperCase()}
                  </span>
                )}
                <span className="hidden sm:inline max-w-[96px] truncate">{user.displayName}</span>
                <ChevronDown className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              </button>

              {menuOpen && (
                <div className="absolute right-0 mt-2 w-48 rounded-xl border border-[#1e2a3d] bg-[#0f1623] py-1.5 shadow-xl z-50 text-xs">
                  <Link
                    to="/profile"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2 px-3.5 py-2 text-slate-200 hover:bg-slate-800/70"
                  >
                    <User className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
                    Profile
                  </Link>
                  <Link
                    to="/syllabus"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2 px-3.5 py-2 text-slate-200 hover:bg-slate-800/70"
                  >
                    <BookOpen className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
                    Syllabus Tracker
                  </Link>
                  <Link
                    to="/leaderboard"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2 px-3.5 py-2 text-slate-200 hover:bg-slate-800/70"
                  >
                    <Trophy className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                    Leaderboard
                  </Link>
                  <Link
                    to="/tutor"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2 px-3.5 py-2 text-slate-200 hover:bg-slate-800/70"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
                    AI Tutor
                  </Link>
                  <div className="my-1 border-t border-[#1e2a3d]" />
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      void signOutUser();
                    }}
                    className="flex w-full items-center gap-2 px-3.5 py-2 text-left text-rose-300 hover:bg-slate-800/70 cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                    Sign out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="hidden sm:inline-flex rounded-lg border border-[#1e2a3d] bg-[#0f1623] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-cyan-400/60 cursor-pointer whitespace-nowrap"
            >
              Sign in
            </button>
          )}

          <button
            type="button"
            onClick={handlePlay}
            className="rounded-lg bg-cyan-400 px-3.5 py-1.5 text-sm font-semibold text-slate-950 whitespace-nowrap shrink-0 transition-colors hover:bg-cyan-300 focus-visible:outline-cyan-300 cursor-pointer"
          >
            Play Next
          </button>
        </div>
      </div>
    </header>
  );
}
