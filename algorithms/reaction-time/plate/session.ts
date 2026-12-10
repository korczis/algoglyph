// A reaction-time session as a camera-based trainer records it: a cue among N choices, a
// reaction time drawn from Hick's law, a punch whose wrist speed follows the minimum-jerk
// profile, the speed sampled by a camera with noise, and a punch detector of the usual kind (an
// on line, an off line and a refractory time) that decides when the punch began. The session
// knows when each punch truly began, so the detector's latency is measured, not guessed.
// Nothing here draws.
import { gaussian, mulberry32 } from '../../../src/core/random';
import { minJerkSpeed } from '../../../src/plates/_shared/motion/jerk';
import { fitLine, mean, sd } from '../../../src/plates/_shared/motion/stats';

/** The numbers of choices a session cycles through, and the trials each gets. */
export const LEVELS = [1, 2, 4, 8];
export const PER_LEVEL = 10;
export const TRIALS = LEVELS.length * PER_LEVEL;
/** How far the wrist travels in a punch (m), how long it holds and how long it takes back (s). */
export const REACH_M = 0.5;
export const HOLD_S = 0.1;
export const RETRACT_S = 0.5;
/** The detector ignores a new punch this soon after the last one (s). */
export const REFRACTORY_S = 0.2;
/** The shortest reaction a body produces (s): a draw below it is clipped. */
export const FLOOR_S = 0.1;

/** Hick's form: the bits in a choice among N equally likely cues, counting "no cue yet" as one more. */
export const bits = (n: number): number => Math.log2(n + 1);

export interface SessionOptions {
  /** Hick's intercept (ms), slope (ms a bit) and the trial-to-trial spread (ms). */
  a: number; b: number; spread: number;
  /** How long the punch's extension takes (ms), the camera's frame rate and its speed noise (m/s). */
  punchMs: number; fps: number; noise: number;
}

export interface Trial {
  /** Choices in play, and the one cued. */
  n: number; cue: number;
  /** Seconds from the trial's start: the cue, the punch's true start, and the trial's end. */
  cue_s: number; onset_s: number; end_s: number;
  /** The camera's sample times (s from the trial's start) and the wrist speed it reports (m/s). */
  times: Float64Array; speed: Float64Array;
}

/** The wrist's true speed (m/s) at time t of a trial whose punch starts at `onset`. */
export function wristSpeed(t: number, onset: number, punchS: number): number {
  const out = (t - onset) / punchS;
  if (out > 0 && out < 1) return (REACH_M / punchS) * minJerkSpeed(out);
  const back = (t - onset - punchS - HOLD_S) / RETRACT_S;
  if (back > 0 && back < 1) return (REACH_M / RETRACT_S) * minJerkSpeed(back);
  return 0;
}

/** The punch's peak speed: the minimum-jerk profile peaks at 1.875 times its mean speed. */
export const peakSpeed = (punchS: number): number => (1.875 * REACH_M) / punchS;

/**
 * The time into the extension (s) at which the true speed first reaches `v`: the smaller root of
 * 30u²(1 − u)² = v·T/D, so u(1 − u) = √(v·T/(30·D)); none when v is above the peak.
 */
export function crossingTime(v: number, punchS: number): number {
  const q = Math.sqrt((v * punchS) / (30 * REACH_M));
  if (q > 0.25) return NaN;
  return punchS * (1 - Math.sqrt(1 - 4 * q)) / 2;
}

export function session(seed: number, o: SessionOptions): Trial[] {
  const rnd = mulberry32(seed);
  const order: number[] = [];
  for (const n of LEVELS) for (let k = 0; k < PER_LEVEL; k++) order.push(n);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const punchS = o.punchMs / 1000;
  return order.map((n) => {
    const cue = Math.floor(rnd() * n);
    const cue_s = 0.5 + 0.5 * rnd();
    const rt = Math.max(FLOOR_S, (o.a + o.b * bits(n) + o.spread * gaussian(rnd)) / 1000);
    const onset_s = cue_s + rt;
    const end_s = onset_s + punchS + HOLD_S + RETRACT_S + 0.2;
    // the camera's clock runs on its own: its first frame falls anywhere in the first interval
    const dt = 1 / o.fps;
    const phase = dt * rnd();
    const count = Math.floor((end_s - phase) / dt) + 1;
    const times = new Float64Array(count); const speed = new Float64Array(count);
    for (let k = 0; k < count; k++) {
      const t = phase + k * dt;
      times[k] = t;
      // a tracker reports a speed's size: noise on the motion folds to a positive number
      speed[k] = Math.abs(wristSpeed(t, onset_s, punchS) + o.noise * gaussian(rnd));
    }
    return { n, cue, cue_s, onset_s, end_s, times, speed };
  });
}

export interface Detection {
  /** The sample that crossed the on line, and the last sample before it at or under the off line. */
  at: number; back: number;
}

/**
 * The punch detector: armed, it fires at the first sample at or over `on` once the refractory
 * time since the last firing has passed; it re-arms when the speed falls to `off`. A firing is
 * also back-dated to the last sample at or under `off` before it, where the punch left the rest.
 */
export function detect(times: ArrayLike<number>, speed: ArrayLike<number>, on: number, off: number,
  refractory = REFRACTORY_S): Detection[] {
  const out: Detection[] = [];
  let armed = true; let last = -Infinity;
  for (let k = 0; k < speed.length; k++) {
    const v = speed[k];
    if (armed && v >= on && times[k] - last >= refractory) {
      let j = k - 1;
      while (j > 0 && speed[j] > off) j--;
      out.push({ at: k, back: Math.max(0, j) });
      armed = false; last = times[k];
    } else if (!armed && v <= off) armed = true;
  }
  return out;
}

export interface TrialResult {
  /** The reaction measured from the firing and from its back-dated sample (ms); NaN when missed. */
  rt: number; rtBack: number;
  /** How late each estimate is against the punch's true start (ms). */
  lag: number; lagBack: number;
  /** Firings before the punch truly began: in the wait for the cue or between cue and punch. */
  early: number;
  missed: boolean;
  /** Indices of the firing and its back-dated sample, or −1. */
  at: number; back: number;
}

export function judge(t: Trial, on: number, off: number): TrialResult {
  const d = detect(t.times, t.speed, on, off);
  const early = d.filter((x) => t.times[x.at] < t.onset_s).length;
  const hit = d.find((x) => t.times[x.at] >= t.cue_s);
  if (!hit) return { rt: NaN, rtBack: NaN, lag: NaN, lagBack: NaN, early, missed: true, at: -1, back: -1 };
  const at = t.times[hit.at]; const back = t.times[hit.back];
  return {
    rt: 1000 * (at - t.cue_s), rtBack: 1000 * (back - t.cue_s),
    lag: 1000 * (at - t.onset_s), lagBack: 1000 * (back - t.onset_s),
    early, missed: false, at: hit.at, back: hit.back,
  };
}

export interface Summary {
  /** Hick's line fitted to the reactions measured by firing and by back-dating: [intercept, slope]. */
  fit: [number, number]; fitBack: [number, number];
  lag: number; lagSd: number; lagBack: number; lagBackSd: number;
  early: number; missed: number;
}

/** What the first `count` trials say. */
export function summarise(trials: Trial[], results: TrialResult[], count = results.length): Summary {
  const xs: number[] = []; const ys: number[] = []; const yb: number[] = [];
  const lag: number[] = []; const lagB: number[] = [];
  let fals = 0; let missed = 0;
  for (let i = 0; i < count; i++) {
    const r = results[i];
    fals += r.early;
    if (r.missed) { missed++; continue; }
    xs.push(bits(trials[i].n)); ys.push(r.rt); yb.push(r.rtBack);
    lag.push(r.lag); lagB.push(r.lagBack);
  }
  return {
    fit: fitLine(xs, ys), fitBack: fitLine(xs, yb),
    lag: mean(lag), lagSd: sd(lag), lagBack: mean(lagB), lagBackSd: sd(lagB),
    early: fals, missed,
  };
}
