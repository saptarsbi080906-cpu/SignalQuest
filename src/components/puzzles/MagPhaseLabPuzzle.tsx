import { useMemo, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import type { MagPhaseLabConfig } from '../../game/types';
import { OscilloscopeCanvas, type SignalTrace } from '../OscilloscopeCanvas';
import { MathFormula } from '../MathFormula';

interface MagPhaseLabPuzzleProps {
  config: MagPhaseLabConfig;
  accentHex: string;
  onCorrect: () => void;
  onMistake: () => void;
  onComplete: () => void;
}

const HARMONICS = [1, 2, 3, 4];

export function MagPhaseLabPuzzle({
  config,
  accentHex,
  onCorrect,
  onMistake,
  onComplete,
}: MagPhaseLabPuzzleProps) {
  const [mags, setMags] = useState([1.0, 0.5, 0.33, 0.25]);
  const [phases, setPhases] = useState([0, 0, 0, 0]); // degrees
  const [selected, setSelected] = useState<number | null>(null);
  const [status, setStatus] = useState<'idle' | 'ok' | 'bad'>('idle');

  const timeTraces = useMemo<SignalTrace[]>(() => {
    const N = 260;
    const origPts = [];
    const distPts = [];
    for (let i = 0; i <= N; i++) {
      const t = (i / N) * 2 * Math.PI;
      let yOrig = 0;
      let yDist = 0;
      for (let h = 0; h < HARMONICS.length; h++) {
        const k = HARMONICS[h];
        yOrig += mags[h] * Math.sin(k * t);
        yDist += mags[h] * Math.sin(k * t + (phases[h] * Math.PI) / 180);
      }
      origPts.push({ t, y: yOrig });
      distPts.push({ t, y: yDist });
    }
    return [
      { id: 'ref', label: 'Zero-phase (same |X|)', color: '#64748b', points: origPts, dashed: true, lineWidth: 2 },
      { id: 'dist', label: 'Phase-shifted output', color: accentHex, points: distPts, lineWidth: 2.5, glow: true },
    ];
  }, [mags, phases, accentHex]);

  const setMagAt = (idx: number, val: number) =>
    setMags((prev) => prev.map((v, i) => (i === idx ? val : v)));
  const setPhaseAt = (idx: number, val: number) =>
    setPhases((prev) => prev.map((v, i) => (i === idx ? val : v)));

  const handleScramble = () => {
    setPhases([0, 95, -130, 160]);
  };

  const handleLinearDelay = () => {
    // Linear phase slope keeps waveform shape intact, just shifted!
    setPhases([30, 60, 90, 120]);
  };

  const handleVerify = () => {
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
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-slate-200">{config.prompt}</p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleLinearDelay}
              className="rounded-lg border border-emerald-400/40 bg-emerald-400/10 px-3 py-1.5 text-xs font-medium text-emerald-200 cursor-pointer"
            >
              Linear Phase (Pure Shift)
            </button>
            <button
              type="button"
              onClick={handleScramble}
              className="rounded-lg border border-amber-400/40 bg-amber-400/10 px-3 py-1.5 text-xs font-medium text-amber-200 cursor-pointer"
            >
              Nonlinear Phase Distortion
            </button>
          </div>
        </div>

        <OscilloscopeCanvas
          traces={timeTraces}
          tMin={0}
          tMax={Math.PI * 2}
          yMin={-2.5}
          yMax={2.5}
          height={230}
          xLabel="ω₀t (rad)"
          yLabel="x(t)"
        />

        <div className="grid gap-3 sm:grid-cols-4">
          {HARMONICS.map((k, idx) => (
            <div key={k} className="rounded-lg border border-[#1e2a3d] bg-[#0a101b] p-3 space-y-2.5 text-xs">
              <p className="font-mono text-cyan-300 font-semibold">Harmonic k = {k}</p>
              <label className="block space-y-1">
                <div className="flex justify-between text-slate-400">
                  <span>|X[{k}]|</span>
                  <span className="font-mono text-slate-200 tabular-nums">{mags[idx].toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1.2}
                  step={0.05}
                  value={mags[idx]}
                  onChange={(e) => setMagAt(idx, Number(e.target.value))}
                  className="signal-slider w-full"
                />
              </label>
              <label className="block space-y-1">
                <div className="flex justify-between text-slate-400">
                  <span>∠X[{k}]</span>
                  <span className="font-mono text-amber-300 tabular-nums">{phases[idx]}°</span>
                </div>
                <input
                  type="range"
                  min={-180}
                  max={180}
                  step={5}
                  value={phases[idx]}
                  onChange={(e) => setPhaseAt(idx, Number(e.target.value))}
                  className="signal-slider w-full"
                />
              </label>
            </div>
          ))}
        </div>

        <div className="text-center rounded-lg border border-[#1e2a3d] bg-[#070b12] py-2">
          <MathFormula tex="X(j\omega) = |X(j\omega)|\,e^{j\angle X(j\omega)}" display />
        </div>
      </div>

      <div className="rounded-xl border border-[#1e2a3d] bg-[#0f1623] p-5 space-y-3">
        <p className="text-sm font-semibold text-slate-100">
          Which phase spectrum shifts a wave cleanly in time WITHOUT distorting its shape?
        </p>
        <div className="grid gap-2 sm:grid-cols-2">
          {[
            'Linear phase: ∠H(jω) = −ω·t₀ (constant group delay)',
            'Constant random phase offsets per harmonic',
            'Zero magnitude across all harmonics',
            'Quadratic phase ∠H(jω) = ω²',
          ].map((opt, idx) => (
            <button
              key={opt}
              type="button"
              onClick={() => {
                setSelected(idx);
                setStatus('idle');
              }}
              className={`rounded-lg border p-3 text-left text-xs cursor-pointer ${
                selected === idx
                  ? 'border-cyan-400 bg-cyan-400/10 text-slate-100'
                  : 'border-[#1e2a3d] bg-[#0a101b] text-slate-300'
              }`}
            >
              {opt}
            </button>
          ))}
        </div>
        {status === 'bad' && (
          <p className="text-xs text-rose-300">Click &quot;Linear Phase (Pure Shift)&quot; vs &quot;Nonlinear Phase Distortion&quot; above to compare!</p>
        )}
        {status === 'ok' && (
          <p className="inline-flex items-center gap-2 text-xs text-emerald-300">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            Correct! Linear phase keeps every harmonic aligned in time.
          </p>
        )}
        <div className="flex justify-end">
          {status !== 'ok' ? (
            <button
              type="button"
              onClick={handleVerify}
              disabled={selected === null}
              className="rounded-lg bg-cyan-400 px-5 py-2 text-sm font-semibold text-slate-950 disabled:opacity-40 cursor-pointer"
            >
              Verify Answer
            </button>
          ) : (
            <button
              type="button"
              onClick={onComplete}
              className="rounded-lg bg-emerald-400 px-5 py-2 text-sm font-semibold text-slate-950 cursor-pointer"
            >
              Continue
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
