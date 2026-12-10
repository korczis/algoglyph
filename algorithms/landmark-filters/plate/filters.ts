// A wrist tracked by a camera through a set of jabs, and four ways to clean its path: the raw
// samples, an exponential moving average, the One Euro filter (the Rust kernel of the capability
// algoglyph.filter.one-euro, asked through the wasm module) and a constant-velocity Kalman filter.
// Each is measured the way a trainer needs it: jitter at rest, lag on the way out, and the peak
// speed it reports. Nothing here draws.
import { respond } from '../../../src/core/capability';
import { gaussian, mulberry32 } from '../../../src/core/random';
import { minJerk } from '../../../src/plates/_shared/motion/jerk';

/** Camera frames a second. */
export const RATE = 30;
/** Jabs in one recording. */
export const JABS = 6;
/** Jitter is measured over this much of the end of each rest (s). */
export const REST_TAIL_S = 0.5;
/** The minimum-jerk profile's peak speed over its mean speed. */
export const PEAK_RATIO = 1.875;

export interface Jab { t0: number; out: number; reach: number; hold: number; back: number }
export interface Recording {
  t: Float64Array; truth: Float64Array; raw: Float64Array;
  jabs: Jab[];
  /** Frame ranges [from, to) of the ends of the rests, where the truth stands still. */
  rests: [number, number][];
}

/** The wrist's forward distance (cm) at time t (s) during the run of jabs. */
export function truthAt(jabs: Jab[], t: number): number {
  for (const j of jabs) {
    const a = t - j.t0;
    if (a < 0) return 0;
    if (a < j.out) return j.reach * minJerk(a / j.out);
    if (a < j.out + j.hold) return j.reach;
    if (a < j.out + j.hold + j.back) return j.reach * (1 - minJerk((a - j.out - j.hold) / j.back));
  }
  return 0;
}

/** One recording: rests of 1 to 1.8 s between jabs of 40 to 60 cm, out in 0.15 to 0.25 s. */
export function record(seed: number, noise: number): Recording {
  const rnd = mulberry32(seed);
  const jabs: Jab[] = [];
  let t = 1 + 0.8 * rnd();
  for (let i = 0; i < JABS; i++) {
    const out = 0.15 + 0.1 * rnd();
    const j = { t0: t, out, reach: 40 + 20 * rnd(), hold: 0.1, back: 1.3 * out };
    jabs.push(j);
    t += out + j.hold + j.back + 1 + 0.8 * rnd();
  }
  const n = Math.ceil(t * RATE);
  const ts = new Float64Array(n); const truth = new Float64Array(n); const raw = new Float64Array(n);
  for (let k = 0; k < n; k++) {
    ts[k] = k / RATE;
    truth[k] = truthAt(jabs, ts[k]);
    raw[k] = truth[k] + noise * gaussian(rnd);
  }
  const rests: [number, number][] = jabs.map((j) => {
    const end = Math.floor(j.t0 * RATE);
    return [end - Math.round(REST_TAIL_S * RATE), end];
  });
  return { t: ts, truth, raw, jabs, rests };
}

export function ema(x: ArrayLike<number>, alpha: number): Float64Array {
  const y = new Float64Array(x.length);
  for (let k = 0; k < x.length; k++) y[k] = k === 0 ? x[0] : y[k - 1] + alpha * (x[k] - y[k - 1]);
  return y;
}

/**
 * A constant-velocity Kalman filter: state (position, speed), a white-noise acceleration of
 * spectral density q (cm²/s³) as the process noise and the sensor's variance r (cm²).
 */
export function kalman(z: ArrayLike<number>, q: number, r: number, dt = 1 / RATE): Float64Array {
  const y = new Float64Array(z.length);
  let x = z[0]; let v = 0;
  let p00 = r; let p01 = 0; let p11 = 1e6;
  const q00 = (q * dt ** 3) / 3; const q01 = (q * dt ** 2) / 2; const q11 = q * dt;
  y[0] = x;
  for (let k = 1; k < z.length; k++) {
    // predict
    x += v * dt;
    const a00 = p00 + 2 * dt * p01 + dt * dt * p11 + q00;
    const a01 = p01 + dt * p11 + q01;
    const a11 = p11 + q11;
    // update with the measurement
    const s = a00 + r;
    const k0 = a00 / s; const k1 = a01 / s;
    const e = z[k] - x;
    x += k0 * e; v += k1 * e;
    p00 = (1 - k0) * a00; p01 = (1 - k0) * a01; p11 = a11 - k1 * a01;
    y[k] = x;
  }
  return y;
}

/** The One Euro filter in the capability's kernel; null with the kernel's refusal when it refuses. */
export function oneEuro(rec: Recording, x: ArrayLike<number>, minCutoff: number, beta: number, dCutoff = 1): { y: Float64Array | null; refusal?: string } {
  const req = { contract_version: 1, min_cutoff: minCutoff, beta, d_cutoff: dCutoff, t_ms: Array.from(rec.t, (s) => s * 1000), channels: [Array.from(x)] };
  const env = JSON.parse(respond('euro', JSON.stringify(req))) as
    { ok: true; result: { channels: number[][] } } | { ok: false; error: { code: string; message: string } };
  return env.ok ? { y: Float64Array.from(env.result.channels[0]) } : { y: null, refusal: `${env.error.code}: ${env.error.message}` };
}

export interface Measures {
  /** Mean delay of the 50 % crossing on the way out against the truth's (ms). */
  lag: number;
  /** RMS frame-to-frame change over the ends of the rests (cm). */
  jitter: number;
  /** Mean of each jab's peak frame-to-frame speed over its true peak speed (%). */
  peak: number;
  /** Jabs measured, and how many of them x followed past half extension. */
  jabs: number; crossed: number;
}

/** When x first rises through `level` after frame `from`, interpolated between frames (s). */
function crossing(t: ArrayLike<number>, x: ArrayLike<number>, from: number, to: number, level: number): number {
  for (let k = Math.max(1, from); k < to; k++) {
    if (x[k - 1] < level && x[k] >= level) return t[k - 1] + ((level - x[k - 1]) / (x[k] - x[k - 1])) * (t[k] - t[k - 1]);
  }
  return NaN;
}

/** The measures of x over the jabs and rests finished by frame `shown`. */
export function measure(rec: Recording, x: ArrayLike<number>, shown = rec.t.length): Measures {
  let lag = 0; let peak = 0; let jabs = 0; let crossed = 0;
  for (const j of rec.jabs) {
    const from = Math.floor(j.t0 * RATE);
    const to = Math.min(rec.t.length, Math.ceil((j.t0 + j.out + j.hold + j.back) * RATE) + 1);
    if (to > shown) break;
    const truthHalf = j.t0 + j.out / 2;
    const c = crossing(rec.t, x, from, to, j.reach / 2);
    let fast = 0;
    for (let k = from + 1; k < to; k++) fast = Math.max(fast, (x[k] - x[k - 1]) * RATE);
    if (Number.isFinite(c)) crossed++;
    lag += 1000 * (c - truthHalf);
    peak += (100 * fast) / ((PEAK_RATIO * j.reach) / j.out);
    jabs++;
  }
  let sum = 0; let n = 0;
  for (const [a, b] of rec.rests) {
    if (b > shown) break;
    for (let k = Math.max(1, a); k < b; k++) { sum += (x[k] - x[k - 1]) ** 2; n++; }
  }
  return { lag: jabs ? lag / jabs : NaN, jitter: n ? Math.sqrt(sum / n) : NaN, peak: jabs ? peak / jabs : NaN, jabs, crossed };
}
