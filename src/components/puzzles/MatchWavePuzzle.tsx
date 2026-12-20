import { useMemo, useState } from 'react';
import { CheckCircle2, RotateCcw } from 'lucide-react';
import type { MatchWaveConfig } from '../../game/types';
import { evaluateWave, normalizedSimilarity, sampleFunction } from '../../lib/dsp';
import { OscilloscopeCanvas } from '../OscilloscopeCanvas';
import { MathFormula } from '../MathFormula';

interface MatchWavePuzzleProps {
  config: MatchWaveConfig;
  accentHex: string;
  onComplete: () => void;
  onMismatch: () => void;
}

export function MatchWavePuzzle({
  config,
  accentHex,
  onComplete,
  onMismatch,
}: MatchWavePuzzleProps) {
  const [amplitude, setAmplitude] = useState(config.initialAmplitude);
  const [frequency, setFrequency] = useState(config.initialFrequency);
  const [phaseDeg, setPhaseDeg] = useState(config.initialPhaseDeg);
  const [feedback, setFeedback] = useState<'idle' | 'close' | 'locked'>('idle');

  const tMin = config.tMin ?? 0;
  const tMax = config.tMax ?? 2;

  const targetSamples = useMemo(
    () =>
      sampleFunction(
        (t) =>
          evaluateWave(t, {
            amplitude: config.targetAmplitude,
            frequency: config.targetFrequency,
            phase: (config.targetPhaseDeg * Math.PI) / 180,
            waveType: config.waveType,
          }),
        tMin,
        tMax,
        360
      ),
    [config, tMin, tMax]
  );

  const playerSamples = useMemo(
    () =>
      sampleFunction(
        (t) =>
          evaluateWave(t, {
            amplitude,
            frequency,
            phase: (phaseDeg * Math.PI) / 180,
            waveType: config.waveType,
          }),
        tMin,
        tMax,
        360
      ),
    [amplitude, frequency, phaseDeg, config.waveType, tMin, tMax]
  );

  const similarity = useMemo(
    () => normalizedSimilarity(playerSamples, targetSamples),
    [playerSamples, targetSamples]
  );

  const effectiveThreshold =
    config.errorTolerancePct !== undefined
      ? 100 - config.errorTolerancePct
      : config.similarityThreshold;
  const isMatch = similarity >= effectiveThreshold;

  const handleCheck = () => {
    if (isMatch) {
      setFeedback('locked');
      onComplete();
    } else {
      setFeedback('close');
      onMismatch();
    }
  };

  const handleReset = () => {
    setAmplitude(config.initialAmplitude);
    setFrequency(config.initialFrequency);
    setPhaseDeg(config.initialPhaseDeg);
    setFeedback('idle');
  };

  const phaseLabel =
    phaseDeg === 0 ? '0' : phaseDeg > 0 ? `+${phaseDeg}^\\circ` : `${phaseDeg}^\\circ`;
  const liveFormula = `x(t) = ${amplitude.toFixed(1)}\\,\\operatorname{${config.waveType === 'cosine' ? 'cos' : config.waveType === 'sine' ? 'sin' : config.waveType}}(2\\pi \\cdot ${frequency.toFixed(1)}\\,t ${phaseDeg >= 0 ? '+' : '-'} ${Math.abs(phaseDeg)}^\\circ)`;

  return (
    <div className="grid gap-6 lg:grid-cols-12 items-start">
      {/* Stage */}
      <div className="lg:col-span-8 space-y-4">
        <OscilloscopeCanvas
          traces={[
            {
              id: 'target',
              label: 'Target signal',
              color: '#94a3b8',
              points: targetSamples,
              dashed: true,
              lineWidth: 2,
              opacity: 0.9,
            },
            {
              id: 'player',
              label: 'Your signal',
              color: isMatch ? '#34d399' : accentHex,
              points: playerSamples,
              lineWidth: 3,
              glow: true,
            },
          ]}
          tMin={tMin}
          tMax={tMax}
          yMin={-2.5}
          yMax={2.5}
          height={320}
          ariaLabel="Match the target dashed waveform using amplitude, frequency, and phase controls"
        />

        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#1e2a3d] bg-[#0f1623] px-4 py-3">
          <div className="overflow-x-auto text-sm text-slate-200">
            <MathFormula tex={liveFormula} />
          </div>
          <div className="flex items-center gap-3 whitespace-nowrap">
            <span className="text-xs text-slate-400">Waveform Match</span>
            <span
              className={`font-mono text-base font-semibold tabular-nums ${
                isMatch ? 'text-emerald-400' : similarity > 70 ? 'text-amber-300' : 'text-cyan-300'
              }`}
            >
              {similarity.toFixed(0)}%
            </span>
          </div>
        </div>
      </div>

      {/* Control deck */}
      <div className="lg:col-span-4 rounded-xl border border-[#1e2a3d] bg-[#0f1623] p-5 space-y-5">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-slate-100">Signal Controls</h3>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-200 transition-colors cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset
          </button>
        </div>

        <div className="space-y-4">
          <label className="block space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300">Amplitude (A)</span>
              <span className="font-mono text-slate-100 tabular-nums">{amplitude.toFixed(1)}</span>
            </div>
            <input
              type="range"
              min={0.2}
              max={2.2}
              step={0.1}
              value={amplitude}
              onChange={(e) => {
                setAmplitude(Number(e.target.value));
                setFeedback('idle');
              }}
              className="signal-slider"
              style={{ '--slider-accent': accentHex } as React.CSSProperties}
            />
          </label>

          <label className="block space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300">Frequency (f)</span>
              <span className="font-mono text-slate-100 tabular-nums">{frequency.toFixed(1)} Hz</span>
            </div>
            <input
              type="range"
              min={0.5}
              max={4.0}
              step={0.1}
              value={frequency}
              onChange={(e) => {
                setFrequency(Number(e.target.value));
                setFeedback('idle');
              }}
              className="signal-slider"
              style={{ '--slider-accent': '#34d399' } as React.CSSProperties}
            />
          </label>

          <label className="block space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300">Phase (φ)</span>
              <span className="font-mono text-slate-100 tabular-nums">
                <MathFormula tex={phaseLabel} />
              </span>
            </div>
            <input
              type="range"
              min={-180}
              max={180}
              step={15}
              value={phaseDeg}
              onChange={(e) => {
                setPhaseDeg(Number(e.target.value));
                setFeedback('idle');
              }}
              className="signal-slider"
              style={{ '--slider-accent': '#a78bfa' } as React.CSSProperties}
            />
          </label>
        </div>

        <div className="border-t border-[#1e2a3d] pt-4 space-y-3">
          <p className="text-xs text-slate-400">
            Reach at least <span className="font-mono text-slate-200">{config.similarityThreshold}%</span> match to lock this signal.
          </p>

          {feedback === 'close' && (
            <p className="rounded-lg border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-xs text-amber-200">
              Currently at {similarity.toFixed(0)}%. Adjust peak height, cycle count, or phase offset and check again.
            </p>
          )}

          <button
            type="button"
            onClick={handleCheck}
            className={`w-full inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors cursor-pointer ${
              isMatch
                ? 'bg-emerald-400 text-slate-950 hover:bg-emerald-300'
                : 'bg-cyan-400 text-slate-950 hover:bg-cyan-300'
            }`}
          >
            {isMatch && <CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
            {isMatch ? 'Lock Signal' : 'Check Match'}
          </button>
        </div>
      </div>
    </div>
  );
}
