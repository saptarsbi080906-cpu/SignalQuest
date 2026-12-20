import { useMemo, useState } from 'react';
import { CheckCircle2, ChevronRight } from 'lucide-react';
import type { LaplaceSolverConfig } from '../../game/types';
import { OscilloscopeCanvas, type SignalTrace } from '../OscilloscopeCanvas';
import { MathFormula } from '../MathFormula';

interface LaplaceSolverPuzzleProps {
  config: LaplaceSolverConfig;
  accentHex: string;
  onCorrect: () => void;
  onMistake: () => void;
  onComplete: () => void;
}

export function LaplaceSolverPuzzle({
  config,
  accentHex,
  onCorrect,
  onMistake,
  onComplete,
}: LaplaceSolverPuzzleProps) {
  const [revealed, setRevealed] = useState(1);
  const [selected, setSelected] = useState<number | null>(null);
  const [solved, setSolved] = useState(false);
  const [bad, setBad] = useState(false);

  const outputTrace = useMemo<SignalTrace[]>(() => {
    const pts = [];
    for (let i = 0; i <= 180; i++) {
      const t = (i / 180) * 6;
      const y =
        config.outputKind === 'rc_step'
          ? 1 + Math.exp(-t) // zero-input y(0)=2 + step -> 1 + e^{-t}
          : 1 - Math.exp(-0.8 * t) * (Math.cos(2.5 * t) + 0.32 * Math.sin(2.5 * t));
      pts.push({ t, y });
    }
    return [{ id: 'yt', label: 'Solved y(t) (t ≥ 0)', color: accentHex, points: pts, lineWidth: 2.5, glow: true }];
  }, [config.outputKind, accentHex]);

  const handleVerify = () => {
    if (selected === null) return;
    if (selected === config.correctOptionIndex) {
      setSolved(true);
      setBad(false);
      setRevealed(config.steps.length);
      onCorrect();
    } else {
      setBad(true);
      onMistake();
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-[#1e2a3d] bg-[#0f1623] p-5 space-y-4">
        <div className="rounded-lg border border-[#1e2a3d] bg-[#070b12] p-4 text-center space-y-1">
          <MathFormula tex={config.equationTex} display />
          <p className="text-xs text-slate-400">
            Initial conditions: <MathFormula tex={config.initialCondTex} />
          </p>
        </div>

        <div className="space-y-2.5">
          {config.steps.slice(0, revealed).map((st, idx) => (
            <div key={st.title} className="rounded-lg border border-[#1e2a3d] bg-[#0a101b] p-3.5 space-y-1.5">
              <p className="font-mono text-[11px] text-cyan-300">
                Step {idx + 1}: {st.title}
              </p>
              <div className="overflow-x-auto">
                <MathFormula tex={st.tex} display />
              </div>
              <p className="text-xs text-slate-400">{st.note}</p>
            </div>
          ))}

          {revealed < config.steps.length && (
            <button
              type="button"
              onClick={() => setRevealed((r) => r + 1)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-400/40 bg-cyan-400/10 px-4 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-400/20 cursor-pointer"
            >
              Reveal Next Step ({revealed}/{config.steps.length})
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        {revealed >= config.steps.length && (
          <OscilloscopeCanvas
            traces={outputTrace}
            tMin={0}
            tMax={6}
            yMin={0}
            yMax={2.2}
            height={210}
            xLabel="t (s)"
            yLabel="y(t)"
          />
        )}
      </div>

      <div className="rounded-xl border border-[#1e2a3d] bg-[#0f1623] p-5 space-y-3">
        <p className="text-sm font-semibold text-slate-100">Pick the final time-domain solution y(t) for t ≥ 0:</p>
        <div className="grid gap-2.5 sm:grid-cols-2">
          {config.options.map((opt, idx) => (
            <button
              key={opt.label}
              type="button"
              onClick={() => !solved && setSelected(idx)}
              className={`rounded-lg border p-3 text-left space-y-1 cursor-pointer ${
                selected === idx ? 'border-cyan-400 bg-cyan-400/10' : 'border-[#1e2a3d] bg-[#0a101b]'
              }`}
            >
              <span className="text-xs text-slate-400 block">{opt.label}</span>
              <MathFormula tex={opt.tex} />
            </button>
          ))}
        </div>
        {bad && <p className="text-xs text-rose-300">Reveal all steps above and match the partial-fraction inverse Laplace terms.</p>}
        {solved && (
          <p className="inline-flex items-center gap-2 text-xs text-emerald-300">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            Exact single-sided Laplace solution verified!
          </p>
        )}
        <div className="flex justify-end">
          {!solved ? (
            <button type="button" onClick={handleVerify} disabled={selected === null} className="rounded-lg bg-cyan-400 px-5 py-2 text-sm font-semibold text-slate-950 disabled:opacity-40 cursor-pointer">
              Verify Solution
            </button>
          ) : (
            <button type="button" onClick={onComplete} className="rounded-lg bg-emerald-400 px-5 py-2 text-sm font-semibold text-slate-950 cursor-pointer">
              Continue
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
