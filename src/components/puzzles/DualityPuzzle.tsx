import { useState } from 'react';
import { ArrowLeftRight, CheckCircle2 } from 'lucide-react';
import type { DualityPuzzleConfig } from '../../game/types';
import { MathFormula } from '../MathFormula';

interface DualityPuzzleProps {
  config: DualityPuzzleConfig;
  onCorrect: () => void;
  onMistake: () => void;
  onComplete: () => void;
}

export function DualityPuzzle({ config, onCorrect, onMistake, onComplete }: DualityPuzzleProps) {
  const [roundIdx, setRoundIdx] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [solved, setSolved] = useState(false);
  const [wrongMsg, setWrongMsg] = useState('');

  const round = config.rounds[roundIdx];
  const isLast = roundIdx >= config.rounds.length - 1;

  const handleCheck = () => {
    if (selected === null) return;
    if (selected === round.correctIndex) {
      setSolved(true);
      setWrongMsg('');
      onCorrect();
    } else {
      setWrongMsg('Not quite—swap the time and frequency roles and remember the 2π scaling / sign flip.');
      onMistake();
    }
  };

  const handleNext = () => {
    if (isLast) {
      onComplete();
    } else {
      setRoundIdx((i) => i + 1);
      setSelected(null);
      setSolved(false);
      setWrongMsg('');
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-[#1e2a3d] bg-[#0f1623] p-6 space-y-5">
        <div className="flex items-center justify-between text-xs text-slate-400">
          <span className="inline-flex items-center gap-1.5 text-cyan-300 font-medium">
            <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
            Duality Swap · Round {roundIdx + 1}/{config.rounds.length}
          </span>
          <span className="font-mono">x(t) ↔ X(jω) ⇒ X(t) ↔ 2π x(−ω)</span>
        </div>

        <div className="rounded-xl border border-[#1e2a3d] bg-[#070b12] p-5 text-center space-y-2">
          <p className="text-xs text-slate-400">Given pair: {round.givenLabel}</p>
          <MathFormula tex={round.givenTex} display />
        </div>

        <p className="text-sm font-semibold text-slate-100">
          Predict the dual Fourier transform pair:
        </p>

        <div className="grid gap-3 sm:grid-cols-2">
          {round.options.map((opt, idx) => (
            <button
              key={opt.label}
              type="button"
              onClick={() => {
                if (solved) return;
                setSelected(idx);
                setWrongMsg('');
              }}
              className={`rounded-xl border p-4 text-left space-y-2 transition-colors cursor-pointer ${
                selected === idx
                  ? solved
                    ? 'border-emerald-400 bg-emerald-400/10'
                    : 'border-cyan-400 bg-cyan-400/10'
                  : 'border-[#1e2a3d] bg-[#0a101b] hover:border-slate-500'
              }`}
            >
              <span className="text-xs text-slate-400">{opt.label}</span>
              <div className="text-slate-100 overflow-x-auto">
                <MathFormula tex={opt.tex} />
              </div>
            </button>
          ))}
        </div>

        {wrongMsg && <p className="text-xs text-rose-300">{wrongMsg}</p>}
        {solved && (
          <div className="rounded-lg border border-emerald-400/30 bg-emerald-400/10 p-3 text-xs text-emerald-100 flex items-start gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-300 mt-0.5" aria-hidden="true" />
            <span>{round.explanation}</span>
          </div>
        )}

        <div className="flex justify-end">
          {!solved ? (
            <button
              type="button"
              onClick={handleCheck}
              disabled={selected === null}
              className="rounded-lg bg-cyan-400 px-5 py-2 text-sm font-semibold text-slate-950 disabled:opacity-40 cursor-pointer"
            >
              Check Dual Pair
            </button>
          ) : (
            <button
              type="button"
              onClick={handleNext}
              className="rounded-lg bg-emerald-400 px-5 py-2 text-sm font-semibold text-slate-950 cursor-pointer"
            >
              {isLast ? 'Complete Duality' : 'Next Round'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
