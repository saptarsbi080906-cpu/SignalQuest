import { useMemo, useState } from 'react';
import { Box, CheckCircle2, XCircle } from 'lucide-react';
import type { ImpulseDetectiveConfig } from '../../game/types';
import { convolveDiscrete } from '../../lib/dsp';
import { StemPlotCanvas } from '../StemPlotCanvas';

interface ImpulseDetectivePuzzleProps {
  config: ImpulseDetectiveConfig;
  accentHex: string;
  onCorrect: () => void;
  onMistake: () => void;
  onComplete: () => void;
}

type ProbeType = 'impulse' | 'step' | 'custom';

export function ImpulseDetectivePuzzle({
  config,
  accentHex,
  onCorrect,
  onMistake,
  onComplete,
}: ImpulseDetectivePuzzleProps) {
  const [probe, setProbe] = useState<ProbeType>('step');
  const [customX, setCustomX] = useState<number[]>([1, 2, 0, 0]);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [sketchH, setSketchH] = useState<number[]>(() =>
    new Array(config.hiddenH.length).fill(0)
  );
  const [status, setStatus] = useState<'idle' | 'ok' | 'bad'>('idle');

  const activeInput = useMemo(() => {
    if (probe === 'impulse') return [1, 0, 0, 0];
    if (probe === 'step') return [1, 1, 1, 1];
    return customX;
  }, [probe, customX]);

  const outputY = useMemo(
    () => convolveDiscrete(activeInput, config.hiddenH),
    [activeInput, config.hiddenH]
  );

  const tol = config.tolerance ?? 0.05;

  const arraysMatch = (a: number[], b: number[]) =>
    a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) <= tol);

  const handleCheck = () => {
    let ok = false;
    if (config.mode === 'choice' && config.options && selectedOption !== null) {
      ok = arraysMatch(config.options[selectedOption].values, config.hiddenH);
    } else if (config.mode === 'sketch') {
      ok = arraysMatch(sketchH, config.hiddenH);
    }
    if (ok) {
      setStatus('ok');
      onCorrect();
    } else {
      setStatus('bad');
      onMistake();
    }
  };

  const maxY = Math.max(4, ...outputY.map(Math.abs), ...config.hiddenH.map(Math.abs)) + 1;

  return (
    <div className="space-y-5">
      {/* Black-box Probe Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#1e2a3d] bg-[#0f1623] px-5 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-violet-400/40 bg-violet-400/10">
            <Box className="h-5 w-5 text-violet-300" aria-hidden="true" />
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-100">Mystery LTI Black Box</p>
            <p className="text-xs text-slate-400">
              Send an input signal to observe <span className="font-mono text-slate-200">y[n] = (x * h)[n]</span>.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-[#1e2a3d] bg-[#080c14] p-1 text-xs">
          {([
            ['impulse', 'Impulse δ[n]'],
            ['step', 'Step u[n]'],
            ['custom', 'Custom x[n]'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setProbe(key)}
              className={`rounded-md px-3 py-1.5 font-medium transition-colors cursor-pointer ${
                probe === key
                  ? 'bg-violet-400 text-slate-950'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Side-by-side Input & Output Stem Plots */}
      <div className="grid gap-4 md:grid-cols-2">
        <StemPlotCanvas
          series={[
            {
              id: 'probe-x',
              label: `Probe input x[n]`,
              color: '#38bdf8',
              samples: activeInput.map((y, n) => ({ n, y })),
            },
          ]}
          nMin={0}
          nMax={3}
          yMin={-2}
          yMax={4}
          editable={probe === 'custom'}
          onEditSample={(n, v) =>
            setCustomX((prev) => prev.map((val, i) => (i === n ? v : val)))
          }
          yLabel="x[n]"
          ariaLabel="Probe input stem plot"
        />
        <StemPlotCanvas
          series={[
            {
              id: 'probe-y',
              label: 'Observed output y[n]',
              color: accentHex,
              samples: outputY.map((y, n) => ({ n, y })),
            },
          ]}
          nMin={0}
          nMax={Math.max(4, outputY.length - 1)}
          yMin={Math.min(-1, ...outputY) - 1}
          yMax={maxY}
          yLabel="y[n]"
          ariaLabel="Observed black-box output stem plot"
        />
      </div>

      {/* Identification Panel */}
      <div className="rounded-xl border border-[#1e2a3d] bg-[#0f1623] p-5 space-y-4">
        <h3 className="text-base font-semibold text-slate-100">
          Identify the hidden impulse response h[n]
        </h3>

        {config.mode === 'choice' && config.options ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {config.options.map((opt, idx) => {
              const active = selectedOption === idx;
              return (
                <button
                  key={opt.label}
                  type="button"
                  disabled={status === 'ok'}
                  onClick={() => {
                    setSelectedOption(idx);
                    setStatus('idle');
                  }}
                  className={`rounded-lg border px-4 py-3 text-left transition-colors cursor-pointer disabled:cursor-default ${
                    active
                      ? 'border-cyan-400 bg-cyan-400/12 text-slate-50'
                      : 'border-[#1e2a3d] bg-[#080c14] text-slate-300 hover:border-slate-600'
                  }`}
                >
                  <p className="text-xs text-slate-400">{opt.label}</p>
                  <p className="font-mono text-sm font-semibold mt-0.5">
                    h[n] = [{opt.values.join(', ')}]
                  </p>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="space-y-3">
            <StemPlotCanvas
              series={[
                {
                  id: 'sketch-h',
                  label: `Your sketch h[n] = [${sketchH.join(', ')}]`,
                  color: '#fbbf24',
                  samples: sketchH.map((y, n) => ({ n, y })),
                },
              ]}
              nMin={0}
              nMax={config.hiddenH.length - 1}
              yMin={-2}
              yMax={4}
              editable={status !== 'ok'}
              onEditSample={(n, v) => {
                setSketchH((prev) => prev.map((val, i) => (i === n ? v : val)));
                setStatus('idle');
              }}
              yLabel="h[n]"
              ariaLabel="Sketch impulse response stem plot"
            />
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          {status === 'ok' ? (
            <p className="inline-flex items-center gap-1.5 text-sm text-emerald-300">
              <CheckCircle2 className="h-4 w-4" /> Found it! h[n] = [{config.hiddenH.join(', ')}].
            </p>
          ) : status === 'bad' ? (
            <p className="inline-flex items-center gap-1.5 text-sm text-amber-200">
              <XCircle className="h-4 w-4 text-rose-400" /> Tip: switch the probe to Impulse δ[n] to read h[n] directly.
            </p>
          ) : (
            <span />
          )}

          {status === 'ok' ? (
            <button
              type="button"
              onClick={onComplete}
              className="rounded-lg bg-emerald-400 px-5 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-300 cursor-pointer"
            >
              View Results
            </button>
          ) : (
            <button
              type="button"
              disabled={config.mode === 'choice' && selectedOption === null}
              onClick={handleCheck}
              className="rounded-lg bg-cyan-400 px-5 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-300 cursor-pointer disabled:opacity-45"
            >
              Submit h[n]
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
