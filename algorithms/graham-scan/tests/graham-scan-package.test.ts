// The Rhai package of graham-scan (algorithm.rhai, IR-geometry-01) against the plate's kernel and
// an oracle: Andrew's monotone chain (test/support/hull-oracle.ts), which sorts by x, not by
// angle. The reference hull is read off the drawing. On every point input of the plate the kernel,
// traced through the geometry engine on the same points, must give the same corners in the same
// order, and its stack (driven here apart from the sort) as many pops and orientation tests.
import { describe, expect, it } from 'vitest';
import { fromPoints } from '../../../src/engines/geometry/input';
import { record, type Geo, type Pt } from '../../../src/engines/geometry/trace';
import { anchorIndex, angularOrder, grahamStack } from '../../../src/kernels/geometry/_hull';
import { kernel } from '../../../src/kernels/geometry/graham-scan';
import { checkFile, runFile } from '../../../test/support/package';
import { HULL_REFERENCE, HULL_REFERENCE_CORNERS, hullInputs, monotoneChain, type P } from '../../../test/support/hull-oracle';

const ID = 'graham-scan';

/** The kernel's hull, and its stack's pops and orientation tests counted apart from the sort. */
function kernelRun(points: P[]) {
  const pts: Pt[] = points.map(([x, y]) => ({ x, y }));
  const t = record(kernel, fromPoints(pts), {}, 1, false);
  let orients = 0;
  let pops = 0;
  const g = {
    orient(a: Pt, b: Pt, c: Pt) { orients++; return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x); },
    dist2: (a: Pt, b: Pt) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2,
    frame(_make: () => unknown, note = '') { if (note.startsWith('pop')) pops++; },
  } as unknown as Geo;
  const o = pts[anchorIndex(pts)];
  const order = angularOrder(g, o, pts);
  orients = 0;
  const stack = grahamStack(g, o, order);
  while (!stack.next().done);
  return { hull: (t.outcome.result as Pt[]).map((p): P => [p.x, p.y]), pops, orients };
}

describe('graham-scan (algorithm.rhai)', () => {
  it('scans the reference points to the hand-derived corners, popping n − h', async () => {
    const { output, check } = await runFile(ID, { points: HULL_REFERENCE });
    expect(check).toBe(true);
    expect(output.hull).toEqual(HULL_REFERENCE_CORNERS);
    expect(output.indices).toEqual([1, 3, 4, 6, 8]);
    expect(output.pops).toBe(13 - 5);
    const k = kernelRun(HULL_REFERENCE);
    expect(k).toEqual({ hull: output.hull, pops: output.pops, orients: output.scan_tests });
  });

  it('agrees with the kernel and the monotone chain on every point input of the plate', async () => {
    for (const points of hullInputs()) {
      const { output, check } = await runFile(ID, { points });
      expect(check).toBe(true);
      const k = kernelRun(points);
      expect(output.hull).toEqual(k.hull);
      expect(output.pops).toBe(k.pops);
      expect(output.scan_tests).toBe(k.orients);
      expect(output.hull).toEqual(monotoneChain(points));
      expect(output.scan_tests as number).toBeLessThanOrEqual(2 * (points.length - 2));
    }
  });

  it('keeps the two ends of a line of points, and nothing between', async () => {
    const points: P[] = [[2, 2], [0, 0], [3, 3], [1, 1]];
    const { output, check } = await runFile(ID, { points });
    expect(check).toBe(true);
    expect(output.hull).toEqual([[0, 0], [3, 3]]);
    expect(output.hull).toEqual(monotoneChain(points));
  });

  it('its check refuses a lost corner, a middle point, a clockwise turn and wrong counts', async () => {
    const request = { points: HULL_REFERENCE };
    const { output } = await runFile(ID, request);
    expect(await checkFile(ID, request, output)).toBe(true);
    const lie = (indices: number[]) => ({
      ...output, indices, hull: indices.map((i) => HULL_REFERENCE[i]), vertices: indices.length, pops: 13 - indices.length,
    });
    expect(await checkFile(ID, request, lie([1, 3, 6, 8]))).toBe(false);
    expect(await checkFile(ID, request, lie([1, 2, 3, 4, 6, 8]))).toBe(false);
    expect(await checkFile(ID, request, lie([1, 8, 6, 4, 3]))).toBe(false);
    expect(await checkFile(ID, request, { ...output, pops: 7 })).toBe(false);
    expect(await checkFile(ID, request, { ...output, scan_tests: 23 })).toBe(false);
    const line: P[] = [[0, 0], [1, 1], [3, 3]];
    expect(await checkFile(ID, { points: line }, { indices: [0, 1], hull: [[0, 0], [1, 1]], vertices: 2, pops: 1, scan_tests: 1 })).toBe(false);
  });

  it('refuses a request it cannot answer exactly', async () => {
    await expect(runFile(ID, { points: [[0, 0], [1, 1]] })).rejects.toThrow(/three points/);
    await expect(runFile(ID, { points: [[0, 0], [1, 1], [0, 0]] })).rejects.toThrow(/distinct/);
    await expect(runFile(ID, { points: [[0, 0], [1, 1], [2]] })).rejects.toThrow(/\[x, y\]/);
    await expect(runFile(ID, { points: [[0, 0], [1, 1], [2, 0.5]] })).rejects.toThrow(/integer/);
  });
});
