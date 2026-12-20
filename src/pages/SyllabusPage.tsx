import { Link } from 'react-router-dom';
import { CheckCircle2, Circle } from 'lucide-react';
import { ALL_LEVELS } from '../data';
import { useGameStore } from '../game/store';
import type { SyllabusModuleId } from '../game/types';

const MODULE_META: Record<
  SyllabusModuleId,
  { title: string; subtitle: string; accentHex: string }
> = {
  I: {
    title: 'Module I — Signals & Systems Basics',
    subtitle: 'Signal types, quantization, symmetry, periodicity, energy/power, operations & system properties.',
    accentHex: '#22d3ee',
  },
  II: {
    title: 'Module II — LTI / LSI Systems & Convolution',
    subtitle: 'Impulse response, step response, discrete & continuous convolution, causality/stability, equations.',
    accentHex: '#a78bfa',
  },
  III: {
    title: 'Module III — Fourier Analysis & Signal Space',
    subtitle: 'Periodic/semi-periodic inputs, frequency response, Fourier series/transform, magnitude/phase, duality, DTFT, DFT, Parseval, and orthogonal bases.',
    accentHex: '#38bdf8',
  },
  IV: {
    title: 'Module IV — Laplace, Z-Transform & Filters',
    subtitle: 'Evolution of transforms, eigenfunctions, ROC, poles & zeros, differential/difference equations, single vs double-sided Z, and filters.',
    accentHex: '#fb7185',
  },
  V: {
    title: 'Module V — Sampling & Reconstruction',
    subtitle: 'Sampling theorem, sampled spectra, ideal sinc/ZOH/FOH reconstruction, aliasing effects, and CT-to-DT impulse invariance.',
    accentHex: '#34d399',
  },
};

const MODULE_ORDER: SyllabusModuleId[] = ['I', 'II', 'III', 'IV', 'V'];

export function SyllabusPage() {
  const completedIds = useGameStore((s) => s.completedLevelIds);

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <h1 className="font-display text-3xl font-bold tracking-tight text-slate-50">
          Syllabus Tracker
        </h1>
        <p className="text-sm text-slate-400">
          Track mastery across Modules I–V. A topic checks off automatically once any level tagged with it is cleared.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {MODULE_ORDER.map((mod) => {
          const meta = MODULE_META[mod];
          const modLevels = ALL_LEVELS.filter((l) => l.syllabus?.module === mod);

          // Group by unique topic
          const topicMap = new Map<
            string,
            { topic: string; cleared: boolean; firstLevelId: string }
          >();
          modLevels.forEach((lvl) => {
            const topic = lvl.syllabus?.topic ?? lvl.title;
            const prev = topicMap.get(topic);
            const isCleared = completedIds.includes(lvl.id);
            if (!prev) {
              topicMap.set(topic, {
                topic,
                cleared: isCleared,
                firstLevelId: lvl.id,
              });
            } else if (isCleared) {
              prev.cleared = true;
            }
          });

          const topics = Array.from(topicMap.values());
          const doneCount = topics.filter((t) => t.cleared).length;
          const pct = topics.length > 0 ? Math.round((doneCount / topics.length) * 100) : 0;

          return (
            <section
              key={mod}
              className="rounded-xl border border-[#1e2a3d] bg-[#0f1623] p-6 space-y-5"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono font-semibold" style={{ color: meta.accentHex }}>
                    Module {mod}
                  </span>
                  <span className="font-mono text-slate-300 tabular-nums">
                    {doneCount}/{topics.length} topics ({pct}%)
                  </span>
                </div>
                <h2 className="font-display text-lg font-semibold text-slate-50">
                  {meta.title.replace(`Module ${mod} — `, '')}
                </h2>
                <p className="text-xs text-slate-400 leading-relaxed">{meta.subtitle}</p>
              </div>

              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{ width: `${pct}%`, backgroundColor: meta.accentHex }}
                />
              </div>

              <ul className="divide-y divide-[#1e2a3d]/70">
                {topics.map((t) => (
                  <li key={t.topic} className="py-2.5">
                    <Link
                      to={`/level/${t.firstLevelId}`}
                      className="flex items-center justify-between gap-3 text-sm group"
                    >
                      <span className="inline-flex items-center gap-2.5">
                        {t.cleared ? (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                        ) : (
                          <Circle className="h-4 w-4 shrink-0 text-slate-600" aria-hidden="true" />
                        )}
                        <span
                          className={
                            t.cleared
                              ? 'text-slate-200'
                              : 'text-slate-400 group-hover:text-slate-100 transition-colors'
                          }
                        >
                          {t.topic}
                        </span>
                      </span>
                      <span className="text-[11px] font-mono text-slate-500 group-hover:text-cyan-300 transition-colors whitespace-nowrap">
                        {t.cleared ? 'Done' : 'Open'}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
