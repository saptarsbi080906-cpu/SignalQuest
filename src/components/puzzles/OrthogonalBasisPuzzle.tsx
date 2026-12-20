import { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import type { OrthogonalBasisConfig } from '../../game/types';
import { dot2D, functionInnerProduct, gramSchmidt2D, projectOnto2D } from '../../lib/dsp';
import { MathFormula } from '../MathFormula';

interface OrthogonalBasisPuzzleProps {
  config: OrthogonalBasisConfig;
  accentHex: string;
  onCorrect: () => void;
  onMistake: () => void;
  onComplete: () => void;
}

export function OrthogonalBasisPuzzle({
  config,
  accentHex,
  onCorrect,
  onMistake,
  onComplete,
}: OrthogonalBasisPuzzleProps) {
  const [angleDeg, setAngleDeg] = useState(40);
  const [gsStep, setGsStep] = useState(0); // 0=raw, 1=proj, 2=orthogonalized
  const [mHarm, setMHarm] = useState(1);
  const [nHarm, setNHarm] = useState(2);
  const [selected, setSelected] = useState<number | null>(null);
  const [status, setStatus] = useState<'idle' | 'ok' | 'bad'>('idle');
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const v1 = useMemo(() => ({ x: 2.4, y: 0.6 }), []);
  const v2 = useMemo(() => {
    const rad = (angleDeg * Math.PI) / 180;
    return { x: 2.2 * Math.cos(rad), y: 2.2 * Math.sin(rad) };
  }, [angleDeg]);

  const gs = useMemo(() => gramSchmidt2D(v1, v2), [v1, v2]);
  const projOnV1 = useMemo(() => projectOnto2D(v2, v1), [v2, v1]);
  const ip = dot2D(v1, v2);

  const fourierInner = useMemo(
    () =>
      functionInnerProduct(
        (t) => Math.sin(mHarm * t),
        (t) => Math.sin(nHarm * t),
        0,
        2 * Math.PI,
        400
      ),
    [mHarm, nHarm]
  );

  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = 380;
    const h = 230;
    c.width = w * dpr;
    c.height = h * dpr;
    c.style.width = `${w}px`;
    c.style.height = `${h}px`;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.fillStyle = '#070b12';
    ctx.fillRect(0, 0, w, h);

    const ox = 85;
    const oy = h - 42;
    const scale = 64;
    const toPx = (x: number, y: number) => ({ px: ox + x * scale, py: oy - y * scale });

    // Grid
    ctx.strokeStyle = 'rgba(148,163,184,0.1)';
    ctx.lineWidth = 1;
    for (let i = -1; i <= 4; i++) {
      const p = toPx(i, 0);
      ctx.beginPath();
      ctx.moveTo(p.px, 10);
      ctx.lineTo(p.px, h - 10);
      ctx.stroke();
    }
    for (let j = -1; j <= 3; j++) {
      const p = toPx(0, j);
      ctx.beginPath();
      ctx.moveTo(10, p.py);
      ctx.lineTo(w - 10, p.py);
      ctx.stroke();
    }

    const drawArrow = (x: number, y: number, color: string, label: string, dashed = false) => {
      const end = toPx(x, y);
      ctx.save();
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.lineWidth = 2.5;
      if (dashed) ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(end.px, end.py);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(end.px, end.py, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = '12px "JetBrains Mono", monospace';
      ctx.fillText(label, end.px + 6, end.py - 4);
      ctx.restore();
    };

    drawArrow(v1.x, v1.y, '#22d3ee', 'v₁');
    drawArrow(v2.x, v2.y, '#fbbf24', 'v₂');
    if (gsStep >= 1) {
      drawArrow(projOnV1.x, projOnV1.y, '#a78bfa', 'proj', true);
    }
    if (gsStep >= 2) {
      drawArrow(gs.e2.x * 1.6, gs.e2.y * 1.6, '#34d399', 'e₂ ⊥ e₁');
    }
  }, [v1, v2, projOnV1, gs, gsStep]);

  const handleCheck = () => {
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
      <div className="rounded-xl border border-[#1e2a3d] bg-[#0f1623] p-5 space-y-5">
        <p className="text-sm text-slate-200">{config.prompt}</p>

        <div className="grid gap-5 lg:grid-cols-12 items-start">
          <div className="lg:col-span-6 space-y-3">
            <div className="overflow-hidden rounded-xl border border-[#1e2a3d] bg-[#070b12] flex justify-center">
              <canvas ref={canvasRef} role="img" aria-label="2D vector projection and Gram-Schmidt diagram" />
            </div>
            <label className="block space-y-1 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-300">Rotate v₂ angle</span>
                <span className="font-mono text-amber-300 tabular-nums">{angleDeg}°</span>
              </div>
              <input
                type="range"
                min={-30}
                max={130}
                step={2}
                value={angleDeg}
                onChange={(e) => setAngleDeg(Number(e.target.value))}
                className="signal-slider w-full"
              />
            </label>
            <div className="flex flex-wrap gap-2">
              {['1. Vectors', '2. Projection', '3. Gram-Schmidt'].map((lbl, idx) => (
                <button
                  key={lbl}
                  type="button"
                  onClick={() => setGsStep(idx)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer ${
                    gsStep === idx
                      ? 'border-emerald-400 bg-emerald-400/15 text-emerald-200'
                      : 'border-[#1e2a3d] text-slate-400'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
            <p className="font-mono text-xs text-slate-300 tabular-nums">
              Inner product ⟨v₁, v₂⟩ = <span style={{ color: accentHex }}>{ip.toFixed(2)}</span>
              {Math.abs(ip) < 0.18 && <span className="ml-2 text-emerald-300">(Orthogonal!)</span>}
            </p>
          </div>

          <div className="lg:col-span-6 rounded-xl border border-[#1e2a3d] bg-[#090f19] p-4 space-y-4">
            <div className="space-y-1">
              <h3 className="text-sm font-semibold text-slate-100">Fourier Basis Orthogonality</h3>
              <p className="text-xs text-slate-400">
                Compute the inner product of two sine basis functions over [0, 2π]:
              </p>
            </div>
            <div className="text-center rounded-lg border border-[#1e2a3d] bg-[#070b12] py-2">
              <MathFormula tex={`\\int_0^{2\\pi} \\sin(${mHarm}t)\\sin(${nHarm}t)\\,dt`} display />
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <span className="text-slate-300">Harmonic m: {mHarm}</span>
                <input type="range" min={1} max={5} step={1} value={mHarm} onChange={(e) => setMHarm(Number(e.target.value))} className="signal-slider w-full" />
              </label>
              <label className="space-y-1">
                <span className="text-slate-300">Harmonic n: {nHarm}</span>
                <input type="range" min={1} max={5} step={1} value={nHarm} onChange={(e) => setNHarm(Number(e.target.value))} className="signal-slider w-full" />
              </label>
            </div>
            <div className="rounded-lg border border-[#1e2a3d] bg-[#070b12] px-4 py-3 flex items-center justify-between">
              <span className="text-xs text-slate-400">Computed Integral:</span>
              <span className={`font-mono text-lg font-bold tabular-nums ${Math.abs(fourierInner) < 0.05 ? 'text-emerald-300' : 'text-cyan-300'}`}>
                {Math.abs(fourierInner) < 0.05 ? '0.00' : fourierInner.toFixed(2)}
              </span>
            </div>
            <p className="text-xs text-slate-400">
              {mHarm === nHarm
                ? 'When m = n, the inner product equals π (self-energy of the basis vector).'
                : 'When m ≠ n, the inner product equals 0 — orthogonal axes in signal space!'}
            </p>
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-[#1e2a3d] bg-[#0f1623] p-5 space-y-3">
        <p className="text-sm font-semibold text-slate-100">
          What is the inner product ⟨sin(mt), sin(nt)⟩ on [0, 2π] when m ≠ n?
        </p>
        <div className="grid gap-2 sm:grid-cols-2">
          {[
            '0 (distinct harmonics are orthogonal)',
            'π (identical to m = n)',
            '2π·m·n',
            '∞ (diverges)',
          ].map((opt, idx) => (
            <button
              key={opt}
              type="button"
              onClick={() => {
                setSelected(idx);
                setStatus('idle');
              }}
              className={`rounded-lg border p-3 text-left text-xs cursor-pointer ${
                selected === idx
                  ? 'border-cyan-400 bg-cyan-400/10 text-slate-100'
                  : 'border-[#1e2a3d] bg-[#0a101b] text-slate-300'
              }`}
            >
              {opt}
            </button>
          ))}
        </div>
        {status === 'bad' && <p className="text-xs text-rose-300">Try setting m ≠ n on the sliders above to verify the integral!</p>}
        {status === 'ok' && (
          <p className="inline-flex items-center gap-2 text-xs text-emerald-300">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            Verified! Orthogonality lets Fourier series extract each coefficient independently.
          </p>
        )}
        <div className="flex justify-end">
          {status !== 'ok' ? (
            <button type="button" onClick={handleCheck} disabled={selected === null} className="rounded-lg bg-cyan-400 px-5 py-2 text-sm font-semibold text-slate-950 disabled:opacity-40 cursor-pointer">
              Verify Answer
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
