import { useMemo, useState } from 'react';
import { CheckCircle2, Heart, XCircle, ArrowRight } from 'lucide-react';
import type {
  ClassifySystemConfig,
  ClassifySystemItem,
  SystemPropertyKey,
} from '../../game/types';
import {
  TEST_INPUT_LABELS,
  evaluateSystemOutput,
  evaluateTestInput,
  sampleFunction,
  type TestInputKind,
} from '../../lib/dsp';
import { OscilloscopeCanvas } from '../OscilloscopeCanvas';
import { MathFormula } from '../MathFormula';

const PROPERTIES: Array<{ key: SystemPropertyKey; label: string }> = [
  { key: 'linear', label: 'Linear' },
  { key: 'timeInvariant', label: 'Time-Invariant' },
  { key: 'causal', label: 'Causal' },
  { key: 'memoryless', label: 'Memoryless' },
  { key: 'stable', label: 'BIBO Stable' },
];

const TEST_INPUTS: TestInputKind[] = ['sine', 'step', 'impulse', 'sum'];

interface ClassifySystemPuzzleProps {
  config: ClassifySystemConfig;
  accentHex: string;
  isBoss?: boolean;
  onBossDamage?: (remainingHp: number) => void;
  onComplete: (earnedStarsOverride: number) => void;
  onCorrect?: () => void;
  onMistake: () => void;
}

export function ClassifySystemPuzzle({
  config,
  accentHex,
  isBoss,
  onBossDamage,
  onComplete,
  onCorrect,
  onMistake,
}: ClassifySystemPuzzleProps) {
  // Normalize single or multi-system config into an array
  const systems: ClassifySystemItem[] = useMemo(() => {
    if (config.systems && config.systems.length > 0) return config.systems;
    if (config.systemKey && config.equationTex && config.answerKey && config.explanations) {
      return [
        {
          systemKey: config.systemKey,
          equationTex: config.equationTex,
          description: config.description ?? '',
          isDiscrete: config.isDiscrete,
          focusProperty: config.focusProperty,
          answerKey: config.answerKey,
          explanations: config.explanations,
        },
      ];
    }
    return [];
  }, [config]);

  const [sysIdx, setSysIdx] = useState(0);
  const [inputKind, setInputKind] = useState<TestInputKind>('step');
  const [answers, setAnswers] = useState<Partial<Record<SystemPropertyKey, boolean>>>({});
  const [submitted, setSubmitted] = useState(false);
  const [totalCorrect, setTotalCorrect] = useState(0);
  const [bossHearts, setBossHearts] = useState(config.maxHeartsOverride ?? 3);

  const current = systems[sysIdx];
  const tMin = -3;
  const tMax = 3;

  const inputSamples = useMemo(
    () => sampleFunction((t) => evaluateTestInput(inputKind, t), tMin, tMax, 300),
    [inputKind]
  );

  const outputSamples = useMemo(
    () =>
      current
        ? sampleFunction(
            (t) =>
              evaluateSystemOutput(
                current.systemKey,
                (tau) => evaluateTestInput(inputKind, tau),
                t
              ),
            tMin,
            tMax,
            300
          )
        : [],
    [current, inputKind]
  );

  if (!current) return null;

  const allAnswered = PROPERTIES.every((p) => typeof answers[p.key] === 'boolean');
  const correctThisRound = PROPERTIES.filter(
    (p) => answers[p.key] === current.answerKey[p.key]
  ).length;

  const handleSubmit = () => {
    if (!allAnswered) return;
    setSubmitted(true);
    const nextTotal = totalCorrect + correctThisRound;
    setTotalCorrect(nextTotal);

    if (correctThisRound === 5) {
      onCorrect?.();
    } else {
      onMistake();
      if (config.maxHeartsOverride !== undefined) {
        setBossHearts((h) => Math.max(0, h - 1));
      }
    }

    if (isBoss && onBossDamage) {
      onBossDamage(Math.max(0, systems.length - (sysIdx + 1)));
    }
  };

  const handleNext = () => {
    if (sysIdx + 1 < systems.length) {
      setSysIdx((i) => i + 1);
      setAnswers({});
      setSubmitted(false);
    } else {
      const totalProps = systems.length * 5;
      const pct = totalCorrect / Math.max(1, totalProps);
      const stars = pct >= 0.9 ? 3 : pct >= 0.65 ? 2 : 1;
      onComplete(stars);
    }
  };

  const handleRestartBoss = () => {
    setSysIdx(0);
    setAnswers({});
    setSubmitted(false);
    setTotalCorrect(0);
    setBossHearts(config.maxHeartsOverride ?? 3);
    if (isBoss && onBossDamage) onBossDamage(systems.length);
  };

  const outOfBossHearts = config.maxHeartsOverride !== undefined && bossHearts <= 0 && submitted;
  const dynamicYMax =
    current.systemKey === 'accum' || current.systemKey === 'integrator' ? 5.2 : 3.5;

  return (
    <div className="space-y-6">
      {/* Multi-system progress & boss hearts */}
      {(systems.length > 1 || config.maxHeartsOverride !== undefined) && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#1e2a3d] bg-[#0f1623] px-4 py-2.5 text-xs">
          <span className="font-mono text-slate-300 tabular-nums">
            System {sysIdx + 1} of {systems.length}
            {current.label ? ` · ${current.label}` : ''}
          </span>
          {config.maxHeartsOverride !== undefined && (
            <span className="inline-flex items-center gap-1.5 font-mono text-rose-300 tabular-nums">
              <Heart className="h-3.5 w-3.5 fill-rose-400 text-rose-400" aria-hidden="true" />
              {bossHearts}/{config.maxHeartsOverride} Boss Hearts
            </span>
          )}
        </div>
      )}

      {/* System Equation + Test Input Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#1e2a3d] bg-[#0f1623] px-5 py-4">
        <div className="space-y-1">
          <p className="text-xs text-slate-400">
            System under test
            {current.focusProperty && (
              <span className="text-amber-300">
                {' '}· Focus: {PROPERTIES.find((p) => p.key === current.focusProperty)?.label}
              </span>
            )}
          </p>
          <div className="text-lg">
            <MathFormula tex={current.equationTex} />
          </div>
          <p className="text-xs text-slate-500">{current.description}</p>
        </div>

        <div className="space-y-1.5">
          <p className="text-xs text-slate-400">Inject test input</p>
          <div className="flex flex-wrap gap-1.5 rounded-lg border border-[#1e2a3d] bg-[#080c14] p-1">
            {TEST_INPUTS.map((kind) => (
              <button
                key={kind}
                type="button"
                onClick={() => setInputKind(kind)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  inputKind === kind
                    ? 'bg-amber-400 text-slate-950'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {TEST_INPUT_LABELS[kind]}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Side-by-side Input / Output Plots */}
      <div className="grid gap-4 md:grid-cols-2">
        <OscilloscopeCanvas
          traces={[
            {
              id: 'sys-in',
              label: `Input x(t) — ${TEST_INPUT_LABELS[inputKind]}`,
              color: '#38bdf8',
              points: inputSamples,
              lineWidth: 2.5,
              glow: true,
            },
          ]}
          tMin={tMin}
          tMax={tMax}
          yMin={-2}
          yMax={2}
          height={230}
          yLabel="x(t)"
          ariaLabel="System test input waveform"
        />
        <OscilloscopeCanvas
          traces={[
            {
              id: 'sys-out',
              label: 'Output y(t)',
              color: accentHex,
              points: outputSamples,
              lineWidth: 2.5,
              glow: true,
            },
          ]}
          tMin={tMin}
          tMax={tMax}
          yMin={-dynamicYMax}
          yMax={dynamicYMax}
          height={230}
          yLabel="y(t)"
          ariaLabel="System output response waveform"
        />
      </div>

      {/* Property Classification Grid */}
      <div className="rounded-xl border border-[#1e2a3d] bg-[#0f1623] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-semibold text-slate-100">Classify all five properties</h3>
          {submitted && (
            <span className="font-mono text-xs text-amber-300 tabular-nums">
              {correctThisRound}/5 correct this system
            </span>
          )}
        </div>

        <div className="divide-y divide-[#1e2a3d]">
          {PROPERTIES.map((prop) => {
            const val = answers[prop.key];
            const isCorrect = val === current.answerKey[prop.key];
            const isFocused = current.focusProperty === prop.key;
            return (
              <div key={prop.key} className="py-3.5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-sm font-medium ${
                        isFocused ? 'text-amber-300' : 'text-slate-100'
                      }`}
                    >
                      {prop.label}
                    </span>
                    {submitted &&
                      (isCorrect ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                      ) : (
                        <XCircle className="h-4 w-4 text-rose-400" aria-hidden="true" />
                      ))}
                  </div>

                  <div className="flex items-center gap-1 rounded-lg border border-[#1e2a3d] bg-[#080c14] p-1">
                    {([true, false] as const).map((choice) => {
                      const active = val === choice;
                      return (
                        <button
                          key={String(choice)}
                          type="button"
                          disabled={submitted}
                          onClick={() =>
                            setAnswers((prev) => ({ ...prev, [prop.key]: choice }))
                          }
                          className={`rounded-md px-3.5 py-1 text-xs font-medium transition-colors cursor-pointer disabled:cursor-default ${
                            active
                              ? 'bg-cyan-400 text-slate-950'
                              : 'text-slate-400 hover:text-slate-100'
                          }`}
                        >
                          {choice ? 'Yes' : 'No'}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {submitted && (
                  <p className="text-xs leading-relaxed text-slate-400">
                    <span
                      className={
                        isCorrect
                          ? 'font-semibold text-emerald-300'
                          : 'font-semibold text-rose-300'
                      }
                    >
                      Answer: {current.answerKey[prop.key] ? 'Yes' : 'No'}.{' '}
                    </span>
                    {current.explanations[prop.key]}
                  </p>
                )}
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
          {outOfBossHearts ? (
            <button
              type="button"
              onClick={handleRestartBoss}
              className="rounded-lg bg-rose-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-rose-400 cursor-pointer"
            >
              Out of Boss Hearts — Retry
            </button>
          ) : !submitted ? (
            <button
              type="button"
              disabled={!allAnswered}
              onClick={handleSubmit}
              className="rounded-lg bg-cyan-400 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-cyan-300 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              Submit Classification
            </button>
          ) : (
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-400 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-emerald-300 transition-colors cursor-pointer"
            >
              {sysIdx + 1 < systems.length ? 'Next System' : 'View Results'}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
