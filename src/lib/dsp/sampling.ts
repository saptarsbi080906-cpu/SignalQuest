import { computeMagnitudeSpectrum, type SpectrumBin } from './fft';
import type { SamplePoint } from './signals';

export type HarmonicTargetWave = 'square' | 'triangle' | 'sawtooth';

/** Returns exact Fourier series sine amplitudes for harmonics k = 1..maxHarmonic. */
export function fourierTargetCoeffs(
  wave: HarmonicTargetWave,
  maxHarmonic = 10
): Array<{ k: number; amp: number; phaseFlip: boolean }> {
  const out: Array<{ k: number; amp: number; phaseFlip: boolean }> = [];
  for (let k = 1; k <= maxHarmonic; k++) {
    let signed = 0;
    if (wave === 'square') {
      signed = k % 2 === 1 ? 4 / (Math.PI * k) : 0;
    } else if (wave === 'triangle') {
      if (k % 2 === 1) {
        const sign = ((k - 1) / 2) % 2 === 0 ? 1 : -1;
        signed = (sign * 8) / (Math.PI * Math.PI * k * k);
      }
    } else if (wave === 'sawtooth') {
      const sign = k % 2 === 1 ? 1 : -1;
      signed = (sign * 2) / (Math.PI * k);
    }
    out.push({
      k,
      amp: Number(Math.abs(signed).toFixed(2)),
      phaseFlip: signed < 0,
    });
  }
  return out;
}

export function evaluateIdealTargetWave(wave: HarmonicTargetWave, t: number, f0 = 1): number {
  const norm = ((f0 * t) % 1 + 1) % 1;
  switch (wave) {
    case 'square':
      return norm < 0.5 ? 1 : -1;
    case 'triangle':
      if (norm < 0.25) return 4 * norm;
      if (norm < 0.75) return 2 - 4 * norm;
      return 4 * norm - 4;
    case 'sawtooth':
      return 2 * norm - 1;
  }
}

export function evaluateHarmonicSum(
  t: number,
  f0: number,
  amps: number[],
  phaseFlips: boolean[]
): number {
  let y = 0;
  for (let i = 0; i < amps.length; i++) {
    const k = i + 1;
    const sign = phaseFlips[i] ? -1 : 1;
    y += sign * amps[i] * Math.sin(2 * Math.PI * k * f0 * t);
  }
  return y;
}

/** Exact folded baseband alias frequency for a sinusoid of f0 Hz sampled at fs Hz. */
export function computeAliasFrequency(f0: number, fs: number): number {
  if (fs <= 0) return f0;
  const k = Math.round(f0 / fs);
  return Math.abs(f0 - k * fs);
}

export function isAliased(f0: number, fs: number): boolean {
  return fs < 2 * f0;
}

export function sampleSinusoid(
  f0: number,
  fs: number,
  duration = 1.0,
  amplitude = 1.2
): SamplePoint[] {
  const pts: SamplePoint[] = [];
  const Ts = 1 / Math.max(0.5, fs);
  for (let n = 0; n * Ts <= duration + 1e-6; n++) {
    const t = n * Ts;
    pts.push({ t, y: amplitude * Math.sin(2 * Math.PI * f0 * t) });
  }
  return pts;
}

function sinc(x: number): number {
  if (Math.abs(x) < 1e-7) return 1;
  const pix = Math.PI * x;
  return Math.sin(pix) / pix;
}

/** Bandlimited Whittaker-Shannon reconstruction from discrete samples over tGrid. */
export function reconstructFromSamples(
  samples: SamplePoint[],
  fs: number,
  tGrid: number[]
): SamplePoint[] {
  return tGrid.map((t) => {
    let sum = 0;
    for (let i = 0; i < samples.length; i++) {
      sum += samples[i].y * sinc(fs * (t - samples[i].t));
    }
    return { t, y: sum };
  });
}

export type SpectrumPreset =
  | 'two_sines'
  | 'rect_pulse'
  | 'pure_cosine'
  | 'narrow_pulse'
  | 'high_freq_sine'
  | 'dc_plus_sine';

export function evaluateSpectrumPresetTime(preset: SpectrumPreset, t: number): number {
  switch (preset) {
    case 'two_sines':
      return 0.9 * Math.sin(2 * Math.PI * 2 * t) + 0.65 * Math.sin(2 * Math.PI * 6 * t);
    case 'rect_pulse':
      return t >= 0.35 && t <= 0.65 ? 1.5 : 0;
    case 'narrow_pulse':
      return t >= 0.45 && t <= 0.55 ? 1.8 : 0;
    case 'pure_cosine':
      return 1.3 * Math.cos(2 * Math.PI * 4 * t);
    case 'high_freq_sine':
      return 1.2 * Math.sin(2 * Math.PI * 9 * t);
    case 'dc_plus_sine':
      return 0.8 + 0.9 * Math.cos(2 * Math.PI * 3 * t);
  }
}

export function computePresetSpectrum(preset: SpectrumPreset): SpectrumBin[] {
  const sampleRate = 64;
  const N = 64;
  const samples: number[] = [];
  for (let n = 0; n < N; n++) {
    samples.push(evaluateSpectrumPresetTime(preset, n / sampleRate));
  }
  return computeMagnitudeSpectrum(samples, sampleRate).filter((b) => b.freqHz <= 14);
}
