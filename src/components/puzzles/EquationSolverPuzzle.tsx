import { useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, XCircle } from 'lucide-react';
import type { EquationSolverConfig } from '../../game/types';
import { sampleFunction } from '../../lib/dsp';
import { OscilloscopeCanvas } from '../OscilloscopeCanvas';
import { StemPlotCanvas } from '../StemPlotCanvas';
import { MathFormula } from '../MathFormula';

type SimInput = 'impulse' | 'step' | 'decay';

interface EquationSolverPuzzleProps {
  config: EquationSolverConfig;
  accentHex: string;
  onCorrect: () => void;
  onMistake: () => void;
  onComplete: () => void;
}

export function EquationSolverPuzzle({
  config,
  accentHex,
  onCorrect,
  onMistake,
  onComplete,
}: EquationSolverPuzzleProps) {
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [simInput, setSimInput] = useState<SimInput>('step');
  const [solvedCurrent, setSolvedCurrent] = useState(false);

  const round = config.rounds[idx];

  const handlePick = (optIdx: number) => {
    if (solvedCurrent) return;
    setPicked(optIdx);
    if (optIdx === round.correctIndex) {
      setSolvedCurrent(true);
      onCorrect();
    } else {
      onMistake();
    }
  };

  // Live simulation output
  const discreteSim = useMemo(() => {
    if (round.isContinuous) return { x: [] as number[], y: [] as number[] };
    const N = 10;
    const x: number[] = [];
    for (let n = 0; n < N; n++) {
      if (simInput === 'impulse') x.push(n === 0 ? 1 : 0);
      else if (simInput === 'step') x.push(1);
      else x.push(Number(Math.pow(0.6, n).toFixed(2)));
    }
    const y: number[] = [];
    for (let n = 0; n < N; n++) {
      const prev = n > 0 ? y[n - 1] : 0;
      y.push(Number((round.param * prev + x[n]).toFixed(2)));
    }
    return { x, y };
  }, [round, simInput]);

  const continuousSim = useMemo(() => {
    if (!round.isContinuous) return { xPts: [], yPts: [] };
    const dt = 0.02;
    const tMax = 6;
    const steps = Math.floor(tMax / dt);
    const xPts: Array<{ t: number; y: number }> = [];
    const yPts: Array<{ t: number; y: number }> = [];
    let y = 0;
    for (let i = 0; i <= steps; i++) {
      const t = i * dt;
      const x =
        simInput === 'impulse'
          ? t < 0.08
            ? 12.5
            : 0
          : simInput === 'step'
            ? 1
            : Math.exp(-0.8 * t);
      const dy = (x - round.param * y) * dt;
      y += dy;
      xPts.push({ t, y: Math.min(2, x) });
      yPts.push({ t, y });
    }
    return { xPts, yPts };
  }, [round, simInput]);

  const handleNext = () => {
    if (idx + 1 < config.rounds.length) {
      setIdx((i) => i + 1);
      setPicked(null);
      setSolvedCurrent(false);
    } else {
      onComplete();
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-[#1e2a3d] bg-[#0f1623] p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
          <span>Equation {idx + 1} of {config.rounds.length} · {round.label}</span>
          <span>{round.isContinuous ? 'Differential Equation' : 'Difference Equation'}</span>
        </div>
        <div className="rounded-lg border border-[#1e2a3d] bg-[#070b12] px-4 py-3 text-center">
          <MathFormula tex={round.equationTex} display />
        </div>
        <p className="text-xs text-slate-400">
          Step 1: Choose the causal impulse response {round.isContinuous ? 'h(t)' : 'h[n]'} of this system.
        </p>

        <div className="grid gap-3 sm:grid-cols-2">
          {round.options.map((opt, i) => {
            const active = picked === i;
            const correct = i === round.correctIndex;
            let cls = 'border-[#1e2a3d] bg-[#080c14] hover:border-cyan-400/60';
            if (active && correct) cls = 'border-emerald-400/80 bg-emerald-400/12';
            else if (active && !correct) cls = 'border-rose-400/80 bg-rose-400/12';
            return (
              <button
                key={opt.label}
                type="button"
                disabled={solvedCurrent}
                onClick={() => handlePick(i)}
                className={`rounded-lg border p-3 text-left space-y-1.5 transition-colors cursor-pointer disabled:cursor-default ${cls}`}
              >
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>{opt.label}</span>
                  {active && correct && <CheckCircle2 className="h-4 w-4 text-emerald-400" />}
                  {active && !correct && <XCircle className="h-4 w-4 text-rose-400" />}
                </div>
                <div className="text-sm">
                  <MathFormula tex={opt.tex} />
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Live Simulator unlocked once answered (or explore immediately!) */}
      <div className="rounded-xl border border-[#1e2a3d] bg-[#0f1623] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-slate-100">
            Step 2: Simulate System Response
          </h3>
          <div className="flex items-center gap-1 rounded-lg border border-[#1e2a3d] bg-[#080c14] p-1 text-xs">
            {([
              ['impulse', 'Impulse'],
              ['step', 'Unit Step'],
              ['decay', 'Decaying Exp'],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setSimInput(key)}
                className={`rounded-md px-3 py-1 font-medium cursor-pointer ${
                  simInput === key
                    ? 'bg-cyan-400 text-slate-950'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {round.isContinuous ? (
          <OscilloscopeCanvas
            traces={[
              {
                id: 'rc-in',
                label: 'Input x(t)',
                color: '#38bdf8',
                points: continuousSim.xPts,
                dashed: true,
                lineWidth: 1.8,
                opacity: 0.75,
              },
              {
                id: 'rc-out',
                label: 'Output y(t)',
                color: accentHex,
                points: continuousSim.yPts,
                lineWidth: 2.6,
                glow: true,
              },
            ]}
            tMin={0}
            tMax={6}
            yMin={-0.2}
            yMax={2.2}
            height={230}
            ariaLabel="RC circuit simulated output waveform"
          />
        ) : (
          <StemPlotCanvas
            series={[
              {
                id: 'eq-y',
                label: `Output y[n] (${simInput})`,
                color: accentHex,
                samples: discreteSim.y.map((y, n) => ({ n, y })),
              },
            ]}
            nMin={0}
            nMax={9}
            yMin={0}
            yMax={Math.max(2.5, ...discreteSim.y) + 0.5}
            yLabel="y[n]"
            ariaLabel="Difference equation simulated output"
          />
        )}

        {solvedCurrent && (
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#1e2a3d] pt-4">
            <p className="text-sm text-emerald-200 leading-relaxed max-w-xl">
              {round.explanation}
            </p>
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-400 px-5 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-300 cursor-pointer whitespace-nowrap"
            >
              {idx + 1 < config.rounds.length ? 'Next Equation' : 'View Results'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// Keep unused import clean if removed later
void sampleFunction;
