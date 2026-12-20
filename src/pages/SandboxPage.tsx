import { useMemo, useState } from 'react';
import { Lock } from 'lucide-react';
import { WORLDS } from '../data';
import { useGameStore } from '../game/store';
import {
  computeMagnitudeSpectrum,
  computeSignalEnergy,
  computeSignalPower,
  evaluateWave,
  sampleFunction,
  type WaveType,
} from '../lib/dsp';
import { OscilloscopeCanvas } from '../components/OscilloscopeCanvas';

const WAVE_TYPES: WaveType[] = ['sine', 'cosine', 'square', 'triangle', 'sawtooth'];

export function SandboxPage() {
  const unlockedSandboxes = useGameStore((s) => s.unlockedSandboxWorldIds);
  const [waveType, setWaveType] = useState<WaveType>('sine');
  const [amplitude, setAmplitude] = useState(1.2);
  const [frequency, setFrequency] = useState(2.0);
  const [phaseDeg, setPhaseDeg] = useState(0);

  const sampleRate = 64;
  const duration = 2;
  const numSamples = sampleRate * duration;

  const timeSamples = useMemo(
    () =>
      sampleFunction(
        (t) =>
          evaluateWave(t, {
            amplitude,
            frequency,
            phase: (phaseDeg * Math.PI) / 180,
            waveType,
          }),
        0,
        duration,
        numSamples
      ),
    [amplitude, frequency, phaseDeg, waveType]
  );

  const values = useMemo(() => timeSamples.map((p) => p.y), [timeSamples]);
  const energy = useMemo(() => computeSignalEnergy(values, duration / numSamples), [values]);
  const power = useMemo(() => computeSignalPower(values), [values]);

  const spectrumPoints = useMemo(() => {
    const bins = computeMagnitudeSpectrum(values, sampleRate);
    return bins
      .filter((b) => b.freqHz <= 16)
      .map((b) => ({ t: b.freqHz, y: b.magnitude }));
  }, [values]);

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <h1 className="font-display text-3xl font-bold tracking-tight text-slate-50">
          Signal Sandbox
        </h1>
        <p className="text-sm text-slate-400">
          Free waveform generator powered by SignalQuest&apos;s TypeScript DSP library. Defeat each world&apos;s boss to unlock its specialized lab.
        </p>
      </div>

      {/* Live Waveform & FFT Sandbox */}
      <div className="grid gap-6 lg:grid-cols-12 items-start">
        <div className="lg:col-span-8 space-y-5">
          <OscilloscopeCanvas
            traces={[
              {
                id: 'sandbox-time',
                label: 'Time domain x(t)',
                color: '#22d3ee',
                points: timeSamples,
                lineWidth: 2.5,
                glow: true,
              },
            ]}
            tMin={0}
            tMax={2}
            yMin={-2.5}
            yMax={2.5}
            height={260}
            xLabel="Time t (s)"
            yLabel="x(t)"
            ariaLabel="Sandbox time-domain waveform"
          />

          <OscilloscopeCanvas
            traces={[
              {
                id: 'sandbox-fft',
                label: 'FFT magnitude |X(f)|',
                color: '#38bdf8',
                points: spectrumPoints,
                lineWidth: 2.5,
                glow: true,
              },
            ]}
            tMin={0}
            tMax={16}
            yMin={0}
            yMax={2.2}
            height={220}
            xLabel="Frequency f (Hz)"
            yLabel="|X(f)|"
            ariaLabel="Real-time FFT magnitude spectrum"
          />
        </div>

        <aside className="lg:col-span-4 rounded-xl border border-[#1e2a3d] bg-[#0f1623] p-5 space-y-5">
          <h2 className="font-display text-base font-semibold text-slate-100">
            Waveform Generator
          </h2>

          <div className="flex flex-wrap gap-1.5 rounded-lg bg-[#080c14] p-1 border border-[#1e2a3d]">
            {WAVE_TYPES.map((wt) => (
              <button
                key={wt}
                type="button"
                onClick={() => setWaveType(wt)}
                className={`rounded-md px-2.5 py-1.5 text-xs font-medium capitalize transition-colors cursor-pointer ${
                  waveType === wt
                    ? 'bg-cyan-400 text-slate-950'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {wt}
              </button>
            ))}
          </div>

          <div className="space-y-4">
            <label className="block space-y-2">
              <div className="flex justify-between text-xs">
                <span className="text-slate-300">Amplitude</span>
                <span className="font-mono text-slate-100 tabular-nums">{amplitude.toFixed(1)}</span>
              </div>
              <input
                type="range"
                min={0.2}
                max={2.2}
                step={0.1}
                value={amplitude}
                onChange={(e) => setAmplitude(Number(e.target.value))}
                className="signal-slider"
              />
            </label>

            <label className="block space-y-2">
              <div className="flex justify-between text-xs">
                <span className="text-slate-300">Frequency</span>
                <span className="font-mono text-slate-100 tabular-nums">{frequency.toFixed(1)} Hz</span>
              </div>
              <input
                type="range"
                min={0.5}
                max={10}
                step={0.5}
                value={frequency}
                onChange={(e) => setFrequency(Number(e.target.value))}
                className="signal-slider"
                style={{ '--slider-accent': '#34d399' } as React.CSSProperties}
              />
            </label>

            <label className="block space-y-2">
              <div className="flex justify-between text-xs">
                <span className="text-slate-300">Phase</span>
                <span className="font-mono text-slate-100 tabular-nums">{phaseDeg}°</span>
              </div>
              <input
                type="range"
                min={-180}
                max={180}
                step={15}
                value={phaseDeg}
                onChange={(e) => setPhaseDeg(Number(e.target.value))}
                className="signal-slider"
                style={{ '--slider-accent': '#a78bfa' } as React.CSSProperties}
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3 border-t border-[#1e2a3d] pt-4 text-xs">
            <div>
              <span className="text-slate-500">Window Energy</span>
              <p className="font-mono text-base font-semibold text-slate-100 tabular-nums">
                {energy.toFixed(2)} J
              </p>
            </div>
            <div>
              <span className="text-slate-500">Average Power</span>
              <p className="font-mono text-base font-semibold text-cyan-300 tabular-nums">
                {power.toFixed(2)} W
              </p>
            </div>
          </div>
        </aside>
      </div>

      {/* World Sandbox Unlock Shelf */}
      <section className="space-y-4">
        <h2 className="font-display text-xl font-semibold text-slate-50">World Labs</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {WORLDS.map((w, idx) => {
            const unlocked = idx === 0 || unlockedSandboxes.includes(w.id);
            return (
              <div
                key={w.id}
                className={`rounded-xl border p-4 space-y-1.5 ${
                  unlocked
                    ? 'border-slate-700 bg-[#0f1623]'
                    : 'border-[#1a2434] bg-[#0b101b]/70 opacity-75'
                }`}
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono" style={{ color: w.accentHex }}>
                    World {w.number}
                  </span>
                  {unlocked ? (
                    <span className="text-emerald-400">Available</span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-slate-500">
                      <Lock className="h-3 w-3" aria-hidden="true" />
                      Beat Boss
                    </span>
                  )}
                </div>
                <p className="font-display text-base font-semibold text-slate-100">
                  {w.sandboxTopic}
                </p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
