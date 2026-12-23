// The Rhai package of gift-wrapping (algorithm.rhai, IR-geometry-01) against the plate's kernel
// and an oracle: Andrew's monotone chain (test/support/hull-oracle.ts), a hull algorithm of
// another kind. The reference hull is read off the drawing. On every point input of the plate the
// kernel, traced through the geometry engine on the same points, must give the same corners in
// the same order and make as many orientation tests.
import { describe, expect, it } from 'vitest';
import { fromPoints } from '../../../src/engines/geometry/input';
import { record, type Pt } from '../../../src/engines/geometry/trace';
import { kernel } from '../../../src/kernels/geometry/gift-wrapping';
import { checkFile, runFile } from '../../../test/support/package';
import { HULL_REFERENCE, HULL_REFERENCE_CORNERS, hullInputs, monotoneChain, type P } from '../../../test/support/hull-oracle';

const ID = 'gift-wrapping';

function kernelRun(points: P[]) {
  const t = record(kernel, fromPoints(points.map(([x, y]) => ({ x, y }))), {}, 1, false);
  return { hull: (t.outcome.result as Pt[]).map((p): P => [p.x, p.y]), orient: t.counts.orient };
}

describe('gift-wrapping (algorithm.rhai)', () => {
  it('wraps the reference points in the hand-derived corners, with h(n − 2) tests', async () => {
    const { output, check } = await runFile(ID, { points: HULL_REFERENCE });
    expect(check).toBe(true);
    expect(output.hull).toEqual(HULL_REFERENCE_CORNERS);
    expect(output.indices).toEqual([1, 3, 4, 6, 8]);
    expect(output.orientation_tests).toBe(5 * (13 - 2));
    expect(kernelRun(HULL_REFERENCE)).toEqual({ hull: output.hull, orient: output.orientation_tests });
  });

  it('agrees with the kernel and the monotone chain on every point input of the plate', async () => {
    for (const points of hullInputs()) {
      const { output, check } = await runFile(ID, { points });
      expect(check).toBe(true);
      const k = kernelRun(points);
      expect(output.hull).toEqual(k.hull);
      expect(output.orientation_tests).toBe(k.orient);
      expect(output.hull).toEqual(monotoneChain(points));
    }
  });

  it('takes the two ends of a line of points, and nothing between', async () => {
    const points: P[] = [[2, 2], [0, 0], [3, 3], [1, 1]];
    const { output, check } = await runFile(ID, { points });
    expect(check).toBe(true);
    expect(output.hull).toEqual([[0, 0], [3, 3]]);
    expect(output.hull).toEqual(monotoneChain(points));
  });

  it('its check refuses a lost corner, a middle point, a clockwise turn and a wrong count', async () => {
    const request = { points: HULL_REFERENCE };
    const { output } = await runFile(ID, request);
    expect(await checkFile(ID, request, output)).toBe(true);
    const lie = (indices: number[], extra: Record<string, unknown> = {}) => ({
      ...output, indices, hull: indices.map((i) => HULL_REFERENCE[i]), vertices: indices.length,
      orientation_tests: indices.length * 11, ...extra,
    });
    expect(await checkFile(ID, request, lie([1, 3, 6, 8]))).toBe(false); // (10, 4) left out
    expect(await checkFile(ID, request, lie([1, 2, 3, 4, 6, 8]))).toBe(false); // (4, 0) is no corner
    expect(await checkFile(ID, request, lie([1, 8, 6, 4, 3]))).toBe(false); // clockwise
    expect(await checkFile(ID, request, { ...output, orientation_tests: 54 })).toBe(false);
    const line: P[] = [[0, 0], [1, 1], [3, 3]];
    expect(await checkFile(ID, { points: line }, { indices: [0, 1], hull: [[0, 0], [1, 1]], vertices: 2, orientation_tests: 2 })).toBe(false);
  });

  it('refuses a request it cannot answer exactly', async () => {
    await expect(runFile(ID, { points: [[0, 0], [1, 1]] })).rejects.toThrow(/three points/);
    await expect(runFile(ID, { points: [[0, 0], [1, 1], [0, 0]] })).rejects.toThrow(/distinct/);
    await expect(runFile(ID, { points: [[0, 0], [1, 1], [2]] })).rejects.toThrow(/\[x, y\]/);
    await expect(runFile(ID, { points: [[0, 0], [1, 1], [2, 0.5]] })).rejects.toThrow(/integer/);
  });
});
