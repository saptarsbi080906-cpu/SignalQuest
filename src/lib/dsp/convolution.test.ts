import assert from 'node:assert/strict';
import {
  convolveContinuous,
  convolveDiscrete,
  convolveStepDetail,
  rectPulseOverlapAt,
} from './convolution';

function approxEqual(a: number, b: number, eps = 1e-3): boolean {
  return Math.abs(a - b) <= eps;
}

// 1. Known discrete convolution: [1, 2, 1] * [1, 1, 1] = [1, 3, 4, 3, 1]
assert.deepEqual(convolveDiscrete([1, 2, 1], [1, 1, 1]), [1, 3, 4, 3, 1]);

// 2. Different lengths: [2, 1] * [1, 0, -1] = [2, 1, -2, -1]
assert.deepEqual(convolveDiscrete([2, 1], [1, 0, -1]), [2, 1, -2, -1]);

// 3. Impulse identity: x * [1] = x
assert.deepEqual(convolveDiscrete([3, -1, 4], [1]), [3, -1, 4]);

// 4. Out-of-overlap index n returns 0 sum
const outStep = convolveStepDetail([1, 2, 1], [1, 1, 1], -2);
assert.equal(outStep.sum, 0);
const farStep = convolveStepDetail([1, 2, 1], [1, 1, 1], 10);
assert.equal(farStep.sum, 0);

// 5. Step detail sum matches convolution output at n = 2
const midStep = convolveStepDetail([1, 2, 1], [1, 1, 1], 2);
assert.equal(midStep.sum, 4);

// 6. Continuous pulse * pulse -> peak equals width * A1 * A2
const xP = { start: 0, end: 2, amplitude: 1 };
const hP = { start: 0, end: 2, amplitude: 1 };
assert.ok(approxEqual(rectPulseOverlapAt(xP, hP, 0).area, 0));
assert.ok(approxEqual(rectPulseOverlapAt(xP, hP, 1).area, 1));
assert.ok(approxEqual(rectPulseOverlapAt(xP, hP, 2).area, 2)); // peak!
assert.ok(approxEqual(rectPulseOverlapAt(xP, hP, 3).area, 1));
assert.ok(approxEqual(rectPulseOverlapAt(xP, hP, 4).area, 0));

// 7. Sampled continuous convolution approximates unit rect * unit rect = triangle peak 1
const dt = 0.05;
const nSamples = Math.round(1 / dt);
const unitRect = new Array<number>(nSamples).fill(1);
const contOut = convolveContinuous(unitRect, unitRect, dt);
const peak = Math.max(...contOut);
assert.ok(approxEqual(peak, 1.0, 0.06), `Expected peak ~1.0, got ${peak}`);

console.log('All convolution DSP unit tests passed (7/7).');
