import { Flame, Heart, Star, Volume2, VolumeX } from 'lucide-react';
import { WORLDS_BY_ID } from '../data';
import {
  MAX_HEARTS,
  getLevelFromXp,
  selectMaxPossibleStars,
  selectTotalStars,
  useGameStore,
} from '../game/store';
import { playSound } from '../lib/sound';

export function GameHudBar() {
  const xp = useGameStore((s) => s.xp);
  const hearts = useGameStore((s) => s.hearts);
  const streak = useGameStore((s) => s.streak);
  const currentWorldId = useGameStore((s) => s.currentWorldId);
  const settings = useGameStore((s) => s.settings);
  const toggleMuted = useGameStore((s) => s.toggleMuted);
  const totalStars = useGameStore(selectTotalStars);

  const levelInfo = getLevelFromXp(xp);
  const maxStars = selectMaxPossibleStars();
  const currentWorld = WORLDS_BY_ID[currentWorldId];

  const handleToggleMute = () => {
    const willBeMuted = !settings.muted;
    toggleMuted();
    if (!willBeMuted) {
      playSound('click', false);
    }
  };

  return (
    <div
      className="border-b border-[#1e2a3d] bg-[#0c121e]"
      role="region"
      aria-label="Player progress HUD"
    >
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-2 text-xs sm:px-6">
        {/* XP & Player Level */}
        <div className="flex items-center gap-3 min-w-[200px]">
          <span className="font-mono font-semibold text-cyan-300 tabular-nums whitespace-nowrap">
            Lv.{levelInfo.level}
          </span>
          <div className="h-2 w-28 sm:w-36 overflow-hidden rounded-full bg-slate-800" aria-label={`XP progress ${Math.round(levelInfo.progressPct)}%`}>
            <div
              className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-emerald-400 transition-transform duration-300 origin-left"
              style={{ width: `${Math.max(4, levelInfo.progressPct)}%` }}
            />
          </div>
          <span className="font-mono text-slate-400 tabular-nums whitespace-nowrap">
            {levelInfo.currentLevelXp}/{levelInfo.nextLevelXp} XP
          </span>
        </div>

        {/* Core Counters */}
        <div className="flex items-center gap-5">
          <div className="flex items-center gap-1.5 text-slate-200 whitespace-nowrap">
            <Heart
              className={`h-3.5 w-3.5 ${
                settings.disableHearts ? 'text-slate-500' : 'text-rose-400 fill-rose-400'
              }`}
              aria-hidden="true"
            />
            <span className="font-mono tabular-nums">
              {settings.disableHearts ? '∞' : `${hearts}/${MAX_HEARTS}`}
            </span>
          </div>

          <div className="flex items-center gap-1.5 text-slate-200 whitespace-nowrap">
            <Flame className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
            <span className="font-mono tabular-nums">{streak}d streak</span>
          </div>

          <div className="flex items-center gap-1.5 text-slate-200 whitespace-nowrap">
            <Star className="h-3.5 w-3.5 text-amber-300 fill-amber-300" aria-hidden="true" />
            <span className="font-mono tabular-nums">
              {totalStars}/{maxStars}
            </span>
          </div>

          <span className="hidden sm:inline text-slate-600" aria-hidden="true">
            ·
          </span>

          <span className="hidden sm:inline text-slate-300 whitespace-nowrap truncate max-w-[180px]">
            {currentWorld ? `World ${currentWorld.number}: ${currentWorld.shortTitle}` : 'World 1'}
          </span>

          <button
            type="button"
            onClick={handleToggleMute}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-300 transition-colors hover:bg-slate-800 hover:text-slate-50 cursor-pointer"
            aria-label={settings.muted ? 'Unmute sound effects' : 'Mute sound effects'}
            title={settings.muted ? 'Unmute' : 'Mute'}
          >
            {settings.muted ? (
              <VolumeX className="h-4 w-4 text-slate-500" />
            ) : (
              <Volume2 className="h-4 w-4 text-cyan-300" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
