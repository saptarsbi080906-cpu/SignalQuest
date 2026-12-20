import { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import type { ZDomainAnalyzerConfig } from '../../game/types';
import { StemPlotCanvas } from '../StemPlotCanvas';
import { MathFormula } from '../MathFormula';

interface ZDomainAnalyzerPuzzleProps {
  config: ZDomainAnalyzerConfig;
  accentHex: string;
  onCorrect: () => void;
  onMistake: () => void;
  onComplete: () => void;
}

export function ZDomainAnalyzerPuzzle({
  config,
  accentHex,
  onCorrect,
  onMistake,
  onComplete,
}: ZDomainAnalyzerPuzzleProps) {
  const [selected, setSelected] = useState<number | null>(null);
  const [solved, setSolved] = useState(false);
  const [bad, setBad] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const poleRe = config.poleRadius * Math.cos((config.poleAngleDeg * Math.PI) / 180);
  const poleIm = config.poleRadius * Math.sin((config.poleAngleDeg * Math.PI) / 180);

  const hSamples = useMemo(
    () =>
      Array.from({ length: 10 }, (_, n) => ({
        n,
        y: Math.pow(config.poleRadius, n) * Math.cos((config.poleAngleDeg * Math.PI * n) / 180),
      })),
    [config.poleRadius, config.poleAngleDeg]
  );

  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = 220;
    const h = 210;
    c.width = w * dpr;
    c.height = h * dpr;
    c.style.width = `${w}px`;
    c.style.height = `${h}px`;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.fillStyle = '#070b12';
    ctx.fillRect(0, 0, w, h);
    const cx = w / 2;
    const cy = h / 2;
    const R = 62;

    ctx.strokeStyle = 'rgba(148,163,184,0.35)';
    ctx.beginPath();
    ctx.moveTo(0, cy);
    ctx.lineTo(w, cy);
    ctx.moveTo(cx, 0);
    ctx.lineTo(cx, h);
    ctx.stroke();

    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.stroke();

    const drawX = (x: number, y: number) => {
      const px = cx + x * R;
      const py = cy - y * R;
      ctx.strokeStyle = '#fb7185';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(px - 5, py - 5);
      ctx.lineTo(px + 5, py + 5);
      ctx.moveTo(px + 5, py - 5);
      ctx.lineTo(px - 5, py + 5);
      ctx.stroke();
    };
    drawX(poleRe, poleIm);
    if (Math.abs(poleIm) > 0.05) drawX(poleRe, -poleIm);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.fillText(`|p| = ${config.poleRadius.toFixed(2)}`, 8, 16);
  }, [poleRe, poleIm, config.poleRadius]);

  const handleCheck = () => {
    if (selected === null) return;
    if (selected === config.correctIndex) {
      setSolved(true);
      setBad(false);
      onCorrect();
    } else {
      setBad(true);
      onMistake();
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-[#1e2a3d] bg-[#0f1623] p-5 space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-lg border border-[#1e2a3d] bg-[#070b12] p-4 text-center space-y-1">
            <span className="text-[11px] text-slate-400">Difference Equation</span>
            <MathFormula tex={config.equationTex} display />
          </div>
          <div className="rounded-lg border border-[#1e2a3d] bg-[#070b12] p-4 text-center space-y-1">
            <span className="text-[11px] text-slate-400">System Function H(z)</span>
            <MathFormula tex={config.hzTex} display />
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-12 items-center">
          <div className="md:col-span-4 flex justify-center">
            <canvas ref={canvasRef} className="rounded-xl border border-[#1e2a3d]" role="img" aria-label="Z-plane unit circle pole plot" />
          </div>
          <div className="md:col-span-8">
            <StemPlotCanvas
              series={[{ id: 'hz', label: 'Impulse response h[n]', color: accentHex, samples: hSamples }]}
              nMin={0}
              nMax={9}
              yMin={-1.5}
              yMax={2.2}
              height={210}
              xLabel="n"
              yLabel="h[n]"
            />
          </div>
        </div>

        {config.mode === 'compare_sided' && (
          <div className="grid gap-3 sm:grid-cols-2 text-xs">
            <div className="rounded-lg border border-cyan-500/30 bg-[#090f19] p-3 space-y-1">
              <p className="font-semibold text-cyan-300">Single-Sided (Unilateral) Z</p>
              <MathFormula tex="X^+(z) = \sum_{n=0}^{\infty} x[n] z^{-n}" />
              <p className="text-slate-400">Includes initial conditions y[−1], ideal for causal IVPs.</p>
            </div>
            <div className="rounded-lg border border-emerald-500/30 bg-[#090f19] p-3 space-y-1">
              <p className="font-semibold text-emerald-300">Double-Sided (Bilateral) Z</p>
              <MathFormula tex="X(z) = \sum_{n=-\infty}^{\infty} x[n] z^{-n}" />
              <p className="text-slate-400">Handles two-sided &amp; anti-causal sequences; requires explicit ROC.</p>
            </div>
          </div>
        )}
      </div>

      <div className="rounded-xl border border-[#1e2a3d] bg-[#0f1623] p-5 space-y-3">
        <div className="grid gap-2.5 sm:grid-cols-2">
          {config.options.map((opt, idx) => (
            <button
              key={opt.label}
              type="button"
              onClick={() => !solved && setSelected(idx)}
              className={`rounded-lg border p-3 text-left space-y-1 cursor-pointer ${
                selected === idx ? 'border-cyan-400 bg-cyan-400/10' : 'border-[#1e2a3d] bg-[#0a101b]'
              }`}
            >
              <span className="text-xs text-slate-300 block">{opt.label}</span>
              <MathFormula tex={opt.tex} />
            </button>
          ))}
        </div>
        {bad && <p className="text-xs text-rose-300">Check pole radius |p| relative to the green unit circle |z| = 1.</p>}
        {solved && (
          <p className="inline-flex items-center gap-2 text-xs text-emerald-300">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            <span>{config.explanation}</span>
          </p>
        )}
        <div className="flex justify-end">
          {!solved ? (
            <button type="button" onClick={handleCheck} disabled={selected === null} className="rounded-lg bg-cyan-400 px-5 py-2 text-sm font-semibold text-slate-950 disabled:opacity-40 cursor-pointer">
              Verify Z-Analysis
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
