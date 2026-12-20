import { useEffect, useRef, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import type { RocExplorerConfig } from '../../game/types';
import { MathFormula } from '../MathFormula';

interface RocExplorerPuzzleProps {
  config: RocExplorerConfig;
  onCorrect: () => void;
  onMistake: () => void;
  onComplete: () => void;
}

export function RocExplorerPuzzle({ config, onCorrect, onMistake, onComplete }: RocExplorerPuzzleProps) {
  const [roundIdx, setRoundIdx] = useState(0);
  const [sigIdx, setSigIdx] = useState<number | null>(null);
  const [causalAns, setCausalAns] = useState<boolean | null>(null);
  const [stableAns, setStableAns] = useState<boolean | null>(null);
  const [solved, setSolved] = useState(false);
  const [err, setErr] = useState('');
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const round = config.rounds[roundIdx];
  const isLast = roundIdx >= config.rounds.length - 1;

  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = 260;
    const h = 220;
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
    const scale = round.domain === 'z' ? 62 : 42;

    // Draw shaded ROC
    ctx.fillStyle = 'rgba(34, 211, 238, 0.16)';
    if (round.domain === 'laplace') {
      const px1 = cx + round.poleVal * scale;
      if (round.rocKind === 'right') {
        ctx.fillRect(px1, 0, w - px1, h);
      } else if (round.rocKind === 'left') {
        ctx.fillRect(0, 0, px1, h);
      } else {
        const px2 = cx + (round.pole2Val ?? 1) * scale;
        const left = Math.min(px1, px2);
        ctx.fillRect(left, 0, Math.abs(px2 - px1), h);
      }
    } else {
      const r1 = Math.abs(round.poleVal) * scale;
      if (round.rocKind === 'right') {
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#070b12';
        ctx.beginPath();
        ctx.arc(cx, cy, r1, 0, Math.PI * 2);
        ctx.fill();
      } else if (round.rocKind === 'left') {
        ctx.beginPath();
        ctx.arc(cx, cy, r1, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const r2 = Math.abs(round.pole2Val ?? 1.5) * scale;
        ctx.beginPath();
        ctx.arc(cx, cy, Math.max(r1, r2), 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#070b12';
        ctx.beginPath();
        ctx.arc(cx, cy, Math.min(r1, r2), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Axes
    ctx.strokeStyle = 'rgba(148,163,184,0.4)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, cy);
    ctx.lineTo(w, cy);
    ctx.moveTo(cx, 0);
    ctx.lineTo(cx, h);
    ctx.stroke();

    // Unit circle for Z, jw axis highlight for Laplace
    if (round.domain === 'z') {
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.arc(cx, cy, scale, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    } else {
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx, 0);
      ctx.lineTo(cx, h);
      ctx.stroke();
    }

    // Draw pole X marks
    const drawPole = (reVal: number) => {
      const px = cx + reVal * scale;
      ctx.strokeStyle = '#fb7185';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(px - 6, cy - 6);
      ctx.lineTo(px + 6, cy + 6);
      ctx.moveTo(px + 6, cy - 6);
      ctx.lineTo(px - 6, cy + 6);
      ctx.stroke();
    };
    drawPole(round.poleVal);
    if (round.pole2Val !== undefined) drawPole(round.pole2Val);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '11px "JetBrains Mono", monospace';
    ctx.fillText(round.domain === 'z' ? 'z-plane (|z|=1 green)' : 's-plane (jω green)', 8, 16);
  }, [round]);

  const handleCheck = () => {
    if (sigIdx === null || causalAns === null || stableAns === null) return;
    if (sigIdx === round.correctSignalIndex && causalAns === round.isCausal && stableAns === round.isStable) {
      setSolved(true);
      setErr('');
      onCorrect();
    } else {
      setErr('Check ROC inclusion: stability requires the green jω axis (or |z|=1 circle) inside the shaded ROC.');
      onMistake();
    }
  };

  const handleNext = () => {
    if (isLast) onComplete();
    else {
      setRoundIdx((i) => i + 1);
      setSigIdx(null);
      setCausalAns(null);
      setStableAns(null);
      setSolved(false);
      setErr('');
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-[#1e2a3d] bg-[#0f1623] p-6 space-y-5">
        <div className="flex items-center justify-between text-xs text-slate-400">
          <span className="font-mono text-cyan-300">
            ROC Explorer · Round {roundIdx + 1}/{config.rounds.length}
          </span>
          <span className="capitalize">{round.domain}-domain · {round.rocKind.replace('_', '-')}</span>
        </div>

        <div className="grid gap-5 md:grid-cols-12 items-center">
          <div className="md:col-span-5 flex justify-center">
            <canvas ref={canvasRef} className="rounded-xl border border-[#1e2a3d]" role="img" aria-label="ROC diagram" />
          </div>
          <div className="md:col-span-7 space-y-3">
            <div className="rounded-lg border border-[#1e2a3d] bg-[#070b12] p-4 text-center space-y-1">
              <MathFormula tex={round.exprTex} display />
              <p className="font-mono text-xs text-cyan-300">{round.rocTex}</p>
            </div>

            <p className="text-xs font-semibold text-slate-200">1. Matching time-domain signal:</p>
            <div className="grid gap-2">
              {round.signalOptions.map((opt, idx) => (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => !solved && setSigIdx(idx)}
                  className={`rounded-lg border px-3 py-2 text-left text-xs flex items-center justify-between gap-2 cursor-pointer ${
                    sigIdx === idx ? 'border-cyan-400 bg-cyan-400/10 text-slate-100' : 'border-[#1e2a3d] bg-[#0a101b] text-slate-300'
                  }`}
                >
                  <span>{opt.label}</span>
                  <MathFormula tex={opt.tex} />
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div className="space-y-1">
                <span className="text-xs text-slate-300">2. Causal?</span>
                <div className="flex gap-2">
                  {[true, false].map((val) => (
                    <button
                      key={String(val)}
                      type="button"
                      onClick={() => !solved && setCausalAns(val)}
                      className={`flex-1 rounded-md border py-1.5 text-xs font-medium cursor-pointer ${
                        causalAns === val ? 'border-cyan-400 bg-cyan-400/15 text-cyan-200' : 'border-[#1e2a3d] text-slate-400'
                      }`}
                    >
                      {val ? 'Yes' : 'No'}
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-1">
                <span className="text-xs text-slate-300">3. BIBO Stable?</span>
                <div className="flex gap-2">
                  {[true, false].map((val) => (
                    <button
                      key={String(val)}
                      type="button"
                      onClick={() => !solved && setStableAns(val)}
                      className={`flex-1 rounded-md border py-1.5 text-xs font-medium cursor-pointer ${
                        stableAns === val ? 'border-emerald-400 bg-emerald-400/15 text-emerald-200' : 'border-[#1e2a3d] text-slate-400'
                      }`}
                    >
                      {val ? 'Yes' : 'No'}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {err && <p className="text-xs text-rose-300">{err}</p>}
        {solved && (
          <div className="rounded-lg border border-emerald-400/30 bg-emerald-400/10 p-3 text-xs text-emerald-100 flex items-start gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-300 mt-0.5" aria-hidden="true" />
            <span>{round.explanation}</span>
          </div>
        )}

        <div className="flex justify-end">
          {!solved ? (
            <button
              type="button"
              onClick={handleCheck}
              disabled={sigIdx === null || causalAns === null || stableAns === null}
              className="rounded-lg bg-cyan-400 px-5 py-2 text-sm font-semibold text-slate-950 disabled:opacity-40 cursor-pointer"
            >
              Verify ROC
            </button>
          ) : (
            <button
              type="button"
              onClick={handleNext}
              className="rounded-lg bg-emerald-400 px-5 py-2 text-sm font-semibold text-slate-950 cursor-pointer"
            >
              {isLast ? 'Complete ROC Lab' : 'Next ROC'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
