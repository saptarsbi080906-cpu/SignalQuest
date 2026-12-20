import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  XCircle,
} from 'lucide-react';
import type { ConvolutionBuilderConfig } from '../../game/types';
import {
  convolveDiscrete,
  convolveStepDetail,
  evalRectPulse,
  rectPulseOverlapAt,
  type RectPulse,
} from '../../lib/dsp';
import { StemPlotCanvas } from '../StemPlotCanvas';
import { MathFormula } from '../MathFormula';

interface ConvolutionBuilderPuzzleProps {
  config: ConvolutionBuilderConfig;
  accentHex: string;
  onCorrect: () => void;
  onMistake: () => void;
  onComplete: () => void;
}

/** Smooth 60fps canvas rendering two rectangular pulses + shaded overlap + growing y(t). */
function ContinuousPulseStage({
  xPulse,
  hPulse,
  tCurrent,
  tMin,
  tMax,
  accentHex,
}: {
  xPulse: RectPulse;
  hPulse: RectPulse;
  tCurrent: number;
  tMin: number;
  tMax: number;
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
      const width = Math.max(280, Math.floor(rect.width));
      const height = 310;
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

      const padL = 44;
      const padR = 18;
      const plotW = width - padL - padR;

      const xToPx = (t: number) => padL + ((t - tMin) / (tMax - tMin)) * plotW;

      // Top panel: x(tau) and sliding h(t - tau) with shaded overlap
      const topY0 = 130;
      const topH = 95;
      const topMaxA = Math.max(xPulse.amplitude, hPulse.amplitude, 2);
      const yTop = (a: number) => topY0 - (a / topMaxA) * topH;

      // Grid & labels top
      ctx.strokeStyle = 'rgba(148,163,184,0.12)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padL, topY0);
      ctx.lineTo(padL + plotW, topY0);
      ctx.stroke();

      ctx.fillStyle = '#94a3b8';
      ctx.font = '11px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('Overlap: x(τ) and sliding h(t - τ)', padL, 18);

      const overlap = rectPulseOverlapAt(xPulse, hPulse, tCurrent);

      // Shaded overlap region
      if (overlap.overlapEnd > overlap.overlapStart) {
        const ox1 = xToPx(overlap.overlapStart);
        const ox2 = xToPx(overlap.overlapEnd);
        const minAmp = Math.min(xPulse.amplitude, hPulse.amplitude);
        ctx.fillStyle = 'rgba(251, 191, 36, 0.30)';
        ctx.fillRect(ox1, yTop(minAmp), ox2 - ox1, topY0 - yTop(minAmp));
      }

      // Draw x(tau)
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (let i = 0; i <= 260; i++) {
        const tau = tMin + (i / 260) * (tMax - tMin);
        const py = yTop(evalRectPulse(xPulse, tau));
        if (i === 0) ctx.moveTo(xToPx(tau), py);
        else ctx.lineTo(xToPx(tau), py);
      }
      ctx.stroke();

      // Draw h(t - tau)
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      for (let i = 0; i <= 260; i++) {
        const tau = tMin + (i / 260) * (tMax - tMin);
        const py = yTop(evalRectPulse(hPulse, tCurrent - tau));
        if (i === 0) ctx.moveTo(xToPx(tau), py);
        else ctx.lineTo(xToPx(tau), py);
      }
      ctx.stroke();
      ctx.setLineDash([]);

      // Bottom panel: live traced y(t)
      const botY0 = 278;
      const botH = 95;
      const maxPossibleArea =
        Math.min(xPulse.end - xPulse.start, hPulse.end - hPulse.start) *
        xPulse.amplitude *
        hPulse.amplitude;
      const yBotMax = Math.max(1.5, maxPossibleArea * 1.25);
      const yBot = (a: number) => botY0 - (a / yBotMax) * botH;

      ctx.strokeStyle = 'rgba(148,163,184,0.12)';
      ctx.beginPath();
      ctx.moveTo(padL, botY0);
      ctx.lineTo(padL + plotW, botY0);
      ctx.stroke();

      ctx.fillStyle = '#94a3b8';
      ctx.fillText(`Output y(t) = ∫ x(τ)h(t−τ) dτ  ·  current area = ${overlap.area.toFixed(2)}`, padL, 168);

      // Full faint reference
      ctx.strokeStyle = 'rgba(148,163,184,0.18)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let i = 0; i <= 220; i++) {
        const tt = tMin + (i / 220) * (tMax - tMin);
        const py = yBot(rectPulseOverlapAt(xPulse, hPulse, tt).area);
        if (i === 0) ctx.moveTo(xToPx(tt), py);
        else ctx.lineTo(xToPx(tt), py);
      }
      ctx.stroke();

      // Active traced y(t) up to tCurrent
      ctx.strokeStyle = accentHex;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      for (let i = 0; i <= 220; i++) {
        const tt = tMin + (i / 220) * (tMax - tMin);
        if (tt > tCurrent) break;
        const py = yBot(rectPulseOverlapAt(xPulse, hPulse, tt).area);
        if (i === 0) ctx.moveTo(xToPx(tt), py);
        else ctx.lineTo(xToPx(tt), py);
      }
      ctx.stroke();

      // Current marker dot
      const curPx = xToPx(tCurrent);
      const curPy = yBot(overlap.area);
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(curPx, curPy, 5, 0, Math.PI * 2);
      ctx.fill();

      // Axis ticks bottom
      ctx.fillStyle = '#64748b';
      ctx.font = '11px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      for (let t = Math.ceil(tMin); t <= Math.floor(tMax); t += 1) {
        ctx.fillText(String(t), xToPx(t), botY0 + 18);
      }
    };

    draw();
    const obs = new ResizeObserver(draw);
    obs.observe(wrap);
    return () => obs.disconnect();
  }, [xPulse, hPulse, tCurrent, tMin, tMax, accentHex]);

  return (
    <div ref={wrapRef} className="overflow-hidden rounded-xl border border-[#1e2a3d] bg-[#070b12]">
      <canvas ref={canvasRef} className="block w-full" aria-label="Continuous convolution animation" />
    </div>
  );
}

export function ConvolutionBuilderPuzzle({
  config,
  accentHex,
  onCorrect,
  onMistake,
  onComplete,
}: ConvolutionBuilderPuzzleProps) {
  // === Continuous pulse mode ===
  if (config.mode === 'continuous_pulse' && config.xPulse && config.hPulse) {
    return (
      <ContinuousConvolutionMode
        xPulse={config.xPulse}
        hPulse={config.hPulse}
        expectedShape={config.expectedShape ?? 'triangle'}
        expectedPeak={config.expectedPeak ?? 2}
        tolerance={config.tolerance ?? 0.15}
        accentHex={accentHex}
        onCorrect={onCorrect}
        onMistake={onMistake}
        onComplete={onComplete}
      />
    );
  }

  // === Discrete guided / predict / cascade ===
  return (
    <DiscreteConvolutionMode
      config={config}
      accentHex={accentHex}
      onCorrect={onCorrect}
      onMistake={onMistake}
      onComplete={onComplete}
    />
  );
}

function ContinuousConvolutionMode({
  xPulse,
  hPulse,
  expectedShape,
  expectedPeak,
  tolerance,
  accentHex,
  onCorrect,
  onMistake,
  onComplete,
}: {
  xPulse: RectPulse;
  hPulse: RectPulse;
  expectedShape: string;
  expectedPeak: number;
  tolerance: number;
  accentHex: string;
  onCorrect: () => void;
  onMistake: () => void;
  onComplete: () => void;
}) {
  const tMin = -2;
  const tMax = 6;
  const [tVal, setTVal] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [shapePick, setShapePick] = useState('');
  const [peakInput, setPeakInput] = useState('');
  const [checked, setChecked] = useState<'idle' | 'ok' | 'bad'>('idle');

  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setTVal((prev) => {
        const next = prev + dt * 1.4 * speed;
        if (next >= tMax) {
          setPlaying(false);
          return tMax;
        }
        return next;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, speed]);

  const handleSubmit = () => {
    const numPeak = Number(peakInput);
    const shapeOk = shapePick === expectedShape;
    const peakOk = !Number.isNaN(numPeak) && Math.abs(numPeak - expectedPeak) <= tolerance;
    if (shapeOk && peakOk) {
      setChecked('ok');
      onCorrect();
    } else {
      setChecked('bad');
      onMistake();
    }
  };

  return (
    <div className="space-y-5">
      <ContinuousPulseStage
        xPulse={xPulse}
        hPulse={hPulse}
        tCurrent={tVal}
        tMin={tMin}
        tMax={tMax}
        accentHex={accentHex}
      />

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[#1e2a3d] bg-[#0f1623] px-4 py-3">
        <button
          type="button"
          onClick={() => {
            if (tVal >= tMax - 0.05) setTVal(tMin);
            setPlaying((p) => !p);
          }}
          className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-400 px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-300 cursor-pointer"
        >
          {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          {playing ? 'Pause' : 'Play'}
        </button>

        <div className="flex-1 min-w-[160px]">
          <input
            type="range"
            min={tMin}
            max={tMax}
            step={0.05}
            value={tVal}
            onChange={(e) => {
              setPlaying(false);
              setTVal(Number(e.target.value));
            }}
            className="signal-slider"
            style={{ '--slider-accent': '#fbbf24' } as React.CSSProperties}
          />
        </div>

        <span className="font-mono text-xs text-slate-300 tabular-nums w-14 text-right">
          t = {tVal.toFixed(1)}s
        </span>

        <div className="flex items-center gap-1 rounded-lg border border-[#1e2a3d] bg-[#080c14] p-0.5 text-[11px]">
          {[0.5, 1, 2].map((sp) => (
            <button
              key={sp}
              type="button"
              onClick={() => setSpeed(sp)}
              className={`rounded px-2 py-1 font-mono cursor-pointer ${
                speed === sp ? 'bg-slate-700 text-white' : 'text-slate-400'
              }`}
            >
              {sp}×
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-[#1e2a3d] bg-[#0f1623] p-5 space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <p className="text-xs text-slate-400">Resulting output shape</p>
            <div className="flex flex-wrap gap-2">
              {(['triangle', 'trapezoid', 'rectangle'] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => {
                    setShapePick(s);
                    setChecked('idle');
                  }}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium capitalize cursor-pointer ${
                    shapePick === s
                      ? 'border-cyan-400 bg-cyan-400/15 text-cyan-200'
                      : 'border-[#1e2a3d] bg-[#080c14] text-slate-300'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          <label className="space-y-2">
            <span className="block text-xs text-slate-400">Peak value of y(t)</span>
            <input
              type="number"
              step="0.1"
              value={peakInput}
              onChange={(e) => {
                setPeakInput(e.target.value);
                setChecked('idle');
              }}
              placeholder="e.g. 2"
              className="w-full rounded-lg border border-[#1e2a3d] bg-[#080c14] px-3 py-1.5 font-mono text-sm text-slate-100 focus:border-cyan-400 focus:outline-none"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          {checked === 'ok' ? (
            <p className="inline-flex items-center gap-1.5 text-xs text-emerald-300">
              <CheckCircle2 className="h-4 w-4" /> Exact match! Overlapping area peaks cleanly.
            </p>
          ) : checked === 'bad' ? (
            <p className="inline-flex items-center gap-1.5 text-xs text-amber-200">
              <XCircle className="h-4 w-4 text-rose-400" /> Slide t to full overlap and check the shape and area.
            </p>
          ) : (
            <span />
          )}

          {checked === 'ok' ? (
            <button
              type="button"
              onClick={onComplete}
              className="rounded-lg bg-emerald-400 px-5 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-300 cursor-pointer"
            >
              Finish Level
            </button>
          ) : (
            <button
              type="button"
              disabled={!shapePick || peakInput === ''}
              onClick={handleSubmit}
              className="rounded-lg bg-cyan-400 px-5 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-300 cursor-pointer disabled:opacity-45"
            >
              Check Answer
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function DiscreteConvolutionMode({
  config,
  accentHex,
  onCorrect,
  onMistake,
  onComplete,
}: ConvolutionBuilderPuzzleProps) {
  const x = useMemo(() => (config.mode === 'cascade' ? config.h1 ?? [1, 1] : config.x ?? [1, 2, 1]), [config]);
  const h = useMemo(() => (config.mode === 'cascade' ? config.h2 ?? [1, 2] : config.h ?? [1, 1, 1]), [config]);
  const yFull = useMemo(() => convolveDiscrete(x, h), [x, h]);

  const outLen = yFull.length;
  const nMin = -1;
  const nMax = Math.max(x.length - 1, outLen - 1) + 1;

  const [currentN, setCurrentN] = useState(config.mode === 'discrete_predict' ? (config.predictN ?? 2) : 0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);

  const [predictInput, setPredictInput] = useState('');
  const [predictStatus, setPredictStatus] = useState<'idle' | 'ok' | 'bad'>('idle');

  const [cascadeGuess, setCascadeGuess] = useState<number[]>(() => new Array(outLen).fill(0));
  const [cascadeStatus, setCascadeStatus] = useState<'idle' | 'ok' | 'bad'>('idle');

  useEffect(() => {
    if (!playing) return;
    const ms = Math.round(950 / speed);
    const id = window.setInterval(() => {
      setCurrentN((prev) => {
        if (prev >= outLen - 1) {
          setPlaying(false);
          return outLen - 1;
        }
        return prev + 1;
      });
    }, ms);
    return () => window.clearInterval(id);
  }, [playing, speed, outLen]);

  const stepDetail = useMemo(() => convolveStepDetail(x, h, currentN), [x, h, currentN]);

  const overlapSamples = stepDetail.product.filter((p) => p.xk !== 0 && p.hFlipped !== 0);
  const yMaxPlot = Math.max(4, ...yFull.map((v) => Math.abs(v) + 1));

  const xSeries = {
    id: 'x',
    label: config.mode === 'cascade' ? 'h₁[k]' : 'x[k]',
    color: '#22d3ee',
    offsetX: -6,
    samples: x.map((v, k) => ({
      n: k,
      y: v,
      highlight: overlapSamples.some((p) => p.k === k),
    })),
  };

  const hFlippedSeries = {
    id: 'h',
    label: config.mode === 'cascade' ? `h₂[${currentN} - k]` : `h[${currentN} - k]`,
    color: '#a78bfa',
    offsetX: 6,
    samples: stepDetail.product
      .filter((p) => p.hFlipped !== 0)
      .map((p) => ({
        n: p.k,
        y: p.hFlipped,
        highlight: p.xk !== 0,
      })),
  };

  const ySeries = {
    id: 'y',
    label: config.mode === 'cascade' ? 'h_total[n]' : 'y[n]',
    color: accentHex,
    samples: yFull.map((v, n) => ({
      n,
      y: n <= currentN ? v : 0,
      highlight: n === currentN,
      hidden: config.mode === 'discrete_predict' && n === config.predictN && predictStatus !== 'ok',
    })).filter((pt) => pt.n <= currentN || pt.hidden),
  };

  const equationTerms = overlapSamples.length
    ? overlapSamples.map((p) => `(${p.xk}\\cdot${p.hFlipped})`).join(' + ')
    : '0';

  const handleCheckPredict = () => {
    const targetN = config.predictN ?? 2;
    const expected = yFull[targetN] ?? 0;
    const tol = config.tolerance ?? 0.05;
    const parsed = Number(predictInput);
    if (!Number.isNaN(parsed) && Math.abs(parsed - expected) <= tol) {
      setPredictStatus('ok');
      setCurrentN(targetN);
      onCorrect();
    } else {
      setPredictStatus('bad');
      onMistake();
    }
  };

  const handleCheckCascade = () => {
    const tol = config.tolerance ?? 0.05;
    const ok = yFull.every((val, i) => Math.abs((cascadeGuess[i] ?? 0) - val) <= tol);
    if (ok) {
      setCascadeStatus('ok');
      setCurrentN(outLen - 1);
      onCorrect();
    } else {
      setCascadeStatus('bad');
      onMistake();
    }
  };

  return (
    <div className="space-y-5">
      {/* Live Convolution Formula Readout */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#1e2a3d] bg-[#0f1623] px-5 py-3 text-sm">
        <div className="overflow-x-auto">
          <MathFormula
            tex={
              config.mode === 'discrete_predict' && currentN === config.predictN && predictStatus !== 'ok'
                ? `y[${currentN}] = \\sum_k x[k] h[${currentN}-k] = \\text{?}`
                : `${config.mode === 'cascade' ? 'h_{\\text{total}}' : 'y'}[${currentN}] = ${equationTerms} = ${stepDetail.sum}`
            }
          />
        </div>
        <span className="font-mono text-xs text-slate-400 tabular-nums">
          n = {currentN} · overlap terms: {overlapSamples.length}
        </span>
      </div>

      {/* Plots: top overlay x[k] & flipped h[n-k], bottom growing y[n] */}
      <div className="grid gap-4 lg:grid-cols-2">
        <StemPlotCanvas
          series={[xSeries, hFlippedSeries]}
          nMin={nMin}
          nMax={nMax}
          yMin={-2}
          yMax={Math.max(3, ...x.map(Math.abs), ...h.map(Math.abs)) + 1}
          xLabel="k"
          yLabel="amp"
          ariaLabel="Input and flipped sliding impulse response stem plot"
        />

        {config.mode === 'cascade' ? (
          <StemPlotCanvas
            series={[
              {
                id: 'guess',
                label: 'Your h_total[n] (click to edit)',
                color: cascadeStatus === 'ok' ? '#34d399' : '#fbbf24',
                samples: cascadeGuess.map((v, n) => ({ n, y: v })),
              },
            ]}
            nMin={0}
            nMax={outLen - 1}
            yMin={-2}
            yMax={yMaxPlot}
            xLabel="n"
            yLabel="h_total[n]"
            editable={cascadeStatus !== 'ok'}
            onEditSample={(n, val) => {
              setCascadeGuess((prev) => prev.map((v, i) => (i === n ? val : v)));
              setCascadeStatus('idle');
            }}
            ariaLabel="Editable cascade impulse response stem plot"
          />
        ) : (
          <StemPlotCanvas
            series={[ySeries]}
            nMin={0}
            nMax={outLen - 1}
            yMin={Math.min(0, ...yFull) - 1}
            yMax={yMaxPlot}
            highlightN={currentN}
            xLabel="n"
            yLabel="y[n]"
            ariaLabel="Growing convolution output stem plot"
          />
        )}
      </div>

      {/* Step / Play Controls */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[#1e2a3d] bg-[#0f1623] px-4 py-3">
        <button
          type="button"
          onClick={() => {
            setPlaying(false);
            setCurrentN((n) => Math.max(nMin, n - 1));
          }}
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#1e2a3d] bg-[#080c14] text-slate-300 hover:text-white cursor-pointer"
          aria-label="Step back"
        >
          <SkipBack className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={() => {
            if (currentN >= outLen - 1) setCurrentN(0);
            setPlaying((p) => !p);
          }}
          className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-400 px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-300 cursor-pointer"
        >
          {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          {playing ? 'Pause' : 'Play'}
        </button>

        <button
          type="button"
          onClick={() => {
            setPlaying(false);
            setCurrentN((n) => Math.min(nMax, n + 1));
          }}
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#1e2a3d] bg-[#080c14] text-slate-300 hover:text-white cursor-pointer"
          aria-label="Step forward"
        >
          <SkipForward className="h-3.5 w-3.5" />
        </button>

        <div className="flex-1 min-w-[140px]">
          <input
            type="range"
            min={nMin}
            max={nMax}
            step={1}
            value={currentN}
            onChange={(e) => {
              setPlaying(false);
              setCurrentN(Number(e.target.value));
            }}
            className="signal-slider"
            style={{ '--slider-accent': '#a78bfa' } as React.CSSProperties}
          />
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-[#1e2a3d] bg-[#080c14] p-0.5 text-[11px]">
          {[0.5, 1, 2].map((sp) => (
            <button
              key={sp}
              type="button"
              onClick={() => setSpeed(sp)}
              className={`rounded px-2 py-1 font-mono cursor-pointer ${
                speed === sp ? 'bg-slate-700 text-white' : 'text-slate-400'
              }`}
            >
              {sp}×
            </button>
          ))}
        </div>
      </div>

      {/* Action Footer per mode */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#1e2a3d] bg-[#0f1623] p-5">
        {config.mode === 'discrete_guided' && (
          <>
            <p className="text-sm text-slate-300">
              Slide through every value of <span className="font-mono text-slate-100">n</span> to watch <span className="font-mono text-slate-100">h[n-k]</span> multiply and accumulate.
            </p>
            <button
              type="button"
              onClick={() => {
                onCorrect();
                onComplete();
              }}
              className="rounded-lg bg-emerald-400 px-5 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-300 cursor-pointer"
            >
              Complete Guided Walkthrough
            </button>
          </>
        )}

        {config.mode === 'discrete_predict' && (
          <div className="flex w-full flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <label className="text-sm text-slate-200">
                Predict <span className="font-mono text-amber-300">y[{config.predictN ?? 2}]</span>:
              </label>
              <input
                type="number"
                value={predictInput}
                disabled={predictStatus === 'ok'}
                onChange={(e) => {
                  setPredictInput(e.target.value);
                  setPredictStatus('idle');
                }}
                placeholder="?"
                className="w-24 rounded-lg border border-[#1e2a3d] bg-[#080c14] px-3 py-1.5 font-mono text-sm text-slate-100 focus:border-cyan-400 focus:outline-none"
              />
              {predictStatus === 'ok' && (
                <span className="inline-flex items-center gap-1 text-xs text-emerald-300">
                  <CheckCircle2 className="h-4 w-4" /> Correct!
                </span>
              )}
              {predictStatus === 'bad' && (
                <span className="inline-flex items-center gap-1 text-xs text-rose-300">
                  <XCircle className="h-4 w-4" /> Try multiplying overlapping terms and summing.
                </span>
              )}
            </div>

            {predictStatus === 'ok' ? (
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
                disabled={predictInput === ''}
                onClick={handleCheckPredict}
                className="rounded-lg bg-cyan-400 px-5 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-300 cursor-pointer disabled:opacity-45"
              >
                Check Prediction
              </button>
            )}
          </div>
        )}

        {config.mode === 'cascade' && (
          <div className="flex w-full flex-wrap items-center justify-between gap-4">
            <div className="space-y-1 text-xs text-slate-400">
              <p>
                Click stems in the right plot to set <span className="font-mono text-slate-200">h_total[n] = (h₁ * h₂)[n]</span>.
              </p>
              <p className="font-mono text-slate-300">
                Current guess: [{cascadeGuess.join(', ')}]
              </p>
              {cascadeStatus === 'bad' && (
                <p className="text-rose-300">Not quite—step through n on the left to sum each term.</p>
              )}
            </div>

            {cascadeStatus === 'ok' ? (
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
                onClick={handleCheckCascade}
                className="rounded-lg bg-cyan-400 px-5 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-300 cursor-pointer"
              >
                Verify Cascade h_total
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
