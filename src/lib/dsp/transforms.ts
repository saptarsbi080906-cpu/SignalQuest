import type { Complex } from './fft';
import { complexAbs, complexArg } from './fft';

export function sincNorm(x: number): number {
  if (Math.abs(x) < 1e-6) return 1;
  const px = Math.PI * x;
  return Math.sin(px) / px;
}

/** Exact DTFT evaluation X(e^{j*omega}) = sum_{n=0}^{N-1} x[n] e^{-j*omega*n} */
export function evaluateDtft(x: number[], omega: number): Complex {
  let re = 0;
  let im = 0;
  for (let n = 0; n < x.length; n++) {
    const angle = -omega * n;
    re += x[n] * Math.cos(angle);
    im += x[n] * Math.sin(angle);
  }
  return { re, im };
}

export function hannWindow(length: number): number[] {
  if (length <= 1) return [1];
  return Array.from({ length }, (_, n) => 0.5 * (1 - Math.cos((2 * Math.PI * n) / (length - 1))));
}

export function hammingWindow(length: number): number[] {
  if (length <= 1) return [1];
  return Array.from({ length }, (_, n) => 0.54 - 0.46 * Math.cos((2 * Math.PI * n) / (length - 1)));
}

export function complexPolar(c: Complex): { mag: number; phaseRad: number } {
  return { mag: complexAbs(c), phaseRad: complexArg(c) };
}

/** Compute continuous-time LTI frequency response H(j*omega) */
export function evalLtiFreqResponse(
  systemKey: 'rc_lpf' | 'rc_hpf' | 'bandpass' | 'allpass_delay',
  omega: number,
  param = 1.5
): Complex {
  if (systemKey === 'rc_lpf') {
    // H(jw) = 1 / (1 + j*w/wc)
    const r = omega / param;
    const denom = 1 + r * r;
    return { re: 1 / denom, im: -r / denom };
  }
  if (systemKey === 'rc_hpf') {
    // H(jw) = (j*w/wc) / (1 + j*w/wc)
    const r = omega / param;
    const denom = 1 + r * r;
    return { re: (r * r) / denom, im: r / denom };
  }
  if (systemKey === 'bandpass') {
    // Resonant second-order bandpass centered at param rad/s
    const w0 = param;
    const bw = 0.9;
    const realPart = bw * omega;
    const imagPart = w0 * w0 - omega * omega;
    const denom = realPart * realPart + imagPart * imagPart + 1e-6;
    return {
      re: (realPart * realPart) / denom,
      im: (-realPart * imagPart) / denom,
    };
  }
  // allpass_delay: H(jw) = e^{-j*w*tau}
  return { re: Math.cos(-omega * param), im: Math.sin(-omega * param) };
}

export function parsevalTimeEnergy(x: number[]): number {
  return x.reduce((sum, v) => sum + v * v, 0);
}

export function parsevalFreqEnergy(X: Complex[]): number {
  if (X.length === 0) return 0;
  const sumMagSq = X.reduce((sum, c) => sum + c.re * c.re + c.im * c.im, 0);
  return sumMagSq / X.length;
}

export interface Vec2 {
  x: number;
  y: number;
}

export function dot2D(a: Vec2, b: Vec2): number {
  return a.x * b.x + a.y * b.y;
}

export function norm2D(a: Vec2): number {
  return Math.hypot(a.x, a.y);
}

export function projectOnto2D(v: Vec2, basis: Vec2): Vec2 {
  const bSq = dot2D(basis, basis);
  if (bSq < 1e-9) return { x: 0, y: 0 };
  const scale = dot2D(v, basis) / bSq;
  return { x: basis.x * scale, y: basis.y * scale };
}

export function gramSchmidt2D(v1: Vec2, v2: Vec2): { e1: Vec2; proj: Vec2; u2: Vec2; e2: Vec2 } {
  const n1 = Math.max(1e-6, norm2D(v1));
  const e1 = { x: v1.x / n1, y: v1.y / n1 };
  const projScale = dot2D(v2, e1);
  const proj = { x: e1.x * projScale, y: e1.y * projScale };
  const u2 = { x: v2.x - proj.x, y: v2.y - proj.y };
  const n2 = Math.max(1e-6, norm2D(u2));
  const e2 = { x: u2.x / n2, y: u2.y / n2 };
  return { e1, proj, u2, e2 };
}

export function functionInnerProduct(
  f: (t: number) => number,
  g: (t: number) => number,
  tMin: number,
  tMax: number,
  steps = 400
): number {
  const dt = (tMax - tMin) / steps;
  let sum = 0;
  for (let i = 0; i <= steps; i++) {
    const t = tMin + i * dt;
    const w = i === 0 || i === steps ? 0.5 : 1;
    sum += w * f(t) * g(t) * dt;
  }
  return sum;
}

/** Ideal sinc reconstruction from uniform samples x[n] = x(n*Ts) */
export function reconstructIdealSinc(
  samples: Array<{ t: number; y: number }>,
  Ts: number,
  t: number
): number {
  let sum = 0;
  for (const s of samples) {
    sum += s.y * sincNorm((t - s.t) / Ts);
  }
  return sum;
}

/** Zero-order hold reconstruction */
export function reconstructZOH(samples: Array<{ t: number; y: number }>, t: number): number {
  if (samples.length === 0) return 0;
  let val = samples[0].y;
  for (let i = 0; i < samples.length; i++) {
    if (samples[i].t <= t + 1e-9) {
      val = samples[i].y;
    } else {
      break;
    }
  }
  return val;
}

/** First-order hold (linear interpolation) reconstruction */
export function reconstructFOH(samples: Array<{ t: number; y: number }>, t: number): number {
  if (samples.length === 0) return 0;
  if (t <= samples[0].t) return samples[0].y;
  for (let i = 0; i < samples.length - 1; i++) {
    const a = samples[i];
    const b = samples[i + 1];
    if (t >= a.t && t <= b.t) {
      const alpha = (t - a.t) / Math.max(1e-9, b.t - a.t);
      return a.y + alpha * (b.y - a.y);
    }
  }
  return samples[samples.length - 1].y;
}

/** Map continuous s-plane pole to discrete z-plane pole via z = e^{sT} (impulse invariance) */
export function mapPoleSToZ(s: Complex, T: number): Complex {
  const mag = Math.exp(s.re * T);
  return {
    re: mag * Math.cos(s.im * T),
    im: mag * Math.sin(s.im * T),
  };
}
