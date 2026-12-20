export interface Complex {
  re: number;
  im: number;
}

export interface SpectrumBin {
  k: number;
  freqHz: number;
  magnitude: number;
  phaseRad: number;
}

export function complexAdd(a: Complex, b: Complex): Complex {
  return { re: a.re + b.re, im: a.im + b.im };
}

export function complexSub(a: Complex, b: Complex): Complex {
  return { re: a.re - b.re, im: a.im - b.im };
}

export function complexMul(a: Complex, b: Complex): Complex {
  return { re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re };
}

export function complexAbs(a: Complex): number {
  return Math.hypot(a.re, a.im);
}

export function complexArg(a: Complex): number {
  return Math.atan2(a.im, a.re);
}

/** Direct O(N^2) Discrete Fourier Transform supporting any length N. */
export function dft(signal: number[]): Complex[] {
  const N = signal.length;
  const out: Complex[] = [];
  for (let k = 0; k < N; k++) {
    let re = 0;
    let im = 0;
    for (let n = 0; n < N; n++) {
      const angle = (-2 * Math.PI * k * n) / N;
      re += signal[n] * Math.cos(angle);
      im += signal[n] * Math.sin(angle);
    }
    out.push({ re, im });
  }
  return out;
}

/** Inverse DFT returning real part samples. */
export function idft(spectrum: Complex[]): number[] {
  const N = spectrum.length;
  if (N === 0) return [];
  const out: number[] = [];
  for (let n = 0; n < N; n++) {
    let re = 0;
    for (let k = 0; k < N; k++) {
      const angle = (2 * Math.PI * k * n) / N;
      re += spectrum[k].re * Math.cos(angle) - spectrum[k].im * Math.sin(angle);
    }
    out.push(re / N);
  }
  return out;
}

/** Radix-2 Cooley-Tukey FFT. Automatically zero-pads to next power of 2. */
export function fft(input: Complex[]): Complex[] {
  const origLen = input.length;
  if (origLen <= 1) return input.map((c) => ({ ...c }));

  let N = 1;
  while (N < origLen) N <<= 1;

  const data: Complex[] = Array.from({ length: N }, (_, i) =>
    i < origLen ? { ...input[i] } : { re: 0, im: 0 }
  );

  // Bit-reversal permutation
  let j = 0;
  for (let i = 1; i < N; i++) {
    let bit = N >> 1;
    while (j & bit) {
      j ^= bit;
      bit >>= 1;
    }
    j ^= bit;
    if (i < j) {
      const tmp = data[i];
      data[i] = data[j];
      data[j] = tmp;
    }
  }

  for (let len = 2; len <= N; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wlen: Complex = { re: Math.cos(ang), im: Math.sin(ang) };
    for (let i = 0; i < N; i += len) {
      let w: Complex = { re: 1, im: 0 };
      const half = len >> 1;
      for (let k = 0; k < half; k++) {
        const u = data[i + k];
        const v = complexMul(data[i + k + half], w);
        data[i + k] = complexAdd(u, v);
        data[i + k + half] = complexSub(u, v);
        w = complexMul(w, wlen);
      }
    }
  }

  return data;
}

export function computeMagnitudeSpectrum(
  signal: number[],
  sampleRateHz: number
): SpectrumBin[] {
  const complexInput = signal.map((v) => ({ re: v, im: 0 }));
  const spec = fft(complexInput);
  const N = spec.length;
  const half = Math.floor(N / 2);
  const bins: SpectrumBin[] = [];
  for (let k = 0; k <= half; k++) {
    bins.push({
      k,
      freqHz: (k * sampleRateHz) / N,
      magnitude: (complexAbs(spec[k]) / Math.max(1, signal.length)) * (k === 0 ? 1 : 2),
      phaseRad: complexArg(spec[k]),
    });
  }
  return bins;
}
