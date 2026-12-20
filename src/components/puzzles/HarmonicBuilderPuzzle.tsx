import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, CheckCircle2, RotateCcw, Sparkles } from 'lucide-react';
import type { HarmonicBuilderConfig } from '../../game/types';
import {
  evaluateHarmonicSum,
  evaluateIdealTargetWave,
  fourierTargetCoeffs,
  sampleFunction,
} from '../../lib/dsp';
import { OscilloscopeCanvas } from '../OscilloscopeCanvas';
import { MathFormula } from '../MathFormula';

interface HarmonicBuilderPuzzleProps {
  config: HarmonicBuilderConfig;
  accentHex: string;
  onAutoFillHint?: () => void;
  onCorrect: () => void;
  onMistake: () => void;
  onComplete: () => void;
}

function SpectrumBarCanvas({
  amps,
  phaseFlips,
  accentHex,
}: {
  amps: number[];
  phaseFlips: boolean[];
  accentHex: string;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;

    const draw = () => {
      const rect = wrap.getBoundingClientRect();
      const width = Math.max(240, Math.floor(rect.width));
      const height = 180;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      ctx.fillStyle = '#070b12';
      ctx.fillRect(0, 0, width, height);

      const padL = 36;
      const padR = 14;
      const padT = 22;
      const padB = 28;
      const plotW = width - padL - padR;
      const plotH = height - padT - padB;
      const maxA = 1.5;

      ctx.strokeStyle = 'rgba(148,163,184,0.12)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padL, padT + plotH);
      ctx.lineTo(padL + plotW, padT + plotH);
      ctx.stroke();

      ctx.fillStyle = '#94a3b8';
      ctx.font = '11px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('Magnitude spectrum |aₖ| vs harmonic k', padL, 14);

      const slotW = plotW / amps.length;
      const barW = Math.max(10, slotW * 0.56);

      amps.forEach((amp, i) => {
        const k = i + 1;
        const x = padL + i * slotW + (slotW - barW) / 2;
        const h = Math.min(1, amp / maxA) * plotH;
        const y = padT + plotH - h;

        ctx.fillStyle = phaseFlips[i] ? '#a78bfa' : accentHex;
        ctx.fillRect(x, y, barW, h);

        ctx.fillStyle = '#64748b';
        ctx.font = '11px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(String(k), x + barW / 2, padT + plotH + 16);

        if (amp > 0.05) {
          ctx.fillStyle = '#cbd5e1';
          ctx.font = '10px "JetBrains Mono", monospace';
          ctx.fillText(amp.toFixed(1), x + barW / 2, Math.max(padT + 8, y - 5));
        }
      });
    };

    draw();
    const obs = new ResizeObserver(draw);
    obs.observe(wrap);
    return () => obs.disconnect();
  }, [amps, phaseFlips, accentHex]);

  return (
    <div ref={wrapRef} className="overflow-hidden rounded-xl border border-[#1e2a3d] bg-[#070b12]">
      <canvas ref={canvasRef} className="block w-full" aria-label="Harmonic magnitude spectrum bar chart" />
    </div>
  );
}

export function HarmonicBuilderPuzzle({
  config,
  accentHex,
  onAutoFillHint,
  onCorrect,
  onMistake,
  onComplete,
}: HarmonicBuilderPuzzleProps) {
  const [targetIdx, setTargetIdx] = useState(0);
  const target = config.targets[targetIdx];

  const [amps, setAmps] = useState<number[]>(() => {
    const arr = new Array(10).fill(0);
    arr[0] = 1.0;
    return arr;
  });
  const [phaseFlips, setPhaseFlips] = useState<boolean[]>(() => new Array(10).fill(false));
  const [feedback, setFeedback] = useState<'idle' | 'close'>('idle');

  const tMin = 0;
  const tMax = 2;

  const targetSamples = useMemo(
    () => sampleFunction((t) => evaluateIdealTargetWave(target.wave, t, 1), tMin, tMax, 360),
    [target.wave]
  );

  const playerSamples = useMemo(
    () => sampleFunction((t) => evaluateHarmonicSum(t, 1, amps, phaseFlips), tMin, tMax, 360),
    [amps, phaseFlips]
  );

  const errorPct = useMemo(() => {
    let num = 0;
    let den = 0;
    for (let i = 0; i < targetSamples.length; i++) {
      const d = playerSamples[i].y - targetSamples[i].y;
      num += d * d;
      den += targetSamples[i].y * targetSamples[i].y;
    }
    if (den < 1e-6) return 0;
    return Math.min(100, Math.sqrt(num / den) * 100);
  }, [playerSamples, targetSamples]);

  const activeHarmonicsCount = amps.filter((a) => a > 0.05).length;
  const peakAmp = useMemo(() => Math.max(...playerSamples.map((p) => Math.abs(p.y))), [playerSamples]);
  const gibbsOvershootPct =
    target.wave === 'square' && activeHarmonicsCount >= 4
      ? Math.max(0, (peakAmp - 1) * 100)
      : 0;

  const isMatch = errorPct <= target.errorThresholdPct;

  const liveTex = useMemo(() => {
    const terms: string[] = [];
    amps.forEach((a, i) => {
      if (a >= 0.05) {
        const k = i + 1;
        const sign = phaseFlips[i] ? '-' : terms.length > 0 ? '+' : '';
        const kStr = k === 1 ? '' : String(k);
        terms.push(`${sign}${a.toFixed(2)}\\sin(${kStr}\\omega_0 t)`);
      }
    });
    if (terms.length === 0) return 'x(t) = 0';
    return `x(t) = ${terms.slice(0, 6).join(' ')}${terms.length > 6 ? ' + \\cdots' : ''}`;
  }, [amps, phaseFlips]);

  const handleAutoFill = () => {
    const exact = fourierTargetCoeffs(target.wave, 10);
    setAmps(exact.map((e) => e.amp));
    setPhaseFlips(exact.map((e) => e.phaseFlip));
    setFeedback('idle');
    onAutoFillHint?.();
  };

  const handleReset = () => {
    const arr = new Array(10).fill(0);
    arr[0] = 1.0;
    setAmps(arr);
    setPhaseFlips(new Array(10).fill(false));
    setFeedback('idle');
  };

  const handleCheck = () => {
    if (isMatch) {
      onCorrect();
      if (targetIdx + 1 < config.targets.length) {
        setTargetIdx((i) => i + 1);
        handleReset();
      } else {
        onComplete();
      }
    } else {
      setFeedback('close');
      onMistake();
    }
  };

  return (
    <div className="space-y-5">
      {config.targets.length > 1 && (
        <div className="flex items-center justify-between rounded-xl border border-[#1e2a3d] bg-[#0f1623] px-4 py-2.5 text-xs">
          <span className="font-mono text-slate-300 tabular-nums">
            Target {targetIdx + 1} of {config.targets.length} · {target.label}
          </span>
          <span className="text-slate-400">
            Error threshold: ≤ {target.errorThresholdPct}%
          </span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Plots Column */}
        <div className="lg:col-span-7 space-y-4">
          <OscilloscopeCanvas
            traces={[
              {
                id: 'target',
                label: `Target ${target.label}`,
                color: '#94a3b8',
                points: targetSamples,
                dashed: true,
                lineWidth: 2,
                opacity: 0.78,
              },
              {
                id: 'sum',
                label: 'Sum of harmonics',
                color: isMatch ? '#34d399' : accentHex,
                points: playerSamples,
                lineWidth: 2.6,
                glow: true,
              },
            ]}
            tMin={tMin}
            tMax={tMax}
            yMin={-1.6}
            yMax={1.6}
            height={250}
            ariaLabel="Fourier harmonic synthesis versus target waveform"
          />

          <SpectrumBarCanvas amps={amps} phaseFlips={phaseFlips} accentHex={accentHex} />

          <div className="rounded-xl border border-[#1e2a3d] bg-[#0f1623] px-4 py-3 space-y-1.5">
            <div className="overflow-x-auto text-sm">
              <MathFormula tex={liveTex} />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
              <span>
                RMS error:{' '}
                <strong
                  className={`font-mono tabular-nums ${
                    isMatch ? 'text-emerald-400' : 'text-amber-300'
                  }`}
                >
                  {errorPct.toFixed(1)}%
                </strong>{' '}
                (target ≤ {target.errorThresholdPct}%)
              </span>
              {gibbsOvershootPct > 2 && (
                <span className="text-amber-300 font-mono tabular-nums">
                  Gibbs overshoot near edge: +{gibbsOvershootPct.toFixed(1)}%
                </span>
              )}
            </div>
          </div>

          {target.showGibbs && activeHarmonicsCount >= 4 && (
            <p className="rounded-xl border border-amber-400/25 bg-amber-400/5 px-4 py-3 text-xs text-amber-100/90 leading-relaxed">
              <strong className="text-amber-300">Gibbs phenomenon:</strong> Notice the ringing overshoot right beside the vertical jump of the square wave. Even with more harmonics, that ~9% spike narrows toward the edge rather than disappearing completely.
            </p>
          )}
        </div>

        {/* Harmonics 1-10 Sliders */}
        <div className="lg:col-span-5 rounded-xl border border-[#1e2a3d] bg-[#0f1623] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-100">Harmonics (k = 1 to 10)</h3>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleAutoFill}
                className="inline-flex items-center gap-1 rounded-md border border-amber-400/35 bg-amber-400/10 px-2.5 py-1 text-xs font-medium text-amber-200 hover:bg-amber-400/20 cursor-pointer"
                title="Uses a hint and fills exact Fourier series amplitudes"
              >
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                Auto-fill
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-slate-100 cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                Reset
              </button>
            </div>
          </div>

          <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
            {amps.map((amp, i) => {
              const k = i + 1;
              return (
                <div key={k} className="grid grid-cols-[44px_1fr_42px_auto] items-center gap-2.5">
                  <span className="font-mono text-xs text-slate-400 tabular-nums">k = {k}</span>
                  <input
                    type="range"
                    min={0}
                    max={1.5}
                    step={0.01}
                    value={amp}
                    aria-label={`Harmonic ${k} amplitude`}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setAmps((prev) => prev.map((v, idx) => (idx === i ? val : v)));
                      setFeedback('idle');
                    }}
                    className="signal-slider"
                    style={{ '--slider-accent': phaseFlips[i] ? '#a78bfa' : accentHex } as React.CSSProperties}
                  />
                  <span className="font-mono text-xs text-right text-slate-200 tabular-nums">
                    {amp.toFixed(2)}
                  </span>
                  {config.allowPhaseFlip !== false && (
                    <button
                      type="button"
                      onClick={() =>
                        setPhaseFlips((prev) => prev.map((f, idx) => (idx === i ? !f : f)))
                      }
                      className={`rounded border px-1.5 py-0.5 font-mono text-[10px] cursor-pointer ${
                        phaseFlips[i]
                          ? 'border-violet-400/60 bg-violet-400/20 text-violet-200'
                          : 'border-[#1e2a3d] bg-[#080c14] text-slate-500 hover:text-slate-300'
                      }`}
                      title="Toggle 180° phase flip (sign)"
                    >
                      {phaseFlips[i] ? '−' : '+'}
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {feedback === 'close' && (
            <p className="rounded-lg border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-xs text-amber-200">
              Error is {errorPct.toFixed(1)}%. Adjust harmonic weights (or try Auto-fill hint) until error ≤ {target.errorThresholdPct}%.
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
            {isMatch ? <CheckCircle2 className="h-4 w-4" /> : <ArrowRight className="h-4 w-4" />}
            {isMatch
              ? targetIdx + 1 < config.targets.length
                ? 'Next Target Wave'
                : 'Lock Harmonics'
              : 'Check Match'}
          </button>
        </div>
      </div>
    </div>
  );
}
