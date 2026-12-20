import { useMemo, useState } from 'react';
import { CheckCircle2, ShieldCheck } from 'lucide-react';
import type { SampledSpectrumConfig } from '../../game/types';
import { OscilloscopeCanvas, type SignalTrace } from '../OscilloscopeCanvas';
import { MathFormula } from '../MathFormula';

interface SampledSpectrumPuzzleProps {
  config: SampledSpectrumConfig;
  accentHex: string;
  onCorrect: () => void;
  onMistake: () => void;
  onComplete: () => void;
}

export function SampledSpectrumPuzzle({
  config,
  accentHex,
  onCorrect,
  onMistake,
  onComplete,
}: SampledSpectrumPuzzleProps) {
  const [fs, setFs] = useState(config.initialFs);
  const [antiAliasOn, setAntiAliasOn] = useState(config.antiAliasingDefault ?? false);
  const [status, setStatus] = useState<'idle' | 'ok' | 'bad'>('idle');

  const fMaxEff = antiAliasOn ? Math.min(config.fMaxHz, fs * 0.45) : config.fMaxHz;
  const aliasing = fs < 2 * fMaxEff;

  const traces = useMemo<SignalTrace[]>(() => {
    const N = 260;
    const fMin = -25;
    const fMax = 25;
    const basePts = [];
    const repPts = [];
    const tri = (f: number, center: number, bw: number) => Math.max(0, 1 - Math.abs(f - center) / Math.max(0.4, bw));

    for (let i = 0; i <= N; i++) {
      const f = fMin + ((fMax - fMin) * i) / N;
      basePts.push({ t: f, y: tri(f, 0, fMaxEff) });
      let rep = 0;
      for (let k = -3; k <= 3; k++) {
        if (k === 0) continue;
        rep = Math.max(rep, tri(f, k * fs, fMaxEff));
      }
      repPts.push({ t: f, y: rep });
    }

    return [
      { id: 'base', label: 'Baseband X(f)', color: accentHex, points: basePts, lineWidth: 2.5, glow: true },
      { id: 'rep', label: `Replicas X(f ± k·${fs.toFixed(0)} Hz)`, color: aliasing ? '#fb7185' : '#34d399', points: repPts, lineWidth: 2, dashed: aliasing },
    ];
  }, [fs, fMaxEff, aliasing, accentHex]);

  const handleVerify = () => {
    if (!aliasing) {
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

        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="flex-1 min-w-[240px] space-y-1 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-300">Sampling rate fs (signal bandwidth f_max = {config.fMaxHz} Hz)</span>
              <span className={`font-mono tabular-nums ${aliasing ? 'text-rose-300' : 'text-emerald-300'}`}>
                fs = {fs.toFixed(1)} Hz · {aliasing ? 'OVERLAP (Aliasing)' : 'Clean Separation'}
              </span>
            </div>
            <input type="range" min={4} max={24} step={0.5} value={fs} onChange={(e) => { setFs(Number(e.target.value)); setStatus('idle'); }} className="signal-slider w-full" />
          </label>

          <button
            type="button"
            onClick={() => { setAntiAliasOn((v) => !v); setStatus('idle'); }}
            className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-medium cursor-pointer ${
              antiAliasOn ? 'border-emerald-400 bg-emerald-400/15 text-emerald-200' : 'border-[#1e2a3d] bg-[#0a101b] text-slate-300'
            }`}
          >
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            Anti-Aliasing Filter: {antiAliasOn ? 'ON' : 'OFF'}
          </button>
        </div>

        <OscilloscopeCanvas traces={traces} tMin={-25} tMax={25} yMin={0} yMax={1.25} height={240} xLabel="Frequency f (Hz)" yLabel="|X_s(f)|" />

        <div className="rounded-lg border border-[#1e2a3d] bg-[#070b12] py-2 text-center">
          <MathFormula tex="X_s(f) = f_s \sum_{k=-\infty}^{\infty} X(f - k f_s)" display />
        </div>

        {status === 'bad' && (
          <p className="text-xs text-rose-300">
            Spectral replicas still overlap! Raise fs ≥ {2 * config.fMaxHz} Hz OR enable the anti-aliasing pre-filter.
          </p>
        )}
        {status === 'ok' && (
          <p className="inline-flex items-center gap-2 text-xs text-emerald-300">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            Verified! No spectral overlap remains.
          </p>
        )}

        <div className="flex justify-end">
          {status !== 'ok' ? (
            <button type="button" onClick={handleVerify} className="rounded-lg bg-cyan-400 px-5 py-2 text-sm font-semibold text-slate-950 cursor-pointer">
              Confirm Clean Spectrum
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
