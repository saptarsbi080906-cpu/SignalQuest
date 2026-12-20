import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Map, SlidersHorizontal } from 'lucide-react';
import { ALL_LEVELS, WORLDS } from '../data';
import { selectTotalStars, useGameStore } from '../game/store';
import { evaluateWave, sampleFunction } from '../lib/dsp';
import { OscilloscopeCanvas } from '../components/OscilloscopeCanvas';

export function HomePage() {
  const completedCount = useGameStore((s) => s.completedLevelIds.length);
  const totalStars = useGameStore(selectTotalStars);
  const reduceMotion = useGameStore((s) => s.settings.reduceMotion);
  const user = useGameStore((s) => s.user);
  const authLoading = useGameStore((s) => s.authLoading);
  const signInWithGoogle = useGameStore((s) => s.signInWithGoogle);
  const playAsGuest = useGameStore((s) => s.playAsGuest);
  const [phaseShift, setPhaseShift] = useState(0);

  useEffect(() => {
    if (reduceMotion) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setPhaseShift((p) => (p + dt * 1.1) % (Math.PI * 2));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [reduceMotion]);

  const heroTraces = useMemo(() => {
    const carrier = sampleFunction(
      (t) => evaluateWave(t, { amplitude: 1.35, frequency: 1.5, phase: phaseShift, waveType: 'sine' }),
      0,
      2,
      280
    );
    const harmonic = sampleFunction(
      (t) =>
        evaluateWave(t, { amplitude: 0.9, frequency: 1.5, phase: phaseShift, waveType: 'sine' }) +
        evaluateWave(t, { amplitude: 0.45, frequency: 3.0, phase: phaseShift * 1.5, waveType: 'cosine' }),
      0,
      2,
      280
    );
    return [
      { id: 'carrier', label: 'Fundamental x₁(t)', color: '#22d3ee', points: carrier, lineWidth: 2.5, glow: true },
      { id: 'harmonic', label: 'Harmonic sum', color: '#a78bfa', points: harmonic, lineWidth: 2, dashed: true, opacity: 0.85 },
    ];
  }, [phaseShift]);

  return (
    <div className="space-y-14">
      {/* Split Hero */}
      <section className="grid gap-10 lg:grid-cols-12 lg:items-center pt-2">
        <div className="lg:col-span-6 space-y-6">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span className="text-cyan-300 font-medium">{WORLDS.length} Worlds</span>
            <span aria-hidden="true">·</span>
            <span>{ALL_LEVELS.length} Interactive Levels</span>
            <span aria-hidden="true">·</span>
            <span>Modules I–V Complete</span>
          </div>

          <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-slate-50 leading-[1.08]">
            Master Signals &amp; Systems by playing the wave.
          </h1>

          <p className="max-w-xl text-base leading-relaxed text-slate-300">
            Clear bite-sized lessons, drag real-time waveforms, probe mystery systems, defeat world bosses, and build intuition from basic sinusoids up to Laplace, Z-transform, sampling, and reconstruction.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            {!user && !authLoading ? (
              <>
                <button
                  type="button"
                  onClick={() => void signInWithGoogle()}
                  className="inline-flex items-center gap-2 rounded-lg bg-cyan-400 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-cyan-300 transition-colors whitespace-nowrap cursor-pointer"
                >
                  Continue with Google
                </button>
                <Link
                  to="/map"
                  onClick={playAsGuest}
                  className="inline-flex items-center gap-2 rounded-lg border border-[#1e2a3d] bg-[#0f1623] px-5 py-2.5 text-sm font-medium text-slate-200 hover:bg-[#141d2e] transition-colors whitespace-nowrap"
                >
                  Play as guest
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </>
            ) : (
              <>
                <Link
                  to="/map"
                  className="inline-flex items-center gap-2 rounded-lg bg-cyan-400 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-cyan-300 transition-colors whitespace-nowrap"
                >
                  <Map className="h-4 w-4" aria-hidden="true" />
                  {completedCount > 0 ? 'Continue World Map' : 'Open World Map'}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  to="/sandbox"
                  className="inline-flex items-center gap-2 rounded-lg border border-[#1e2a3d] bg-[#0f1623] px-5 py-2.5 text-sm font-medium text-slate-200 hover:bg-[#141d2e] transition-colors whitespace-nowrap"
                >
                  <SlidersHorizontal className="h-4 w-4 text-cyan-300" aria-hidden="true" />
                  Try Sandbox
                </Link>
              </>
            )}
          </div>

          <div className="flex items-center gap-6 border-t border-[#1e2a3d] pt-5 text-xs text-slate-400">
            <span>
              <strong className="font-mono text-sm text-slate-100 tabular-nums">{completedCount}</strong>/{ALL_LEVELS.length} cleared
            </span>
            <span>
              <strong className="font-mono text-sm text-slate-100 tabular-nums">{totalStars}</strong> stars earned
            </span>
            <span>
              {user ? 'Synced to cloud account' : 'Guest progress saved locally'}
            </span>
          </div>
        </div>

        <div className="lg:col-span-6">
          <OscilloscopeCanvas
            traces={heroTraces}
            tMin={0}
            tMax={2}
            yMin={-2}
            yMax={2}
            height={310}
            ariaLabel="Live animated carrier and harmonic sum oscilloscope waveform"
          />
        </div>
      </section>

      {/* Curriculum Overview */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#1e2a3d] pb-3">
          <div>
            <h2 className="font-display text-2xl font-semibold text-slate-50">
              Six Worlds from Basics to Transforms
            </h2>
            <p className="text-sm text-slate-400">
              Each world ends with a Boss Level that unlocks its matching sandbox lab.
            </p>
          </div>
          <Link to="/map" className="text-sm font-medium text-cyan-300 hover:text-cyan-200 transition-colors">
            Explore full path
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {WORLDS.map((world) => (
            <Link
              key={world.id}
              to={`/map?world=${world.id}`}
              className="group rounded-xl border border-[#1e2a3d] bg-[#0f1623] p-5 transition-colors hover:bg-[#141d2e] space-y-2.5"
            >
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span className="font-mono tabular-nums" style={{ color: world.accentHex }}>
                  World {world.number}
                </span>
                <span>{world.levelIds.length} levels</span>
              </div>
              <h3 className="font-display text-lg font-semibold text-slate-100 group-hover:text-white">
                {world.title}
              </h3>
              <p className="text-sm text-slate-400 leading-relaxed">{world.description}</p>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
