import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, CheckCircle2, XCircle } from 'lucide-react';
import type { AliasingRescueConfig, AliasingRescueRound } from '../../game/types';
import {
  computeAliasFrequency,
  isAliased,
  reconstructFromSamples,
  sampleSinusoid,
} from '../../lib/dsp';
import { MathFormula } from '../MathFormula';

export function AliasingPlotCanvas({
  f0,
  fs,
  duration = 1.0,
}: {
  f0: number;
  fs: number;
  duration?: number;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const tGrid = useMemo(() => {
    const arr: number[] = [];
    for (let i = 0; i <= 260; i++) arr.push((i / 260) * duration);
    return arr;
  }, [duration]);

  const samples = useMemo(() => sampleSinusoid(f0, fs, duration, 1.2), [f0, fs, duration]);
  const recon = useMemo(
    () => reconstructFromSamples(samples, fs, tGrid),
    [samples, fs, tGrid]
  );
  const aliased = isAliased(f0, fs);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;

    const draw = () => {
      const rect = wrap.getBoundingClientRect();
      const width = Math.max(260, Math.floor(rect.width));
      const height = 285;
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

      const padL = 42;
      const padR = 16;
      const padT = 18;
      const padB = 30;
      const plotW = width - padL - padR;
      const plotH = height - padT - padB;
      const yMin = -1.9;
      const yMax = 1.9;

      const xToPx = (t: number) => padL + (t / duration) * plotW;
      const yToPx = (y: number) => padT + (1 - (y - yMin) / (yMax - yMin)) * plotH;

      // Grid
      ctx.strokeStyle = 'rgba(148,163,184,0.09)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i <= 8; i++) {
        const px = Math.round(padL + (plotW * i) / 8) + 0.5;
        ctx.moveTo(px, padT);
        ctx.lineTo(px, padT + plotH);
      }
      ctx.moveTo(padL, Math.round(yToPx(0)) + 0.5);
      ctx.lineTo(padL + plotW, Math.round(yToPx(0)) + 0.5);
      ctx.stroke();

      // Axis ticks
      ctx.fillStyle = '#64748b';
      ctx.font = '11px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      for (let i = 0; i <= 4; i++) {
        const t = (i / 4) * duration;
        ctx.fillText(t.toFixed(2), xToPx(t), padT + plotH + 16);
      }

      // Clip
      ctx.save();
      ctx.beginPath();
      ctx.rect(padL, padT, plotW, plotH);
      ctx.clip();

      // 1. Original continuous sinusoid
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      tGrid.forEach((t, i) => {
        const py = yToPx(1.2 * Math.sin(2 * Math.PI * f0 * t));
        if (i === 0) ctx.moveTo(xToPx(t), py);
        else ctx.lineTo(xToPx(t), py);
      });
      ctx.stroke();

      // 2. Reconstructed curve
      ctx.strokeStyle = aliased ? '#fb7185' : '#34d399';
      ctx.lineWidth = 2.4;
      ctx.setLineDash(aliased ? [6, 5] : []);
      ctx.beginPath();
      recon.forEach((pt, i) => {
        const py = yToPx(Math.max(yMin, Math.min(yMax, pt.y)));
        if (i === 0) ctx.moveTo(xToPx(pt.t), py);
        else ctx.lineTo(xToPx(pt.t), py);
      });
      ctx.stroke();
      ctx.setLineDash([]);

      // 3. Discrete sample stems
      const zeroY = yToPx(0);
      samples.forEach((s) => {
        const px = xToPx(s.t);
        const py = yToPx(s.y);
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.65)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(px, zeroY);
        ctx.lineTo(px, py);
        ctx.stroke();

        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.arc(px, py, 4.2, 0, Math.PI * 2);
        ctx.fill();
      });

      ctx.restore();
    };

    draw();
    const obs = new ResizeObserver(draw);
    obs.observe(wrap);
    return () => obs.disconnect();
  }, [f0, fs, duration, samples, recon, tGrid, aliased]);

  return (
    <div className="overflow-hidden rounded-xl border border-[#1e2a3d] bg-[#070b12]">
      <div ref={wrapRef} className="w-full">
        <canvas ref={canvasRef} className="block w-full" aria-label="Aliasing sampling and reconstruction plot" />
      </div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 border-t border-[#1e2a3d] px-4 py-2 text-xs text-slate-400">
        <span className="inline-flex items-center gap-2">
          <span className="h-0.5 w-4 bg-cyan-400/70 inline-block" /> Original x(t) ({f0} Hz)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-amber-300 inline-block" /> Samples ({fs.toFixed(1)} Hz)
        </span>
        <span className="inline-flex items-center gap-2">
          <span
            className="h-0.5 w-4 inline-block"
            style={{ backgroundColor: aliased ? '#fb7185' : '#34d399' }}
          />{' '}
          Reconstructed ({aliased ? 'Aliased' : 'Clean'})
        </span>
      </div>
    </div>
  );
}

export function AliasingSingleRound({
  round,
  onPass,
  onFail,
}: {
  round: AliasingRescueRound;
  onPass: () => void;
  onFail: () => void;
}) {
  const [fs, setFs] = useState(round.fixedFs ?? round.initialFs);
  const [aliasInput, setAliasInput] = useState('');
  const [status, setStatus] = useState<'idle' | 'ok' | 'bad'>('idle');

  const nyquist = 2 * round.f0;
  const maxFs = round.maxFsSlider ?? Math.max(24, nyquist + 10);
  const activeFs = round.mode === 'identify_alias' && round.fixedFs ? round.fixedFs : fs;
  const aliased = isAliased(round.f0, activeFs);
  const aliasFreq = computeAliasFrequency(round.f0, activeFs);

  const nyquistPct = Math.min(95, Math.max(5, ((nyquist - 2) / (maxFs - 2)) * 100));

  const handleCheck = () => {
    let ok = false;
    if (round.mode === 'min_fs') {
      ok = activeFs >= nyquist;
    } else {
      const val = Number(aliasInput);
      ok = !Number.isNaN(val) && Math.abs(val - aliasFreq) <= 0.3;
    }
    if (ok) {
      setStatus('ok');
      onPass();
    } else {
      setStatus('bad');
      onFail();
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#1e2a3d] bg-[#0f1623] px-5 py-3.5 text-sm">
        <p className="text-slate-200">{round.prompt}</p>
        <span
          className={`font-mono text-xs tabular-nums ${
            aliased ? 'text-rose-300' : 'text-emerald-300'
          }`}
        >
          {round.mode === 'identify_alias' && status !== 'ok'
            ? `f₀ = ${round.f0} Hz · fs = ${activeFs} Hz · ALIASED`
            : aliased
              ? `Aliased: f_alias = ${aliasFreq.toFixed(1)} Hz`
              : `Safe: fs ≥ ${nyquist} Hz`}
        </span>
      </div>

      <AliasingPlotCanvas f0={round.f0} fs={activeFs} />

      <div className="rounded-xl border border-[#1e2a3d] bg-[#0f1623] p-5 space-y-4">
        {round.mode === 'min_fs' ? (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300">Sampling rate (f_s)</span>
              <span className="font-mono text-slate-100 tabular-nums">
                {fs.toFixed(1)} Hz (Nyquist: {nyquist} Hz)
              </span>
            </div>
            <div className="relative pt-4">
              <div
                className="pointer-events-none absolute top-0 -translate-x-1/2 font-mono text-[10px] text-amber-300 whitespace-nowrap"
                style={{ left: `${nyquistPct}%` }}
              >
                Nyquist {nyquist}Hz ↓
              </div>
              <input
                type="range"
                min={2}
                max={maxFs}
                step={0.5}
                value={fs}
                disabled={status === 'ok'}
                onChange={(e) => {
                  setFs(Number(e.target.value));
                  setStatus('idle');
                }}
                className="signal-slider"
                style={{ '--slider-accent': aliased ? '#fb7185' : '#34d399' } as React.CSSProperties}
              />
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <label className="text-sm text-slate-200">
              Aliased frequency <span className="font-mono text-amber-300">f_alias</span> (Hz):
            </label>
            <input
              type="number"
              step="0.5"
              value={aliasInput}
              disabled={status === 'ok'}
              onChange={(e) => {
                setAliasInput(e.target.value);
                setStatus('idle');
              }}
              placeholder="e.g. 2"
              className="w-28 rounded-lg border border-[#1e2a3d] bg-[#080c14] px-3 py-1.5 font-mono text-sm text-slate-100 focus:border-cyan-400 focus:outline-none"
            />
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          {status === 'ok' ? (
            <div className="flex items-center gap-2 text-xs text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <MathFormula tex={round.explanationTex} />
            </div>
          ) : status === 'bad' ? (
            <span className="inline-flex items-center gap-1.5 text-xs text-amber-200">
              <XCircle className="h-4 w-4 text-rose-400" />
              {round.mode === 'min_fs'
                ? `Still undersampled — raise fs to at least 2 × ${round.f0} = ${nyquist} Hz.`
                : 'Use |f₀ − k·fs| folded into [0, fs/2].'}
            </span>
          ) : (
            <span />
          )}

          {status !== 'ok' && (
            <button
              type="button"
              disabled={round.mode === 'identify_alias' && aliasInput === ''}
              onClick={handleCheck}
              className="rounded-lg bg-cyan-400 px-5 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-300 cursor-pointer disabled:opacity-45"
            >
              Verify
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

interface AliasingRescuePuzzleProps {
  config: AliasingRescueConfig;
  onCorrect: () => void;
  onMistake: () => void;
  onComplete: () => void;
}

export function AliasingRescuePuzzle({
  config,
  onCorrect,
  onMistake,
  onComplete,
}: AliasingRescuePuzzleProps) {
  const [idx, setIdx] = useState(0);
  const [passed, setPassed] = useState(false);

  const round = config.rounds[idx];

  const handleNext = () => {
    if (idx + 1 < config.rounds.length) {
      setIdx((i) => i + 1);
      setPassed(false);
    } else {
      onComplete();
    }
  };

  return (
    <div className="space-y-4">
      {config.rounds.length > 1 && (
        <div className="text-xs font-mono text-slate-400 tabular-nums">
          Round {idx + 1} of {config.rounds.length}
        </div>
      )}

      <AliasingSingleRound
        key={idx}
        round={round}
        onPass={() => {
          setPassed(true);
          onCorrect();
        }}
        onFail={onMistake}
      />

      {passed && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={handleNext}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-400 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-emerald-300 cursor-pointer"
          >
            {idx + 1 < config.rounds.length ? 'Next Round' : 'View Results'}
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
