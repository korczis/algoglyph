// A handed helix and its mirror image. A reflection x → x − 2((x − p₀)·n)n carries positions and
// velocities over as polar vectors, so momentum turns as M·P; but anything built with one cross
// product, L = r × p or the field B of a current, comes out as −M·L: an axial vector. A triple
// product of three bonds, a pseudoscalar, changes sign, and no rotation brings the helix onto its
// image. The plate builds the image by reflecting points only and computes every quantity on it
// afresh; the sign rules and the closed forms are the oracle.

export type V3 = [number, number, number];

export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const norm = (a: V3) => Math.hypot(a[0], a[1], a[2]);

/** The linear part of the reflection, M v = v − 2(v·n)n, for every polar vector. */
export const reflectLinear = (v: V3, n: V3): V3 => {
  const k = 2 * dot(v, n);
  return [v[0] - k * n[0], v[1] - k * n[1], v[2] - k * n[2]];
};

/** A point's image in the plane through d·n with unit normal n. */
export function mirrorPoint(x: V3, n: V3, d: number): V3 {
  const k = 2 * (dot(x, n) - d);
  return [x[0] - k * n[0], x[1] - k * n[1], x[2] - k * n[2]];
}

/** The images of a set of points. */
export function reflectPoints(xs: V3[], n: V3, d: number): V3[] {
  return xs.map((x) => mirrorPoint(x, n, d));
}

/** The images of a set of free vectors (velocities): the reflection's linear part. */
export function reflectVectors(vs: V3[], n: V3): V3[] {
  return vs.map((v) => reflectLinear(v, n));
}

/** The unit normal at azimuth and elevation, in degrees. */
export function normalOf(azimuth: number, elevation: number): V3 {
  const a = (azimuth * Math.PI) / 180; const e = (elevation * Math.PI) / 180;
  return [Math.cos(e) * Math.cos(a), Math.cos(e) * Math.sin(a), Math.sin(e)];
}

export interface Helix {
  /** Beads, one per step δ = 2π/n along the helix of radius 1 and rise c per radian. */
  beads: V3[];
  /** Each bead's velocity, unit speed along the helix. */
  velocities: V3[];
  /** The wire the current runs along: the beads and the end of the last turn. */
  wire: V3[];
  c: number;
  delta: number;
}

/** A helix of `turns` full turns, `perTurn` beads a turn, rising `pitch` radii a turn (negative:
 * left-handed), centred on the origin. */
export function helix(turns: number, perTurn: number, pitch: number): Helix {
  const n = turns * perTurn;
  const delta = (2 * Math.PI) / perTurn;
  const c = pitch / (2 * Math.PI);
  const mid = (c * n * delta) / 2;
  const s = Math.hypot(1, c);
  const beads: V3[] = []; const velocities: V3[] = []; const wire: V3[] = [];
  for (let k = 0; k <= n; k++) {
    const phi = k * delta;
    const r: V3 = [Math.cos(phi), Math.sin(phi), c * phi - mid];
    wire.push(r);
    if (k < n) { beads.push(r); velocities.push([-Math.sin(phi) / s, Math.cos(phi) / s, c / s]); }
  }
  return { beads, velocities, wire, c, delta };
}

export function centroid(xs: V3[]): V3 {
  const m: V3 = [0, 0, 0];
  for (const x of xs) { m[0] += x[0]; m[1] += x[1]; m[2] += x[2]; }
  return [m[0] / xs.length, m[1] / xs.length, m[2] / xs.length];
}

/** Total momentum, unit masses. */
export function momentum(vs: V3[]): V3 {
  const p: V3 = [0, 0, 0];
  for (const v of vs) { p[0] += v[0]; p[1] += v[1]; p[2] += v[2]; }
  return p;
}

/** Angular momentum about the beads' centroid, unit masses: Σ (r − r̄) × v. */
export function angularMomentum(xs: V3[], vs: V3[]): V3 {
  const m = centroid(xs);
  const l: V3 = [0, 0, 0];
  for (let i = 0; i < xs.length; i++) {
    const t = cross(sub(xs[i], m), vs[i]);
    l[0] += t[0]; l[1] += t[1]; l[2] += t[2];
  }
  return l;
}

/**
 * The field of a unit current along the polyline `wire`, in units of μ₀I/4π, at `x`: each straight
 * segment from a to e (relative to x) contributes the exact field of a finite straight wire,
 * (a × dl)·(dl·ê − dl·â)/|a × dl|². `power` 3 is Biot–Savart's 1/r²; any other power is summed
 * at 64 midpoints a segment, so a test can plant a slip.
 */
export function biotSavart(wire: V3[], x: V3, power = 3): V3 {
  const b: V3 = [0, 0, 0];
  for (let i = 0; i + 1 < wire.length; i++) {
    const a = sub(wire[i], x); const e = sub(wire[i + 1], x);
    const dl = sub(wire[i + 1], wire[i]);
    // ∫ r × dl / |r|^power along the segment, r running from a to e
    if (power === 3) {
      const ra = norm(a); const re = norm(e);
      const c = cross(a, dl);
      const c2 = dot(c, c);
      if (c2 === 0) continue;
      const k = (dot(dl, e) / re - dot(dl, a) / ra) / c2;
      b[0] += c[0] * k; b[1] += c[1] * k; b[2] += c[2] * k;
    } else {
      for (let j = 0; j < 64; j++) {
        const t = (j + 0.5) / 64;
        const r: V3 = [a[0] + t * dl[0], a[1] + t * dl[1], a[2] + t * dl[2]];
        const q = cross(r, dl);
        const w = 1 / (64 * norm(r) ** power);
        b[0] += q[0] * w; b[1] += q[1] * w; b[2] += q[2] * w;
      }
    }
  }
  return b;
}

/** The mean triple product of three consecutive bonds, b_k · (b_{k+1} × b_{k+2}): a pseudoscalar. */
export function bondTriple(xs: V3[]): number {
  let s = 0; let count = 0;
  for (let k = 0; k + 3 < xs.length; k++) {
    const b1 = sub(xs[k + 1], xs[k]); const b2 = sub(xs[k + 2], xs[k + 1]); const b3 = sub(xs[k + 3], xs[k + 2]);
    s += dot(b1, cross(b2, b3));
    count++;
  }
  return s / count;
}

/** The closed form of the bond triple product of a helix of radius 1: 16 c δ sin δ sin⁴(δ/2). */
export const helixTriple = (c: number, delta: number) => 16 * c * delta * Math.sin(delta) * Math.sin(delta / 2) ** 4;

/** Eigen-decomposition of a small symmetric matrix by cyclic Jacobi rotations; values and vectors (columns). */
export function jacobi(a: number[][]): { values: number[]; vectors: number[][] } {
  const n = a.length;
  const m = a.map((r) => r.slice());
  const v: number[][] = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j): number => (i === j ? 1 : 0)));
  for (let sweep = 0; sweep < 60; sweep++) {
    let off = 0;
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) off += m[i][j] * m[i][j];
    if (off < 1e-300) break;
    for (let p = 0; p < n; p++) {
      for (let q = p + 1; q < n; q++) {
        if (m[p][q] === 0) continue;
        const theta = (m[q][q] - m[p][p]) / (2 * m[p][q]);
        const t = Math.sign(theta || 1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1));
        const c = 1 / Math.sqrt(t * t + 1); const s = t * c;
        for (let k = 0; k < n; k++) {
          const akp = m[k][p]; const akq = m[k][q];
          m[k][p] = c * akp - s * akq; m[k][q] = s * akp + c * akq;
        }
        for (let k = 0; k < n; k++) {
          const apk = m[p][k]; const aqk = m[q][k];
          m[p][k] = c * apk - s * aqk; m[q][k] = s * apk + c * aqk;
        }
        for (let k = 0; k < n; k++) {
          const vkp = v[k][p]; const vkq = v[k][q];
          v[k][p] = c * vkp - s * vkq; v[k][q] = s * vkp + c * vkq;
        }
      }
    }
  }
  return { values: m.map((r, i) => r[i]), vectors: v };
}

/**
 * The proper rotation that brings the points `a` nearest the points `b`, bead for bead, by Horn's
 * quaternion method (the largest eigenvector of a 4 × 4 matrix of the cross-covariance), and the
 * root-mean-square distance left. Both sets are first centred on their centroids, unless
 * `centre` is false (a planted slip).
 */
export function superpose(a: V3[], b: V3[], centre = true): { rms: number; rotation: number[][] } {
  const ca = centre ? centroid(a) : [0, 0, 0] as V3;
  const cb = centre ? centroid(b) : [0, 0, 0] as V3;
  const S = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (let k = 0; k < a.length; k++) {
    const x = sub(a[k], ca); const y = sub(b[k], cb);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) S[i][j] += x[i] * y[j];
  }
  const [[xx, xy, xz], [yx, yy, yz], [zx, zy, zz]] = S;
  const N = [
    [xx + yy + zz, yz - zy, zx - xz, xy - yx],
    [yz - zy, xx - yy - zz, xy + yx, zx + xz],
    [zx - xz, xy + yx, -xx + yy - zz, yz + zy],
    [xy - yx, zx + xz, yz + zy, -xx - yy + zz],
  ];
  const { values, vectors } = jacobi(N);
  let best = 0;
  for (let i = 1; i < 4; i++) if (values[i] > values[best]) best = i;
  const [q0, q1, q2, q3] = [0, 1, 2, 3].map((i) => vectors[i][best]);
  const R = [
    [q0 * q0 + q1 * q1 - q2 * q2 - q3 * q3, 2 * (q1 * q2 - q0 * q3), 2 * (q1 * q3 + q0 * q2)],
    [2 * (q1 * q2 + q0 * q3), q0 * q0 - q1 * q1 + q2 * q2 - q3 * q3, 2 * (q2 * q3 - q0 * q1)],
    [2 * (q1 * q3 - q0 * q2), 2 * (q2 * q3 + q0 * q1), q0 * q0 - q1 * q1 - q2 * q2 + q3 * q3],
  ];
  let ss = 0;
  for (let k = 0; k < a.length; k++) {
    const x = sub(a[k], ca); const y = sub(b[k], cb);
    for (let i = 0; i < 3; i++) {
      const r = R[i][0] * x[0] + R[i][1] * x[1] + R[i][2] * x[2] - y[i];
      ss += r * r;
    }
  }
  return { rms: Math.sqrt(ss / a.length), rotation: R };
}

/**
 * The oracle for the nearest rotation onto the mirror image, bead for bead: with the image
 * B = M·A about the centroid, the cross-covariance is S·M with S the shape's scatter matrix, whose
 * determinant is negative, so the best proper rotation leaves 2√(λ₃/N), λ₃ the scatter's least
 * eigenvalue, taken here by the closed form for a symmetric 3 × 3 matrix.
 */
export function mirrorDistance(xs: V3[]): number {
  const m = centroid(xs);
  const s = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (const x of xs) {
    const y = sub(x, m);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) s[i][j] += y[i] * y[j];
  }
  const p1 = s[0][1] ** 2 + s[0][2] ** 2 + s[1][2] ** 2;
  const q = (s[0][0] + s[1][1] + s[2][2]) / 3;
  const p2 = (s[0][0] - q) ** 2 + (s[1][1] - q) ** 2 + (s[2][2] - q) ** 2 + 2 * p1;
  const p = Math.sqrt(p2 / 6);
  let least = q;
  if (p > 0) {
    const b = s.map((r, i) => r.map((v, j) => (v - (i === j ? q : 0)) / p));
    const det = b[0][0] * (b[1][1] * b[2][2] - b[1][2] * b[2][1]) - b[0][1] * (b[1][0] * b[2][2] - b[1][2] * b[2][0]) + b[0][2] * (b[1][0] * b[2][1] - b[1][1] * b[2][0]);
    const phi = Math.acos(Math.min(1, Math.max(-1, det / 2))) / 3;
    least = q + 2 * p * Math.cos(phi + (2 * Math.PI) / 3);
  }
  return 2 * Math.sqrt(Math.max(0, least) / xs.length);
}
