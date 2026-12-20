export type WaveType = 'sine' | 'cosine' | 'square' | 'triangle' | 'sawtooth';

export interface SinusoidParams {
  amplitude: number;
  frequency: number; // Hz
  phase: number; // radians
  dcOffset?: number;
  waveType?: WaveType;
}

export interface SamplePoint {
  t: number;
  y: number;
}

export function evaluateWave(t: number, params: SinusoidParams): number {
  const { amplitude, frequency, phase, dcOffset = 0, waveType = 'sine' } = params;
  const arg = 2 * Math.PI * frequency * t + phase;

  switch (waveType) {
    case 'cosine':
      return dcOffset + amplitude * Math.cos(arg);
    case 'square':
      return dcOffset + amplitude * (Math.sin(arg) >= 0 ? 1 : -1);
    case 'triangle': {
      const normalized = ((arg / (2 * Math.PI)) % 1 + 1) % 1;
      const tri = normalized < 0.25
        ? 4 * normalized
        : normalized < 0.75
          ? 2 - 4 * normalized
          : 4 * normalized - 4;
      return dcOffset + amplitude * tri;
    }
    case 'sawtooth': {
      const normalized = ((arg / (2 * Math.PI)) % 1 + 1) % 1;
      return dcOffset + amplitude * (2 * normalized - 1);
    }
    case 'sine':
    default:
      return dcOffset + amplitude * Math.sin(arg);
  }
}

export function sampleFunction(
  fn: (t: number) => number,
  tMin: number,
  tMax: number,
  numSamples = 400
): SamplePoint[] {
  const points: SamplePoint[] = [];
  const step = (tMax - tMin) / Math.max(1, numSamples - 1);
  for (let i = 0; i < numSamples; i++) {
    const t = tMin + i * step;
    points.push({ t, y: fn(t) });
  }
  return points;
}

export function computeSignalEnergy(samples: number[], dt = 1): number {
  let sum = 0;
  for (let i = 0; i < samples.length; i++) {
    sum += samples[i] * samples[i] * dt;
  }
  return sum;
}

export function computeSignalPower(samples: number[]): number {
  if (samples.length === 0) return 0;
  let sum = 0;
  for (let i = 0; i < samples.length; i++) {
    sum += samples[i] * samples[i];
  }
  return sum / samples.length;
}

export function computeRMS(samples: number[]): number {
  return Math.sqrt(computeSignalPower(samples));
}

export function decomposeEvenOdd(
  fn: (t: number) => number,
  t: number
): { even: number; odd: number } {
  const pos = fn(t);
  const neg = fn(-t);
  return {
    even: 0.5 * (pos + neg),
    odd: 0.5 * (pos - neg),
  };
}

/** Evaluates x(a*t + b) for affine time shift and scaling. */
export function transformTime(
  fn: (t: number) => number,
  t: number,
  scaleA: number,
  shiftB: number
): number {
  return fn(scaleA * t + shiftB);
}

export function unitStep(t: number): number {
  if (t > 0) return 1;
  if (t === 0) return 0.5;
  return 0;
}

export function unitImpulseDiscrete(n: number): number {
  return n === 0 ? 1 : 0;
}

export function meanSquaredError(a: SamplePoint[], b: SamplePoint[]): number {
  const n = Math.min(a.length, b.length);
  if (n === 0) return Infinity;
  let err = 0;
  for (let i = 0; i < n; i++) {
    const diff = a[i].y - b[i].y;
    err += diff * diff;
  }
  return err / n;
}

export function normalizedSimilarity(a: SamplePoint[], b: SamplePoint[]): number {
  const n = Math.min(a.length, b.length);
  if (n === 0) return 0;
  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    const diff = a[i].y - b[i].y;
    num += diff * diff;
    den += b[i].y * b[i].y;
  }
  if (den < 1e-9) return num < 1e-6 ? 100 : 0;
  return Math.max(0, Math.min(100, (1 - Math.sqrt(num / den)) * 100));
}

export function synthesizeHarmonics(
  t: number,
  fundamentalHz: number,
  coefficients: Array<{ k: number; amp: number; phase?: number; kind?: 'sin' | 'cos' }>
): number {
  let y = 0;
  for (const c of coefficients) {
    const arg = 2 * Math.PI * fundamentalHz * c.k * t + (c.phase ?? 0);
    y += c.amp * (c.kind === 'cos' ? Math.cos(arg) : Math.sin(arg));
  }
  return y;
}
