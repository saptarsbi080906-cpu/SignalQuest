import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Clock, FlipHorizontal2, RotateCcw } from 'lucide-react';
import type { ShiftScaleConfig } from '../../game/types';
import { evaluateBaseShape, sampleFunction } from '../../lib/dsp';
import { OscilloscopeCanvas } from '../OscilloscopeCanvas';
import { MathFormula } from '../MathFormula';

interface ShiftScalePuzzleProps {
  config: ShiftScaleConfig;
  accentHex: string;
  isBoss?: boolean;
  onBossDamage?: (remainingHp: number) => void;
  onTargetCleared?: () => void;
  onMistake: () => void;
  onComplete: () => void;
}

function formatTransformTex(scale: number, shift: number, flip: boolean): string {
  const a = flip ? -scale : scale;
  const aStr =
    Math.abs(a - 1) < 0.01 ? '' : Math.abs(a + 1) < 0.01 ? '-' : a.toFixed(1).replace(/\.0$/, '');
  const bAbs = Math.abs(shift);
  const bStr = bAbs < 0.01 ? '' : ` ${shift >= 0 ? '+' : '-'} ${bAbs.toFixed(1).replace(/\.0$/, '')}`;
  return `x(${aStr}t${bStr})`;
}

export function ShiftScalePuzzle({
  config,
  accentHex,
  isBoss,
  onBossDamage,
  onTargetCleared,
  onMistake,
  onComplete,
}: ShiftScalePuzzleProps) {
  const [targetIdx, setTargetIdx] = useState(0);
  const target = config.targets[targetIdx];

  const [shift, setShift] = useState(target.initialShift);
  const [scale, setScale] = useState(target.initialScale);
  const [flip, setFlip] = useState(target.initialFlip);
  const [feedback, setFeedback] = useState<'idle' | 'close' | 'timeout'>('idle');
  const [timeLeft, setTimeLeft] = useState(config.timeLimitSec ?? 0);

  // Sync controls when advancing to a new target in Boss Gauntlet
  useEffect(() => {
    setShift(target.initialShift);
    setScale(target.initialScale);
    setFlip(target.initialFlip);
    setFeedback('idle');
  }, [targetIdx, target.initialShift, target.initialScale, target.initialFlip]);

  useEffect(() => {
    if (!config.timeLimitSec || timeLeft <= 0) return;
    const timer = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          setFeedback('timeout');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [config.timeLimitSec, timeLeft]);

  const tMin = target.tMin ?? -5;
  const tMax = target.tMax ?? 5;
  const tolerance = target.errorTolerancePct ?? 5;

  const baseSamples = useMemo(
    () => sampleFunction((t) => evaluateBaseShape(target.baseShape, t), tMin, tMax, 360),
    [target.baseShape, tMin, tMax]
  );

  const targetSamples = useMemo(() => {
    const sign = target.targetFlip ? -1 : 1;
    return sampleFunction(
      (t) => evaluateBaseShape(target.baseShape, sign * target.targetScale * t + target.targetShift),
      tMin,
      tMax,
      360
    );
  }, [target, tMin, tMax]);

  const playerSamples = useMemo(() => {
    const sign = flip ? -1 : 1;
    return sampleFunction(
      (t) => evaluateBaseShape(target.baseShape, sign * scale * t + shift),
      tMin,
      tMax,
      360
    );
  }, [target.baseShape, shift, scale, flip, tMin, tMax]);

  const errorPct = useMemo(() => {
    let num = 0;
    let den = 0;
    for (let i = 0; i < targetSamples.length; i++) {
      const diff = playerSamples[i].y - targetSamples[i].y;
      num += diff * diff;
      den += targetSamples[i].y * targetSamples[i].y;
    }
    if (den < 1e-6) return num < 1e-6 ? 0 : 100;
    return Math.min(100, Math.sqrt(num / den) * 100);
  }, [playerSamples, targetSamples]);

  const isMatch = errorPct <= tolerance;

  const handleCheck = () => {
    if (isMatch) {
      const nextIdx = targetIdx + 1;
      if (isBoss && onBossDamage) {
        onBossDamage(Math.max(0, config.targets.length - nextIdx));
      }
      if (nextIdx < config.targets.length) {
        onTargetCleared?.();
        setTargetIdx(nextIdx);
      } else {
        onComplete();
      }
    } else {
      setFeedback('close');
      onMistake();
    }
  };

  const handleReset = () => {
    setShift(target.initialShift);
    setScale(target.initialScale);
    setFlip(target.initialFlip);
    setFeedback('idle');
    if (config.timeLimitSec && feedback === 'timeout') {
      setTimeLeft(config.timeLimitSec);
      setTargetIdx(0);
    }
  };

  const liveTex = formatTransformTex(scale, shift, flip);

  return (
    <div className="grid gap-6 lg:grid-cols-12 items-start">
      <div className="lg:col-span-8 space-y-4">
        {(config.targets.length > 1 || Boolean(config.timeLimitSec)) && (
          <div className="flex items-center justify-between rounded-xl border border-[#1e2a3d] bg-[#0f1623] px-4 py-2.5 text-xs">
            <span className="font-mono text-slate-300 tabular-nums">
              Target {targetIdx + 1} of {config.targets.length}
              {target.label ? ` · ${target.label}` : ''}
            </span>
            {config.timeLimitSec && (
              <span
                className={`inline-flex items-center gap-1.5 font-mono tabular-nums ${
                  timeLeft <= 15 ? 'text-rose-400' : 'text-cyan-300'
                }`}
              >
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                {timeLeft}s
              </span>
            )}
          </div>
        )}

        <OscilloscopeCanvas
          traces={[
            {
              id: 'base',
              label: 'Base x(t)',
              color: '#475569',
              points: baseSamples,
              lineWidth: 1.5,
              opacity: 0.65,
            },
            {
              id: 'target',
              label: 'Target signal',
              color: '#fbbf24',
              points: targetSamples,
              dashed: true,
              lineWidth: 2.25,
              opacity: 0.85,
            },
            {
              id: 'player',
              label: 'Your transform',
              color: isMatch ? '#34d399' : accentHex,
              points: playerSamples,
              lineWidth: 3,
              glow: true,
            },
          ]}
          tMin={tMin}
          tMax={tMax}
          yMin={-0.3}
          yMax={2.4}
          height={320}
          ariaLabel="Shift and scale transformation plot"
        />

        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#1e2a3d] bg-[#0f1623] px-4 py-3">
          <div className="flex items-center gap-3 text-sm text-slate-200">
            <span className="text-xs text-slate-400">Your expression:</span>
            <MathFormula tex={liveTex} />
          </div>
          <div className="flex items-center gap-2 whitespace-nowrap">
            <span className="text-xs text-slate-400">Overlap error</span>
            <span
              className={`font-mono text-base font-semibold tabular-nums ${
                isMatch ? 'text-emerald-400' : errorPct < 20 ? 'text-amber-300' : 'text-cyan-300'
              }`}
            >
              {errorPct.toFixed(1)}%
            </span>
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="lg:col-span-4 rounded-xl border border-[#1e2a3d] bg-[#0f1623] p-5 space-y-5">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-slate-100">Transform Controls</h3>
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
          <label className={`block space-y-2 ${target.allowShift ? '' : 'opacity-45'}`}>
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300">Time Shift (b)</span>
              <span className="font-mono text-slate-100 tabular-nums">
                {shift >= 0 ? `+${shift.toFixed(1)}` : shift.toFixed(1)}
              </span>
            </div>
            <input
              type="range"
              min={-4}
              max={4}
              step={0.5}
              disabled={!target.allowShift}
              value={shift}
              onChange={(e) => {
                setShift(Number(e.target.value));
                setFeedback('idle');
              }}
              className="signal-slider"
              style={{ '--slider-accent': accentHex } as React.CSSProperties}
            />
          </label>

          <label className={`block space-y-2 ${target.allowScale ? '' : 'opacity-45'}`}>
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300">Time Scale (a)</span>
              <span className="font-mono text-slate-100 tabular-nums">{scale.toFixed(1)}×</span>
            </div>
            <input
              type="range"
              min={0.5}
              max={2.5}
              step={0.25}
              disabled={!target.allowScale}
              value={scale}
              onChange={(e) => {
                setScale(Number(e.target.value));
                setFeedback('idle');
              }}
              className="signal-slider"
              style={{ '--slider-accent': '#fbbf24' } as React.CSSProperties}
            />
          </label>

          <div className={`flex items-center justify-between rounded-lg border border-[#1e2a3d] bg-[#0a101b] px-3.5 py-2.5 ${target.allowFlip ? '' : 'opacity-45'}`}>
            <div className="flex items-center gap-2 text-xs text-slate-300">
              <FlipHorizontal2 className="h-4 w-4 text-violet-300" aria-hidden="true" />
              <span>Time Reversal (flip)</span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={flip}
              disabled={!target.allowFlip}
              onClick={() => {
                setFlip((f) => !f);
                setFeedback('idle');
              }}
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer disabled:cursor-not-allowed ${
                flip ? 'bg-violet-400' : 'bg-slate-700'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 rounded-full bg-slate-950 transition-transform ${
                  flip ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
        </div>

        <div className="border-t border-[#1e2a3d] pt-4 space-y-3">
          <p className="text-xs text-slate-400">
            Overlap within <span className="font-mono text-slate-200">{tolerance}%</span> error to lock this target. Remember: shift first, then scale.
          </p>

          {feedback === 'close' && (
            <p className="rounded-lg border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-xs text-amber-200">
              Error is {errorPct.toFixed(1)}%. Check the sign of your shift and whether the pulse needs flipping.
            </p>
          )}
          {feedback === 'timeout' && (
            <p className="rounded-lg border border-rose-400/35 bg-rose-400/10 px-3 py-2 text-xs text-rose-200">
              Time expired! Click Reset to retry the gauntlet.
            </p>
          )}

          <button
            type="button"
            disabled={feedback === 'timeout'}
            onClick={handleCheck}
            className={`w-full inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors cursor-pointer disabled:opacity-45 ${
              isMatch
                ? 'bg-emerald-400 text-slate-950 hover:bg-emerald-300'
                : 'bg-emerald-400/90 text-slate-950 hover:bg-emerald-300'
            }`}
          >
            {isMatch && <CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
            {isMatch
              ? targetIdx + 1 < config.targets.length
                ? 'Lock & Next Target'
                : 'Lock Transform'
              : 'Check Overlap'}
          </button>
        </div>
      </div>
    </div>
  );
}
