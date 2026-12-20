import { useState } from 'react';
import { ArrowRight, Heart } from 'lucide-react';
import type { FrequencyBossConfig } from '../../game/types';
import { AliasingSingleRound } from './AliasingRescuePuzzle';
import { SpectrumSingleRound } from './SpectrumReaderPuzzle';

interface FrequencyBossPuzzleProps {
  config: FrequencyBossConfig;
  accentHex: string;
  onBossDamage: (remainingHp: number) => void;
  onCorrect: () => void;
  onMistake: () => void;
  onComplete: () => void;
}

export function FrequencyBossPuzzle({
  config,
  accentHex,
  onBossDamage,
  onCorrect,
  onMistake,
  onComplete,
}: FrequencyBossPuzzleProps) {
  const maxHearts = config.maxHeartsOverride ?? 3;
  const [roundIdx, setRoundIdx] = useState(0);
  const [hearts, setHearts] = useState(maxHearts);
  const [roundDone, setRoundDone] = useState(false);

  const round = config.rounds[roundIdx];

  const handlePass = () => {
    setRoundDone(true);
    onCorrect();
    onBossDamage(Math.max(0, config.rounds.length - (roundIdx + 1)));
  };

  const handleFail = () => {
    onMistake();
    setHearts((h) => Math.max(0, h - 1));
    if (round.kind === 'spectrum') {
      // Allow moving past answered spectrum round unless out of hearts
      setRoundDone(true);
      onBossDamage(Math.max(0, config.rounds.length - (roundIdx + 1)));
    }
  };

  const handleNext = () => {
    if (roundIdx + 1 < config.rounds.length) {
      setRoundIdx((i) => i + 1);
      setRoundDone(false);
    } else {
      onComplete();
    }
  };

  const handleRetry = () => {
    setRoundIdx(0);
    setHearts(maxHearts);
    setRoundDone(false);
    onBossDamage(config.rounds.length);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#1e2a3d] bg-[#0f1623] px-4 py-2.5 text-xs">
        <span className="font-mono text-slate-300 tabular-nums">
          Boss Round {roundIdx + 1} of {config.rounds.length} ·{' '}
          {round.kind === 'aliasing' ? 'Aliasing Rescue' : 'Spectrum Reader'}
        </span>
        <span className="inline-flex items-center gap-1.5 font-mono text-rose-300 tabular-nums">
          <Heart className="h-3.5 w-3.5 fill-rose-400 text-rose-400" aria-hidden="true" />
          {hearts}/{maxHearts} Boss Hearts
        </span>
      </div>

      {round.kind === 'aliasing' && round.aliasing && (
        <AliasingSingleRound
          key={`boss-a-${roundIdx}`}
          round={round.aliasing}
          onPass={handlePass}
          onFail={handleFail}
        />
      )}

      {round.kind === 'spectrum' && round.spectrum && (
        <SpectrumSingleRound
          key={`boss-s-${roundIdx}`}
          round={round.spectrum}
          accentHex={accentHex}
          onPass={handlePass}
          onFail={handleFail}
        />
      )}

      {hearts <= 0 ? (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={handleRetry}
            className="rounded-lg bg-rose-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-rose-400 cursor-pointer"
          >
            Out of Boss Hearts — Retry Boss
          </button>
        </div>
      ) : (
        roundDone && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-400 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-emerald-300 cursor-pointer"
            >
              {roundIdx + 1 < config.rounds.length ? 'Next Boss Round' : 'Claim Alias Slayer'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )
      )}
    </div>
  );
}
