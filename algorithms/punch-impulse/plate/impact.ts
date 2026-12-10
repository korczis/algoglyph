// A punch landing, as two bodies and a contact: the fist with the effective mass behind it, a
// free target, and between them a linear spring and damper (Kelvin–Voigt) standing for the glove
// and the tissue. A glove does not stick, so the contact ends when the force falls to zero, not
// when the overlap does. It is integrated with RK4 and checked against its closed forms: it lasts
// (π − 2·asin ζ)/ω_d, passes the impulse (1 + e)·μ·v and, undamped, peaks at v·√(k·μ). A camera
// that sees only positions estimates the force from them. Nothing here draws.

export interface Contact {
  /** Speed at contact (m/s), the fist's effective mass and the target's (kg). */
  v: number; m: number; M: number;
  /** Contact stiffness (N/m) and the coefficient of restitution the damping gives. */
  k: number; e: number;
}

/** The reduced mass: what the contact feels of two free bodies. */
export const reduced = (m: number, M: number): number => (m * M) / (m + M);

/**
 * The restitution of a linear contact of damping ratio ζ < 1 released at zero force:
 * exp(−ζ·(π − 2·asin ζ)/√(1 − ζ²)), from 1 undamped down to e⁻² ≈ 0.135 at critical damping.
 */
export const restitution = (zeta: number): number =>
  Math.exp((-zeta * (Math.PI - 2 * Math.asin(zeta))) / Math.sqrt(1 - zeta * zeta));

/** The damping ratio that gives the restitution e (above e⁻²), by bisection. */
export function zetaOf(e: number): number {
  if (e >= 1) return 0;
  let lo = 0; let hi = 1 - 1e-9;
  for (let i = 0; i < 60; i++) { const z = (lo + hi) / 2; if (restitution(z) > e) lo = z; else hi = z; }
  return (lo + hi) / 2;
}

export interface Closed {
  mu: number; zeta: number; wn: number; wd: number;
  /** Contact time (s), impulse (N·s), the undamped peak force (N). */
  tc: number; J: number; peak0: number;
  /** Speeds after contact (m/s) and the energy the contact takes (J). */
  fistAfter: number; targetAfter: number; lost: number;
}

/** The kinetic energy the simulated contact took (J), from the speeds it ended with. */
export const energyTaken = (c: Contact, im: Impact): number =>
  0.5 * c.m * c.v * c.v - 0.5 * c.m * im.fistAfter ** 2 - 0.5 * c.M * im.targetAfter ** 2;

export function closedForm(c: Contact): Closed {
  const mu = reduced(c.m, c.M);
  const zeta = zetaOf(c.e);
  const wn = Math.sqrt(c.k / mu); const wd = wn * Math.sqrt(1 - zeta * zeta);
  const J = (1 + c.e) * mu * c.v;
  return {
    mu, zeta, wn, wd, tc: (Math.PI - 2 * Math.asin(zeta)) / wd, J, peak0: c.v * Math.sqrt(c.k * mu),
    fistAfter: c.v - J / c.m, targetAfter: J / c.M, lost: 0.5 * mu * c.v * c.v * (1 - c.e * c.e),
  };
}

export interface Impact {
  /** Times (s from the first touch) and, at each, the force (N), positions (m) and speeds (m/s). */
  t: Float64Array; F: Float64Array;
  x1: Float64Array; x2: Float64Array; v1: Float64Array; v2: Float64Array;
  /** When the contact ends, the impulse it passed, its peak force and the speeds after it. */
  tc: number; J: number; peak: number; fistAfter: number; targetAfter: number;
}

/** Steps the contact is integrated in. */
export const STEPS = 4000;

/**
 * The contact from the first touch (the fist at 0 moving at v, the target at rest at 0) to the
 * moment the force returns to zero: the surfaces can push and never pull. A damped contact lets
 * go while still compressed, and the padding recovers after the bodies have parted.
 */
export function simulate(c: Contact): Impact {
  const cf = closedForm(c);
  const damp = 2 * cf.zeta * Math.sqrt(c.k * cf.mu);
  const force = (d: number, dv: number) => c.k * d + damp * dv;
  const dt = (1.25 * cf.tc) / STEPS;
  const T: number[] = [0]; const Fs: number[] = [0]; const X1: number[] = [0]; const X2: number[] = [0];
  const V1: number[] = [c.v]; const V2: number[] = [0];
  let x1 = 0; let x2 = 0; let v1 = c.v; let v2 = 0; let t = 0; let J = 0;
  const deriv = (a: number, b: number, va: number, vb: number): [number, number, number, number] => {
    const f = force(a - b, va - vb);
    return [va, vb, -f / c.m, f / c.M];
  };
  for (let s = 0; s < 2 * STEPS; s++) {
    const k1 = deriv(x1, x2, v1, v2);
    const k2 = deriv(x1 + (dt / 2) * k1[0], x2 + (dt / 2) * k1[1], v1 + (dt / 2) * k1[2], v2 + (dt / 2) * k1[3]);
    const k3 = deriv(x1 + (dt / 2) * k2[0], x2 + (dt / 2) * k2[1], v1 + (dt / 2) * k2[2], v2 + (dt / 2) * k2[3]);
    const k4 = deriv(x1 + dt * k3[0], x2 + dt * k3[1], v1 + dt * k3[2], v2 + dt * k3[3]);
    const n1 = x1 + (dt / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]);
    const n2 = x2 + (dt / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]);
    const nv1 = v1 + (dt / 6) * (k1[2] + 2 * k2[2] + 2 * k3[2] + k4[2]);
    const nv2 = v2 + (dt / 6) * (k1[3] + 2 * k2[3] + 2 * k3[3] + k4[3]);
    const f1 = force(n1 - n2, nv1 - nv2);
    if (f1 <= 0) {
      // the force runs out inside this step: end where it crosses zero, by linear interpolation
      const f0 = force(x1 - x2, v1 - v2); const f = f0 / (f0 - f1);
      const te = t + f * dt;
      const e1 = v1 + f * (nv1 - v1); const e2 = v2 + f * (nv2 - v2);
      T.push(te); Fs.push(0); X1.push(x1 + f * (n1 - x1)); X2.push(x2 + f * (n2 - x2)); V1.push(e1); V2.push(e2);
      J = c.m * (c.v - e1);
      return pack(T, Fs, X1, X2, V1, V2, te, J, e1, e2);
    }
    x1 = n1; x2 = n2; v1 = nv1; v2 = nv2; t += dt;
    T.push(t); Fs.push(f1); X1.push(x1); X2.push(x2); V1.push(v1); V2.push(v2);
  }
  J = c.m * (c.v - v1);
  return pack(T, Fs, X1, X2, V1, V2, t, J, v1, v2);
}

function pack(T: number[], Fs: number[], X1: number[], X2: number[], V1: number[], V2: number[],
  tc: number, J: number, fistAfter: number, targetAfter: number): Impact {
  let peak = 0;
  for (const f of Fs) peak = Math.max(peak, f);
  return {
    t: Float64Array.from(T), F: Float64Array.from(Fs), x1: Float64Array.from(X1), x2: Float64Array.from(X2),
    v1: Float64Array.from(V1), v2: Float64Array.from(V2), tc, J, peak, fistAfter, targetAfter,
  };
}

/** Index of the last sample at or before time t (s) inside the contact. */
function at(im: Impact, t: number): number {
  let lo = 0; let hi = im.t.length - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (im.t[mid] <= t) lo = mid; else hi = mid; }
  return lo;
}

export type Body = 'fist' | 'target';

/** Where a body is at time t (s), before, during or after the contact. */
export function position(im: Impact, body: Body, t: number, v: number): number {
  const x = body === 'fist' ? im.x1 : im.x2; const sp = body === 'fist' ? im.v1 : im.v2;
  if (t <= 0) return body === 'fist' ? v * t : 0;
  const last = im.t.length - 1;
  if (t >= im.tc) return x[last] + sp[last] * (t - im.tc);
  const i = at(im, t); const j = Math.min(last, i + 1);
  const f = im.t[j] > im.t[i] ? (t - im.t[i]) / (im.t[j] - im.t[i]) : 0;
  return x[i] + f * (x[j] - x[i]);
}

/** A body's speed at time t (s). */
export function speed(im: Impact, body: Body, t: number, v: number): number {
  const sp = body === 'fist' ? im.v1 : im.v2;
  if (t <= 0) return body === 'fist' ? v : 0;
  if (t >= im.tc) return sp[sp.length - 1];
  return sp[at(im, t)];
}

/** The force (N) at time t (s): nothing outside the contact. */
export function forceAt(im: Impact, t: number): number {
  if (t <= 0 || t >= im.tc) return 0;
  return im.F[at(im, t)];
}

export interface Camera {
  /** The frame times (s from the touch), and the largest force read off them (N) with its frame. */
  frames: number[]; estimate: number; worst: number;
}

/**
 * What a camera that sees only the fist's position makes of the force: speeds from consecutive
 * frames, an acceleration from consecutive speeds, the fist's mass times the largest of them.
 * A frame falls `phase` of an interval after the touch, and the frames reach at least two whole
 * intervals before the touch and after the release, so the whole change of speed is always seen.
 */
export function camera(im: Impact, c: Contact, fps: number, phase: number): Camera {
  const dt = 1 / fps;
  const frames: number[] = [];
  for (let k = -3; ; k++) {
    frames.push((k + phase) * dt);
    if (frames[frames.length - 1] >= im.tc + 2 * dt) break;
  }
  let estimate = 0; let worst = -1;
  for (let i = 2; i < frames.length; i++) {
    const va = (position(im, 'fist', frames[i - 1], c.v) - position(im, 'fist', frames[i - 2], c.v)) / dt;
    const vb = (position(im, 'fist', frames[i], c.v) - position(im, 'fist', frames[i - 1], c.v)) / dt;
    const f = c.m * Math.abs(vb - va) / dt;
    if (f > estimate) { estimate = f; worst = i - 1; }
  }
  return { frames, estimate, worst };
}
