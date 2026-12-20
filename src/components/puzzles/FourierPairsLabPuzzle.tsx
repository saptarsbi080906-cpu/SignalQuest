import { useMemo, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import type { FourierPairsConfig } from '../../game/types';
import { sincNorm } from '../../lib/dsp';
import { OscilloscopeCanvas, type SignalTrace } from '../OscilloscopeCanvas';
import { MathFormula } from '../MathFormula';

interface FourierPairsLabPuzzleProps {
  config: FourierPairsConfig;
  accentHex: string;
  onCorrect: () => void;
  onMistake: () => void;
  onComplete: () => void;
}

type PairKey = 'rect' | 'exp' | 'gaussian' | 'impulse' | 'cosine';

const PAIRS: Array<{ key: PairKey; label: string; tex: string }> = [
  { key: 'rect', label: 'Rect ↔ Sinc', tex: '\\operatorname{rect}(t/T) \\xleftrightarrow{\\mathcal{F}} T\\operatorname{sinc}(fT)' },
  { key: 'exp', label: 'Decay Exp', tex: 'e^{-at}u(t) \\xleftrightarrow{\\mathcal{F}} \\frac{1}{a + j\\omega}' },
  { key: 'gaussian', label: 'Gaussian', tex: 'e^{-t^2/2} \\xleftrightarrow{\\mathcal{F}} \\sqrt{2\\pi}\\,e^{-\\omega^2/2}' },
  { key: 'impulse', label: 'Impulse ↔ 1', tex: '\\delta(t) \\xleftrightarrow{\\mathcal{F}} 1' },
  { key: 'cosine', label: 'Cosine ↔ 2 Impulses', tex: '\\cos(\\omega_0 t) \\xleftrightarrow{\\mathcal{F}} \\pi[\\delta(\\omega-\\omega_0)+\\delta(\\omega+\\omega_0)]' },
];

export function FourierPairsLabPuzzle({
  config,
  accentHex,
  onCorrect,
  onMistake,
  onComplete,
}: FourierPairsLabPuzzleProps) {
  const [pairKey, setPairKey] = useState<PairKey>('rect');
  const [shift, setShift] = useState(0); // time shift t0
  const [scale, setScale] = useState(1); // time scale a
  const [modFreq, setModFreq] = useState(0); // modulation wc
  const [convMulMode, setConvMulMode] = useState<'time_conv' | 'freq_mul'>('time_conv');
  const [selectedOpt, setSelectedOpt] = useState<number | null>(null);
  const [status, setStatus] = useState<'idle' | 'ok' | 'bad'>('idle');

  const activePair = PAIRS.find((p) => p.key === pairKey) ?? PAIRS[0];

  const { timeTraces, freqTraces } = useMemo<{
    timeTraces: SignalTrace[];
    freqTraces: SignalTrace[];
  }>(() => {
    const N = 280;
    const tPts = [];
    const fMagPts = [];
    const fPhasePts = [];

    if (config.mode === 'conv_mul') {
      for (let i = 0; i <= N; i++) {
        const t = -4 + (8 * i) / N;
        const val =
          convMulMode === 'time_conv'
            ? Math.max(0, 1 - Math.abs(t / 2)) // rect * rect = triangle
            : Math.pow(sincNorm(t), 2); // sinc^2 in frequency
        tPts.push({ t, y: val });
      }
      for (let i = 0; i <= N; i++) {
        const w = -6 + (12 * i) / N;
        const val =
          convMulMode === 'time_conv'
            ? Math.pow(sincNorm(w * 0.5), 2)
            : Math.max(0, 1 - Math.abs(w / 3));
        fMagPts.push({ t: w, y: val });
      }
      return {
        timeTraces: [
          {
            id: 'cm-t',
            label: convMulMode === 'time_conv' ? 'rect * rect = triangle' : 'sinc²(t)',
            color: accentHex,
            points: tPts,
            lineWidth: 2.5,
          },
        ],
        freqTraces: [
          {
            id: 'cm-f',
            label: convMulMode === 'time_conv' ? 'sinc²(ω) (product!)' : 'rect * rect (triangle!)',
            color: '#34d399',
            points: fMagPts,
            lineWidth: 2.5,
          },
        ],
      };
    }

    const evalTime = (tRaw: number) => {
      const t = (tRaw - shift) * scale;
      let env = 0;
      if (pairKey === 'rect') env = Math.abs(t) <= 0.75 ? 1 : 0;
      else if (pairKey === 'exp') env = t >= 0 ? Math.exp(-1.1 * t) : 0;
      else if (pairKey === 'gaussian') env = Math.exp(-t * t * 0.9);
      else if (pairKey === 'impulse') env = Math.exp(-Math.pow(t / 0.08, 2)) * 1.4;
      else env = Math.cos(2.4 * t);
      return env * (modFreq > 0 ? Math.cos(modFreq * tRaw) : 1);
    };

    const evalSpecMag = (wRaw: number) => {
      const evalSingle = (w: number) => {
        const ws = w / Math.max(0.35, scale);
        if (pairKey === 'rect') return Math.abs(sincNorm(ws * 0.5)) / scale;
        if (pairKey === 'exp') return (1 / Math.hypot(1.1, ws)) / scale;
        if (pairKey === 'gaussian') return Math.exp(-ws * ws * 0.25) / scale;
        if (pairKey === 'impulse') return 0.9;
        return (
          Math.exp(-Math.pow((ws - 2.4) / 0.22, 2)) +
          Math.exp(-Math.pow((ws + 2.4) / 0.22, 2))
        ) * 0.9;
      };
      if (modFreq > 0) {
        return 0.5 * (evalSingle(wRaw - modFreq) + evalSingle(wRaw + modFreq));
      }
      return evalSingle(wRaw);
    };

    for (let i = 0; i <= N; i++) {
      const t = -4 + (8 * i) / N;
      tPts.push({ t, y: evalTime(t) });
    }
    for (let i = 0; i <= N; i++) {
      const w = -8 + (16 * i) / N;
      fMagPts.push({ t: w, y: evalSpecMag(w) });
      // Linear phase ramp from time shift t0
      const phaseWrapped = ((-w * shift) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI;
      fPhasePts.push({ t: w, y: phaseWrapped / Math.PI });
    }

    return {
      timeTraces: [{ id: 't', label: 'x(t)', color: accentHex, points: tPts, lineWidth: 2.5 }],
      freqTraces: [
        { id: 'fm', label: '|X(jω)|', color: '#34d399', points: fMagPts, lineWidth: 2.5 },
        ...(Math.abs(shift) > 0.05
          ? [{ id: 'fp', label: '∠phase ramp (÷π)', color: '#fbbf24', points: fPhasePts, dashed: true, lineWidth: 1.5, opacity: 0.7 }]
          : []),
      ],
    };
  }, [config.mode, convMulMode, pairKey, shift, scale, modFreq, accentHex]);

  const quiz =
    config.mode === 'conv_mul'
      ? {
          prompt: 'Convolution in time (x * h) equals what operation in the frequency domain?',
          options: [
            'Pointwise multiplication X(jω)·H(jω)',
            'Pointwise addition X(jω) + H(jω)',
            'Time reversal',
            'Differentiation',
          ],
          correct: 0,
        }
      : {
          prompt: 'When you compress a signal in time (increase scale a > 1), what happens to |X(jω)|?',
          options: [
            'It expands (stretches wider) in frequency',
            'It compresses narrower in frequency',
            'It disappears completely',
            'It stays completely unchanged',
          ],
          correct: 0,
        };

  const handleCheck = () => {
    if (selectedOpt === null) return;
    if (selectedOpt === quiz.correct) {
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

        {config.mode === 'conv_mul' ? (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setConvMulMode('time_conv')}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer ${
                convMulMode === 'time_conv'
                  ? 'border-cyan-400 bg-cyan-400/15 text-cyan-200'
                  : 'border-[#1e2a3d] text-slate-400'
              }`}
            >
              Time Convolution ↔ Freq Multiplication
            </button>
            <button
              type="button"
              onClick={() => setConvMulMode('freq_mul')}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer ${
                convMulMode === 'freq_mul'
                  ? 'border-emerald-400 bg-emerald-400/15 text-emerald-200'
                  : 'border-[#1e2a3d] text-slate-400'
              }`}
            >
              Time Multiplication ↔ Freq Convolution
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {PAIRS.map((p) => (
              <button
                key={p.key}
                type="button"
                onClick={() => setPairKey(p.key)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer ${
                  pairKey === p.key
                    ? 'border-cyan-400 bg-cyan-400/15 text-cyan-200'
                    : 'border-[#1e2a3d] bg-[#0a101b] text-slate-300'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        )}

        <div className="rounded-lg border border-[#1e2a3d] bg-[#070b12] px-4 py-2.5 text-center">
          <MathFormula
            tex={
              config.mode === 'conv_mul'
                ? convMulMode === 'time_conv'
                  ? 'x(t) * h(t) \\xleftrightarrow{\\mathcal{F}} X(j\\omega) H(j\\omega)'
                  : 'x(t) h(t) \\xleftrightarrow{\\mathcal{F}} \\frac{1}{2\\pi} X(j\\omega) * H(j\\omega)'
                : activePair.tex
            }
            display
          />
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <OscilloscopeCanvas
            traces={timeTraces}
            tMin={-4}
            tMax={4}
            yMin={-1.5}
            yMax={1.6}
            height={220}
            xLabel="Time t"
            yLabel="x(t)"
          />
          <OscilloscopeCanvas
            traces={freqTraces}
            tMin={config.mode === 'conv_mul' ? -6 : -8}
            tMax={config.mode === 'conv_mul' ? 6 : 8}
            yMin={-1.1}
            yMax={1.5}
            height={220}
            xLabel="ω (rad/s)"
            yLabel="|X(jω)|"
          />
        </div>

        {config.mode === 'gallery' && (
          <div className="grid gap-4 sm:grid-cols-3 pt-1">
            <label className="space-y-1 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-300">Time Shift t₀ (phase ramp)</span>
                <span className="font-mono text-amber-300 tabular-nums">{shift.toFixed(1)} s</span>
              </div>
              <input
                type="range"
                min={-2}
                max={2}
                step={0.1}
                value={shift}
                onChange={(e) => setShift(Number(e.target.value))}
                className="signal-slider w-full"
              />
            </label>
            <label className="space-y-1 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-300">Time Scale a</span>
                <span className="font-mono text-cyan-300 tabular-nums">{scale.toFixed(1)}×</span>
              </div>
              <input
                type="range"
                min={0.5}
                max={2.2}
                step={0.1}
                value={scale}
                onChange={(e) => setScale(Number(e.target.value))}
                className="signal-slider w-full"
              />
            </label>
            <label className="space-y-1 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-300">Modulation ωc</span>
                <span className="font-mono text-emerald-300 tabular-nums">{modFreq.toFixed(1)}</span>
              </div>
              <input
                type="range"
                min={0}
                max={4}
                step={0.2}
                value={modFreq}
                onChange={(e) => setModFreq(Number(e.target.value))}
                className="signal-slider w-full"
              />
            </label>
          </div>
        )}
      </div>

      <div className="rounded-xl border border-[#1e2a3d] bg-[#0f1623] p-5 space-y-3">
        <p className="text-sm font-semibold text-slate-100">{quiz.prompt}</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {quiz.options.map((opt, idx) => (
            <button
              key={opt}
              type="button"
              onClick={() => {
                setSelectedOpt(idx);
                setStatus('idle');
              }}
              className={`rounded-lg border p-3 text-left text-xs cursor-pointer ${
                selectedOpt === idx
                  ? 'border-cyan-400 bg-cyan-400/10 text-slate-100'
                  : 'border-[#1e2a3d] bg-[#0a101b] text-slate-300 hover:border-slate-500'
              }`}
            >
              {opt}
            </button>
          ))}
        </div>
        {status === 'bad' && (
          <p className="text-xs text-rose-300">Try dragging the sliders above to see the inverse time–frequency relationship.</p>
        )}
        {status === 'ok' && (
          <p className="inline-flex items-center gap-2 text-xs text-emerald-300">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            Correct! That property powers fast FFT filtering.
          </p>
        )}
        <div className="flex justify-end">
          {status !== 'ok' ? (
            <button
              type="button"
              onClick={handleCheck}
              disabled={selectedOpt === null}
              className="rounded-lg bg-cyan-400 px-5 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-300 disabled:opacity-40 cursor-pointer"
            >
              Verify Answer
            </button>
          ) : (
            <button
              type="button"
              onClick={onComplete}
              className="rounded-lg bg-emerald-400 px-5 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-300 cursor-pointer"
            >
              Continue
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
