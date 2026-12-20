import { useEffect, useState } from 'react';
import { Clock, CheckCircle2, XCircle, ArrowRight } from 'lucide-react';
import type { QuizQuestion } from '../../game/types';
import { MathFormula } from '../MathFormula';

interface QuickQuizPuzzleProps {
  questions: QuizQuestion[];
  timeLimitSec: number;
  isBoss?: boolean;
  onBossDamage?: (remainingHp: number) => void;
  onCorrectAnswer: () => void;
  onWrongAnswer: () => void;
  onComplete: () => void;
}

export function QuickQuizPuzzle({
  questions,
  timeLimitSec,
  isBoss,
  onBossDamage,
  onCorrectAnswer,
  onWrongAnswer,
  onComplete,
}: QuickQuizPuzzleProps) {
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [timeLeft, setTimeLeft] = useState(timeLimitSec);
  const [correctCount, setCorrectCount] = useState(0);

  const current = questions[index];

  useEffect(() => {
    if (timeLeft <= 0) return;
    const timer = window.setInterval(() => {
      setTimeLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [timeLeft]);

  const handleSelect = (optIdx: number) => {
    if (revealed || !current) return;
    setSelected(optIdx);
    setRevealed(true);

    if (optIdx === current.correctIndex) {
      const nextCorrect = correctCount + 1;
      setCorrectCount(nextCorrect);
      onCorrectAnswer();
      if (isBoss && onBossDamage) {
        onBossDamage(Math.max(0, questions.length - nextCorrect));
      }
    } else {
      onWrongAnswer();
    }
  };

  const handleNext = () => {
    if (index + 1 < questions.length) {
      setIndex((i) => i + 1);
      setSelected(null);
      setRevealed(false);
    } else {
      onComplete();
    }
  };

  if (!current) return null;

  const isCorrect = selected === current.correctIndex;

  return (
    <div className="mx-auto max-w-2xl rounded-xl border border-[#1e2a3d] bg-[#0f1623] p-6 space-y-6">
      <div className="flex items-center justify-between gap-4 border-b border-[#1e2a3d] pb-4 text-xs">
        <span className="font-mono text-slate-300 tabular-nums">
          Question {index + 1} of {questions.length}
        </span>
        <div
          className={`inline-flex items-center gap-1.5 font-mono tabular-nums ${
            timeLeft <= 10 ? 'text-rose-400' : 'text-cyan-300'
          }`}
        >
          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{timeLeft}s</span>
        </div>
      </div>

      <div className="space-y-3">
        <h3 className="font-display text-xl font-semibold text-slate-50 leading-snug">
          {current.prompt}
        </h3>
        {current.formula && (
          <div className="rounded-lg border border-[#1e2a3d] bg-[#080c14] px-4 py-2.5 text-center">
            <MathFormula tex={current.formula} display />
          </div>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {current.options.map((opt, i) => {
          const isPicked = selected === i;
          const isRightOption = i === current.correctIndex;

          let style =
            'border-[#1e2a3d] bg-[#0a101b] text-slate-200 hover:border-cyan-400/60 hover:bg-[#121a2a]';
          if (revealed) {
            if (isRightOption) {
              style = 'border-emerald-400/70 bg-emerald-400/12 text-emerald-100';
            } else if (isPicked && !isRightOption) {
              style = 'border-rose-400/70 bg-rose-400/12 text-rose-100';
            } else {
              style = 'border-[#1e2a3d] bg-[#0a101b] text-slate-500 opacity-75';
            }
          }

          return (
            <button
              key={opt}
              type="button"
              disabled={revealed}
              onClick={() => handleSelect(i)}
              className={`flex min-h-[48px] items-center justify-between gap-3 rounded-lg border px-4 py-3 text-left text-sm font-medium transition-colors cursor-pointer disabled:cursor-default ${style}`}
            >
              <span>{opt}</span>
              {revealed && isRightOption && (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
              )}
              {revealed && isPicked && !isRightOption && (
                <XCircle className="h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
              )}
            </button>
          );
        })}
      </div>

      {revealed && (
        <div className="space-y-4 border-t border-[#1e2a3d] pt-4">
          <p className="text-sm text-slate-300 leading-relaxed">
            <span className={isCorrect ? 'font-semibold text-emerald-300' : 'font-semibold text-rose-300'}>
              {isCorrect ? 'Correct. ' : 'Not quite. '}
            </span>
            {current.explanation}
          </p>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex items-center gap-2 rounded-lg bg-cyan-400 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-300 transition-colors cursor-pointer"
            >
              {index + 1 < questions.length ? 'Next Question' : 'View Results'}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
