// Counting push-ups from an elbow angle sampled by a camera: a seeded set of repetitions (full
// ones, and shallow ones that never reach the bottom), the noise and the lost frames a tracker
// adds, and two counters run on the same samples. The naive one counts every fall through one
// line; the Schmitt trigger has two lines and a state, so a sample wobbling across one line cannot
// count twice. Nothing here draws.
import { gaussian, mulberry32 } from '../../../src/core/random';

/** Camera frames a second. */
export const RATE = 30;
/** Repetitions in one set. */
export const REPS = 8;
/** Repetitions, counted from 0, that are shallow when shallow reps are included. */
export const SHALLOW_REPS = [2, 5];
/** A shallow repetition turns back at this elbow angle (°). */
export const SHALLOW_BOTTOM = 118;
/** Below this the counter calls a dip that missed the bottom line a partial repetition (°). */
export const PARTIAL_LINE = 130;

export interface SetOptions { noise: number; dropouts: number; shallow: boolean }

export interface Rep { from: number; bottom: number; to: number; depth: number; shallow: boolean }

export interface Recording {
  /** The elbow angle without noise, and as the tracker reports it (a lost frame repeats the last). */
  clean: Float64Array; raw: Float64Array;
  lost: Uint8Array;
  reps: Rep[];
}

/** One set: a rest at the top, then REPS repetitions of 1.6 to 2.4 s with short pauses between. */
export function record(seed: number, o: SetOptions): Recording {
  const rnd = mulberry32(seed);
  const clean: number[] = []; const reps: Rep[] = [];
  const top = () => 163 + 4 * rnd();
  let level = top();
  const hold = (s: number) => { for (let k = Math.round(s * RATE); k > 0; k--) clean.push(level); };
  hold(0.8 + 0.4 * rnd());
  for (let r = 0; r < REPS; r++) {
    const shallow = o.shallow && SHALLOW_REPS.includes(r);
    const n = Math.round(RATE * (1.6 + 0.8 * rnd()));
    const depth = shallow ? SHALLOW_BOTTOM + 3 * rnd() : 76 + 8 * rnd();
    const start = level; const end = top();
    const from = clean.length;
    for (let k = 1; k <= n; k++) {
      const u = k / n;
      // down on a half cosine, then up on another to the next top
      clean.push(u <= 0.5 ? start - (start - depth) * (1 - Math.cos(2 * Math.PI * u)) / 2
        : end - (end - depth) * (1 - Math.cos(2 * Math.PI * u)) / 2);
    }
    reps.push({ from, bottom: from + Math.round(n / 2) - 1, to: clean.length, depth, shallow });
    level = end;
    hold(0.3 + 0.5 * rnd());
  }
  hold(1);
  const N = clean.length;
  const raw = new Float64Array(N); const lost = new Uint8Array(N);
  // lost frames come in bursts of five; a burst starting at a free frame with probability p loses
  // 5p / (1 + 4p) of the frames, so p = d / (5 − 4d) loses the share d asked for
  const d = o.dropouts / 100; const start = d / (5 - 4 * d);
  let burst = 0;
  for (let k = 0; k < N; k++) {
    if (burst === 0 && k > 0 && rnd() < start) burst = 5;
    const noise = o.noise * gaussian(rnd);
    if (burst > 0) { burst--; lost[k] = 1; raw[k] = raw[k - 1]; } else raw[k] = clean[k] + noise;
  }
  return { clean: Float64Array.from(clean), raw, lost, reps };
}

/** An exponential moving average of weight `alpha` (1 passes the samples through). */
export function ema(x: ArrayLike<number>, alpha: number): Float64Array {
  const y = new Float64Array(x.length);
  for (let k = 0; k < x.length; k++) y[k] = k === 0 ? x[0] : y[k - 1] + alpha * (x[k] - y[k - 1]);
  return y;
}

/** Frames at which a single line counts: every fall from at or above it to below it. */
export function naiveCounts(x: ArrayLike<number>, line: number): number[] {
  const out: number[] = [];
  for (let k = 1; k < x.length; k++) if (x[k - 1] >= line && x[k] < line) out.push(k);
  return out;
}

export type State = 'unknown' | 'up' | 'down';

export interface Schmitt {
  /** Frames at which a repetition counted, and partial dips. */
  reps: number[]; partials: number[];
  /** The state after each frame. */
  states: State[];
}

/**
 * The two-line counter: it starts once the arm is up (at or above `up`), goes down at or below
 * `down` and counts a repetition when it comes back up. A dip from up that turns back above
 * `down` but below `partial` is a partial repetition, counted apart.
 */
export function schmitt(x: ArrayLike<number>, up: number, down: number, partial = PARTIAL_LINE): Schmitt {
  let state: State = 'unknown';
  let dip = Infinity;
  const reps: number[] = []; const partials: number[] = []; const states: State[] = [];
  for (let k = 0; k < x.length; k++) {
    const v = x[k];
    if (state === 'unknown') { if (v >= up) state = 'up'; }
    else if (state === 'up') {
      if (v <= down) { state = 'down'; dip = Infinity; }
      else if (v < up) dip = Math.min(dip, v);
      else { if (dip <= partial) partials.push(k); dip = Infinity; }
    } else if (v >= up) { state = 'up'; reps.push(k); dip = Infinity; }
    states.push(state);
  }
  return { reps, partials, states };
}
