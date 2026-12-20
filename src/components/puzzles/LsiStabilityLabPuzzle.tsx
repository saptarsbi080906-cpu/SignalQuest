import { useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, XCircle } from 'lucide-react';
import type { LsiStabilityConfig } from '../../game/types';
import { convolveDiscrete } from '../../lib/dsp';
import { StemPlotCanvas } from '../StemPlotCanvas';
import { MathFormula } from '../MathFormula';

interface LsiStabilityLabPuzzleProps {
  config: LsiStabilityConfig;
  accentHex: string;
  onCorrect: () => void;
  onMistake: () => void;
  onComplete: () => void;
}

export function LsiStabilityLabPuzzle({
  config,
  accentHex,
  onCorrect,
  onMistake,
  onComplete,
}: LsiStabilityLabPuzzleProps) {
  const [idx, setIdx] = useState(0);
  const round = config.rounds[idx];

  const [causalPick, setCausalPick] = useState<boolean | null>(null);
  const [stablePick, setStablePick] = useState<boolean | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const absSum = useMemo(() => round.h.reduce((acc, v) => acc + Math.abs(v), 0), [round.h]);
  const convOutput = useMemo(
    () => (round.convergentInput ? convolveDiscrete(round.convergentInput, round.h) : []),
    [round]
  );

  const isClassifyMode = config.mode === 'classify_h';
  const bothRight =
    causalPick === round.isCausal && stablePick === round.isStable;

  const handleCheck = () => {
    setSubmitted(true);
    if (bothRight) onCorrect();
    else onMistake();
  };

  const handleNext = () => {
    if (idx + 1 < config.rounds.length) {
      setIdx((i) => i + 1);
      setCausalPick(null);
      setStablePick(null);
      setSubmitted(false);
    } else {
      onComplete();
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#1e2a3d] bg-[#0f1623] px-5 py-3.5 text-sm">
        <div>
          <p className="font-mono text-xs text-slate-400">
            Example {idx + 1} of {config.rounds.length} · {round.label}
          </p>
          <div className="mt-1">
            <MathFormula tex={round.formulaTex} />
          </div>
        </div>
        <span className="font-mono text-xs text-amber-300 tabular-nums">
          Σ |h[n]| (shown window) = {absSum.toFixed(2)}
        </span>
      </div>

      {isClassifyMode ? (
        <StemPlotCanvas
          series={[
            {
              id: 'h-test',
              label: 'Impulse response h[n]',
              color: accentHex,
              samples: round.h.map((y, i) => ({
                n: round.nStart + i,
                y,
                highlight: round.nStart + i < 0 && Math.abs(y) > 0.01,
              })),
            },
          ]}
          nMin={Math.min(-2, round.nStart)}
          nMax={round.nStart + round.h.length - 1}
          yMin={-1}
          yMax={Math.max(3, ...round.h.map(Math.abs)) + 0.5}
          yLabel="h[n]"
          ariaLabel="Impulse response causality and stability plot"
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          <StemPlotCanvas
            series={[
              {
                id: 'conv-x',
                label: 'Decaying input x[n]',
                color: '#38bdf8',
                samples: (round.convergentInput ?? []).map((y, n) => ({ n, y })),
              },
            ]}
            nMin={0}
            nMax={Math.max(4, (round.convergentInput?.length ?? 5) - 1)}
            yMin={0}
            yMax={1.5}
            yLabel="x[n]"
            ariaLabel="Aperiodic convergent input stem plot"
          />
          <StemPlotCanvas
            series={[
              {
                id: 'conv-y',
                label: 'LSI output y[n] = (x * h)[n]',
                color: '#34d399',
                samples: convOutput.map((y, n) => ({ n, y })),
              },
            ]}
            nMin={0}
            nMax={Math.max(5, Math.min(9, convOutput.length - 1))}
            yMin={0}
            yMax={Math.max(2, ...convOutput) + 0.4}
            yLabel="y[n]"
            ariaLabel="Convolution output stem plot for convergent input"
          />
        </div>
      )}

      <div className="rounded-xl border border-[#1e2a3d] bg-[#0f1623] p-5 space-y-4">
        {isClassifyMode ? (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <p className="text-xs text-slate-400">Causal? (h[n] = 0 for all n &lt; 0)</p>
                <div className="flex gap-2">
                  {([true, false] as const).map((v) => (
                    <button
                      key={String(v)}
                      type="button"
                      disabled={submitted}
                      onClick={() => setCausalPick(v)}
                      className={`flex-1 rounded-lg border py-2 text-xs font-semibold cursor-pointer ${
                        causalPick === v
                          ? 'border-cyan-400 bg-cyan-400/15 text-cyan-200'
                          : 'border-[#1e2a3d] bg-[#080c14] text-slate-300'
                      }`}
                    >
                      {v ? 'Causal' : 'Non-Causal'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs text-slate-400">BIBO Stable? (Σ |h[n]| &lt; ∞)</p>
                <div className="flex gap-2">
                  {([true, false] as const).map((v) => (
                    <button
                      key={String(v)}
                      type="button"
                      disabled={submitted}
                      onClick={() => setStablePick(v)}
                      className={`flex-1 rounded-lg border py-2 text-xs font-semibold cursor-pointer ${
                        stablePick === v
                          ? 'border-emerald-400 bg-emerald-400/15 text-emerald-200'
                          : 'border-[#1e2a3d] bg-[#080c14] text-slate-300'
                      }`}
                    >
                      {v ? 'Stable' : 'Unstable'}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {submitted && (
              <p className="flex items-start gap-2 text-sm text-slate-300">
                {bothRight ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-400" />
                ) : (
                  <XCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-400" />
                )}
                <span>{round.explanation}</span>
              </p>
            )}

            <div className="flex justify-end">
              {!submitted ? (
                <button
                  type="button"
                  disabled={causalPick === null || stablePick === null}
                  onClick={handleCheck}
                  className="rounded-lg bg-cyan-400 px-5 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-300 cursor-pointer disabled:opacity-45"
                >
                  Check h[n]
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleNext}
                  className="inline-flex items-center gap-2 rounded-lg bg-emerald-400 px-5 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-300 cursor-pointer"
                >
                  {idx + 1 < config.rounds.length ? 'Next System' : 'View Results'}
                  <ArrowRight className="h-4 w-4" />
                </button>
              )}
            </div>
          </>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="text-sm text-slate-300 max-w-xl leading-relaxed">
              {round.explanation}
            </p>
            <button
              type="button"
              onClick={() => {
                onCorrect();
                handleNext();
              }}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-400 px-5 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-300 cursor-pointer"
            >
              {idx + 1 < config.rounds.length ? 'Next Input' : 'Complete Exploration'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
