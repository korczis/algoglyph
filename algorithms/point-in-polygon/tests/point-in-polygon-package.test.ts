// The Rhai package of point-in-polygon (algorithm.rhai, IR-geometry-01) against the plate's
// kernel and an oracle of this file. The reference answers are derived by hand from the drawing
// of the U-shaped polygon; on every other input a point off the boundary is held to the winding
// number's parity, computed by the quadrant method (each edge moves the vertex a quarter turn or
// a half turn around the point), which casts no ray at all. A point on the boundary is held to
// the kernel only, since there the answer is the half-open rule's convention.
import { describe, expect, it } from 'vitest';
import { fromPoints, makeInput } from '../../../src/engines/geometry/input';
import { record } from '../../../src/engines/geometry/trace';
import { kernel } from '../../../src/kernels/geometry/point-in-polygon';
import { checkFile, runFile } from '../../../test/support/package';

const ID = 'point-in-polygon';
type P = [number, number];

const orient = (a: P, b: P, c: P) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);

function onBoundary(poly: P[], p: P): boolean {
  return poly.some((a, i) => {
    const b = poly[(i + 1) % poly.length];
    return orient(a, b, p) === 0 && Math.min(a[0], b[0]) <= p[0] && p[0] <= Math.max(a[0], b[0])
      && Math.min(a[1], b[1]) <= p[1] && p[1] <= Math.max(a[1], b[1]);
  });
}

/** The winding number of the polygon around p (off the boundary), by quadrants. */
function winding(poly: P[], p: P): number {
  const quadrant = (v: P) => {
    if (v[0] > p[0] && v[1] >= p[1]) return 0;
    if (v[0] <= p[0] && v[1] > p[1]) return 1;
    if (v[0] < p[0] && v[1] <= p[1]) return 2;
    return 3;
  };
  let quarters = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    let d = quadrant(b) - quadrant(a);
    if (d === 3) d = -1;
    else if (d === -3) d = 1;
    else if (d === 2 || d === -2) d = orient(a, b, p) > 0 ? 2 : -2;
    quarters += d;
  }
  return quarters / 4;
}

function kernelRun(polygon: P[], points: P[]) {
  const pt = ([x, y]: P) => ({ x, y });
  const input = fromPoints(points.map(pt), { kind: 'polygon', polygon: polygon.map(pt) });
  const t = record(kernel, input, {}, 1, false);
  return { inside: t.outcome.result as boolean[], edge: t.counts.edge, orient: t.counts.orient };
}

/** The engine's polygon inputs, doubled and rounded to the integer grid the package takes. */
function* inputs(): Generator<{ polygon: P[]; points: P[] }> {
  const grid = (v: { x: number; y: number }): P => [Math.round(2 * v.x), Math.round(2 * v.y)];
  for (const shape of ['star', 'comb']) {
    for (const m of [6, 28, 80]) {
      for (const seed of [4242, 7]) {
        const input = makeInput('polygon', shape, 60, seed, { m });
        yield { polygon: input.polygon.map(grid), points: input.points.map(grid) };
      }
    }
  }
}

describe('point-in-polygon (algorithm.rhai)', () => {
  it('gives the hand-derived answers on its reference request', async () => {
    const polygon: P[] = [[0, 0], [8, 0], [8, 6], [6, 6], [6, 2], [2, 2], [2, 6], [0, 6]];
    // left arm, the gap between the arms, right arm, the base, right of everything at a vertex's
    // height, left of everything at that height (four crossings), and a point on the inner edge
    const points: P[] = [[1, 3], [4, 4], [7, 5], [4, 1], [9, 2], [-1, 2], [4, 2]];
    const { output, check } = await runFile(ID, { polygon, points });
    expect(check).toBe(true);
    expect(output.inside).toEqual([true, false, true, true, false, false, false]);
    expect(output.crossings).toEqual([3, 2, 1, 1, 0, 4, 2]);
    expect(output).toMatchObject({ count_inside: 3, edges_examined: 56 });
    const k = kernelRun(polygon, points);
    expect(output.inside).toEqual(k.inside);
    expect(output.orientation_tests).toBe(k.orient);
    // the oracle agrees off the boundary, and the reference holds one point on it
    expect(points.map((p) => onBoundary(polygon, p))).toEqual([false, false, false, false, false, false, true]);
    expect(points.slice(0, 6).map((p) => Math.abs(winding(polygon, p)) % 2 === 1)).toEqual([true, false, true, true, false, false]);
  });

  it('agrees with the kernel, and off the boundary with the winding number, on every polygon input', async () => {
    let off = 0;
    for (const { polygon, points } of inputs()) {
      const { output, check } = await runFile(ID, { polygon, points });
      expect(check).toBe(true);
      const k = kernelRun(polygon, points);
      expect(output.inside).toEqual(k.inside);
      expect(output.edges_examined).toBe(k.edge);
      expect(output.orientation_tests).toBe(k.orient);
      const inside = output.inside as boolean[];
      points.forEach((p, i) => {
        if (onBoundary(polygon, p)) return;
        off++;
        expect(Math.abs(winding(polygon, p)) % 2 === 1, `point ${p}`).toBe(inside[i]);
      });
    }
    expect(off).toBeGreaterThan(500);
  });

  it('its check refuses a flipped answer, a wrong count and a wrong total', async () => {
    const request = { polygon: [[0, 0], [8, 0], [8, 6], [0, 6]], points: [[1, 1], [9, 9]] };
    const { output } = await runFile(ID, request);
    expect(await checkFile(ID, request, output)).toBe(true);
    const flip = { ...output, inside: [false, false], crossings: [0, 0], count_inside: 0 };
    expect(await checkFile(ID, request, flip)).toBe(false);
    expect(await checkFile(ID, request, { ...output, crossings: [2, 0] })).toBe(false);
    expect(await checkFile(ID, request, { ...output, count_inside: 2 })).toBe(false);
    expect(await checkFile(ID, request, { ...output, edges_examined: 4 })).toBe(false);
  });

  it('refuses a request it cannot answer exactly', async () => {
    await expect(runFile(ID, { polygon: [[0, 0], [1, 0]], points: [[0, 0]] })).rejects.toThrow(/at least 3/);
    await expect(runFile(ID, { polygon: [[0, 0], [1, 0], [0, 1]], points: [] })).rejects.toThrow(/at least 1/);
    await expect(runFile(ID, { polygon: [[0, 0], [1, 0], [0, 1]], points: [[0]] })).rejects.toThrow(/\[x, y\]/);
    await expect(runFile(ID, { polygon: [[0, 0], [1, 0], [0, 1]], points: [[0.5, 0]] })).rejects.toThrow(/integer/);
  });
});
