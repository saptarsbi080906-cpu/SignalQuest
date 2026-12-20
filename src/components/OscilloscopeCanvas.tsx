import { useEffect, useRef } from 'react';
import type { SamplePoint } from '../lib/dsp';

export interface SignalTrace {
  id: string;
  label: string;
  color: string;
  points: SamplePoint[];
  dashed?: boolean;
  lineWidth?: number;
  opacity?: number;
  glow?: boolean;
}

interface OscilloscopeCanvasProps {
  traces: SignalTrace[];
  tMin: number;
  tMax: number;
  yMin?: number;
  yMax?: number;
  height?: number;
  xLabel?: string;
  yLabel?: string;
  showLegend?: boolean;
  className?: string;
  ariaLabel?: string;
}

export function OscilloscopeCanvas({
  traces,
  tMin,
  tMax,
  yMin = -2.5,
  yMax = 2.5,
  height = 300,
  xLabel = 'Time t (s)',
  yLabel = 'x(t)',
  showLegend = true,
  className = '',
  ariaLabel = 'Interactive signal oscilloscope plot',
}: OscilloscopeCanvasProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    const canvas = canvasRef.current;
    if (!wrapper || !canvas) return;

    const draw = () => {
      const rect = wrapper.getBoundingClientRect();
      const width = Math.max(260, Math.floor(rect.width));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Clear obsidian panel background
      ctx.fillStyle = '#070b12';
      ctx.fillRect(0, 0, width, height);

      const padLeft = 46;
      const padRight = 18;
      const padTop = 18;
      const padBottom = 34;
      const plotW = width - padLeft - padRight;
      const plotH = height - padTop - padBottom;

      const xToPx = (t: number) => padLeft + ((t - tMin) / (tMax - tMin)) * plotW;
      const yToPx = (y: number) => padTop + (1 - (y - yMin) / (yMax - yMin)) * plotH;

      // Subtle graticule grid
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.1)';
      ctx.lineWidth = 1;
      const xDivs = 8;
      const yDivs = 6;

      ctx.beginPath();
      for (let i = 0; i <= xDivs; i++) {
        const px = Math.round(padLeft + (plotW * i) / xDivs) + 0.5;
        ctx.moveTo(px, padTop);
        ctx.lineTo(px, padTop + plotH);
      }
      for (let j = 0; j <= yDivs; j++) {
        const py = Math.round(padTop + (plotH * j) / yDivs) + 0.5;
        ctx.moveTo(padLeft, py);
        ctx.lineTo(padLeft + plotW, py);
      }
      ctx.stroke();

      // Zero axis highlight
      if (yMin < 0 && yMax > 0) {
        const zeroY = Math.round(yToPx(0)) + 0.5;
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.34)';
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(padLeft, zeroY);
        ctx.lineTo(padLeft + plotW, zeroY);
        ctx.stroke();
      }
      if (tMin < 0 && tMax > 0) {
        const zeroX = Math.round(xToPx(0)) + 0.5;
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.34)';
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(zeroX, padTop);
        ctx.lineTo(zeroX, padTop + plotH);
        ctx.stroke();
      }

      // Axis ticks
      ctx.fillStyle = '#64748b';
      ctx.font = '11px "JetBrains Mono", ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      for (let i = 0; i <= 4; i++) {
        const t = tMin + ((tMax - tMin) * i) / 4;
        ctx.fillText(t.toFixed(1), xToPx(t), padTop + plotH + 6);
      }
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      for (let j = 0; j <= 4; j++) {
        const y = yMin + ((yMax - yMin) * j) / 4;
        ctx.fillText(y.toFixed(1), padLeft - 8, yToPx(y));
      }

      // Axis labels
      ctx.fillStyle = '#94a3b8';
      ctx.font = '11px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      ctx.fillText(xLabel, padLeft + plotW, height - 4);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(yLabel, padLeft + 6, 4);

      // Clip to plot area before drawing traces
      ctx.save();
      ctx.beginPath();
      ctx.rect(padLeft, padTop, plotW, plotH);
      ctx.clip();

      for (const trace of traces) {
        if (trace.points.length < 2) continue;
        ctx.save();
        ctx.strokeStyle = trace.color;
        ctx.lineWidth = trace.lineWidth ?? 2.5;
        ctx.globalAlpha = trace.opacity ?? 1;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        if (trace.dashed) {
          ctx.setLineDash([7, 6]);
        }
        if (trace.glow) {
          ctx.shadowColor = trace.color;
          ctx.shadowBlur = 10;
        }

        ctx.beginPath();
        trace.points.forEach((p, idx) => {
          const px = xToPx(p.t);
          const py = yToPx(p.y);
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.stroke();
        ctx.restore();
      }

      ctx.restore();
    };

    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(wrapper);
    return () => observer.disconnect();
  }, [traces, tMin, tMax, yMin, yMax, height, xLabel, yLabel]);

  return (
    <div className={`overflow-hidden rounded-xl border border-[#1e2a3d] bg-[#070b12] ${className}`}>
      <div ref={wrapperRef} className="w-full">
        <canvas ref={canvasRef} role="img" aria-label={ariaLabel} className="block w-full" />
      </div>
      {showLegend && traces.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 border-t border-[#1e2a3d] px-4 py-2 text-xs text-slate-400">
          {traces.map((t) => (
            <span key={t.id} className="inline-flex items-center gap-2 whitespace-nowrap">
              <span
                className="inline-block h-0.5 w-5 rounded-full"
                style={{
                  backgroundColor: t.color,
                  borderTop: t.dashed ? `2px dashed ${t.color}` : undefined,
                  height: t.dashed ? 0 : 2.5,
                }}
                aria-hidden="true"
              />
              <span>{t.label}</span>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
