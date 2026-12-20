import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Lock, Trophy } from 'lucide-react';
import { useGameStore } from '../game/store';
import { fetchTopLeaderboard, type CloudLeaderboardDoc } from '../lib/cloudSync';

export function LeaderboardPage() {
  const user = useGameStore((s) => s.user);
  const authLoading = useGameStore((s) => s.authLoading);
  const signInWithGoogle = useGameStore((s) => s.signInWithGoogle);
  const showOnLeaderboard = useGameStore((s) => s.showOnLeaderboard);

  const [entries, setEntries] = useState<CloudLeaderboardDoc[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetchTopLeaderboard()
      .then((rows) => {
        if (!cancelled) setEntries(rows);
      })
      .catch(() => {
        if (!cancelled) setError('Could not load leaderboard right now (offline or unavailable).');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  if (authLoading) {
    return (
      <div className="rounded-xl border border-[#1e2a3d] bg-[#0f1623] p-10 text-center text-sm text-slate-400">
        Checking session…
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-lg rounded-xl border border-[#1e2a3d] bg-[#0f1623] p-8 text-center space-y-4">
        <Lock className="mx-auto h-8 w-8 text-cyan-300" aria-hidden="true" />
        <h1 className="font-display text-2xl font-bold text-slate-50">Leaderboard</h1>
        <p className="text-sm text-slate-400">
          Sign in with Google to compare XP across the top 20 SignalQuest players and sync your progress across devices.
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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="font-display text-3xl font-bold tracking-tight text-slate-50 flex items-center gap-2.5">
            <Trophy className="h-7 w-7 text-amber-300" aria-hidden="true" />
            Leaderboard
          </h1>
          <p className="text-sm text-slate-400">
            Top 20 signed-in players ranked by total XP.
          </p>
        </div>
        {!showOnLeaderboard && (
          <Link to="/settings" className="text-xs text-amber-300 hover:underline">
            You are hidden from this board (manage in Settings)
          </Link>
        )}
      </div>

      {loading && <p className="text-sm text-slate-400">Loading rankings…</p>}
      {error && <p className="text-sm text-rose-300">{error}</p>}

      {!loading && !error && (
        <div className="overflow-hidden rounded-xl border border-[#1e2a3d] bg-[#0f1623]">
          <table className="w-full text-sm">
            <thead className="border-b border-[#1e2a3d] bg-[#090f19] text-xs text-slate-400">
              <tr>
                <th className="py-3 px-4 text-left font-medium w-14">Rank</th>
                <th className="py-3 px-4 text-left font-medium">Player</th>
                <th className="py-3 px-4 text-right font-medium">XP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1e2a3d]/70">
              {entries.length === 0 ? (
                <tr>
                  <td colSpan={3} className="py-8 text-center text-slate-400">
                    No players ranked yet. Clear a level to appear on the board!
                  </td>
                </tr>
              ) : (
                entries.map((entry, idx) => {
                  const isMe = entry.uid === user.uid;
                  return (
                    <tr key={entry.uid} className={isMe ? 'bg-cyan-400/10' : ''}>
                      <td className="py-3 px-4 font-mono text-slate-300 tabular-nums">#{idx + 1}</td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          {entry.photoURL ? (
                            <img src={entry.photoURL} alt="" className="h-7 w-7 rounded-full border border-slate-700" referrerPolicy="no-referrer" />
                          ) : (
                            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-800 text-xs font-semibold text-cyan-300">
                              {entry.displayName.slice(0, 1).toUpperCase()}
                            </span>
                          )}
                          <span className="font-medium text-slate-100">
                            {entry.displayName} {isMe && <span className="text-xs text-cyan-300">(You)</span>}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-semibold text-cyan-300 tabular-nums">
                        {entry.xp.toLocaleString()} XP
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
