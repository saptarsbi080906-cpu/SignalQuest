import { useMemo, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import type { ParsevalCheckConfig } from '../../game/types';
import { complexAbs, dft, parsevalFreqEnergy, parsevalTimeEnergy } from '../../lib/dsp';
import { StemPlotCanvas } from '../StemPlotCanvas';
import { MathFormula } from '../MathFormula';

interface ParsevalCheckPuzzleProps {
  config: ParsevalCheckConfig;
  accentHex: string;
  onCorrect: () => void;
  onMistake: () => void;
  onComplete: () => void;
}

export function ParsevalCheckPuzzle({
  config,
  accentHex,
  onCorrect,
  onMistake,
  onComplete,
}: ParsevalCheckPuzzleProps) {
  const [samples, setSamples] = useState<number[]>(config.samples);
  const [guess, setGuess] = useState('');
  const [status, setStatus] = useState<'idle' | 'ok' | 'bad'>('idle');

  const spectrum = useMemo(() => dft(samples), [samples]);
  const eTime = useMemo(() => parsevalTimeEnergy(samples), [samples]);
  const eFreq = useMemo(() => parsevalFreqEnergy(spectrum), [spectrum]);

  const handleVerify = () => {
    const num = Number(guess.trim());
    if (!Number.isFinite(num)) return;
    if (Math.abs(num - eTime) <= Math.max(0.25, eTime * 0.05)) {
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

        <div className="grid gap-4 lg:grid-cols-2">
          <StemPlotCanvas
            series={[{ id: 'xt', label: 'x[n] (click stems to edit)', color: accentHex, samples: samples.map((y, n) => ({ n, y })) }]}
            nMin={0}
            nMax={samples.length - 1}
            yMin={-3}
            yMax={4}
            height={220}
            xLabel="n"
            yLabel="x[n]"
            editable
            onEditSample={(n, val) => {
              setSamples((prev) => prev.map((v, i) => (i === n ? val : v)));
              setStatus('idle');
            }}
          />
          <StemPlotCanvas
            series={[{ id: 'xk', label: '|X[k]| (DFT magnitude)', color: '#34d399', samples: spectrum.map((c, k) => ({ n: k, y: complexAbs(c) })) }]}
            nMin={0}
            nMax={spectrum.length - 1}
            yMin={0}
            yMax={Math.max(4, Math.ceil(Math.max(...spectrum.map(complexAbs)) + 1))}
            height={220}
            xLabel="k"
            yLabel="|X[k]|"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-lg border border-cyan-500/30 bg-[#070b12] p-4 space-y-1">
            <span className="text-xs text-slate-400">Time-Domain Energy</span>
            <p className="font-mono text-2xl font-bold text-cyan-300 tabular-nums">
              {eTime.toFixed(2)}
            </p>
            <MathFormula tex="\sum_{n=0}^{N-1} |x[n]|^2" />
          </div>
          <div className="rounded-lg border border-emerald-500/30 bg-[#070b12] p-4 space-y-1">
            <span className="text-xs text-slate-400">Frequency-Domain Energy (÷ N)</span>
            <p className="font-mono text-2xl font-bold text-emerald-300 tabular-nums">
              {eFreq.toFixed(2)}
            </p>
            <MathFormula tex="\frac{1}{N}\sum_{k=0}^{N-1} |X[k]|^2" />
          </div>
        </div>

        <p className="text-xs text-emerald-300 font-mono">
          Match error: {Math.abs(eTime - eFreq).toExponential(1)} (exact conservation!)
        </p>
      </div>

      <div className="rounded-xl border border-[#1e2a3d] bg-[#0f1623] p-5 space-y-3">
        <label className="block space-y-1.5 text-sm">
          <span className="font-semibold text-slate-100">
            Enter the conserved signal energy E shown in both domains:
          </span>
          <input
            type="number"
            step="any"
            value={guess}
            onChange={(e) => {
              setGuess(e.target.value);
              setStatus('idle');
            }}
            placeholder={`e.g. ${eTime.toFixed(0)}`}
            className="w-48 rounded-lg border border-[#1e2a3d] bg-[#070b12] px-3 py-2 font-mono text-slate-100 focus:border-cyan-400 focus:outline-none"
          />
        </label>
        {status === 'bad' && (
          <p className="text-xs text-rose-300">Sum the squared sample heights x[n]² (matches the value shown above).</p>
        )}
        {status === 'ok' && (
          <p className="inline-flex items-center gap-2 text-xs text-emerald-300">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            Verified! Parseval&apos;s Theorem holds for every waveform you edit.
          </p>
        )}
        <div className="flex justify-end">
          {status !== 'ok' ? (
            <button
              type="button"
              onClick={handleVerify}
              className="rounded-lg bg-cyan-400 px-5 py-2 text-sm font-semibold text-slate-950 cursor-pointer"
            >
              Verify Energy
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
