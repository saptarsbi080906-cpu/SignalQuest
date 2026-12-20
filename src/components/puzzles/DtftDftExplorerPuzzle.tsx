import { useMemo, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import type { DtftDftExplorerConfig } from '../../game/types';
import { complexAbs, evaluateDtft, fft, hannWindow } from '../../lib/dsp';
import { OscilloscopeCanvas, type SignalTrace } from '../OscilloscopeCanvas';
import { StemPlotCanvas } from '../StemPlotCanvas';
import { MathFormula } from '../MathFormula';

interface DtftDftExplorerPuzzleProps {
  config: DtftDftExplorerConfig;
  accentHex: string;
  onCorrect: () => void;
  onMistake: () => void;
  onComplete: () => void;
}

export function DtftDftExplorerPuzzle({
  config,
  accentHex,
  onCorrect,
  onMistake,
  onComplete,
}: DtftDftExplorerPuzzleProps) {
  const [zeroPadPow, setZeroPadPow] = useState(4); // N = 2^pow => 16, 32, 64
  const [useHann, setUseHann] = useState(false);
  const [nonIntFreq, setNonIntFreq] = useState(config.mode === 'dft_leakage');
  const [answerIdx, setAnswerIdx] = useState<number | null>(null);
  const [status, setStatus] = useState<'idle' | 'ok' | 'bad'>('idle');

  const dftN = 1 << zeroPadPow;

  const baseSignal = useMemo(() => {
    if (config.mode === 'dtft') return config.sequence;
    const L = 16;
    const freqCycles = nonIntFreq ? 3.4 : 3.0;
    const raw = Array.from({ length: L }, (_, n) => Math.sin((2 * Math.PI * freqCycles * n) / L));
    if (useHann) {
      const w = hannWindow(L);
      return raw.map((v, i) => v * w[i]);
    }
    return raw;
  }, [config.mode, config.sequence, nonIntFreq, useHann]);

  const dtftTrace = useMemo<SignalTrace[]>(() => {
    const pts = [];
    const total = 240;
    for (let i = 0; i <= total; i++) {
      const omega = (i / total) * 2 * Math.PI;
      pts.push({ t: omega, y: complexAbs(evaluateDtft(baseSignal, omega)) });
    }
    return [{ id: 'dtft', label: '|X(e^{jω})| DTFT (2π-periodic)', color: accentHex, points: pts, lineWidth: 2.2 }];
  }, [baseSignal, accentHex]);

  const dftSamples = useMemo(() => {
    const padded = Array.from({ length: dftN }, (_, i) => ({
      re: i < baseSignal.length ? baseSignal[i] : 0,
      im: 0,
    }));
    const spec = fft(padded);
    return spec.map((c, k) => ({
      n: k,
      y: complexAbs(c),
    }));
  }, [baseSignal, dftN]);

  const question =
    config.mode === 'dtft'
      ? {
          prompt: 'How is the N-point DFT related to the continuous DTFT X(e^{jω})?',
          options: [
            'The DFT samples the DTFT uniformly at ω_k = 2πk / N',
            'The DFT is the derivative of the DTFT',
            'Zero-padding creates brand-new true signal frequencies',
            'The DTFT is aperiodic in ω',
          ],
          correct: 0,
        }
      : {
          prompt: 'Why does a Hann window reduce spectral leakage for non-integer cycles?',
          options: [
            'It tapers sequence endpoints smoothly to zero, suppressing discontinuity sidelobes',
            'It doubles the sampling frequency fs',
            'It removes all imaginary components',
            'It forces the signal to be strictly infinite',
          ],
          correct: 0,
        };

  const handleCheck = () => {
    if (answerIdx === null) return;
    if (answerIdx === question.correct) {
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

        <div className="flex flex-wrap items-center justify-between gap-4">
          <label className="space-y-1 text-xs min-w-[200px]">
            <div className="flex justify-between">
              <span className="text-slate-300">DFT Size N (zero-padding)</span>
              <span className="font-mono text-cyan-300 tabular-nums">{dftN} pts</span>
            </div>
            <input
              type="range"
              min={3}
              max={6}
              step={1}
              value={zeroPadPow}
              onChange={(e) => setZeroPadPow(Number(e.target.value))}
              className="signal-slider w-full"
            />
          </label>

          {config.mode === 'dft_leakage' && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setNonIntFreq((v) => !v)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer ${
                  nonIntFreq
                    ? 'border-amber-400 bg-amber-400/15 text-amber-200'
                    : 'border-emerald-400 bg-emerald-400/15 text-emerald-200'
                }`}
              >
                {nonIntFreq ? '3.4 cycles (Leakage!)' : '3.0 cycles (Bin-aligned)'}
              </button>
              <button
                type="button"
                onClick={() => setUseHann((v) => !v)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer ${
                  useHann
                    ? 'border-cyan-400 bg-cyan-400/15 text-cyan-200'
                    : 'border-[#1e2a3d] bg-[#0a101b] text-slate-300'
                }`}
              >
                {useHann ? 'Hann Window: ON' : 'Rectangular (No Window)'}
              </button>
            </div>
          )}
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <OscilloscopeCanvas
            traces={dtftTrace}
            tMin={0}
            tMax={2 * Math.PI}
            yMin={0}
            yMax={Math.max(4, Math.ceil(Math.max(...dftSamples.map((s) => s.y)) + 1))}
            height={220}
            xLabel="ω (0 to 2π rad)"
            yLabel="|X(e^{jω})|"
          />
          <StemPlotCanvas
            series={[{ id: 'dft', label: `|X[k]| (${dftN}-pt FFT)`, color: '#34d399', samples: dftSamples.slice(0, Math.min(32, dftN)) }]}
            nMin={0}
            nMax={Math.min(31, dftN - 1)}
            yMin={0}
            yMax={Math.max(4, Math.ceil(Math.max(...dftSamples.map((s) => s.y)) + 1))}
            height={220}
            xLabel="bin k"
            yLabel="|X[k]|"
          />
        </div>

        <div className="rounded-lg border border-[#1e2a3d] bg-[#070b12] py-2 text-center">
          <MathFormula tex="X[k] = \left. X(e^{j\omega}) \right|_{\omega = \frac{2\pi k}{N}}" display />
        </div>
      </div>

      <div className="rounded-xl border border-[#1e2a3d] bg-[#0f1623] p-5 space-y-3">
        <p className="text-sm font-semibold text-slate-100">{question.prompt}</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {question.options.map((opt, idx) => (
            <button
              key={opt}
              type="button"
              onClick={() => {
                setAnswerIdx(idx);
                setStatus('idle');
              }}
              className={`rounded-lg border p-3 text-left text-xs cursor-pointer ${
                answerIdx === idx
                  ? 'border-cyan-400 bg-cyan-400/10 text-slate-100'
                  : 'border-[#1e2a3d] bg-[#0a101b] text-slate-300'
              }`}
            >
              {opt}
            </button>
          ))}
        </div>
        {status === 'bad' && (
          <p className="text-xs text-rose-300">Toggle zero-padding and the Hann window above to observe how the spectrum changes.</p>
        )}
        {status === 'ok' && (
          <p className="inline-flex items-center gap-2 text-xs text-emerald-300">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            Verified! You now see how DTFT, DFT, zero-padding, and windowing fit together.
          </p>
        )}
        <div className="flex justify-end">
          {status !== 'ok' ? (
            <button
              type="button"
              onClick={handleCheck}
              disabled={answerIdx === null}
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
