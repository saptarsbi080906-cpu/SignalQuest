export interface ConvolutionStep {
  n: number;
  product: Array<{ k: number; xk: number; hFlipped: number; prod: number }>;
  sum: number;
}

/** Discrete linear convolution (x * h)[n]. */
export function convolveDiscrete(x: number[], h: number[]): number[] {
  const outLen = Math.max(0, x.length + h.length - 1);
  const y = new Array<number>(outLen).fill(0);
  for (let n = 0; n < outLen; n++) {
    let sum = 0;
    for (let k = 0; k < x.length; k++) {
      const hIdx = n - k;
      if (hIdx >= 0 && hIdx < h.length) {
        sum += x[k] * h[hIdx];
      }
    }
    y[n] = sum;
  }
  return y;
}

/** Detailed flip-slide-multiply trace at output index n. */
export function convolveStepDetail(
  x: number[],
  h: number[],
  n: number,
  xOffset = 0,
  hOffset = 0
): ConvolutionStep {
  const kMin = Math.min(xOffset, n - (hOffset + h.length - 1));
  const kMax = Math.max(xOffset + x.length - 1, n - hOffset);
  const product: ConvolutionStep['product'] = [];
  let sum = 0;

  for (let k = kMin; k <= kMax; k++) {
    const xIdx = k - xOffset;
    const hIdx = n - k - hOffset;
    const xk = xIdx >= 0 && xIdx < x.length ? x[xIdx] : 0;
    const hFlipped = hIdx >= 0 && hIdx < h.length ? h[hIdx] : 0;
    const prod = xk * hFlipped;
    sum += prod;
    product.push({ k, xk, hFlipped, prod });
  }

  return { n, product, sum };
}

/** Continuous-time convolution approximation using Riemann sum with step dt. */
export function convolveContinuous(
  x: number[],
  h: number[],
  dt: number
): number[] {
  return convolveDiscrete(x, h).map((v) => v * dt);
}

export interface RectPulse {
  start: number;
  end: number;
  amplitude: number;
}

export function evalRectPulse(p: RectPulse, t: number): number {
  return t >= p.start && t <= p.end ? p.amplitude : 0;
}

/**
 * Computes exact overlap interval and integral area of x(tau) * h(t - tau)
 * for two rectangular pulses at shift t.
 */
export function rectPulseOverlapAt(
  xPulse: RectPulse,
  hPulse: RectPulse,
  t: number
): { overlapStart: number; overlapEnd: number; area: number } {
  // h(t - tau) is nonzero when hPulse.start <= t - tau <= hPulse.end
  // => t - hPulse.end <= tau <= t - hPulse.start
  const hStart = t - hPulse.end;
  const hEnd = t - hPulse.start;
  const overlapStart = Math.max(xPulse.start, hStart);
  const overlapEnd = Math.min(xPulse.end, hEnd);
  if (overlapEnd <= overlapStart) {
    return { overlapStart: 0, overlapEnd: 0, area: 0 };
  }
  const area = (overlapEnd - overlapStart) * xPulse.amplitude * hPulse.amplitude;
  return { overlapStart, overlapEnd, area };
}
