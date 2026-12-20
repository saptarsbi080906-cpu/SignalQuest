import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, CheckCircle2, XCircle } from 'lucide-react';
import type {
  SpectrumPresetKey,
  SpectrumReaderConfig,
  SpectrumReaderRound,
} from '../../game/types';
import {
  computePresetSpectrum,
  evaluateSpectrumPresetTime,
  sampleFunction,
} from '../../lib/dsp';
import { OscilloscopeCanvas } from '../OscilloscopeCanvas';
import { MathFormula } from '../MathFormula';

function MiniSpectrumCanvas({
  preset,
  color,
}: {
  preset: SpectrumPresetKey;
  color: string;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const bins = useMemo(() => computePresetSpectrum(preset), [preset]);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;

    const draw = () => {
      const rect = wrap.getBoundingClientRect();
      const width = Math.max(160, Math.floor(rect.width));
      const height = 120;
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

      const padL = 22;
      const padR = 10;
      const padT = 12;
      const padB = 22;
      const plotW = width - padL - padR;
      const plotH = height - padT - padB;
      const maxMag = Math.max(1.0, ...bins.map((b) => b.magnitude));

      ctx.strokeStyle = 'rgba(148,163,184,0.18)';
      ctx.beginPath();
      ctx.moveTo(padL, padT + plotH);
      ctx.lineTo(padL + plotW, padT + plotH);
      ctx.stroke();

      const barW = Math.max(4, plotW / bins.length - 3);
      bins.forEach((b, i) => {
        const x = padL + (i / bins.length) * plotW;
        const h = (b.magnitude / maxMag) * plotH;
        ctx.fillStyle = color;
        ctx.fillRect(x, padT + plotH - h, barW, h);
      });

      ctx.fillStyle = '#64748b';
      ctx.font = '10px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText('0 Hz', padL, height - 6);
      ctx.textAlign = 'right';
      ctx.fillText('14 Hz', width - padR, height - 6);
    };

    draw();
    const obs = new ResizeObserver(draw);
    obs.observe(wrap);
    return () => obs.disconnect();
  }, [bins, color]);

  return (
    <div ref={wrapRef} className="w-full overflow-hidden rounded-lg border border-[#1e2a3d]">
      <canvas ref={canvasRef} className="block w-full" aria-label={`Magnitude spectrum option`} />
    </div>
  );
}

export function SpectrumSingleRound({
  round,
  accentHex,
  onPass,
  onFail,
}: {
  round: SpectrumReaderRound;
  accentHex: string;
  onPass: () => void;
  onFail: () => void;
}) {
  const [picked, setPicked] = useState<number | null>(null);

  const timeSamples = useMemo(
    () =>
      sampleFunction((t) => evaluateSpectrumPresetTime(round.timePreset, t), 0, 1, 320),
    [round.timePreset]
  );

  const handlePick = (idx: number) => {
    if (picked !== null) return;
    setPicked(idx);
    if (idx === round.correctIndex) {
      onPass();
    } else {
      onFail();
    }
  };

  const isRight = picked === round.correctIndex;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#1e2a3d] bg-[#0f1623] px-5 py-3.5">
        <p className="text-sm font-medium text-slate-100">
          Pick the FFT magnitude spectrum <span className="font-mono text-sky-300">|X(f)|</span> matching <strong className="text-slate-50">{round.label}</strong>:
        </p>
        <div className="text-sm">
          <MathFormula tex={round.formulaTex} />
        </div>
      </div>

      <OscilloscopeCanvas
        traces={[
          {
            id: 'time-sig',
            label: 'Time-domain signal x(t)',
            color: accentHex,
            points: timeSamples,
            lineWidth: 2.5,
            glow: true,
          },
        ]}
        tMin={0}
        tMax={1}
        yMin={-2}
        yMax={2}
        height={220}
        ariaLabel="Time domain signal for spectrum identification"
      />

      <div className="grid gap-3 sm:grid-cols-2">
        {round.optionPresets.map((optPreset, idx) => {
          const active = picked === idx;
          const correct = idx === round.correctIndex;
          let cls =
            'border-[#1e2a3d] bg-[#0f1623] hover:border-sky-400/60';
          if (picked !== null) {
            if (correct) cls = 'border-emerald-400/80 bg-emerald-400/10';
            else if (active) cls = 'border-rose-400/80 bg-rose-400/10';
            else cls = 'border-[#1e2a3d] bg-[#0a101b] opacity-65';
          }
          return (
            <button
              key={`${round.id}-${idx}`}
              type="button"
              disabled={picked !== null}
              onClick={() => handlePick(idx)}
              className={`rounded-xl border p-3 text-left space-y-2 transition-colors cursor-pointer disabled:cursor-default ${cls}`}
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono text-slate-300">Spectrum {String.fromCharCode(65 + idx)}</span>
                {picked !== null && correct && (
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                )}
                {picked !== null && active && !correct && (
                  <XCircle className="h-4 w-4 text-rose-400" aria-hidden="true" />
                )}
              </div>
              <MiniSpectrumCanvas
                preset={optPreset}
                color={picked !== null && correct ? '#34d399' : '#38bdf8'}
              />
            </button>
          );
        })}
      </div>

      {picked !== null && (
        <p className="rounded-xl border border-[#1e2a3d] bg-[#0f1623] px-4 py-3 text-sm text-slate-300 leading-relaxed">
          <span className={isRight ? 'font-semibold text-emerald-300' : 'font-semibold text-rose-300'}>
            {isRight ? 'Correct. ' : 'Not quite. '}
          </span>
          {round.explanation}
        </p>
      )}
    </div>
  );
}

interface SpectrumReaderPuzzleProps {
  config: SpectrumReaderConfig;
  accentHex: string;
  onCorrect: () => void;
  onMistake: () => void;
  onComplete: () => void;
}

export function SpectrumReaderPuzzle({
  config,
  accentHex,
  onCorrect,
  onMistake,
  onComplete,
}: SpectrumReaderPuzzleProps) {
  const [idx, setIdx] = useState(0);
  const [answered, setAnswered] = useState(false);

  const round = config.rounds[idx];

  const handleNext = () => {
    if (idx + 1 < config.rounds.length) {
      setIdx((i) => i + 1);
      setAnswered(false);
    } else {
      onComplete();
    }
  };

  return (
    <div className="space-y-4">
      {config.rounds.length > 1 && (
        <div className="font-mono text-xs text-slate-400 tabular-nums">
          Spectrum {idx + 1} of {config.rounds.length}
        </div>
      )}

      <SpectrumSingleRound
        key={round.id}
        round={round}
        accentHex={accentHex}
        onPass={() => {
          setAnswered(true);
          onCorrect();
        }}
        onFail={() => {
          setAnswered(true);
          onMistake();
        }}
      />

      {answered && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={handleNext}
            className="inline-flex items-center gap-2 rounded-lg bg-cyan-400 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-cyan-300 cursor-pointer"
          >
            {idx + 1 < config.rounds.length ? 'Next Signal' : 'View Results'}
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
