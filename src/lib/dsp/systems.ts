export type TestInputKind = 'sine' | 'step' | 'impulse' | 'sum';

export type SystemKey =
  | 'square'          // y(t) = x(t)^2
  | 'gain_2'          // y(t) = 2x(t)
  | 'time_mul'        // y(t) = t * x(t)
  | 'delay_2'         // y(t) = x(t - 2)
  | 'scale_2t'        // y(t) = x(2t)
  | 'advance'         // y(t) = x(t + 1)
  | 'moving_sum'      // y[n] = x[n] + x[n - 1]
  | 'dc_offset'       // y(t) = x(t) + 1 or 2x(t) + 1
  | 'plus_one'        // y(t) = x(t) + 1
  | 'integrator'      // y(t) = integral_{-inf}^t x(tau) dtau
  | 'accum'           // y[n] = sum_{k<=n} x[k]
  | 'cos_x';          // y(t) = cos(x(t))

export const TEST_INPUT_LABELS: Record<TestInputKind, string> = {
  sine: 'Sine',
  step: 'Unit Step',
  impulse: 'Impulse',
  sum: 'Sum (x₁ + x₂)',
};

export function evaluateTestInput(kind: TestInputKind, t: number): number {
  switch (kind) {
    case 'sine':
      return Math.sin(Math.PI * t);
    case 'step':
      return t >= 0 ? 1 : 0;
    case 'impulse':
      return Math.exp(-Math.pow((t - 0) / 0.14, 2));
    case 'sum':
      return 0.75 * Math.sin(Math.PI * t) + 0.6 * (t >= 0.5 ? 1 : 0);
  }
}

export function evaluateSystemOutput(
  systemKey: SystemKey,
  inputFn: (t: number) => number,
  t: number
): number {
  switch (systemKey) {
    case 'square': {
      const v = inputFn(t);
      return v * v;
    }
    case 'gain_2':
      return 2 * inputFn(t);
    case 'time_mul':
      return t * inputFn(t);
    case 'delay_2':
      return inputFn(t - 2);
    case 'scale_2t':
      return inputFn(2 * t);
    case 'advance':
      return inputFn(t + 1);
    case 'moving_sum':
      return inputFn(t) + inputFn(t - 0.5);
    case 'dc_offset':
      return 2 * inputFn(t) + 1;
    case 'plus_one':
      return inputFn(t) + 1;
    case 'cos_x':
      return Math.cos(inputFn(t));
    case 'accum': {
      let acc = 0;
      const step = 0.25;
      for (let tau = -3; tau <= t; tau += step) {
        acc += inputFn(tau) * 0.5;
      }
      return Math.max(-5, Math.min(5, acc));
    }
    case 'integrator': {
      const dt = 0.05;
      let acc = 0;
      for (let tau = -3; tau <= t; tau += dt) {
        acc += inputFn(tau) * dt;
      }
      return Math.max(-4, Math.min(4, acc));
    }
  }
}

export type BaseShape = 'asymmetric_pulse' | 'triangle_pulse' | 'rect_pulse' | 'ramp_step';

/** Base prototype waveform x(t) used by Shift & Scale puzzles. */
export function evaluateBaseShape(shape: BaseShape, t: number): number {
  switch (shape) {
    case 'asymmetric_pulse': {
      // Rises linearly 0 -> 2 on [0, 1], drops linearly 2 -> 0 on [1, 3]
      if (t < 0 || t > 3) return 0;
      if (t <= 1) return 2 * t;
      return 2 * (1 - (t - 1) / 2);
    }
    case 'triangle_pulse': {
      // Symmetric triangle centered at 0, width 2, height 1.8
      if (Math.abs(t) > 1) return 0;
      return 1.8 * (1 - Math.abs(t));
    }
    case 'rect_pulse': {
      // Rectangular pulse on [-1, 1] of height 1.5
      return t >= -1 && t <= 1 ? 1.5 : 0;
    }
    case 'ramp_step': {
      // Rising ramp [0, 1.5] up to 1.8, flat hold [1.5, 2.5], sharp fall at 2.5
      if (t < 0 || t > 2.5) return 0;
      if (t <= 1.5) return (1.8 * t) / 1.5;
      return 1.8;
    }
  }
}

export type SymmetryShape = 'cos' | 'sin' | 't_sin_t' | 'exp_decay' | 't_cubed' | 'abs_t_shifted';

export function evaluateSymmetryShape(shape: SymmetryShape, t: number): number {
  switch (shape) {
    case 'cos':
      return 1.4 * Math.cos(Math.PI * t * 0.8);
    case 'sin':
      return 1.4 * Math.sin(Math.PI * t * 0.8);
    case 't_sin_t':
      return 0.55 * t * Math.sin(Math.PI * t * 0.7);
    case 'exp_decay':
      return t >= -0.2 ? 1.6 * Math.exp(-0.7 * (t + 0.2)) : 0;
    case 't_cubed':
      return Math.max(-2.2, Math.min(2.2, 0.22 * t * t * t));
    case 'abs_t_shifted':
      return Math.max(0, 1.8 - Math.abs(t - 0.8));
  }
}

export type PeriodShape = 'sine_2s' | 'combo_4s' | 'square_1_5s' | 'damped_aperiodic';

export function evaluatePeriodShape(shape: PeriodShape, t: number): number {
  switch (shape) {
    case 'sine_2s':
      return 1.4 * Math.sin((2 * Math.PI * t) / 2);
    case 'combo_4s':
      return 1.0 * Math.sin((2 * Math.PI * t) / 2) + 0.75 * Math.cos((2 * Math.PI * t) / 4);
    case 'square_1_5s':
      return Math.sin((2 * Math.PI * t) / 1.5) >= 0 ? 1.2 : -1.2;
    case 'damped_aperiodic':
      return 1.8 * Math.exp(-0.45 * Math.max(0, t + 1)) * Math.cos(2 * Math.PI * t * 0.7);
  }
}
