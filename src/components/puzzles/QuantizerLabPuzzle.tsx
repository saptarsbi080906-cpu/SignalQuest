import { useMemo, useState } from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';
import type { QuantizerLabConfig } from '../../game/types';
import { sampleFunction } from '../../lib/dsp';
import { OscilloscopeCanvas } from '../OscilloscopeCanvas';

type SignalClass = 'analog' | 'discrete_time' | 'quantized_ct' | 'digital';

const CLASS_META: Array<{ id: SignalClass; label: string; desc: string }> = [
  { id: 'analog', label: 'Analog', desc: 'Continuous time · Continuous amplitude' },
  { id: 'discrete_time', label: 'Discrete-time', desc: 'Sampled time · Continuous amplitude' },
  { id: 'quantized_ct', label: 'Quantized CT', desc: 'Continuous time · Discrete amplitude' },
  { id: 'digital', label: 'Digital', desc: 'Sampled time · Discrete amplitude' },
];

function quantizeValue(y: number, bits: number, vMax = 1.0): number {
  const levels = Math.pow(2, bits);
  const step = (2 * vMax) / Math.max(1, levels - 1);
  const clamped = Math.max(-vMax, Math.min(vMax, y));
  return Math.round((clamped + vMax) / step) * step - vMax;
}

interface QuantizerLabPuzzleProps {
  config: QuantizerLabConfig;
  accentHex: string;
  onCorrect: () => void;
  onMistake: () => void;
  onComplete: () => void;
}

export function QuantizerLabPuzzle({
  config,
  accentHex,
  onCorrect,
  onMistake,
  onComplete,
}: QuantizerLabPuzzleProps) {
  const [fs, setFs] = useState(config.initialFs);
  const [bits, setBits] = useState(config.initialBits);
  const [activeClass, setActiveClass] = useState<SignalClass>('analog');
  const [status, setStatus] = useState<'idle' | 'ok' | 'bad'>('idle');

  const duration = 1.0;
  const f0 = config.signalFreqHz;
  const levels = Math.pow(2, bits);
  const sqnrDb = 6.02 * bits + 1.76;

  const analogSamples = useMemo(
    () => sampleFunction((t) => Math.sin(2 * Math.PI * f0 * t), 0, duration, 320),
    [f0]
  );

  const quantizedCtSamples = useMemo(
    () =>
      sampleFunction(
        (t) => quantizeValue(Math.sin(2 * Math.PI * f0 * t), bits, 1),
        0,
        duration,
        320
      ),
    [f0, bits]
  );

  const discreteSamples = useMemo(() => {
    const Ts = 1 / Math.max(2, fs);
    const pts: Array<{ t: number; y: number }> = [];
    for (let t = 0; t <= duration + 1e-6; t += Ts) {
      const val = Math.sin(2 * Math.PI * f0 * t);
      pts.push({ t, y: activeClass === 'digital' ? quantizeValue(val, bits, 1) : val });
    }
    // Render staircase/sample-and-hold line for clear visual comparison
    const held: Array<{ t: number; y: number }> = [];
    for (let i = 0; i < pts.length; i++) {
      held.push(pts[i]);
      if (i + 1 < pts.length) {
        held.push({ t: pts[i + 1].t, y: pts[i].y });
      }
    }
    return held;
  }, [f0, fs, bits, activeClass]);

  const errorSamples = useMemo(
    () =>
      analogSamples.map((pt, i) => ({
        t: pt.t,
        y: quantizedCtSamples[i].y - pt.y,
      })),
    [analogSamples, quantizedCtSamples]
  );

  const activeTracePoints =
    activeClass === 'analog'
      ? analogSamples
      : activeClass === 'quantized_ct'
        ? quantizedCtSamples
        : discreteSamples;

  const handleVerify = () => {
    const ok =
      activeClass === config.targetClass &&
      bits >= config.minBitsRequired &&
      fs >= config.minFsRequired;
    if (ok) {
      setStatus('ok');
      onCorrect();
    } else {
      setStatus('bad');
      onMistake();
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-[#1e2a3d] bg-[#0f1623] px-5 py-3.5 text-sm text-slate-200">
        {config.prompt}
      </div>

      {/* 4 Signal Class Selector */}
      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        {CLASS_META.map((c) => {
          const active = activeClass === c.id;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => {
                setActiveClass(c.id);
                setStatus('idle');
              }}
              className={`rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                active
                  ? 'border-cyan-400 bg-cyan-400/12 text-slate-50'
                  : 'border-[#1e2a3d] bg-[#0f1623] text-slate-300 hover:border-slate-600'
              }`}
            >
              <p className="font-display text-sm font-semibold">{c.label}</p>
              <p className="text-[11px] text-slate-400 mt-0.5">{c.desc}</p>
            </button>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-12 items-start">
        <div className="lg:col-span-8 space-y-4">
          <OscilloscopeCanvas
            traces={[
              {
                id: 'ref',
                label: 'Analog reference x(t)',
                color: '#64748b',
                points: analogSamples,
                dashed: true,
                lineWidth: 1.6,
                opacity: 0.75,
              },
              {
                id: 'active',
                label: CLASS_META.find((c) => c.id === activeClass)?.label ?? 'Signal',
                color: accentHex,
                points: activeTracePoints,
                lineWidth: 2.6,
                glow: true,
              },
            ]}
            tMin={0}
            tMax={duration}
            yMin={-1.4}
            yMax={1.4}
            height={250}
            ariaLabel="Quantized and sampled signal comparison plot"
          />

          <OscilloscopeCanvas
            traces={[
              {
                id: 'qerr',
                label: 'Quantization error e(t) = x_q(t) − x(t)',
                color: '#fb7185',
                points: errorSamples,
                lineWidth: 2,
              },
            ]}
            tMin={0}
            tMax={duration}
            yMin={-0.6}
            yMax={0.6}
            height={160}
            yLabel="e(t)"
            ariaLabel="Quantization error waveform"
          />
        </div>

        <div className="lg:col-span-4 rounded-xl border border-[#1e2a3d] bg-[#0f1623] p-5 space-y-5">
          <h3 className="text-base font-semibold text-slate-100">ADC Controls</h3>

          <label className="block space-y-2">
            <div className="flex justify-between text-xs">
              <span className="text-slate-300">Sampling rate (f_s)</span>
              <span className="font-mono text-slate-100 tabular-nums">{fs} Hz</span>
            </div>
            <input
              type="range"
              min={4}
              max={48}
              step={2}
              value={fs}
              onChange={(e) => {
                setFs(Number(e.target.value));
                setStatus('idle');
              }}
              className="signal-slider"
              style={{ '--slider-accent': '#34d399' } as React.CSSProperties}
            />
          </label>

          <label className="block space-y-2">
            <div className="flex justify-between text-xs">
              <span className="text-slate-300">Bit depth (B)</span>
              <span className="font-mono text-slate-100 tabular-nums">
                {bits} bits ({levels} levels)
              </span>
            </div>
            <input
              type="range"
              min={1}
              max={6}
              step={1}
              value={bits}
              onChange={(e) => {
                setBits(Number(e.target.value));
                setStatus('idle');
              }}
              className="signal-slider"
              style={{ '--slider-accent': '#fbbf24' } as React.CSSProperties}
            />
          </label>

          <div className="grid grid-cols-2 gap-3 border-t border-[#1e2a3d] pt-4 text-xs">
            <div>
              <span className="text-slate-500">Levels (2^B)</span>
              <p className="font-mono text-base font-semibold text-slate-100 tabular-nums">
                {levels}
              </p>
            </div>
            <div>
              <span className="text-slate-500">Ideal SQNR</span>
              <p className="font-mono text-base font-semibold text-cyan-300 tabular-nums">
                {sqnrDb.toFixed(1)} dB
              </p>
            </div>
          </div>

          {status === 'ok' && (
            <p className="inline-flex items-center gap-1.5 text-xs text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" /> Digital signal locked cleanly!
            </p>
          )}
          {status === 'bad' && (
            <p className="inline-flex items-start gap-1.5 text-xs text-amber-200">
              <XCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-400" />
              <span>
                Select <strong>Digital</strong>, set f_s ≥ {config.minFsRequired} Hz, and B ≥ {config.minBitsRequired} bits.
              </span>
            </p>
          )}

          {status === 'ok' ? (
            <button
              type="button"
              onClick={onComplete}
              className="w-full rounded-lg bg-emerald-400 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-emerald-300 cursor-pointer"
            >
              View Results
            </button>
          ) : (
            <button
              type="button"
              onClick={handleVerify}
              className="w-full rounded-lg bg-cyan-400 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-cyan-300 cursor-pointer"
            >
              Verify Signal Setup
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
