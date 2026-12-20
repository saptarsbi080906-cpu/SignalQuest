import { Award, Lock, Trophy } from 'lucide-react';
import { BADGES } from '../data';
import { useGameStore } from '../game/store';

export function BadgesPage() {
  const unlockedBadgeIds = useGameStore((s) => s.unlockedBadgeIds);
  const leaderboard = useGameStore((s) => s.leaderboard);

  return (
    <div className="space-y-10">
      <div className="space-y-2">
        <h1 className="font-display text-3xl font-bold tracking-tight text-slate-50">
          Badges &amp; Standing
        </h1>
        <p className="text-sm text-slate-400">
          Earned {unlockedBadgeIds.length} of {BADGES.length} badges. All progress is stored locally and structured for future leaderboards.
        </p>
      </div>

      {/* Badges grid */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {BADGES.map((badge) => {
          const unlocked = unlockedBadgeIds.includes(badge.id);
          return (
            <div
              key={badge.id}
              className={`rounded-xl border p-5 space-y-2.5 transition-colors ${
                unlocked
                  ? 'border-slate-700 bg-[#0f1623]'
                  : 'border-[#1a2434] bg-[#0b101b]/70 opacity-75'
              }`}
            >
              <div className="flex items-center justify-between text-xs">
                <span className="capitalize text-slate-400">{badge.category}</span>
                {unlocked ? (
                  <Award className="h-4 w-4" style={{ color: badge.accentHex }} aria-hidden="true" />
                ) : (
                  <Lock className="h-4 w-4 text-slate-600" aria-hidden="true" />
                )}
              </div>
              <h2 className="font-display text-lg font-semibold text-slate-100">{badge.name}</h2>
              <p className="text-sm text-slate-400 leading-relaxed">{badge.description}</p>
              <p
                className="text-xs font-medium"
                style={{ color: unlocked ? badge.accentHex : '#64748b' }}
              >
                {unlocked ? 'Unlocked' : 'Locked'}
              </p>
            </div>
          );
        })}
      </section>

      {/* Local Leaderboard-ready Table */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Trophy className="h-4 w-4 text-amber-300" aria-hidden="true" />
          <h2 className="font-display text-xl font-semibold text-slate-50">
            Local Leaderboard
          </h2>
        </div>

        <div className="overflow-x-auto rounded-xl border border-[#1e2a3d] bg-[#0f1623]">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#1e2a3d] text-xs text-slate-400">
                <th className="px-4 py-3 font-medium">Rank</th>
                <th className="px-4 py-3 font-medium">Player</th>
                <th className="px-4 py-3 font-medium text-right">Level</th>
                <th className="px-4 py-3 font-medium text-right">XP</th>
                <th className="px-4 py-3 font-medium text-right">Stars</th>
                <th className="px-4 py-3 font-medium text-right">Streak</th>
                <th className="px-4 py-3 font-medium text-right">Badges</th>
              </tr>
            </thead>
            <tbody>
              {leaderboard.map((entry, idx) => (
                <tr
                  key={entry.id}
                  className="border-b border-[#1e2a3d]/60 last:border-b-0 text-slate-200"
                >
                  <td className="px-4 py-3 font-mono text-slate-400 tabular-nums">#{idx + 1}</td>
                  <td className="px-4 py-3 font-medium text-slate-50">{entry.playerName}</td>
                  <td className="px-4 py-3 font-mono text-right tabular-nums">{entry.level}</td>
                  <td className="px-4 py-3 font-mono text-right text-cyan-300 tabular-nums">
                    {entry.xp}
                  </td>
                  <td className="px-4 py-3 font-mono text-right text-amber-300 tabular-nums">
                    {entry.stars}
                  </td>
                  <td className="px-4 py-3 font-mono text-right tabular-nums">{entry.streak}d</td>
                  <td className="px-4 py-3 font-mono text-right tabular-nums">
                    {entry.badgesCount}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
