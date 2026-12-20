import { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import type { CtToDtMapperConfig } from '../../game/types';
import { mapPoleSToZ } from '../../lib/dsp';
import { MathFormula } from '../MathFormula';

interface CtToDtMapperPuzzleProps {
  config: CtToDtMapperConfig;
  onCorrect: () => void;
  onMistake: () => void;
  onComplete: () => void;
}

export function CtToDtMapperPuzzle({ config, onCorrect, onMistake, onComplete }: CtToDtMapperPuzzleProps) {
  const [T, setT] = useState(config.initialT);
  const [selected, setSelected] = useState<number | null>(null);
  const [status, setStatus] = useState<'idle' | 'ok' | 'bad'>('idle');
  const sRef = useRef<HTMLCanvasElement>(null);
  const zRef = useRef<HTMLCanvasElement>(null);

  const zPoles = useMemo(
    () => config.sPoles.map((p) => ({ ...p, z: mapPoleSToZ({ re: p.re, im: p.im }, T) })),
    [config.sPoles, T]
  );

  useEffect(() => {
    const drawPlane = (canvas: HTMLCanvasElement | null, mode: 's' | 'z') => {
      if (!canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = 240;
      const h = 210;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      ctx.fillStyle = '#070b12';
      ctx.fillRect(0, 0, w, h);
      const cx = mode === 's' ? w * 0.68 : w / 2;
      const cy = h / 2;
      const scale = mode === 's' ? 42 : 66;

      // Stable region tint
      ctx.fillStyle = 'rgba(52, 211, 153, 0.1)';
      if (mode === 's') {
        ctx.fillRect(0, 0, cx, h);
      } else {
        ctx.beginPath();
        ctx.arc(cx, cy, scale, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.strokeStyle = 'rgba(148,163,184,0.35)';
      ctx.beginPath();
      ctx.moveTo(0, cy);
      ctx.lineTo(w, cy);
      ctx.moveTo(cx, 0);
      ctx.lineTo(cx, h);
      ctx.stroke();

      if (mode === 'z') {
        ctx.strokeStyle = '#34d399';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(cx, cy, scale, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.strokeStyle = '#34d399';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(cx, 0);
        ctx.lineTo(cx, h);
        ctx.stroke();
      }

      zPoles.forEach((p) => {
        const px = mode === 's' ? cx + p.re * scale : cx + p.z.re * scale;
        const py = mode === 's' ? cy - p.im * scale : cy - p.z.im * scale;
        ctx.strokeStyle = '#fb7185';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(px - 5, py - 5);
        ctx.lineTo(px + 5, py + 5);
        ctx.moveTo(px + 5, py - 5);
        ctx.lineTo(px - 5, py + 5);
        ctx.stroke();
      });

      ctx.fillStyle = '#94a3b8';
      ctx.font = '11px "JetBrains Mono", monospace';
      ctx.fillText(mode === 's' ? 's-plane (LHP stable)' : 'z-plane (|z|<1 stable)', 8, 16);
    };
    drawPlane(sRef.current, 's');
    drawPlane(zRef.current, 'z');
  }, [zPoles]);

  const handleVerify = () => {
    if (selected === null) return;
    if (selected === 0) {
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

        <div className="grid gap-4 sm:grid-cols-2 place-items-center">
          <canvas ref={sRef} className="rounded-xl border border-[#1e2a3d]" role="img" aria-label="Analog s-plane poles" />
          <canvas ref={zRef} className="rounded-xl border border-[#1e2a3d]" role="img" aria-label="Mapped discrete z-plane poles" />
        </div>

        <label className="block space-y-1 text-xs">
          <div className="flex justify-between">
            <span className="text-slate-300">Sampling period T (z = e^{'{sT}'})</span>
            <span className="font-mono text-cyan-300 tabular-nums">T = {T.toFixed(2)} s</span>
          </div>
          <input type="range" min={0.1} max={1.5} step={0.05} value={T} onChange={(e) => setT(Number(e.target.value))} className="signal-slider w-full" />
        </label>

        <div className="grid gap-2 sm:grid-cols-2 text-xs font-mono">
          {zPoles.map((p) => {
            const zMag = Math.hypot(p.z.re, p.z.im);
            return (
              <div key={p.label} className="rounded-lg border border-[#1e2a3d] bg-[#090f19] px-3 py-2 text-slate-300 tabular-nums">
                {p.label}: s = {p.re.toFixed(1)}{p.im >= 0 ? '+' : ''}{p.im.toFixed(1)}j → |z| ={' '}
                <span className={zMag < 1 ? 'text-emerald-300' : 'text-rose-300'}>{zMag.toFixed(2)}</span>
              </div>
            );
          })}
        </div>

        <div className="rounded-lg border border-[#1e2a3d] bg-[#070b12] py-2 text-center">
          <MathFormula tex="z = e^{sT} = e^{\sigma T}\,e^{j\omega T}, \quad \sigma < 0 \iff |z| < 1" display />
        </div>
      </div>

      <div className="rounded-xl border border-[#1e2a3d] bg-[#0f1623] p-5 space-y-3">
        <p className="text-sm font-semibold text-slate-100">
          Where does every stable left-half s-plane pole (σ &lt; 0) land under z = e^{'{sT}'}?
        </p>
        <div className="grid gap-2 sm:grid-cols-2">
          {[
            'Strictly inside the unit circle (|z| < 1), preserving stability',
            'Outside the unit circle (|z| > 1)',
            'On the negative real axis only',
            'Always at z = 1',
          ].map((opt, idx) => (
            <button
              key={opt}
              type="button"
              onClick={() => {
                setSelected(idx);
                setStatus('idle');
              }}
              className={`rounded-lg border p-3 text-left text-xs cursor-pointer ${
                selected === idx ? 'border-cyan-400 bg-cyan-400/10 text-slate-100' : 'border-[#1e2a3d] bg-[#0a101b] text-slate-300'
              }`}
            >
              {opt}
            </button>
          ))}
        </div>
        {status === 'bad' && <p className="text-xs text-rose-300">Slide T above and watch |z| stay strictly below 1 for every σ &lt; 0 pole.</p>}
        {status === 'ok' && (
          <p className="inline-flex items-center gap-2 text-xs text-emerald-300">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            Verified! Impulse invariance preserves causal LTI stability cleanly.
          </p>
        )}
        <div className="flex justify-end">
          {status !== 'ok' ? (
            <button type="button" onClick={handleVerify} disabled={selected === null} className="rounded-lg bg-cyan-400 px-5 py-2 text-sm font-semibold text-slate-950 disabled:opacity-40 cursor-pointer">
              Verify Mapping
            </button>
          ) : (
            <button type="button" onClick={onComplete} className="rounded-lg bg-emerald-400 px-5 py-2 text-sm font-semibold text-slate-950 cursor-pointer">
              Continue
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
