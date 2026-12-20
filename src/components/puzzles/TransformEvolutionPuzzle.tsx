import { useMemo, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import type { TransformEvolutionConfig } from '../../game/types';
import { OscilloscopeCanvas, type SignalTrace } from '../OscilloscopeCanvas';
import { MathFormula } from '../MathFormula';

interface TransformEvolutionPuzzleProps {
  config: TransformEvolutionConfig;
  accentHex: string;
  onCorrect: () => void;
  onMistake: () => void;
  onComplete: () => void;
}

export function TransformEvolutionPuzzle({
  config,
  accentHex,
  onCorrect,
  onMistake,
  onComplete,
}: TransformEvolutionPuzzleProps) {
  const [sigma, setSigma] = useState(0); // sigma = 0 is Fourier!
  const [domainView, setDomainView] = useState<'fourier' | 'laplace' | 'z'>('fourier');
  const [selected, setSelected] = useState<number | null>(null);
  const [status, setStatus] = useState<'idle' | 'ok' | 'bad'>('idle');

  const dampedTraces = useMemo<SignalTrace[]>(() => {
    const N = 220;
    const rawPts = [];
    const envPts = [];
    for (let i = 0; i <= N; i++) {
      const t = (i / N) * 6;
      const base = Math.exp(0.35 * t) * Math.cos(3 * t); // slightly growing without sigma damping!
      const damped = base * Math.exp(-sigma * t);
      rawPts.push({ t, y: Math.max(-4, Math.min(4, base)) });
      envPts.push({ t, y: Math.max(-4, Math.min(4, damped)) });
    }
    return [
      { id: 'raw', label: 'Original x(t) = e^{0.35t}cos(3t)', color: '#64748b', points: rawPts, dashed: true, lineWidth: 1.8 },
      { id: 'damp', label: `Damped x(t)·e^{−${sigma.toFixed(2)}t}`, color: accentHex, points: envPts, lineWidth: 2.5, glow: true },
    ];
  }, [sigma, accentHex]);

  const handleStage = (stage: 'fourier' | 'laplace' | 'z') => {
    setDomainView(stage);
    if (stage === 'fourier') setSigma(0);
    if (stage === 'laplace') setSigma(0.8);
    if (stage === 'z') setSigma(0.5);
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

  const stageTex =
    domainView === 'fourier'
      ? 'X(j\\omega) = \\left. X(s) \\right|_{s = j\\omega\\;(\\sigma=0)}'
      : domainView === 'laplace'
        ? 'X(\\sigma + j\\omega) = \\mathcal{F}\\{x(t) e^{-\\sigma t}\\}'
        : 'X(z) = \\left. X_s(s) \\right|_{z = e^{sT}}';

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-[#1e2a3d] bg-[#0f1623] p-5 space-y-4">
        <p className="text-sm text-slate-200">{config.prompt}</p>

        <div className="flex flex-wrap gap-2">
          {[
            { id: 'fourier' as const, label: '1. Fourier (σ = 0)' },
            { id: 'laplace' as const, label: '2. Laplace (s = σ + jω)' },
            { id: 'z' as const, label: '3. Z-Transform (z = e^{sT})' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleStage(item.id)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer ${
                domainView === item.id
                  ? 'border-cyan-400 bg-cyan-400/15 text-cyan-200'
                  : 'border-[#1e2a3d] bg-[#0a101b] text-slate-300'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="rounded-lg border border-[#1e2a3d] bg-[#070b12] py-3 text-center">
          <MathFormula tex={stageTex} display />
        </div>

        <OscilloscopeCanvas
          traces={dampedTraces}
          tMin={0}
          tMax={6}
          yMin={-3.2}
          yMax={3.2}
          height={230}
          xLabel="t (s)"
          yLabel="x(t)·e^{-σt}"
        />

        <label className="block space-y-1 text-xs">
          <div className="flex justify-between">
            <span className="text-slate-300">Laplace damping factor σ</span>
            <span className={`font-mono tabular-nums ${sigma > 0.35 ? 'text-emerald-300' : 'text-amber-300'}`}>
              σ = {sigma.toFixed(2)} {sigma > 0.35 ? '(Converges in ROC!)' : '(Fourier diverges!)'}
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={1.5}
            step={0.05}
            value={sigma}
            onChange={(e) => setSigma(Number(e.target.value))}
            className="signal-slider w-full"
          />
        </label>
      </div>

      <div className="rounded-xl border border-[#1e2a3d] bg-[#0f1623] p-5 space-y-3">
        <p className="text-sm font-semibold text-slate-100">
          Why can the Laplace transform analyze growing signals that break the Fourier transform?
        </p>
        <div className="grid gap-2 sm:grid-cols-2">
          {[
            'Multiplying by e^{−σt} tames exponential growth so the integral converges for σ > σ₀',
            'It deletes all negative frequencies',
            'It converts analog waves into square waves',
            'It only integrates from 0 to 1 second',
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
        {status === 'bad' && <p className="text-xs text-rose-300">Slide σ above 0.35 to watch the growing wave converge smoothly!</p>}
        {status === 'ok' && (
          <p className="inline-flex items-center gap-2 text-xs text-emerald-300">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            Verified! Fourier is simply the slice σ = 0 inside Laplace, and Z maps s via z = e^{'{sT}'}.
          </p>
        )}
        <div className="flex justify-end">
          {status !== 'ok' ? (
            <button type="button" onClick={handleVerify} disabled={selected === null} className="rounded-lg bg-cyan-400 px-5 py-2 text-sm font-semibold text-slate-950 disabled:opacity-40 cursor-pointer">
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
