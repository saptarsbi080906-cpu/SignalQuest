import { useMemo, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import type { ReconstructionLabConfig } from '../../game/types';
import { reconstructFOH, reconstructIdealSinc, reconstructZOH, sincNorm } from '../../lib/dsp';
import { OscilloscopeCanvas, type SignalTrace } from '../OscilloscopeCanvas';
import { MathFormula } from '../MathFormula';

interface ReconstructionLabPuzzleProps {
  config: ReconstructionLabConfig;
  accentHex: string;
  onCorrect: () => void;
  onMistake: () => void;
  onComplete: () => void;
}

export function ReconstructionLabPuzzle({
  config,
  accentHex,
  onCorrect,
  onMistake,
  onComplete,
}: ReconstructionLabPuzzleProps) {
  const [method, setMethod] = useState<'ideal' | 'zoh' | 'foh'>(config.defaultMethod);
  const [fs, setFs] = useState(config.initialFs);
  const [selected, setSelected] = useState<number | null>(null);
  const [status, setStatus] = useState<'idle' | 'ok' | 'bad'>('idle');

  const f0 = config.signalFreqHz;
  const Ts = 1 / fs;

  const { timeTraces, freqTraces, rmsErr } = useMemo(() => {
    const tMax = 2.0;
    const samples: Array<{ t: number; y: number }> = [];
    for (let t = 0; t <= tMax + 1e-6; t += Ts) {
      samples.push({ t, y: Math.sin(2 * Math.PI * f0 * t) });
    }
    const N = 220;
    const origPts = [];
    const recPts = [];
    const errPts = [];
    let sqErr = 0;
    for (let i = 0; i <= N; i++) {
      const t = (i / N) * tMax;
      const orig = Math.sin(2 * Math.PI * f0 * t);
      const rec =
        method === 'ideal'
          ? reconstructIdealSinc(samples, Ts, t)
          : method === 'zoh'
            ? reconstructZOH(samples, t)
            : reconstructFOH(samples, t);
      origPts.push({ t, y: orig });
      recPts.push({ t, y: rec });
      errPts.push({ t, y: orig - rec });
      sqErr += (orig - rec) * (orig - rec);
    }

    const fPts = [];
    for (let i = 0; i <= 180; i++) {
      const fn = (i / 180) * 2.5; // normalized f/fs
      const mag =
        method === 'ideal'
          ? fn <= 0.5
            ? 1
            : 0
          : method === 'zoh'
            ? Math.abs(sincNorm(fn))
            : Math.pow(Math.abs(sincNorm(fn)), 2);
      fPts.push({ t: fn, y: mag });
    }

    return {
      rmsErr: Math.sqrt(sqErr / (N + 1)),
      timeTraces: [
        { id: 'orig', label: `Original ${f0} Hz`, color: '#94a3b8', points: origPts, dashed: true, lineWidth: 1.8 },
        { id: 'rec', label: `Reconstructed (${method.toUpperCase()})`, color: accentHex, points: recPts, lineWidth: 2.5, glow: true },
        { id: 'err', label: 'Error', color: '#fb7185', points: errPts, lineWidth: 1.4, opacity: 0.7 },
      ] as SignalTrace[],
      freqTraces: [
        { id: 'hrec', label: `|H_${method}(f)|`, color: '#34d399', points: fPts, lineWidth: 2.5 },
      ] as SignalTrace[],
    };
  }, [f0, Ts, method, accentHex]);

  const quiz =
    config.defaultMethod === 'zoh'
      ? {
          prompt: 'What is the frequency response magnitude shape of a Zero-Order Hold (ZOH)?',
          options: ['|sinc(f·Ts)| — passes high-freq images weakly', 'Perfect brick-wall rectangle', '|sinc²(f·Ts)|', 'Constant all-pass 1'],
          correct: 0,
        }
      : config.defaultMethod === 'foh'
        ? {
            prompt: 'How does First-Order Hold (linear interpolation) compare to ZOH in frequency?',
            options: ['|sinc²(f·Ts)| — suppresses high-freq imaging faster than ZOH', 'Worse high-frequency leakage than ZOH', 'Adds infinite delay', 'Only works on DC signals'],
            correct: 0,
          }
        : {
            prompt: 'Which reconstruction filter achieves zero error on a bandlimited signal sampled above Nyquist?',
            options: ['Ideal sinc interpolator (brick-wall LPF)', 'Zero-order hold', 'First-order hold', 'High-pass filter'],
            correct: 0,
          };

  const handleCheck = () => {
    if (selected === null) return;
    if (selected === quiz.correct) {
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
          <div className="flex gap-2">
            {([
              ['ideal', 'Ideal (sinc)'],
              ['zoh', 'Zero-Order Hold'],
              ['foh', 'First-Order Hold'],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                disabled={config.lockMethod && key !== config.defaultMethod}
                onClick={() => setMethod(key)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer disabled:opacity-40 ${
                  method === key ? 'border-cyan-400 bg-cyan-400/15 text-cyan-200' : 'border-[#1e2a3d] text-slate-300'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <span className="font-mono text-xs text-amber-300 tabular-nums">
            RMS Error: {rmsErr.toFixed(3)}
          </span>
        </div>

        <label className="block space-y-1 text-xs">
          <div className="flex justify-between">
            <span className="text-slate-300">Sampling rate fs (Nyquist = {2 * f0} Hz)</span>
            <span className={`font-mono tabular-nums ${fs >= 2 * f0 ? 'text-emerald-300' : 'text-rose-300'}`}>
              {fs.toFixed(1)} Hz
            </span>
          </div>
          <input type="range" min={2} max={16} step={0.5} value={fs} onChange={(e) => setFs(Number(e.target.value))} className="signal-slider w-full" />
        </label>

        <div className="grid gap-4 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <OscilloscopeCanvas traces={timeTraces} tMin={0} tMax={2} yMin={-1.6} yMax={1.6} height={225} xLabel="t (s)" yLabel="x(t), x̂(t)" />
          </div>
          <div className="lg:col-span-5">
            <OscilloscopeCanvas traces={freqTraces} tMin={0} tMax={2.5} yMin={0} yMax={1.2} height={225} xLabel="f / fs" yLabel="|H(f)|" />
          </div>
        </div>

        <div className="rounded-lg border border-[#1e2a3d] bg-[#070b12] py-2 text-center">
          <MathFormula
            tex={
              method === 'ideal'
                ? 'H_{\\text{ideal}}(f) = \\operatorname{rect}(f/f_s)'
                : method === 'zoh'
                  ? '|H_{\\text{ZOH}}(f)| = |\\operatorname{sinc}(f T_s)|'
                  : '|H_{\\text{FOH}}(f)| = \\operatorname{sinc}^2(f T_s)'
            }
            display
          />
        </div>
      </div>

      <div className="rounded-xl border border-[#1e2a3d] bg-[#0f1623] p-5 space-y-3">
        <p className="text-sm font-semibold text-slate-100">{quiz.prompt}</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {quiz.options.map((opt, idx) => (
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
        {status === 'bad' && <p className="text-xs text-rose-300">Inspect the green |H(f)| plot on the right above and compare the sidelobe roll-off.</p>}
        {status === 'ok' && (
          <p className="inline-flex items-center gap-2 text-xs text-emerald-300">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            Verified! You mastered {method.toUpperCase()} reconstruction.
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
