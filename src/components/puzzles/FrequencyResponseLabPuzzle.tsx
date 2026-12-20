import { useMemo, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import type { FrequencyResponseConfig } from '../../game/types';
import { complexPolar, evalLtiFreqResponse } from '../../lib/dsp';
import { OscilloscopeCanvas, type SignalTrace } from '../OscilloscopeCanvas';
import { MathFormula } from '../MathFormula';

interface FrequencyResponseLabPuzzleProps {
  config: FrequencyResponseConfig;
  accentHex: string;
  onCorrect: () => void;
  onMistake: () => void;
  onComplete: () => void;
}

const SYSTEMS = [
  { key: 'rc_lpf' as const, label: 'RC Low-Pass', param: 1.5, tex: 'H(j\\omega) = \\frac{1}{1 + j\\omega/1.5}' },
  { key: 'rc_hpf' as const, label: 'RC High-Pass', param: 1.5, tex: 'H(j\\omega) = \\frac{j\\omega/1.5}{1 + j\\omega/1.5}' },
  { key: 'bandpass' as const, label: 'Band-Pass', param: 1.4, tex: 'H(j\\omega) \\text{ resonant at } \\omega_0 = 1.4' },
  { key: 'allpass_delay' as const, label: 'Pure Delay', param: 0.7, tex: 'H(j\\omega) = e^{-j0.7\\omega}' },
];

export function FrequencyResponseLabPuzzle({
  config,
  accentHex,
  onCorrect,
  onMistake,
  onComplete,
}: FrequencyResponseLabPuzzleProps) {
  const [sysKey, setSysKey] = useState(config.defaultSystem);
  const [inputMode, setInputMode] = useState<'periodic' | 'semi_periodic'>(
    config.mode === 'semi_periodic' ? 'semi_periodic' : 'periodic'
  );
  const [answerIdx, setAnswerIdx] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<'idle' | 'ok' | 'bad'>('idle');

  const activeSys = SYSTEMS.find((s) => s.key === sysKey) ?? SYSTEMS[0];
  const components = useMemo(
    () =>
      inputMode === 'periodic'
        ? [
            { label: 'cos(t)', amp: 1.0, omega: 1.0 },
            { label: '0.7 cos(2t)', amp: 0.7, omega: 2.0 },
          ]
        : [
            { label: 'cos(t)', amp: 1.0, omega: 1.0 },
            { label: '0.7 cos(√2·t)', amp: 0.7, omega: Math.SQRT2 },
          ],
    [inputMode]
  );

  const compResponses = useMemo(
    () =>
      components.map((c) => {
        const H = evalLtiFreqResponse(sysKey, c.omega, activeSys.param);
        const { mag, phaseRad } = complexPolar(H);
        return { ...c, mag, phaseRad, phaseDeg: (phaseRad * 180) / Math.PI };
      }),
    [components, sysKey, activeSys.param]
  );

  const timeTraces = useMemo<SignalTrace[]>(() => {
    const tMin = 0;
    const tMax = 16;
    const N = 320;
    const xPts = [];
    const yPts = [];
    for (let i = 0; i <= N; i++) {
      const t = tMin + ((tMax - tMin) * i) / N;
      let xv = 0;
      let yv = 0;
      for (const c of compResponses) {
        xv += c.amp * Math.cos(c.omega * t);
        yv += c.amp * c.mag * Math.cos(c.omega * t + c.phaseRad);
      }
      xPts.push({ t, y: xv });
      yPts.push({ t, y: yv });
    }
    return [
      { id: 'in', label: 'Input x(t)', color: '#94a3b8', points: xPts, dashed: true, lineWidth: 2 },
      { id: 'out', label: 'Output y(t)', color: accentHex, points: yPts, lineWidth: 2.5, glow: true },
    ];
  }, [compResponses, accentHex]);

  const magTrace = useMemo<SignalTrace[]>(() => {
    const pts = [];
    for (let i = 0; i <= 160; i++) {
      const w = (i / 160) * 5;
      const { mag } = complexPolar(evalLtiFreqResponse(sysKey, w, activeSys.param));
      pts.push({ t: w, y: mag });
    }
    return [{ id: 'hmag', label: '|H(jω)|', color: '#34d399', points: pts, lineWidth: 2.5 }];
  }, [sysKey, activeSys.param]);

  const question =
    config.mode === 'semi_periodic'
      ? {
          prompt: 'Is x(t) = cos(t) + 0.7 cos(√2·t) periodic, and what happens through an LSI system?',
          options: [
            'Not periodic (ω₂/ω₁ = √2 is irrational), yet output keeps both exact frequencies',
            'Periodic with T = 2π s',
            'LSI systems force it to become periodic',
            'It turns into a single DC constant',
          ],
          correct: 0,
        }
      : config.mode === 'from_h'
        ? {
            prompt: 'How is frequency response H(jω) directly obtained from impulse response h(t)?',
            options: [
              'H(jω) is the Fourier Transform of h(t)',
              'H(jω) is the derivative dh/dt',
              'H(jω) = 1 / h(t)',
              'H(jω) only depends on the input signal',
            ],
            correct: 0,
          }
        : {
            prompt: 'When a sum of sinusoids enters an LSI system, what changes for each tone?',
            options: [
              'Only amplitude by |H(jω)| and phase by ∠H(jω)',
              'Frequency ω doubles every pass',
              'New harmonic frequencies appear',
              'All tones merge into white noise',
            ],
            correct: 0,
          };

  const handleSubmit = () => {
    if (answerIdx === null) return;
    if (answerIdx === question.correct) {
      setFeedback('ok');
      onCorrect();
    } else {
      setFeedback('bad');
      onMistake();
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-[#1e2a3d] bg-[#0f1623] p-5 space-y-4">
        <p className="text-sm text-slate-200">{config.prompt}</p>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {SYSTEMS.map((s) => (
              <button
                key={s.key}
                type="button"
                onClick={() => setSysKey(s.key)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                  sysKey === s.key
                    ? 'border-cyan-400 bg-cyan-400/15 text-cyan-200'
                    : 'border-[#1e2a3d] bg-[#0a101b] text-slate-300 hover:border-slate-500'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setInputMode('periodic')}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer ${
                inputMode === 'periodic'
                  ? 'border-emerald-400 bg-emerald-400/15 text-emerald-200'
                  : 'border-[#1e2a3d] text-slate-400'
              }`}
            >
              Periodic (1, 2 rad/s)
            </button>
            <button
              type="button"
              onClick={() => setInputMode('semi_periodic')}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer ${
                inputMode === 'semi_periodic'
                  ? 'border-amber-400 bg-amber-400/15 text-amber-200'
                  : 'border-[#1e2a3d] text-slate-400'
              }`}
            >
              Semi-Periodic (1, √2)
            </button>
          </div>
        </div>

        <div className="rounded-lg border border-[#1e2a3d] bg-[#070b12] px-4 py-2.5 text-center">
          <MathFormula tex={activeSys.tex} display />
        </div>

        <div className="grid gap-4 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <OscilloscopeCanvas
              traces={timeTraces}
              tMin={0}
              tMax={16}
              yMin={-2.2}
              yMax={2.2}
              height={230}
              xLabel="t (s)"
              yLabel="x(t), y(t)"
              ariaLabel="Input and output sinusoid sum"
            />
          </div>
          <div className="lg:col-span-5">
            <OscilloscopeCanvas
              traces={magTrace}
              tMin={0}
              tMax={5}
              yMin={0}
              yMax={1.25}
              height={230}
              xLabel="ω (rad/s)"
              yLabel="|H(jω)|"
              ariaLabel="System magnitude response"
            />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {compResponses.map((c) => (
            <div
              key={c.label}
              className="rounded-lg border border-[#1e2a3d] bg-[#090f19] px-4 py-3 text-xs space-y-1"
            >
              <p className="font-mono text-slate-200">{c.label}</p>
              <p className="font-mono text-cyan-300 tabular-nums">
                |H(j{c.omega.toFixed(2)})| = {c.mag.toFixed(2)} · ∠H = {c.phaseDeg.toFixed(0)}°
              </p>
              <p className="text-slate-400">
                Output amp: {(c.amp * c.mag).toFixed(2)} (phase shifted by {c.phaseDeg.toFixed(0)}°)
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Knowledge check */}
      <div className="rounded-xl border border-[#1e2a3d] bg-[#0f1623] p-5 space-y-4">
        <p className="text-sm font-semibold text-slate-100">{question.prompt}</p>
        <div className="grid gap-2.5 sm:grid-cols-2">
          {question.options.map((opt, idx) => (
            <button
              key={opt}
              type="button"
              onClick={() => {
                setAnswerIdx(idx);
                setFeedback('idle');
              }}
              className={`rounded-lg border p-3 text-left text-xs transition-colors cursor-pointer ${
                answerIdx === idx
                  ? 'border-cyan-400 bg-cyan-400/10 text-slate-100'
                  : 'border-[#1e2a3d] bg-[#0a101b] text-slate-300 hover:border-slate-500'
              }`}
            >
              {opt}
            </button>
          ))}
        </div>

        {feedback === 'bad' && (
          <p className="text-xs text-rose-300">
            Not quite—remember LSI systems preserve each sinusoid&apos;s exact frequency and only apply |H(jω)| and ∠H(jω).
          </p>
        )}
        {feedback === 'ok' && (
          <p className="inline-flex items-center gap-2 text-xs text-emerald-300">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            Verified! Frequency response governs every tone independently.
          </p>
        )}

        <div className="flex justify-end gap-3">
          {feedback !== 'ok' ? (
            <button
              type="button"
              onClick={handleSubmit}
              disabled={answerIdx === null}
              className="rounded-lg bg-cyan-400 px-5 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-300 disabled:opacity-40 cursor-pointer"
            >
              Verify Answer
            </button>
          ) : (
            <button
              type="button"
              onClick={onComplete}
              className="rounded-lg bg-emerald-400 px-5 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-300 cursor-pointer"
            >
              Continue
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
