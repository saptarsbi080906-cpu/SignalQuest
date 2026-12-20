import { useMemo, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import type { EigenfunctionLabConfig } from '../../game/types';
import { OscilloscopeCanvas, type SignalTrace } from '../OscilloscopeCanvas';
import { MathFormula } from '../MathFormula';

interface EigenfunctionLabPuzzleProps {
  config: EigenfunctionLabConfig;
  accentHex: string;
  onCorrect: () => void;
  onMistake: () => void;
  onComplete: () => void;
}

export function EigenfunctionLabPuzzle({
  config,
  accentHex,
  onCorrect,
  onMistake,
  onComplete,
}: EigenfunctionLabPuzzleProps) {
  const [inputType, setInputType] = useState<'exp' | 'square'>('exp');
  const [selected, setSelected] = useState<number | null>(null);
  const [status, setStatus] = useState<'idle' | 'ok' | 'bad'>('idle');

  // System: dy/dt + y(t) = x(t) => H(s) = 1 / (s + 1)
  const sVal = -0.3;
  const Hs = 1 / (sVal + 1); // ~1.43

  const traces = useMemo<SignalTrace[]>(() => {
    const N = 220;
    const xPts = [];
    const yPts = [];
    if (inputType === 'exp') {
      for (let i = 0; i <= N; i++) {
        const t = (i / N) * 5;
        const x = Math.exp(sVal * t);
        const y = Hs * x;
        xPts.push({ t, y });
        yPts.push({ t, y });
      }
    } else {
      let yState = 0;
      const dt = 5 / N;
      for (let i = 0; i <= N; i++) {
        const t = i * dt;
        const x = Math.sin(3 * t) >= 0 ? 1 : -1;
        yState += dt * (x - yState); // RC filter rounds off corners!
        xPts.push({ t, y: x });
        yPts.push({ t, y: yState });
      }
    }
    return [
      { id: 'in', label: inputType === 'exp' ? 'x(t) = e^{−0.3t}' : 'x(t) = square wave', color: '#94a3b8', points: xPts, dashed: true, lineWidth: 2 },
      { id: 'out', label: inputType === 'exp' ? `y(t) = ${Hs.toFixed(2)}·e^{−0.3t} (same shape!)` : 'y(t) (corners distorted!)', color: inputType === 'exp' ? '#34d399' : accentHex, points: yPts, lineWidth: 2.5, glow: true },
    ];
  }, [inputType, accentHex, Hs]);

  const handleCheck = () => {
    if (selected === null) return;
    if (selected === 0) {
      setStatus('ok');
      onCorrect();
    } else {
      setStatus('bad');
      onMistake();
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-[#1e2a3d] bg-[#0f1623] p-5 space-y-4">
        <p className="text-sm text-slate-200">{config.prompt}</p>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setInputType('exp')}
            className={`rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer ${
              inputType === 'exp' ? 'border-emerald-400 bg-emerald-400/15 text-emerald-200' : 'border-[#1e2a3d] text-slate-300'
            }`}
          >
            Eigenfunction: e^{'{st}'}
          </button>
          <button
            type="button"
            onClick={() => setInputType('square')}
            className={`rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer ${
              inputType === 'square' ? 'border-amber-400 bg-amber-400/15 text-amber-200' : 'border-[#1e2a3d] text-slate-300'
            }`}
          >
            Non-Eigenfunction: Square Wave
          </button>
        </div>

        <OscilloscopeCanvas
          traces={traces}
          tMin={0}
          tMax={5}
          yMin={-1.5}
          yMax={1.8}
          height={230}
          xLabel="t (s)"
          yLabel="x(t), y(t)"
        />

        <div className="rounded-lg border border-[#1e2a3d] bg-[#070b12] py-2.5 text-center">
          <MathFormula tex="T\{e^{st}\} = H(s)\,e^{st} \qquad T\{z^n\} = H(z)\,z^n" display />
        </div>
      </div>

      <div className="rounded-xl border border-[#1e2a3d] bg-[#0f1623] p-5 space-y-3">
        <p className="text-sm font-semibold text-slate-100">
          What makes e^{'{st}'} and zⁿ eigenfunctions of every LSI system?
        </p>
        <div className="grid gap-2 sm:grid-cols-2">
          {[
            'The output is the exact same function multiplied by constant eigenvalue H(s) or H(z)',
            'They always turn into zero output',
            'They ignore causality',
            'They only work for square waves',
          ].map((opt, idx) => (
            <button
              key={opt}
              type="button"
              onClick={() => {
                setSelected(idx);
                setStatus('idle');
              }}
              className={`rounded-lg border p-3 text-left text-xs cursor-pointer ${
                selected === idx ? 'border-cyan-400 bg-cyan-400/10 text-slate-100' : 'border-[#1e2a3d] bg-[#0a101b] text-slate-300'
              }`}
            >
              {opt}
            </button>
          ))}
        </div>
        {status === 'bad' && <p className="text-xs text-rose-300">Compare the two buttons above: only e^{'{st}'} keeps its exact shape scaled by H(s).</p>}
        {status === 'ok' && (
          <p className="inline-flex items-center gap-2 text-xs text-emerald-300">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            Verified! Eigenfunctions turn differential/difference equations into simple multiplication.
          </p>
        )}
        <div className="flex justify-end">
          {status !== 'ok' ? (
            <button type="button" onClick={handleCheck} disabled={selected === null} className="rounded-lg bg-cyan-400 px-5 py-2 text-sm font-semibold text-slate-950 disabled:opacity-40 cursor-pointer">
              Verify Answer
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
