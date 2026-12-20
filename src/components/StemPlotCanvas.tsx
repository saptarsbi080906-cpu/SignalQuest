import { useEffect, useRef } from 'react';

export interface StemSeries {
  id: string;
  label: string;
  color: string;
  samples: Array<{ n: number; y: number; highlight?: boolean; hidden?: boolean }>;
  offsetX?: number; // slight horizontal pixel nudge when overlaying two stem series
}

interface StemPlotCanvasProps {
  series: StemSeries[];
  nMin: number;
  nMax: number;
  yMin?: number;
  yMax?: number;
  height?: number;
  xLabel?: string;
  yLabel?: string;
  highlightN?: number;
  editable?: boolean;
  onEditSample?: (n: number, value: number) => void;
  ariaLabel?: string;
}

export function StemPlotCanvas({
  series,
  nMin,
  nMax,
  yMin = -2,
  yMax = 5,
  height = 220,
  xLabel = 'n',
  yLabel = 'amp',
  highlightN,
  editable = false,
  onEditSample,
  ariaLabel = 'Discrete stem plot',
}: StemPlotCanvasProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const padLeft = 40;
  const padRight = 18;
  const padTop = 18;
  const padBottom = 30;

  useEffect(() => {
    const wrapper = wrapperRef.current;
    const canvas = canvasRef.current;
    if (!wrapper || !canvas) return;

    const draw = () => {
      const rect = wrapper.getBoundingClientRect();
      const width = Math.max(240, Math.floor(rect.width));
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

      const plotW = width - padLeft - padRight;
      const plotH = height - padTop - padBottom;
      const spanN = Math.max(1, nMax - nMin);

      const xToPx = (n: number) => padLeft + ((n - nMin + 0.5) / (spanN + 1)) * plotW;
      const yToPx = (y: number) => padTop + (1 - (y - yMin) / (yMax - yMin)) * plotH;

      // Grid lines
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let n = nMin; n <= nMax; n++) {
        const px = Math.round(xToPx(n)) + 0.5;
        ctx.moveTo(px, padTop);
        ctx.lineTo(px, padTop + plotH);
      }
      const ySteps = Math.max(2, Math.round(yMax - yMin));
      for (let i = 0; i <= ySteps; i++) {
        const val = yMin + (i * (yMax - yMin)) / ySteps;
        const py = Math.round(yToPx(val)) + 0.5;
        ctx.moveTo(padLeft, py);
        ctx.lineTo(padLeft + plotW, py);
      }
      ctx.stroke();

      // Highlight column if requested
      if (highlightN !== undefined && highlightN >= nMin && highlightN <= nMax) {
        const cx = xToPx(highlightN);
        const colW = plotW / (spanN + 1);
        ctx.fillStyle = 'rgba(251, 191, 36, 0.08)';
        ctx.fillRect(cx - colW * 0.42, padTop, colW * 0.84, plotH);
      }

      // Baseline y = 0
      const zeroY = Math.round(yToPx(0)) + 0.5;
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(padLeft, zeroY);
      ctx.lineTo(padLeft + plotW, zeroY);
      ctx.stroke();

      // Integer tick labels
      ctx.fillStyle = '#64748b';
      ctx.font = '11px "JetBrains Mono", ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      for (let n = nMin; n <= nMax; n++) {
        ctx.fillText(String(n), xToPx(n), padTop + plotH + 6);
      }

      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      const yTickStep = yMax - yMin > 6 ? 2 : 1;
      for (let y = Math.ceil(yMin); y <= Math.floor(yMax); y += yTickStep) {
        ctx.fillText(String(y), padLeft - 8, yToPx(y));
      }

      ctx.fillStyle = '#94a3b8';
      ctx.font = '11px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      ctx.fillText(xLabel, padLeft + plotW, height - 2);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(yLabel, padLeft + 4, 4);

      // Draw stems
      for (const s of series) {
        const dx = s.offsetX ?? 0;
        for (const pt of s.samples) {
          if (pt.n < nMin || pt.n > nMax) continue;
          const px = xToPx(pt.n) + dx;
          const py = yToPx(pt.y);

          if (pt.hidden) {
            ctx.fillStyle = '#fbbf24';
            ctx.font = 'bold 13px "JetBrains Mono", monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'bottom';
            ctx.fillText('?', px, zeroY - 12);
            continue;
          }

          ctx.save();
          ctx.strokeStyle = pt.highlight ? '#fbbf24' : s.color;
          ctx.fillStyle = pt.highlight ? '#fbbf24' : s.color;
          ctx.lineWidth = pt.highlight ? 3 : 2.2;
          if (pt.highlight) {
            ctx.shadowColor = '#fbbf24';
            ctx.shadowBlur = 10;
          }

          ctx.beginPath();
          ctx.moveTo(px, zeroY);
          ctx.lineTo(px, py);
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(px, py, pt.highlight ? 6 : 4.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          if (Math.abs(pt.y) > 0.01) {
            ctx.fillStyle = pt.highlight ? '#fde68a' : '#cbd5e1';
            ctx.font = '10px "JetBrains Mono", monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = pt.y >= 0 ? 'bottom' : 'top';
            const label = Number.isInteger(pt.y) ? String(pt.y) : pt.y.toFixed(1);
            ctx.fillText(label, px, py + (pt.y >= 0 ? -8 : 8));
          }
        }
      }
    };

    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(wrapper);
    return () => observer.disconnect();
  }, [series, nMin, nMax, yMin, yMax, height, xLabel, yLabel, highlightN]);

  const handlePointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!editable || !onEditSample) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const plotW = Math.max(1, rect.width - padLeft - padRight);
    const plotH = Math.max(1, height - padTop - padBottom);
    const spanN = Math.max(1, nMax - nMin);

    const relX = (e.clientX - rect.left - padLeft) / plotW;
    const n = Math.round(relX * (spanN + 1) - 0.5 + nMin);
    if (n < nMin || n > nMax) return;

    const relY = 1 - (e.clientY - rect.top - padTop) / plotH;
    const rawVal = yMin + relY * (yMax - yMin);
    const snapped = Math.round(rawVal); // crisp integer stem steps
    const clamped = Math.max(Math.ceil(yMin), Math.min(Math.floor(yMax), snapped));
    onEditSample(n, clamped);
  };

  return (
    <div className="overflow-hidden rounded-xl border border-[#1e2a3d] bg-[#070b12]">
      <div ref={wrapperRef} className="w-full">
        <canvas
          ref={canvasRef}
          role="img"
          aria-label={ariaLabel}
          onPointerDown={handlePointer}
          className={`block w-full ${editable ? 'cursor-crosshair' : ''}`}
        />
      </div>
      {series.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 border-t border-[#1e2a3d] px-4 py-2 text-xs text-slate-400">
          {series.map((s) => (
            <span key={s.id} className="inline-flex items-center gap-2 whitespace-nowrap">
              <span
                className="inline-block h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: s.color }}
                aria-hidden="true"
              />
              <span>{s.label}</span>
            </span>
          ))}
          {editable && (
            <span className="ml-auto text-[11px] text-amber-300/90">
              Click plot columns to set heights
            </span>
          )}
        </div>
      )}
    </div>
  );
}
