// The Rhai package of ccw-intersection (algorithm.rhai, IR-geometry-01) against the plate's
// kernel and an oracle of this file. The reference pairs are derived by hand from the drawing of
// the six segments; on every other input the expected pairs come from `meetsOracle` below, which
// finds the meeting point by solving the two lines (BigInt Cramer's rule) instead of reading four
// orientation signs, and the kernel, traced through the geometry engine on the same segments, must
// report the same pairs and the same orientation count.
import { describe, expect, it } from 'vitest';
import { fromPoints, makeInput } from '../../../src/engines/geometry/input';
import { record, type Seg } from '../../../src/engines/geometry/trace';
import { kernel } from '../../../src/kernels/geometry/ccw-intersection';
import { checkFile, runFile } from '../../../test/support/package';

const ID = 'ccw-intersection';
type Quad = [number, number, number, number];

/** Whether two segments share a point: solve a + t·r = c + u·s exactly, or project when parallel. */
function meetsOracle([ax, ay, bx, by]: Quad, [cx, cy, dx, dy]: Quad): boolean {
  const [rx, ry, sx, sy] = [bx - ax, by - ay, dx - cx, dy - cy].map(BigInt);
  const [qx, qy] = [cx - ax, cy - ay].map(BigInt);
  const den = rx * sy - ry * sx;
  const inUnit = (num: bigint, d: bigint) => (d > 0n ? num >= 0n && num <= d : num <= 0n && num >= d);
  if (den !== 0n) return inUnit(qx * sy - qy * sx, den) && inUnit(qx * ry - qy * rx, den);
  if (qx * ry - qy * rx !== 0n) return false; // parallel, on different lines
  const rr = rx * rx + ry * ry;
  const t0 = qx * rx + qy * ry;
  const t1 = BigInt(dx - ax) * rx + BigInt(dy - ay) * ry;
  return (t0 > t1 ? t0 : t1) >= 0n && (t0 < t1 ? t0 : t1) <= rr;
}

const oraclePairs = (segs: Quad[]) => segs.flatMap((s, i) =>
  segs.slice(i + 1).flatMap((t, k) => (meetsOracle(s, t) ? [[i, i + 1 + k]] : [])));

function kernelRun(segs: Quad[]) {
  const segments: Seg[] = segs.map(([ax, ay, bx, by]) => ({ a: { x: ax, y: ay }, b: { x: bx, y: by } }));
  const t = record(kernel, { ...fromPoints([]), kind: 'segments', segments }, {}, 1, false);
  return { pairs: t.outcome.result as [number, number][], orient: t.counts.orient };
}

/** The engine's segment inputs, rounded to the integer grid the package takes. */
function* inputs(): Generator<Quad[]> {
  for (const shape of ['random', 'short', 'lattice-segments']) {
    for (const n of [2, 9, 40]) {
      for (const seed of [4242, 7]) {
        const segs = makeInput('segments', shape, n, seed).segments
          .map((s) => [s.a.x, s.a.y, s.b.x, s.b.y].map(Math.round) as Quad)
          .filter(([ax, ay, bx, by]) => ax !== bx || ay !== by);
        if (segs.length >= 2) yield segs;
      }
    }
  }
}

describe('ccw-intersection (algorithm.rhai)', () => {
  it('finds the hand-derived pairs on its reference request', async () => {
    // 0 and 1 cross at (2, 2); 2 starts at 0's end (4, 4); 3 lies along 0 and through 1's middle;
    // 4 is on 0's line beyond its end; the vertical 5 crosses 0 at (1, 1) and 1 at (1, 3).
    const segments: Quad[] = [[0, 0, 4, 4], [0, 4, 4, 0], [4, 4, 6, 2], [2, 2, 3, 3], [5, 5, 7, 7], [1, -1, 1, 5]];
    const { output, check } = await runFile(ID, { segments });
    expect(check).toBe(true);
    expect(output.pairs).toEqual([[0, 1], [0, 2], [0, 3], [0, 5], [1, 3], [1, 5]]);
    expect(output).toMatchObject({ count: 6, pairs_tested: 15, orientation_tests: 60 });
    expect(kernelRun(segments).pairs).toEqual(output.pairs);
  });

  it('agrees with the kernel and the oracle on every segment input of the plate', async () => {
    for (const segments of inputs()) {
      const { output, check } = await runFile(ID, { segments });
      expect(check).toBe(true);
      const k = kernelRun(segments);
      expect(output.pairs).toEqual(k.pairs);
      expect(output.pairs).toEqual(oraclePairs(segments));
      expect(output.orientation_tests).toBe(k.orient);
    }
  });

  it('its check refuses a missing pair, an invented pair and a wrong count', async () => {
    const segments: Quad[] = [[0, 0, 4, 4], [0, 4, 4, 0], [4, 4, 6, 2], [5, 5, 7, 7]];
    const { output } = await runFile(ID, { segments });
    expect(await checkFile(ID, { segments }, output)).toBe(true);
    const pairs = output.pairs as number[][];
    expect(await checkFile(ID, { segments }, { ...output, pairs: pairs.slice(1), count: pairs.length - 1 })).toBe(false);
    expect(await checkFile(ID, { segments }, { ...output, pairs: [...pairs, [2, 3]], count: pairs.length + 1 })).toBe(false);
    expect(await checkFile(ID, { segments }, { ...output, orientation_tests: 1 })).toBe(false);
  });

  it('refuses a request it cannot answer exactly', async () => {
    await expect(runFile(ID, { segments: [[0, 0, 1, 1]] })).rejects.toThrow(/two segments/);
    await expect(runFile(ID, { segments: [[0, 0, 1, 1], [0, 0, 1]] })).rejects.toThrow(/x1, y1, x2, y2/);
    await expect(runFile(ID, { segments: [[0, 0, 1, 1], [0, 0, 1.5, 2]] })).rejects.toThrow(/integer/);
    await expect(runFile(ID, { segments: [[0, 0, 1, 1], [3, 3, 3, 3]] })).rejects.toThrow(/distinct endpoints/);
  });
});
