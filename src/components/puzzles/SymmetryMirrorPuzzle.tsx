import { useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, FlipHorizontal2, FlipVertical2, XCircle } from 'lucide-react';
import type { SymmetryMirrorConfig } from '../../game/types';
import { evaluateSymmetryShape, sampleFunction } from '../../lib/dsp';
import { OscilloscopeCanvas, type SignalTrace } from '../OscilloscopeCanvas';
import { MathFormula } from '../MathFormula';

interface SymmetryMirrorPuzzleProps {
  config: SymmetryMirrorConfig;
  accentHex: string;
  onCorrect: () => void;
  onMistake: () => void;
  onComplete: () => void;
}

export function SymmetryMirrorPuzzle({
  config,
  accentHex,
  onCorrect,
  onMistake,
  onComplete,
}: SymmetryMirrorPuzzleProps) {
  const [roundIdx, setRoundIdx] = useState(0);
  const [mirrorX, setMirrorX] = useState(false);
  const [flipY, setFlipY] = useState(false);
  const [picked, setPicked] = useState<'even' | 'odd' | 'neither' | null>(null);

  const round = config.rounds[roundIdx];
  const tMin = -3;
  const tMax = 3;

  const basePoints = useMemo(
    () => sampleFunction((t) => evaluateSymmetryShape(round.shape, t), tMin, tMax, 320),
    [round.shape]
  );

  const mirroredPoints = useMemo(
    () =>
      sampleFunction(
        (t) => (flipY ? -1 : 1) * evaluateSymmetryShape(round.shape, mirrorX ? -t : t),
        tMin,
        tMax,
        320
      ),
    [round.shape, mirrorX, flipY]
  );

  const traces = useMemo(() => {
    const list: SignalTrace[] = [
      {
        id: 'orig',
        label: 'Original x(t)',
        color: accentHex,
        points: basePoints,
        lineWidth: 2.5,
        glow: true,
      },
    ];
    if (mirrorX || flipY) {
      const label = mirrorX && flipY ? '-x(-t)' : mirrorX ? 'x(-t)' : '-x(t)';
      list.push({
        id: 'mirrored',
        label: `Overlay ${label}`,
        color: '#fbbf24',
        points: mirroredPoints,
        dashed: true,
        lineWidth: 2.25,
        opacity: 0.92,
      });
    }
    return list;
  }, [basePoints, mirroredPoints, mirrorX, flipY, accentHex]);

  const handlePick = (choice: 'even' | 'odd' | 'neither') => {
    if (picked) return;
    setPicked(choice);
    if (choice === round.answer) {
      onCorrect();
    } else {
      onMistake();
    }
  };

  const handleNext = () => {
    if (roundIdx + 1 < config.rounds.length) {
      setRoundIdx((i) => i + 1);
      setMirrorX(false);
      setFlipY(false);
      setPicked(null);
    } else {
      onComplete();
    }
  };

  const isRight = picked === round.answer;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#1e2a3d] bg-[#0f1623] px-5 py-3.5">
        <div className="flex items-center gap-3 text-sm">
          <span className="font-mono text-xs text-slate-400 tabular-nums">
            Signal {roundIdx + 1}/{config.rounds.length}
          </span>
          <span className="text-slate-600" aria-hidden="true">·</span>
          <MathFormula tex={round.formulaTex} />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setMirrorX((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              mirrorX
                ? 'border-amber-400/60 bg-amber-400/15 text-amber-200'
                : 'border-[#1e2a3d] bg-[#080c14] text-slate-300 hover:text-slate-100'
            }`}
          >
            <FlipHorizontal2 className="h-3.5 w-3.5" aria-hidden="true" />
            Mirror x(-t)
          </button>
          <button
            type="button"
            onClick={() => setFlipY((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              flipY
                ? 'border-violet-400/60 bg-violet-400/15 text-violet-200'
                : 'border-[#1e2a3d] bg-[#080c14] text-slate-300 hover:text-slate-100'
            }`}
          >
            <FlipVertical2 className="h-3.5 w-3.5" aria-hidden="true" />
            Negate -x
          </button>
        </div>
      </div>

      <OscilloscopeCanvas
        traces={traces}
        tMin={tMin}
        tMax={tMax}
        yMin={-2.3}
        yMax={2.3}
        height={290}
        ariaLabel="Signal symmetry mirror plot"
      />

      <div className="rounded-xl border border-[#1e2a3d] bg-[#0f1623] p-5 space-y-4">
        <p className="text-sm text-slate-300">
          Use the mirror buttons above to check overlap around <span className="font-mono text-slate-100">t = 0</span>, then classify <strong className="text-slate-100">{round.label}</strong>:
        </p>

        <div className="grid gap-3 sm:grid-cols-3">
          {(['even', 'odd', 'neither'] as const).map((opt) => {
            const active = picked === opt;
            const correct = opt === round.answer;
            let cls =
              'border-[#1e2a3d] bg-[#080c14] text-slate-200 hover:border-cyan-400/60 hover:bg-[#121a2a]';
            if (picked) {
              if (correct) cls = 'border-emerald-400/70 bg-emerald-400/12 text-emerald-100';
              else if (active) cls = 'border-rose-400/70 bg-rose-400/12 text-rose-100';
              else cls = 'border-[#1e2a3d] bg-[#080c14] text-slate-500 opacity-75';
            }
            return (
              <button
                key={opt}
                type="button"
                disabled={Boolean(picked)}
                onClick={() => handlePick(opt)}
                className={`flex items-center justify-center gap-2 rounded-lg border px-4 py-3 text-sm font-semibold capitalize transition-colors cursor-pointer disabled:cursor-default ${cls}`}
              >
                {picked && correct && <CheckCircle2 className="h-4 w-4 text-emerald-400" aria-hidden="true" />}
                {picked && active && !correct && <XCircle className="h-4 w-4 text-rose-400" aria-hidden="true" />}
                {opt}
              </button>
            );
          })}
        </div>

        {picked && (
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#1e2a3d] pt-4">
            <p className="text-sm text-slate-300 leading-relaxed max-w-xl">
              <span className={isRight ? 'font-semibold text-emerald-300' : 'font-semibold text-rose-300'}>
                {isRight ? 'Correct. ' : 'Not quite. '}
              </span>
              {round.explanation}
            </p>
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex items-center gap-2 rounded-lg bg-cyan-400 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-300 transition-colors cursor-pointer whitespace-nowrap"
            >
              {roundIdx + 1 < config.rounds.length ? 'Next Signal' : 'View Results'}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
