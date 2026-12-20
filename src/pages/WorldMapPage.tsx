import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Check, Crown, Lock, Play, Star } from 'lucide-react';
import { WORLDS, getLevelsForWorld } from '../data';
import { useGameStore } from '../game/store';
import { PUZZLE_TYPE_LABELS } from '../game/types';
import { playSound } from '../lib/sound';

// Horizontal percentage offsets creating a clean winding serpentine path across nodes
const X_OFFSETS_PCT = [18, 52, 80, 56, 22, 50];

export function WorldMapPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const unlockedLevelIds = useGameStore((s) => s.unlockedLevelIds);
  const completedLevelIds = useGameStore((s) => s.completedLevelIds);
  const starsByLevel = useGameStore((s) => s.starsByLevel);
  const currentWorldId = useGameStore((s) => s.currentWorldId);
  const setCurrentWorld = useGameStore((s) => s.setCurrentWorld);
  const muted = useGameStore((s) => s.settings.muted);

  const initialWorld = searchParams.get('world') || currentWorldId || 'world-1';
  const [selectedWorldId, setSelectedWorldId] = useState(
    WORLDS.some((w) => w.id === initialWorld) ? initialWorld : 'world-1'
  );

  const selectedWorld = WORLDS.find((w) => w.id === selectedWorldId) ?? WORLDS[0];
  const worldLevels = useMemo(() => getLevelsForWorld(selectedWorld.id), [selectedWorld.id]);

  const handleSelectWorld = (worldId: string) => {
    playSound('click', muted);
    setSelectedWorldId(worldId);
    setCurrentWorld(worldId);
    setSearchParams({ world: worldId }, { replace: true });
  };

  // Compute SVG polyline points for the winding path, leaving extra vertical room before new section headers
  const rowSpacing = 128;
  const sectionGap = 52;
  const topPad = 76;
  let runningY = topPad;
  const nodeCoords = worldLevels.map((lvl, idx) => {
    const isNewSection =
      Boolean(lvl.section) && (idx === 0 || worldLevels[idx - 1].section !== lvl.section);
    if (idx > 0) {
      runningY += rowSpacing + (isNewSection ? sectionGap : 0);
    }
    return {
      lvl,
      xPct: X_OFFSETS_PCT[idx % X_OFFSETS_PCT.length],
      y: runningY,
      sectionHeader: isNewSection ? lvl.section : undefined,
    };
  });
  const svgHeight = runningY + topPad;

  const pathD = nodeCoords.reduce((acc, pt, idx) => {
    if (idx === 0) return `M ${pt.xPct} ${pt.y}`;
    const prev = nodeCoords[idx - 1];
    const midY = (prev.y + pt.y) / 2;
    return `${acc} C ${prev.xPct} ${midY}, ${pt.xPct} ${midY}, ${pt.xPct} ${pt.y}`;
  }, '');

  const worldStars = worldLevels.reduce((s, l) => s + (starsByLevel[l.id] ?? 0), 0);
  const worldMaxStars = worldLevels.length * 3;
  const worldCleared = worldLevels.filter((l) => completedLevelIds.includes(l.id)).length;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="space-y-2">
        <h1 className="font-display text-3xl font-bold tracking-tight text-slate-50">
          World Map
        </h1>
        <p className="text-sm text-slate-400">
          Clear levels sequentially along the winding signal path. Each world ends with a Boss Level.
        </p>
      </div>

      {/* World Selector Tabs */}
      <div
        className="flex flex-wrap gap-2 rounded-xl border border-[#1e2a3d] bg-[#0f1623] p-1.5"
        role="tablist"
        aria-label="Select world"
      >
        {WORLDS.map((w) => {
          const isActive = w.id === selectedWorld.id;
          const wLevels = getLevelsForWorld(w.id);
          const clearedCount = wLevels.filter((l) => completedLevelIds.includes(l.id)).length;
          return (
            <button
              key={w.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => handleSelectWorld(w.id)}
              className={`flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                isActive
                  ? 'bg-[#1a2438] text-slate-50'
                  : 'text-slate-400 hover:bg-[#141d2e] hover:text-slate-200'
              }`}
            >
              <span
                className="font-mono font-semibold"
                style={{ color: isActive ? w.accentHex : undefined }}
              >
                W{w.number}
              </span>
              <span>{w.shortTitle}</span>
              <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                {clearedCount}/{wLevels.length}
              </span>
            </button>
          );
        })}
      </div>

      {/* Active World Summary + Winding Path */}
      <div className="grid gap-8 lg:grid-cols-12 items-start">
        <aside className="lg:col-span-4 rounded-xl border border-[#1e2a3d] bg-[#0f1623] p-6 space-y-5 lg:sticky lg:top-20">
          <div className="space-y-1.5">
            <span className="font-mono text-xs font-semibold" style={{ color: selectedWorld.accentHex }}>
              World {selectedWorld.number} of {WORLDS.length}
            </span>
            <h2 className="font-display text-2xl font-bold text-slate-50">
              {selectedWorld.title}
            </h2>
            <p className="text-sm text-slate-400 leading-relaxed">{selectedWorld.description}</p>
          </div>

          <div className="grid grid-cols-2 gap-4 border-t border-[#1e2a3d] pt-4 text-xs">
            <div className="space-y-1">
              <span className="text-slate-500">Cleared</span>
              <p className="font-mono text-lg font-semibold text-slate-100 tabular-nums">
                {worldCleared}/{worldLevels.length}
              </p>
            </div>
            <div className="space-y-1">
              <span className="text-slate-500">Stars</span>
              <p className="font-mono text-lg font-semibold text-amber-300 tabular-nums">
                {worldStars}/{worldMaxStars}
              </p>
            </div>
          </div>

          <div className="border-t border-[#1e2a3d] pt-4 space-y-2 text-xs text-slate-400">
            <p>
              Boss Sandbox reward:{' '}
              <span className="text-slate-200 font-medium">{selectedWorld.sandboxTopic}</span>
            </p>
            <p>
              Unlock rule: clear each level to open the next node along the path. Phase 1 includes playable World 1 puzzles.
            </p>
          </div>
        </aside>

        {/* Serpentine Winding Node Path */}
        <section
          className="lg:col-span-8 relative rounded-xl border border-[#1e2a3d] bg-[#090e18] overflow-hidden"
          style={{ minHeight: svgHeight }}
          aria-label={`${selectedWorld.title} level path`}
        >
          {/* SVG Winding Connector */}
          <svg
            viewBox={`0 0 100 ${svgHeight}`}
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 h-full w-full"
            aria-hidden="true"
          >
            <path
              d={pathD}
              fill="none"
              stroke="#1e2a3d"
              strokeWidth="1.2"
              strokeDasharray="2.5 2.5"
              vectorEffect="non-scaling-stroke"
            />
            <path
              d={pathD}
              fill="none"
              stroke={selectedWorld.accentHex}
              strokeWidth="2.5"
              strokeOpacity="0.45"
              vectorEffect="non-scaling-stroke"
            />
          </svg>

          {/* Interactive Nodes */}
          <div className="relative w-full" style={{ height: svgHeight }}>
            {nodeCoords.map(({ lvl, xPct, y, sectionHeader }) => {
              const isUnlocked = unlockedLevelIds.includes(lvl.id);
              const isCompleted = completedLevelIds.includes(lvl.id);
              const stars = starsByLevel[lvl.id] ?? 0;

              // Place info card opposite to node side so nothing overflows
              const cardOnRight = xPct < 55;

              const nodeCircle = (
                <div
                  className={`relative flex h-14 w-14 items-center justify-center rounded-full border-2 transition-transform duration-150 ${
                    isCompleted
                      ? 'bg-[#0f1f24] border-emerald-400 text-emerald-300'
                      : isUnlocked
                        ? 'bg-[#101a2c] text-slate-50 group-hover:scale-105'
                        : 'bg-[#0b101b] border-slate-700 text-slate-600'
                  }`}
                  style={
                    isUnlocked && !isCompleted
                      ? {
                          borderColor: lvl.isBoss ? '#fb7185' : selectedWorld.accentHex,
                          boxShadow: `0 0 22px -6px ${lvl.isBoss ? '#fb7185' : selectedWorld.accentHex}`,
                        }
                      : undefined
                  }
                >
                  {isCompleted ? (
                    <Check className="h-6 w-6" aria-hidden="true" />
                  ) : !isUnlocked ? (
                    <Lock className="h-5 w-5" aria-hidden="true" />
                  ) : lvl.isBoss ? (
                    <Crown className="h-6 w-6 text-rose-300" aria-hidden="true" />
                  ) : (
                    <Play className="h-5 w-5 ml-0.5" style={{ color: selectedWorld.accentHex }} aria-hidden="true" />
                  )}
                </div>
              );

              return (
                <div key={lvl.id}>
                  {sectionHeader && (
                    <div
                      className="absolute inset-x-4 flex items-center gap-3 pointer-events-none"
                      style={{ top: `${Math.max(12, y - 62)}px` }}
                    >
                      <div className="h-px flex-1 bg-[#1e2a3d]" />
                      <span
                        className="font-mono text-[11px] font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded bg-[#0f1623] border border-[#1e2a3d]"
                        style={{ color: selectedWorld.accentHex }}
                      >
                        {sectionHeader}
                      </span>
                      <div className="h-px flex-1 bg-[#1e2a3d]" />
                    </div>
                  )}
                  <div
                    className="absolute -translate-x-1/2 -translate-y-1/2"
                    style={{ left: `${xPct}%`, top: `${y}px` }}
                  >
                  {isUnlocked ? (
                    <Link
                      to={`/level/${lvl.id}`}
                      onClick={() => playSound('click', muted)}
                      className="group relative flex items-center gap-3 focus-visible:outline-none"
                    >
                      {nodeCircle}
                      <div
                        className={`hidden sm:block absolute w-52 rounded-lg border border-[#1e2a3d] bg-[#0f1623]/95 px-3.5 py-2.5 text-left transition-colors group-hover:border-slate-600 ${
                          cardOnRight ? 'left-full ml-3' : 'right-full mr-3 text-right'
                        }`}
                      >
                        <div className={`flex items-center gap-1.5 text-[11px] text-slate-400 ${cardOnRight ? '' : 'justify-end'}`}>
                          <span className="font-mono" style={{ color: lvl.isBoss ? '#fb7185' : selectedWorld.accentHex }}>
                            {lvl.isBoss ? 'Boss' : `${selectedWorld.number}-${lvl.order}`}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="truncate">{PUZZLE_TYPE_LABELS[lvl.puzzleType]}</span>
                        </div>
                        <p className="font-display text-sm font-semibold text-slate-100 truncate">
                          {lvl.title}
                        </p>
                        <div className={`mt-1 flex items-center gap-1 ${cardOnRight ? '' : 'justify-end'}`}>
                          {[1, 2, 3].map((s) => (
                            <Star
                              key={s}
                              className={`h-3 w-3 ${
                                s <= stars ? 'text-amber-300 fill-amber-300' : 'text-slate-700'
                              }`}
                            />
                          ))}
                          <span className="ml-1 font-mono text-[10px] text-slate-500 tabular-nums">
                            {lvl.xpReward} XP
                          </span>
                        </div>
                      </div>
                    </Link>
                  ) : (
                    <div
                      className="relative flex items-center gap-3 opacity-75"
                      title="Clear previous level to unlock"
                    >
                      {nodeCircle}
                      <div
                        className={`hidden sm:block absolute w-48 rounded-lg border border-[#1e2a3d] bg-[#0a0f1a]/80 px-3 py-2 text-left ${
                          cardOnRight ? 'left-full ml-3' : 'right-full mr-3 text-right'
                        }`}
                      >
                        <p className="font-mono text-[11px] text-slate-500">
                          {lvl.isBoss ? 'Boss · Locked' : `${selectedWorld.number}-${lvl.order} · Locked`}
                        </p>
                        <p className="text-sm font-medium text-slate-500 truncate">{lvl.title}</p>
                      </div>
                    </div>
                  )}
                  {/* Compact label visible only on mobile */}
                  <p className="sm:hidden mt-1.5 w-28 -translate-x-1/4 text-center text-[11px] font-medium text-slate-300 truncate">
                    {lvl.order}. {lvl.title}
                  </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
