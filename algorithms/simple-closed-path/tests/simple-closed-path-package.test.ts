// The Rhai package of simple-closed-path (algorithm.rhai, IR-geometry-01) against the plate's
// kernel and an oracle of this file. The reference path is derived by hand: angles around the
// anchor (3, 0), nearer first on a ray, the last ray (direction (−2, 1)) farther first. On every
// other input the kernel, traced through the geometry engine on the same points, must give the
// same polygon, and the oracle below confirms it is one: every point once, and no two edges
// sharing a point but neighbours at their common vertex (BigInt line solving, no sort).
import { describe, expect, it } from 'vitest';
import { fromPoints, makeInput } from '../../../src/engines/geometry/input';
import { record, type Pt } from '../../../src/engines/geometry/trace';
import { kernel } from '../../../src/kernels/geometry/simple-closed-path';
import { checkFile, runFile } from '../../../test/support/package';

const ID = 'simple-closed-path';
type P = [number, number];

const cross = (a: P, b: P, c: P) => BigInt(b[0] - a[0]) * BigInt(c[1] - a[1]) - BigInt(b[1] - a[1]) * BigInt(c[0] - a[0]);

/** Whether segments ab and cd share a point, by solving for it. */
function meets(a: P, b: P, c: P, d: P): boolean {
  const [rx, ry, sx, sy, qx, qy] = [b[0] - a[0], b[1] - a[1], d[0] - c[0], d[1] - c[1], c[0] - a[0], c[1] - a[1]].map(BigInt);
  const den = rx * sy - ry * sx;
  const inUnit = (n: bigint, m: bigint) => (m > 0n ? n >= 0n && n <= m : n <= 0n && n >= m);
  if (den !== 0n) return inUnit(qx * sy - qy * sx, den) && inUnit(qx * ry - qy * rx, den);
  if (qx * ry - qy * rx !== 0n) return false;
  const t0 = qx * rx + qy * ry;
  const t1 = BigInt(d[0] - a[0]) * rx + BigInt(d[1] - a[1]) * ry;
  return (t0 > t1 ? t0 : t1) >= 0n && (t0 < t1 ? t0 : t1) <= rx * rx + ry * ry;
}

/** The oracle: the closed path is simple. */
function simple(path: P[]): boolean {
  const n = path.length;
  for (let i = 0; i < n; i++) {
    const [a, b, c] = [path[i], path[(i + 1) % n], path[(i + 2) % n]];
    // neighbours share only b: a real turn, or straight on
    const ahead = (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]);
    if (cross(a, b, c) === 0n && ahead <= 0) return false;
    for (let j = i + 2; j < n; j++) {
      if ((j + 1) % n === i) continue;
      if (meets(a, b, path[j], path[(j + 1) % n])) return false;
    }
  }
  return true;
}

const key = (p: P) => `${p[0]},${p[1]}`;

function kernelPath(points: P[]): P[] {
  const t = record(kernel, fromPoints(points.map(([x, y]) => ({ x, y }))), {}, 1, false);
  return (t.outcome.result as Pt[]).map((p) => [p.x, p.y]);
}

/** The engine's point inputs on integers (the circle's 1/1024 grid scaled by 1024). */
function* inputs(): Generator<P[]> {
  for (const shape of ['uniform', 'clustered', 'circle', 'disk', 'lattice']) {
    const unit = shape === 'circle' ? 1024 : 1;
    for (const n of [3, 4, 30, 160]) {
      for (const seed of [4242, 7]) {
        yield makeInput('points', shape, n, seed).points.map((p) => [p.x * unit, p.y * unit]);
      }
    }
  }
}

const collinear = (pts: P[]) => pts.every((p) => cross(pts[0], pts[1], p) === 0n);

describe('simple-closed-path (algorithm.rhai)', () => {
  it('joins the reference points in the hand-derived order', async () => {
    const points: P[] = [[6, 3], [1, 1], [3, 4], [7, 0], [3, 0], [-1, 2], [3, 2], [5, 0], [1, 3]];
    const { output, check } = await runFile(ID, { points });
    expect(check).toBe(true);
    expect(output.path).toEqual([[3, 0], [5, 0], [7, 0], [6, 3], [3, 2], [3, 4], [1, 3], [-1, 2], [1, 1]]);
    expect(output).toMatchObject({ anchor: 4, vertices: 9 });
    expect(kernelPath(points)).toEqual(output.path);
    expect(simple(output.path as P[])).toBe(true);
  });

  it('agrees with the kernel on every point input of the plate, and the path is simple', async () => {
    let runs = 0;
    for (const points of inputs()) {
      if (collinear(points)) continue;
      const { output, check } = await runFile(ID, { points });
      expect(check).toBe(true);
      const path = output.path as P[];
      expect(path).toEqual(kernelPath(points));
      expect(new Set(path.map(key))).toEqual(new Set(points.map(key)));
      expect(simple(path)).toBe(true);
      runs++;
    }
    expect(runs).toBeGreaterThan(30);
  });

  it('its check refuses a crossing path, a repeated vertex and a fold back', async () => {
    const points: P[] = [[0, 0], [4, 0], [4, 4], [0, 4]];
    const { output } = await runFile(ID, { points });
    expect(await checkFile(ID, { points }, output)).toBe(true);
    const lie = (order: number[]) => ({ ...output, order, path: order.map((i) => points[i]) });
    expect(await checkFile(ID, { points }, lie([0, 2, 1, 3]))).toBe(false); // a bow tie
    expect(await checkFile(ID, { points }, lie([0, 1, 2, 2]))).toBe(false);
    const line: P[] = [[0, 0], [2, 0], [1, 0], [5, 5]];
    expect(await checkFile(ID, { points: line }, { order: [0, 1, 2, 3], path: line, vertices: 4, anchor: 0 })).toBe(false);
  });

  it('refuses a request no simple polygon answers', async () => {
    await expect(runFile(ID, { points: [[0, 0], [1, 1]] })).rejects.toThrow(/three points/);
    await expect(runFile(ID, { points: [[0, 0], [1, 1], [0, 0]] })).rejects.toThrow(/distinct/);
    await expect(runFile(ID, { points: [[0, 0], [1, 1], [2, 2], [3, 3]] })).rejects.toThrow(/one line/);
    await expect(runFile(ID, { points: [[0, 0], [1, 1], [2]] })).rejects.toThrow(/\[x, y\]/);
    await expect(runFile(ID, { points: [[0, 0], [1, 1], [2, 0.5]] })).rejects.toThrow(/integer/);
  });
});
