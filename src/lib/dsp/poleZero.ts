import { Complex, complexAbs, complexArg, complexMul, complexSub } from './fft';

export interface PoleZero {
  id: string;
  re: number;
  im: number;
}

export interface FrequencyResponsePoint {
  omega: number; // rad/sample (Z-domain) or rad/s (s-domain)
  magnitude: number;
  magnitudeDb: number;
  phaseRad: number;
}

function evalFactorProduct(point: Complex, roots: PoleZero[]): Complex {
  let acc: Complex = { re: 1, im: 0 };
  for (const r of roots) {
    acc = complexMul(acc, complexSub(point, { re: r.re, im: r.im }));
  }
  return acc;
}

/** Evaluates H(e^{jω}) on the unit circle for a discrete-time Z-domain system. */
export function evaluateZResponse(
  zeros: PoleZero[],
  poles: PoleZero[],
  gain = 1,
  numPoints = 256
): FrequencyResponsePoint[] {
  const out: FrequencyResponsePoint[] = [];
  for (let i = 0; i < numPoints; i++) {
    const omega = (Math.PI * i) / (numPoints - 1);
    const z: Complex = { re: Math.cos(omega), im: Math.sin(omega) };
    const num = evalFactorProduct(z, zeros);
    const den = evalFactorProduct(z, poles);
    const denMag = complexAbs(den);
    const mag = denMag < 1e-6 ? 100 : (gain * complexAbs(num)) / denMag;
    const magDb = 20 * Math.log10(Math.max(mag, 1e-4));
    const phaseRad = complexArg(num) - complexArg(den);
    out.push({ omega, magnitude: mag, magnitudeDb: magDb, phaseRad });
  }
  return out;
}

/** Evaluates H(jω) along the imaginary axis for a continuous-time s-domain system. */
export function evaluateSResponse(
  zeros: PoleZero[],
  poles: PoleZero[],
  omegaMax = 10,
  gain = 1,
  numPoints = 256
): FrequencyResponsePoint[] {
  const out: FrequencyResponsePoint[] = [];
  for (let i = 0; i < numPoints; i++) {
    const omega = (omegaMax * i) / (numPoints - 1);
    const s: Complex = { re: 0, im: omega };
    const num = evalFactorProduct(s, zeros);
    const den = evalFactorProduct(s, poles);
    const denMag = complexAbs(den);
    const mag = denMag < 1e-6 ? 100 : (gain * complexAbs(num)) / denMag;
    const magDb = 20 * Math.log10(Math.max(mag, 1e-4));
    const phaseRad = complexArg(num) - complexArg(den);
    out.push({ omega, magnitude: mag, magnitudeDb: magDb, phaseRad });
  }
  return out;
}

/** Causal discrete-time BIBO stability: every pole lies strictly inside the unit circle. */
export function isZSystemStable(poles: PoleZero[]): boolean {
  return poles.every((p) => Math.hypot(p.re, p.im) < 1);
}

/** Causal continuous-time BIBO stability: every pole lies strictly in the open left half-plane. */
export function isSSystemStable(poles: PoleZero[]): boolean {
  return poles.every((p) => p.re < 0);
}
