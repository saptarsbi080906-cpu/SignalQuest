import { useState } from 'react';
import { ArrowRight, CheckCircle2, XCircle } from 'lucide-react';
import type { StepResponseConfig } from '../../game/types';
import { StemPlotCanvas } from '../StemPlotCanvas';
import { MathFormula } from '../MathFormula';

interface StepResponsePuzzleProps {
  config: StepResponseConfig;
  accentHex: string;
  onCorrect: () => void;
  onMistake: () => void;
  onComplete: () => void;
}

export function StepResponsePuzzle({
  config,
  accentHex,
  onCorrect,
  onMistake,
  onComplete,
}: StepResponsePuzzleProps) {
  const [idx, setIdx] = useState(0);
  const round = config.rounds[idx];
  const [guess, setGuess] = useState<number[]>(() => new Array(round.expected.length).fill(0));
  const [status, setStatus] = useState<'idle' | 'ok' | 'bad'>('idle');

  const handleCheck = () => {
    const ok = round.expected.every((val, i) => Math.abs((guess[i] ?? 0) - val) <= 0.05);
    if (ok) {
      setStatus('ok');
      onCorrect();
    } else {
      setStatus('bad');
      onMistake();
    }
  };

  const handleNext = () => {
    if (idx + 1 < config.rounds.length) {
      const next = config.rounds[idx + 1];
      setIdx((i) => i + 1);
      setGuess(new Array(next.expected.length).fill(0));
      setStatus('idle');
    } else {
      onComplete();
    }
  };

  const isHtoS = round.mode === 'h_to_s';
  const yMax = Math.max(4, ...round.given.map(Math.abs), ...round.expected.map(Math.abs)) + 1;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#1e2a3d] bg-[#0f1623] px-5 py-3.5 text-sm">
        <div>
          <p className="font-mono text-xs text-slate-400 tabular-nums">
            Round {idx + 1} of {config.rounds.length}
          </p>
          <p className="text-slate-100 mt-0.5">
            {isHtoS
              ? 'Given h[n], build the step response s[n] by clicking stem heights.'
              : 'Given step response s[n], recover the impulse response h[n].'}
          </p>
        </div>
        <MathFormula
          tex={isHtoS ? 's[n] = \\sum_{k=-\\infty}^{n} h[k]' : 'h[n] = s[n] - s[n-1]'}
        />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <StemPlotCanvas
          series={[
            {
              id: 'given',
              label: isHtoS ? 'Given h[n]' : 'Given s[n]',
              color: '#38bdf8',
              samples: round.given.map((y, n) => ({ n, y })),
            },
          ]}
          nMin={0}
          nMax={round.given.length - 1}
          yMin={-2}
          yMax={yMax}
          yLabel={isHtoS ? 'h[n]' : 's[n]'}
          ariaLabel="Given response stem plot"
        />

        <StemPlotCanvas
          series={[
            {
              id: 'guess',
              label: `${isHtoS ? 'Your s[n]' : 'Your h[n]'}: [${guess.join(', ')}]`,
              color: status === 'ok' ? '#34d399' : accentHex,
              samples: guess.map((y, n) => ({ n, y })),
            },
          ]}
          nMin={0}
          nMax={round.expected.length - 1}
          yMin={-2}
          yMax={yMax}
          editable={status !== 'ok'}
          onEditSample={(n, val) => {
            setGuess((prev) => prev.map((v, i) => (i === n ? val : v)));
            setStatus('idle');
          }}
          yLabel={isHtoS ? 's[n]' : 'h[n]'}
          ariaLabel="Editable target response stem plot"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#1e2a3d] bg-[#0f1623] p-5">
        {status === 'ok' ? (
          <div className="flex items-center gap-2 text-xs text-emerald-300">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <MathFormula tex={round.explanationTex} />
          </div>
        ) : status === 'bad' ? (
          <p className="inline-flex items-center gap-1.5 text-xs text-amber-200">
            <XCircle className="h-4 w-4 text-rose-400" />
            {isHtoS
              ? 'Each stem s[n] is the running sum of h[0] through h[n].'
              : 'Each stem h[n] equals s[n] minus the previous sample s[n-1] (assume s[-1]=0).'}
          </p>
        ) : (
          <span className="text-xs text-slate-400">Click columns on the right plot to adjust heights.</span>
        )}

        {status === 'ok' ? (
          <button
            type="button"
            onClick={handleNext}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-400 px-5 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-300 cursor-pointer"
          >
            {idx + 1 < config.rounds.length ? 'Next Conversion' : 'View Results'}
            <ArrowRight className="h-4 w-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={handleCheck}
            className="rounded-lg bg-cyan-400 px-5 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-300 cursor-pointer"
          >
            Check {isHtoS ? 's[n]' : 'h[n]'}
          </button>
        )}
      </div>
    </div>
  );
}
