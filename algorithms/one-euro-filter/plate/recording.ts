// A synthetic pointer on one axis, and what its readouts measure. The truth stands still, moves at
// one constant speed, stands still again, out and back; the sensor adds Gaussian noise. Nothing
// here filters: the filtered samples come from the kernel (./engine).
import { gaussian, mulberry32 } from '../../../src/core/random';

/** Samples a second. */
export const RATE = 60;
/** Moves in one recording: out and back, twice. */
export const MOVES = 4;
/** Jitter is measured over this much of each still stretch, its end (s). */
export const STILL_TAIL_S = 0.5;
/** Lag is measured over this much of each move, its end (s). */
export const MOVE_TAIL_S = 0.25;

export interface Stretch { kind: 'still' | 'move'; from: number; to: number; dir: number }
export interface Recording { t: number[]; truth: number[]; raw: number[]; stretches: Stretch[] }

/** One recording: still stretches of 1.5 to 2.5 s between moves of 0.9 to 1.1 s at `speed` px/s. */
export function record(seed: number, speed: number, noise: number): Recording {
  const rnd = mulberry32(seed);
  const stretches: Stretch[] = [];
  const truth: number[] = [];
  let x = 0;
  const add = (kind: Stretch['kind'], n: number, dir: number) => {
    stretches.push({ kind, from: truth.length, to: truth.length + n, dir });
    for (let k = 0; k < n; k++) truth.push(x += (dir * speed) / RATE);
  };
  const still = () => add('still', Math.round(RATE * (1.5 + rnd())), 0);
  still();
  for (let m = 0; m < MOVES; m += 2) {
    const n = Math.round(RATE * (0.9 + 0.2 * rnd()));
    add('move', n, 1); still();
    add('move', n, -1); still();
  }
  return { t: truth.map((_, k) => (k * 1000) / RATE), truth, raw: truth.map((v) => v + noise * gaussian(rnd)), stretches };
}

/** RMS change from one sample to the next over the end of every still stretch finished by `shown`. */
export function jitter(r: Recording, x: number[], shown: number): number {
  let sum = 0; let n = 0;
  for (const s of r.stretches) {
    if (s.kind !== 'still' || s.to > shown) continue;
    for (let k = s.to - STILL_TAIL_S * RATE; k < s.to; k++) { sum += (x[k] - x[k - 1]) ** 2; n++; }
  }
  return n ? Math.sqrt(sum / n) : NaN;
}

/** How late x is, in ms: its distance behind the truth over the speed, at the end of every move finished by `shown`. */
export function lag(r: Recording, x: number[], shown: number, speed: number): number {
  let sum = 0; let n = 0;
  for (const s of r.stretches) {
    if (s.kind !== 'move' || s.to > shown) continue;
    for (let k = s.to - MOVE_TAIL_S * RATE; k < s.to; k++) { sum += (s.dir * (r.truth[k] - x[k])) / speed; n++; }
  }
  return n ? (1000 * sum) / n : NaN;
}
