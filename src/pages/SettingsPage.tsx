import { useState } from 'react';
import { RotateCcw, Heart } from 'lucide-react';
import { MAX_HEARTS, useGameStore } from '../game/store';
import { playSound } from '../lib/sound';

export function SettingsPage() {
  const playerName = useGameStore((s) => s.playerName);
  const settings = useGameStore((s) => s.settings);
  const hearts = useGameStore((s) => s.hearts);
  const setPlayerName = useGameStore((s) => s.setPlayerName);
  const toggleMuted = useGameStore((s) => s.toggleMuted);
  const toggleReduceMotion = useGameStore((s) => s.toggleReduceMotion);
  const toggleDisableHearts = useGameStore((s) => s.toggleDisableHearts);
  const showOnLeaderboard = useGameStore((s) => s.showOnLeaderboard);
  const toggleShowOnLeaderboard = useGameStore((s) => s.toggleShowOnLeaderboard);
  const refillHearts = useGameStore((s) => s.refillHearts);
  const resetProgress = useGameStore((s) => s.resetProgress);

  const [nameInput, setNameInput] = useState(playerName);
  const [savedNotice, setSavedNotice] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    setPlayerName(nameInput);
    playSound('click', settings.muted);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1800);
  };

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <div className="space-y-2">
        <h1 className="font-display text-3xl font-bold tracking-tight text-slate-50">
          Settings
        </h1>
        <p className="text-sm text-slate-400">
          Customize audio, accessibility motion, and hearts. Preferences save automatically in your browser.
        </p>
      </div>

      {/* Player Profile */}
      <form
        onSubmit={handleSaveName}
        className="rounded-xl border border-[#1e2a3d] bg-[#0f1623] p-6 space-y-4"
      >
        <h2 className="font-display text-lg font-semibold text-slate-100">Player Name</h2>
        <div className="flex flex-wrap gap-3">
          <input
            type="text"
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            maxLength={24}
            aria-label="Player name"
            className="flex-1 min-w-[200px] rounded-lg border border-[#1e2a3d] bg-[#080c14] px-3.5 py-2 text-sm text-slate-100 focus:border-cyan-400 focus:outline-none"
          />
          <button
            type="submit"
            className="rounded-lg bg-cyan-400 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-300 transition-colors cursor-pointer"
          >
            {savedNotice ? 'Saved' : 'Save Name'}
          </button>
        </div>
      </form>

      {/* Toggles */}
      <section className="rounded-xl border border-[#1e2a3d] bg-[#0f1623] divide-y divide-[#1e2a3d]">
        <div className="flex items-center justify-between gap-4 p-5">
          <div>
            <p className="text-sm font-semibold text-slate-100">Mute sound effects</p>
            <p className="text-xs text-slate-400">
              Silence synthesized chimes, boss hits, and level-clear tones.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.muted}
            onClick={toggleMuted}
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
              settings.muted ? 'bg-cyan-400' : 'bg-slate-700'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 rounded-full bg-slate-950 transition-transform ${
                settings.muted ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        <div className="flex items-center justify-between gap-4 p-5">
          <div>
            <p className="text-sm font-semibold text-slate-100">Reduce motion</p>
            <p className="text-xs text-slate-400">
              Disable hero animation, stage transitions, and celebration confetti.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.reduceMotion}
            onClick={toggleReduceMotion}
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
              settings.reduceMotion ? 'bg-cyan-400' : 'bg-slate-700'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 rounded-full bg-slate-950 transition-transform ${
                settings.reduceMotion ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        <div className="flex items-center justify-between gap-4 p-5">
          <div>
            <p className="text-sm font-semibold text-slate-100">Disable hearts</p>
            <p className="text-xs text-slate-400">
              Play quiz and wave challenges with unlimited attempts.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.disableHearts}
            onClick={toggleDisableHearts}
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
              settings.disableHearts ? 'bg-cyan-400' : 'bg-slate-700'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 rounded-full bg-slate-950 transition-transform ${
                settings.disableHearts ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        <div className="flex items-center justify-between gap-4 p-5">
          <div>
            <p className="text-sm font-semibold text-slate-100">Show me on the Leaderboard</p>
            <p className="text-xs text-slate-400">
              Opt out anytime to hide your name and XP from the signed-in Top 20 board.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={showOnLeaderboard}
            onClick={() => void toggleShowOnLeaderboard()}
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
              showOnLeaderboard ? 'bg-cyan-400' : 'bg-slate-700'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 rounded-full bg-slate-950 transition-transform ${
                showOnLeaderboard ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>
      </section>

      {/* Progress Utilities */}
      <section className="rounded-xl border border-[#1e2a3d] bg-[#0f1623] p-6 space-y-4">
        <h2 className="font-display text-lg font-semibold text-slate-100">Progress &amp; Hearts</h2>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => {
              refillHearts();
              playSound('correct', settings.muted);
            }}
            disabled={hearts >= MAX_HEARTS}
            className="inline-flex items-center gap-2 rounded-lg border border-[#1e2a3d] bg-[#0a101b] px-4 py-2 text-sm font-medium text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <Heart className="h-4 w-4 text-rose-400 fill-rose-400" aria-hidden="true" />
            Refill Hearts ({hearts}/{MAX_HEARTS})
          </button>

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-2 rounded-lg border border-rose-500/35 bg-rose-500/10 px-4 py-2 text-sm font-medium text-rose-200 hover:bg-rose-500/20 transition-colors cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Reset Progress
            </button>
          ) : (
            <div className="inline-flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  resetProgress();
                  setConfirmReset(false);
                }}
                className="rounded-lg bg-rose-500 px-3.5 py-2 text-sm font-semibold text-white hover:bg-rose-400 transition-colors cursor-pointer"
              >
                Confirm Reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="rounded-lg border border-[#1e2a3d] px-3 py-2 text-sm text-slate-300 hover:text-slate-100 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
