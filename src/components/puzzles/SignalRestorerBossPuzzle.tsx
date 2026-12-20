import { useState } from 'react';
import { CheckCircle2, Crown } from 'lucide-react';
import type { SignalRestorerBossConfig } from '../../game/types';

interface SignalRestorerBossPuzzleProps {
  config: SignalRestorerBossConfig;
  onBossDamage: (remainingHp: number) => void;
  onCorrect: () => void;
  onMistake: () => void;
  onComplete: () => void;
}

const ROUNDS = [
  {
    stage: 'Round 1 · Sample Safely',
    prompt: 'A biomedical signal has maximum frequency f_max = 6 Hz. Choose the minimum safe sampling rate fs:',
    options: ['12 Hz (Nyquist rate)', '6 Hz', '3 Hz', '9 Hz'],
    correct: 0,
    note: 'Nyquist requires fs ≥ 2·f_max = 12 Hz.',
  },
  {
    stage: 'Round 2 · Avoid Aliasing',
    prompt: 'Unwanted 14 Hz noise hits a 20 Hz sampler. What prevents it from folding into baseband?',
    options: ['Apply an analog anti-aliasing low-pass filter before sampling', 'Use a zero-order hold after sampling', 'Increase quantization bits only', 'Reverse the signal in time'],
    correct: 0,
    note: 'Anti-aliasing filtering must happen BEFORE the ADC samples the signal.',
  },
  {
    stage: 'Round 3 · Reconstruct',
    prompt: 'Which practical reconstructor has frequency response |sinc²(f·Ts)|?',
    options: ['First-order hold (linear interpolation)', 'Zero-order hold', 'Ideal brick-wall filter', 'Differentiator'],
    correct: 0,
    note: 'FOH suppresses high-frequency imaging faster than ZOH.',
  },
  {
    stage: 'Round 4 · Verify CT → DT Stability',
    prompt: 'An analog pole sits at s = −2 + j3. Under impulse invariance z = e^{sT} (T = 0.5 s), is the digital pole stable?',
    options: ['Yes, |z| = e^{−1} ≈ 0.37 < 1', 'No, |z| > 1', 'Marginal, |z| = 1', 'Undefined'],
    correct: 0,
    note: 'Every left-half s-plane pole maps strictly inside the unit circle |z| < 1.',
  },
];

export function SignalRestorerBossPuzzle({
  config,
  onBossDamage,
  onCorrect,
  onMistake,
  onComplete,
}: SignalRestorerBossPuzzleProps) {
  const [idx, setIdx] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [cleared, setCleared] = useState(false);
  const [err, setErr] = useState('');

  const round = ROUNDS[idx];
  const isLast = idx >= ROUNDS.length - 1;

  const handleSubmit = () => {
    if (selected === null) return;
    if (selected === round.correct) {
      setCleared(true);
      setErr('');
      onCorrect();
      onBossDamage(Math.max(0, ROUNDS.length - 1 - idx));
    } else {
      setErr('Shield held! Double-check Nyquist, anti-aliasing order, or z = e^{sT}.');
      onMistake();
    }
  };

  const handleNext = () => {
    if (isLast) onComplete();
    else {
      setIdx((i) => i + 1);
      setSelected(null);
      setCleared(false);
      setErr('');
    }
  };

  return (
    <div className="rounded-xl border border-rose-500/30 bg-[#120d16] p-6 space-y-5">
      <div className="flex items-center justify-between text-xs">
        <span className="inline-flex items-center gap-1.5 font-semibold text-rose-300">
          <Crown className="h-4 w-4" aria-hidden="true" />
          {round.stage}
        </span>
        <span className="font-mono text-slate-400 tabular-nums">
          Stage {idx + 1}/{ROUNDS.length}
        </span>
      </div>
      <p className="text-xs text-slate-400">{config.prompt}</p>
      <p className="text-base font-semibold text-slate-100">{round.prompt}</p>

      <div className="grid gap-2.5 sm:grid-cols-2">
        {round.options.map((opt, oIdx) => (
          <button
            key={opt}
            type="button"
            onClick={() => !cleared && setSelected(oIdx)}
            className={`rounded-xl border p-3.5 text-left text-sm cursor-pointer ${
              selected === oIdx
                ? cleared
                  ? 'border-emerald-400 bg-emerald-400/10 text-emerald-100'
                  : 'border-rose-400 bg-rose-400/15 text-slate-100'
                : 'border-[#1e2a3d] bg-[#0a0f18] text-slate-300 hover:border-slate-500'
            }`}
          >
            {opt}
          </button>
        ))}
      </div>

      {err && <p className="text-xs text-rose-300">{err}</p>}
      {cleared && (
        <div className="rounded-lg border border-emerald-400/30 bg-emerald-400/10 p-3 text-xs text-emerald-100 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-emerald-300 shrink-0" aria-hidden="true" />
          <span>{round.note}</span>
        </div>
      )}

      <div className="flex justify-end">
        {!cleared ? (
          <button type="button" onClick={handleSubmit} disabled={selected === null} className="rounded-lg bg-rose-400 px-5 py-2 text-sm font-semibold text-slate-950 disabled:opacity-40 cursor-pointer">
            Strike Boss
          </button>
        ) : (
          <button type="button" onClick={handleNext} className="rounded-lg bg-emerald-400 px-5 py-2 text-sm font-semibold text-slate-950 cursor-pointer">
            {isLast ? 'Finish SignalQuest!' : 'Next Stage'}
          </button>
        )}
      </div>
    </div>
  );
}
