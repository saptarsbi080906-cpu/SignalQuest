import { Award, Cloud, Lock, Star } from 'lucide-react';
import { BADGES } from '../data';
import { getLevelFromXp, selectTotalStars, useGameStore } from '../game/store';

export function ProfilePage() {
  const user = useGameStore((s) => s.user);
  const signInWithGoogle = useGameStore((s) => s.signInWithGoogle);
  const xp = useGameStore((s) => s.xp);
  const streak = useGameStore((s) => s.streak);
  const completedCount = useGameStore((s) => s.completedLevelIds.length);
  const totalStars = useGameStore(selectTotalStars);
  const unlockedBadgeIds = useGameStore((s) => s.unlockedBadgeIds);
  const cloudSyncStatus = useGameStore((s) => s.cloudSyncStatus);

  if (!user) {
    return (
      <div className="mx-auto max-w-lg rounded-xl border border-[#1e2a3d] bg-[#0f1623] p-8 text-center space-y-4">
        <Lock className="mx-auto h-8 w-8 text-cyan-300" aria-hidden="true" />
        <h1 className="font-display text-2xl font-bold text-slate-50">Profile &amp; Cloud Badges</h1>
        <p className="text-sm text-slate-400">
          Guest progress stays in this browser. Sign in with Google to unlock your synced profile, badges showcase, and leaderboard access.
        </p>
        <button
          type="button"
          onClick={() => signInWithGoogle()}
          className="rounded-lg bg-cyan-400 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-cyan-300 cursor-pointer"
        >
          Continue with Google
        </button>
      </div>
    );
  }

  const { level } = getLevelFromXp(xp);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#1e2a3d] bg-[#0f1623] p-6">
        <div className="flex items-center gap-4">
          {user.photoURL ? (
            <img src={user.photoURL} alt={user.displayName} className="h-14 w-14 rounded-full border border-slate-700" referrerPolicy="no-referrer" />
          ) : (
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-slate-800 text-xl font-bold text-cyan-300">
              {user.displayName.slice(0, 1).toUpperCase()}
            </span>
          )}
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-50">{user.displayName}</h1>
            <p className="text-xs text-slate-400">{user.email}</p>
          </div>
        </div>
        <div className="inline-flex items-center gap-1.5 text-xs font-mono text-emerald-300">
          <Cloud className="h-4 w-4" aria-hidden="true" />
          <span>{cloudSyncStatus === 'saving' ? 'Saving…' : cloudSyncStatus === 'offline' ? 'Offline (local backup)' : 'Cloud Saved'}</span>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-4">
        {[
          { label: 'Level', value: `Lv ${level}` },
          { label: 'Total XP', value: xp.toLocaleString() },
          { label: 'Stars', value: String(totalStars) },
          { label: 'Levels Cleared', value: `${completedCount} · ${streak}d streak` },
        ].map((card) => (
          <div key={card.label} className="rounded-xl border border-[#1e2a3d] bg-[#0f1623] p-4 space-y-1">
            <span className="text-xs text-slate-400">{card.label}</span>
            <p className="font-mono text-xl font-bold text-slate-100 tabular-nums">{card.value}</p>
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-[#1e2a3d] bg-[#0f1623] p-6 space-y-4">
        <h2 className="font-display text-lg font-semibold text-slate-50 flex items-center gap-2">
          <Award className="h-5 w-5 text-amber-300" aria-hidden="true" />
          Unlocked Badges ({unlockedBadgeIds.length}/{BADGES.length})
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {BADGES.map((b) => {
            const has = unlockedBadgeIds.includes(b.id);
            return (
              <div
                key={b.id}
                className={`rounded-lg border p-3.5 space-y-1 ${
                  has ? 'border-emerald-500/40 bg-emerald-400/5' : 'border-[#1e2a3d] bg-[#090f19] opacity-55'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-slate-100">{b.name}</span>
                  {has && <Star className="h-4 w-4 text-amber-300 fill-amber-300" aria-hidden="true" />}
                </div>
                <p className="text-xs text-slate-400">{b.description}</p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
