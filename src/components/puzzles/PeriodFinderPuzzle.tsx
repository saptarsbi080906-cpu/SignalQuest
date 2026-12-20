import { useMemo, useRef, useState } from 'react';
import { ArrowRight, CheckCircle2, XCircle } from 'lucide-react';
import type { PeriodFinderConfig } from '../../game/types';
import { evaluatePeriodShape, sampleFunction } from '../../lib/dsp';
import { OscilloscopeCanvas } from '../OscilloscopeCanvas';
import { MathFormula } from '../MathFormula';

interface PeriodFinderPuzzleProps {
  config: PeriodFinderConfig;
  accentHex: string;
  onCorrect: () => void;
  onMistake: () => void;
  onComplete: () => void;
}

export function PeriodFinderPuzzle({
  config,
  accentHex,
  onCorrect,
  onMistake,
  onComplete,
}: PeriodFinderPuzzleProps) {
  const [roundIdx, setRoundIdx] = useState(0);
  const [periodMarker, setPeriodMarker] = useState(1.0);
  const [status, setStatus] = useState<'idle' | 'correct' | 'wrong'>('idle');
  const draggingRef = useRef(false);
  const plotRef = useRef<HTMLDivElement>(null);

  const round = config.rounds[roundIdx];
  const tMin = 0;
  const tMax = 6;

  const basePoints = useMemo(
    () => sampleFunction((t) => evaluatePeriodShape(round.shape, t), tMin, tMax, 380),
    [round.shape]
  );

  // Also show a subtle shifted ghost copy x(t - T) so dragging aligns with the original wave when T is exact!
  const shiftedPoints = useMemo(
    () => sampleFunction((t) => evaluatePeriodShape(round.shape, t - periodMarker), tMin, tMax, 380),
    [round.shape, periodMarker]
  );

  const updateMarkerFromPointer = (clientX: number) => {
    if (status === 'correct') return;
    const el = plotRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const padLeft = 46;
    const padRight = 18;
    const plotW = Math.max(1, rect.width - padLeft - padRight);
    const ratio = (clientX - rect.left - padLeft) / plotW;
    const raw = tMin + Math.max(0.05, Math.min(0.95, ratio)) * (tMax - tMin);
    setPeriodMarker(Math.round(raw * 20) / 20);
    setStatus('idle');
  };

  const markerLeftPct = (periodMarker / tMax) * 100;

  const handleCheckPeriod = () => {
    if (round.isPeriodic && round.targetPeriod !== undefined) {
      if (Math.abs(periodMarker - round.targetPeriod) <= round.toleranceSec) {
        setStatus('correct');
        onCorrect();
      } else {
        setStatus('wrong');
        onMistake();
      }
    } else {
      setStatus('wrong');
      onMistake();
    }
  };

  const handleMarkAperiodic = () => {
    if (!round.isPeriodic) {
      setStatus('correct');
      onCorrect();
    } else {
      setStatus('wrong');
      onMistake();
    }
  };

  const handleNext = () => {
    if (roundIdx + 1 < config.rounds.length) {
      setRoundIdx((i) => i + 1);
      setPeriodMarker(1.0);
      setStatus('idle');
    } else {
      onComplete();
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#1e2a3d] bg-[#0f1623] px-5 py-3.5 text-sm">
        <div className="flex items-center gap-3">
          <span className="font-mono text-xs text-slate-400 tabular-nums">
            Signal {roundIdx + 1}/{config.rounds.length}
          </span>
          <span className="text-slate-600" aria-hidden="true">·</span>
          <MathFormula tex={round.formulaTex} />
        </div>
        <span className="font-mono text-xs text-amber-300 tabular-nums">
          Marker T = {periodMarker.toFixed(2)} s
        </span>
      </div>

      {/* Draggable Marker Overlay over Canvas */}
      <div
        ref={plotRef}
        className="relative select-none touch-none"
        onPointerDown={(e) => {
          draggingRef.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          updateMarkerFromPointer(e.clientX);
        }}
        onPointerMove={(e) => {
          if (draggingRef.current) updateMarkerFromPointer(e.clientX);
        }}
        onPointerUp={() => {
          draggingRef.current = false;
        }}
      >
        <OscilloscopeCanvas
          traces={[
            {
              id: 'orig',
              label: 'Signal x(t)',
              color: accentHex,
              points: basePoints,
              lineWidth: 2.5,
              glow: true,
            },
            {
              id: 'shifted',
              label: 'Shifted copy x(t - T)',
              color: status === 'correct' ? '#34d399' : '#fbbf24',
              points: shiftedPoints,
              dashed: true,
              lineWidth: 2,
              opacity: 0.78,
            },
          ]}
          tMin={tMin}
          tMax={tMax}
          yMin={-2.3}
          yMax={2.3}
          height={290}
          ariaLabel="Drag the period marker horizontally to test whether x(t) repeats after T seconds"
        />

        {/* Visual Vertical Marker Handle */}
        <div
          className="pointer-events-none absolute top-[18px] bottom-[68px]"
          style={{
            left: `calc(46px + (100% - 64px) * ${markerLeftPct / 100})`,
          }}
        >
          <div className="h-full w-0.5 bg-amber-300/90" />
          <div className="absolute -top-2 -translate-x-1/2 rounded bg-amber-300 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-950 whitespace-nowrap">
            T={periodMarker.toFixed(1)}s
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-[#1e2a3d] bg-[#0f1623] p-5 space-y-4">
        <label className="block space-y-2">
          <div className="flex justify-between text-xs">
            <span className="text-slate-300">Drag marker on plot or adjust slider (T)</span>
            <span className="font-mono text-slate-100 tabular-nums">{periodMarker.toFixed(2)} s</span>
          </div>
          <input
            type="range"
            min={0.5}
            max={5.5}
            step={0.05}
            value={periodMarker}
            disabled={status === 'correct'}
            onChange={(e) => {
              setPeriodMarker(Number(e.target.value));
              setStatus('idle');
            }}
            className="signal-slider"
            style={{ '--slider-accent': '#fbbf24' } as React.CSSProperties}
          />
        </label>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          {status !== 'correct' ? (
            <>
              <button
                type="button"
                onClick={handleCheckPeriod}
                className="rounded-lg bg-cyan-400 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-300 transition-colors cursor-pointer"
              >
                Lock Period T = {periodMarker.toFixed(2)}s
              </button>
              <button
                type="button"
                onClick={handleMarkAperiodic}
                className="rounded-lg border border-[#1e2a3d] bg-[#080c14] px-4 py-2 text-sm font-medium text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Mark as Not Periodic
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-400 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-300 transition-colors cursor-pointer"
            >
              {roundIdx + 1 < config.rounds.length ? 'Next Signal' : 'View Results'}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {status === 'correct' && (
          <p className="flex items-start gap-2 text-sm text-emerald-200 leading-relaxed">
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-400" aria-hidden="true" />
            <span>{round.explanation}</span>
          </p>
        )}
        {status === 'wrong' && (
          <p className="flex items-start gap-2 text-sm text-amber-200 leading-relaxed">
            <XCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-400" aria-hidden="true" />
            <span>
              Not quite aligned. Watch the dashed copy <span className="font-mono">x(t - T)</span>: if it never matches identically for any <span className="font-mono">T &gt; 0</span>, mark it as Not Periodic.
            </span>
          </p>
        )}
      </div>
    </div>
  );
}
