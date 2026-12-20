import { Link } from 'react-router-dom';
import { ArrowLeft, Layers } from 'lucide-react';
import { PUZZLE_TYPE_LABELS, type LevelDefinition } from '../../game/types';
import { MathFormula } from '../MathFormula';

interface PhasePreviewPuzzleProps {
  level: LevelDefinition;
  accentHex: string;
}

export function PhasePreviewPuzzle({ level, accentHex }: PhasePreviewPuzzleProps) {
  return (
    <div className="mx-auto max-w-2xl rounded-xl border border-[#1e2a3d] bg-[#0f1623] p-6 sm:p-8 space-y-5">
      <div className="flex items-center gap-2.5 text-xs text-slate-400">
        <Layers className="h-4 w-4" style={{ color: accentHex }} aria-hidden="true" />
        <span>{PUZZLE_TYPE_LABELS[level.puzzleType]}</span>
        <span aria-hidden="true">·</span>
        <span>Scheduled for {level.puzzle.phaseLabel ?? 'an upcoming phase'}</span>
      </div>

      <h3 className="font-display text-xl font-semibold text-slate-50">
        {level.puzzle.previewSummary ?? 'This interactive puzzle module is queued for the next build phase.'}
      </h3>

      {level.puzzle.previewFormula && (
        <div className="rounded-lg border border-[#1e2a3d] bg-[#080c14] px-4 py-4 text-center">
          <MathFormula tex={level.puzzle.previewFormula} display />
        </div>
      )}

      <p className="text-sm text-slate-400 leading-relaxed">
        The level engine, hints, scoring, and persistent progress store are already wired for this node. Try any World 1 level (<span className="text-slate-200">Anatomy of a Sine</span>, <span className="text-slate-200">Even &amp; Odd Symmetry</span>, <span className="text-slate-200">Periodicity &amp; Pitch</span>, or the <span className="text-slate-200">Signal Basics Boss</span>) to test the full loop right now.
      </p>

      <div className="flex flex-wrap items-center gap-3 pt-2">
        <Link
          to="/level/w1-l1"
          className="rounded-lg bg-cyan-400 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-300 transition-colors"
        >
          Play Level 1-1
        </Link>
        <Link
          to="/map"
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#1e2a3d] px-4 py-2 text-sm font-medium text-slate-200 hover:bg-slate-800/70 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to World Map
        </Link>
      </div>
    </div>
  );
}
