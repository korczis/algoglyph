// A straight punch seen from above as a chain of four rigid bodies turning about vertical axes:
// the pelvis and the trunk about the spine, the upper arm at the shoulder, the forearm and fist at
// the elbow. Each joint is driven by a muscle torque that switches on at its own moment and falls
// with the joint's speed (Hill's force–velocity relation); joints that reach the end of their range
// are held by a stiff, damped stop. The equations of motion of the planar chain are integrated
// with RK4 until the elbow locks out, together with the work the torques do, so the run can be
// checked against its own kinetic energy. Nothing here draws.

/** Segments, proximal to distal. */
export const SEGMENTS = ['hips', 'trunk', 'upper arm', 'forearm'] as const;
/** Joint to joint lengths (m): the pelvis turns in place, the trunk carries the shoulder. */
export const LENGTH = [0, 0.2, 0.3, 0.36];
/** Masses that move with the arm (kg): de Leva's shares of a 75 kg man, 2.71 % for the upper arm
 * and 2.23 % for the forearm and hand together (1.62 + 0.61). */
export const MASS = [0, 0, 2.03, 1.67];
/** Each segment's centre of mass from its proximal joint (m). */
export const COM = [0, 0, 0.173, 0.185];
/** Moments of inertia about each centre of mass, or about the spine for the pelvis and trunk (kg m²). */
export const INERTIA = [0.4, 0.8, 0.0135, 0.0233];
/** Each joint's maximal torque (N m) and the joint speed at which it falls to zero (rad/s). */
export const TORQUE = [120, 80, 60, 40];
export const MAX_SPEED = [15, 15, 20, 25];
/** Hill's curvature, a/F₀. */
export const HILL_K = 0.25;
/** Each joint's range, relative to the segment before (degrees), and where the punch starts. */
export const RANGE: [number, number][] = [[-45, 30], [-45, 25], [-120, 40], [-150, 0]];
export const START = [-35, -30, -80, -130];
/** The stop that holds a joint at the end of its range: N m per radian, and N m s per radian. */
export const STOP_K = 800;
export const STOP_C = 10;
/** Seconds for a muscle to switch fully on. */
export const RISE_S = 0.05;
/** Integration step (s); a sample is kept every SAMPLE steps. */
export const DT = 0.0005;
export const SAMPLE = 4;
/** A run that has not locked out by then stops (s). */
export const MAX_T = 1.2;

const N = 4;
const RAD = Math.PI / 180;

export interface Drive {
  /** Seconds between the onsets of neighbouring joints. */
  delay: number;
  /** 'proximal' switches the hips on first, 'distal' the elbow. */
  order: 'proximal' | 'distal';
  /** The hips' and trunk's torque as a fraction of their maximum. */
  drive: number;
}

export interface Run {
  /** Samples every SAMPLE steps: time (s), absolute angles and angular speeds per segment. */
  t: number[]; phi: number[][]; omega: number[][];
  /** The fist's position (m) and speed (m/s). */
  fx: number[]; fy: number[]; speed: number[];
  /** Kinetic energy, and the work the joint torques have done (J). */
  energy: number[]; work: number[];
  /** The work each joint's muscle has done (J); the rest of `work` is the range stops'. */
  muscle: number[][];
  /** Locked out (true), or stopped at MAX_T. */
  lockedOut: boolean;
  onsets: number[];
}

export function onsets(d: Drive): number[] {
  return Array.from({ length: N }, (_, i) => (d.order === 'proximal' ? i : N - 1 - i) * d.delay);
}

/** The relative angles (joint angles) and speeds from absolute ones. */
const rel = (a: ArrayLike<number>, i: number) => (i ? a[i] - a[i - 1] : a[i]);

/** The joint torques at time t: muscle, after its onset and force–velocity, plus the range stops.
 * `muscle`, when given, receives the muscles' share alone. */
export function torques(t: number, phi: ArrayLike<number>, w: ArrayLike<number>, on: number[], d: Drive, out: Float64Array, muscle?: Float64Array): void {
  for (let i = 0; i < N; i++) {
    const act = Math.min(1, Math.max(0, (t - on[i]) / RISE_S)) * (i < 2 ? d.drive : 1);
    const v = rel(w, i) / MAX_SPEED[i];
    const fv = v <= 0 ? 1 : Math.max(0, (1 - v) / (1 + v / HILL_K));
    let tq = act * TORQUE[i] * fv;
    if (muscle) muscle[i] = tq;
    const q = rel(phi, i); const qd = rel(w, i);
    const [lo, hi] = RANGE[i];
    if (q > hi * RAD) tq -= STOP_K * (q - hi * RAD) + STOP_C * Math.max(0, qd);
    if (q < lo * RAD) tq += STOP_K * (lo * RAD - q) - STOP_C * Math.min(0, qd);
    out[i] = tq;
  }
}

const tail = (k: number) => { let s = 0; for (let j = k + 1; j < N; j++) s += MASS[j]; return s; };
/** The coupling coefficients h_ij of the planar chain in absolute angles. */
const H: number[][] = Array.from({ length: N }, (_, i) => Array.from({ length: N }, (_, j) => {
  if (i === j) return INERTIA[i] + MASS[i] * COM[i] ** 2 + LENGTH[i] ** 2 * tail(i);
  const [a, b] = i < j ? [i, j] : [j, i];
  return LENGTH[a] * (MASS[b] * COM[b] + LENGTH[b] * tail(b));
}));

/** The mass matrix at the given angles. */
export function massMatrix(phi: ArrayLike<number>): number[][] {
  return H.map((r, i) => r.map((h, j) => (i === j ? h : h * Math.cos(phi[i] - phi[j]))));
}

export function kinetic(phi: ArrayLike<number>, w: ArrayLike<number>): number {
  const M = massMatrix(phi);
  let e = 0;
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) e += 0.5 * M[i][j] * w[i] * w[j];
  return e;
}

const tau = new Float64Array(N);
const mus = new Float64Array(N);
const A = Array.from({ length: N }, () => new Float64Array(N + 1));

/** The state's rate of change: s = [φ₀..φ₃, ω₀..ω₃, work, muscle work₀..₃]. */
function deriv(t: number, s: Float64Array, on: number[], d: Drive, out: Float64Array): void {
  const phi = s.subarray(0, N); const w = s.subarray(N, 2 * N);
  torques(t, phi, w, on, d, tau, mus);
  let power = 0;
  for (let i = 0; i < N; i++) power += tau[i] * rel(w, i);
  for (let i = 0; i < N; i++) {
    // generalised force in absolute angles: own joint's torque minus the next joint's reaction
    let b = tau[i] - (i + 1 < N ? tau[i + 1] : 0);
    for (let j = 0; j < N; j++) {
      if (j !== i) b -= H[i][j] * Math.sin(phi[i] - phi[j]) * w[j] * w[j];
      A[i][j] = i === j ? H[i][i] : H[i][j] * Math.cos(phi[i] - phi[j]);
    }
    A[i][N] = b;
  }
  // Gaussian elimination with partial pivoting
  for (let c = 0; c < N; c++) {
    let p = c;
    for (let r = c + 1; r < N; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    if (p !== c) { const t2 = A[c]; A[c] = A[p]; A[p] = t2; }
    for (let r = c + 1; r < N; r++) {
      const f = A[r][c] / A[c][c];
      for (let k = c; k <= N; k++) A[r][k] -= f * A[c][k];
    }
  }
  for (let r = N - 1; r >= 0; r--) {
    let v = A[r][N];
    for (let k = r + 1; k < N; k++) v -= A[r][k] * out[N + k];
    out[N + r] = v / A[r][r];
  }
  for (let i = 0; i < N; i++) out[i] = w[i];
  out[2 * N] = power;
  for (let i = 0; i < N; i++) out[2 * N + 1 + i] = mus[i] * rel(w, i);
}

/** The fist: the end of the chain, and its speed. */
export function fist(phi: ArrayLike<number>, w: ArrayLike<number>): [number, number, number] {
  let x = 0; let y = 0; let vx = 0; let vy = 0;
  for (let i = 0; i < N; i++) {
    x += LENGTH[i] * Math.cos(phi[i]); y += LENGTH[i] * Math.sin(phi[i]);
    vx -= LENGTH[i] * Math.sin(phi[i]) * w[i]; vy += LENGTH[i] * Math.cos(phi[i]) * w[i];
  }
  return [x, y, Math.hypot(vx, vy)];
}

/** One punch, from the guard until the elbow locks out. */
export function punch(d: Drive, dt = DT, sample = SAMPLE): Run {
  const on = onsets(d);
  const s = new Float64Array(3 * N + 1);
  let acc = 0;
  for (let i = 0; i < N; i++) { acc += START[i] * RAD; s[i] = acc; }
  const k1 = new Float64Array(s.length); const k2 = new Float64Array(s.length);
  const k3 = new Float64Array(s.length); const k4 = new Float64Array(s.length); const tmp = new Float64Array(s.length);
  const run: Run = { t: [], phi: [], omega: [], fx: [], fy: [], speed: [], energy: [], work: [], muscle: [], lockedOut: false, onsets: on };
  const e0 = kinetic(s.subarray(0, N), s.subarray(N, 2 * N));
  const keep = (t: number) => {
    const phi = Array.from(s.subarray(0, N)); const w = Array.from(s.subarray(N, 2 * N));
    const [x, y, v] = fist(phi, w);
    run.t.push(t); run.phi.push(phi); run.omega.push(w); run.fx.push(x); run.fy.push(y); run.speed.push(v);
    run.energy.push(kinetic(phi, w) - e0); run.work.push(s[2 * N]);
    run.muscle.push(Array.from(s.subarray(2 * N + 1)));
  };
  keep(0);
  let t = 0;
  let q0 = s[3] - s[2]; let v0 = 0;
  for (let step = 1; t < MAX_T; step++) {
    q0 = s[3] - s[2]; v0 = fist(s.subarray(0, N), s.subarray(N, 2 * N))[2];
    deriv(t, s, on, d, k1);
    for (let i = 0; i < s.length; i++) tmp[i] = s[i] + 0.5 * dt * k1[i];
    deriv(t + 0.5 * dt, tmp, on, d, k2);
    for (let i = 0; i < s.length; i++) tmp[i] = s[i] + 0.5 * dt * k2[i];
    deriv(t + 0.5 * dt, tmp, on, d, k3);
    for (let i = 0; i < s.length; i++) tmp[i] = s[i] + dt * k3[i];
    deriv(t + dt, tmp, on, d, k4);
    for (let i = 0; i < s.length; i++) s[i] += (dt / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]);
    t += dt;
    const locked = s[3] - s[2] >= -0.5 * RAD;
    if (step % sample === 0 || locked) keep(t);
    if (locked) {
      // the lockout falls inside the last step: its time and the fist's speed are interpolated to
      // the elbow's crossing of the half degree, so the reading does not jump with the step
      const q1 = s[3] - s[2]; const f = Math.min(1, Math.max(0, (-0.5 * RAD - q0) / (q1 - q0)));
      const k = run.t.length - 1;
      run.t[k] = t - dt + f * dt;
      run.speed[k] = v0 + f * (run.speed[k] - v0);
      run.lockedOut = true;
      break;
    }
  }
  return run;
}

/** For each segment, the time (s) of its fastest turn towards the target. */
export function peakTimes(r: Run): number[] {
  return SEGMENTS.map((_, i) => {
    let best = 0;
    for (let k = 1; k < r.t.length; k++) if (r.omega[k][i] > r.omega[best][i]) best = k;
    return r.t[best];
  });
}
