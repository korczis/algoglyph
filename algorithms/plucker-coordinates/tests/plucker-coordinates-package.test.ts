// The Rhai package of plucker-coordinates against the plate's kernel on the plate's own lines, both
// held to a determinant of this file (expanded over permutations in BigInt, no elimination and no
// moments), and what a side product must keep when the same lines are given otherwise.
import { describe, expect, it } from 'vitest';
import { rng } from '../../../scripts/lib/mcp-certificates-core.mjs';
import { alongOnGrid, cross, dot, GRID, project, screen, type V3 } from '../../../src/core/space3';
import { CUBE, makeInput } from '../../../src/engines/geometry/input';
import { record } from '../../../src/engines/geometry/trace';
import { kernel, type LinePair } from '../../../src/kernels/geometry/plucker-coordinates';
import { checkFile, runFile } from '../../../test/support/package';

const ID = 'plucker-coordinates';

/** The determinant of the rows [1, x, y, z] over the 24 permutations. */
function volume(l: readonly number[], m: readonly number[]): bigint {
  const rows = [l.slice(0, 3), l.slice(3), m.slice(0, 3), m.slice(3)].map((p) => [1n, ...p.map(BigInt)]);
  let sum = 0n;
  const go = (row: number, used: number[], sign: bigint, product: bigint) => {
    if (row === 4) { sum += sign * product; return; }
    for (let c = 0; c < 4; c++) {
      if (used.includes(c)) continue;
      const passed = used.filter((u) => u > c).length;
      go(row + 1, [...used, c], passed % 2 ? -sign : sign, product * rows[row][c]);
    }
  };
  go(0, [], 1n, 1n);
  return sum;
}

const traced = (lines: readonly (readonly number[])[]) =>
  record(kernel, { ...makeInput('lines3', 'skew-lines', 2, 1), lines: lines as never }, {}, 1, false);

describe('plucker-coordinates (algorithm.rhai)', () => {
  it('gives the same pairs and counts as the plate’s kernel on every input of the plate', async () => {
    for (const shape of ['skew-lines', 'lattice-lines']) for (const n of [2, 8, 60]) for (const seed of [4242, 7]) {
      const { lines } = makeInput('lines3', shape, n, seed);
      expect(lines).toHaveLength(n);
      expect(lines.flat().every((v) => Number.isInteger(v) && Math.abs(v) <= CUBE)).toBe(true);
      const { output, check } = await runFile(ID, { lines });
      expect(check).toBe(true);
      const t = traced(lines);
      expect(t.outcome.result).toEqual(output.pairs);
      expect(t.counts).toEqual({ side: output.side_products, mul: output.multiplications, passing: output.passing, coplanar: output.coplanar });
      const pairs = output.pairs as LinePair[];
      for (const p of pairs) expect(BigInt(p.side), `${shape} ${n} ${seed}: ${p.i}, ${p.j}`).toBe(volume(lines[p.i], lines[p.j]));
      // the claim of the entry: no two lines in general position share a plane
      if (shape === 'skew-lines') expect(pairs.filter((p) => volume(lines[p.i], lines[p.j]) === 0n)).toEqual([]);
    }
  });

  it('gives the same pairs and counts as the plate’s kernel on lines no input of the plate draws', async () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 40; seed++) {
      // from a cube of 3 steps, where most pairs share a plane, to the bound of the package
      const r = rng(seed), size = [3, 6, 100_001][seed % 3], at = () => Math.floor(r() * size) - Math.floor(size / 2);
      const lines = Array.from({ length: 2 + (seed % 12) }, () => [at(), at(), at(), at(), at(), at()]).filter((l) => [0, 1, 2].some((k) => l[k] !== l[k + 3]));
      if (lines.length < 2) continue;
      const { output } = await runFile(ID, { lines });
      const t = traced(lines);
      expect(t.outcome.result, `seed ${seed}`).toEqual(output.pairs);
      expect(t.counts, `seed ${seed}`).toEqual({ side: output.side_products, mul: output.multiplications, passing: output.passing, coplanar: output.coplanar });
      for (const p of output.pairs as LinePair[]) seen.add(p.relation);
    }
    expect([...seen].sort()).toEqual(['clockwise', 'counterclockwise', 'meet', 'parallel', 'same']);
  });

  it('keeps the side when lines are exchanged or shifted, and turns it when one is reversed or mirrored', async () => {
    const r = rng(11), at = () => Math.floor(r() * 2001) - 1000;
    const lines = Array.from({ length: 12 }, () => [at(), at(), at(), at(), at(), at()]);
    const sides = async (ls: number[][]) => ((await runFile(ID, { lines: ls })).output.pairs as LinePair[]).map((p) => p.side);
    const base = await sides(lines);
    expect(base.every((s) => s !== 0)).toBe(true);
    expect(await sides(lines.map((l) => l.map((v, k) => v + [700, -300, 41][k % 3])))).toEqual(base);
    expect(await sides(lines.map((l) => l.map((v, k) => (k % 3 ? v : -v))))).toEqual(base.map((s) => -s));
    const back = [...lines[0].slice(3), ...lines[0].slice(0, 3)];
    const [first] = await sides([lines[0], lines[1]]);
    expect(await sides([lines[1], lines[0]])).toEqual([first]);
    expect(await sides([back, lines[1]])).toEqual([-first]);
  });

  it('its check refuses a wrong side, a lost pair, a wrong relation, moment and count', async () => {
    const input = { lines: [[0, 0, -5, 0, 0, 5], [2, -3, 0, 2, 3, 1], [3, 1, 0, 3, 1, 7]] };
    const { output } = await runFile(ID, input);
    const pairs = output.pairs as LinePair[], coordinates = output.coordinates as number[][];
    expect(await checkFile(ID, input, output)).toBe(true);
    for (const lie of [
      { pairs: [{ ...pairs[0], side: -pairs[0].side, relation: 'clockwise' }, ...pairs.slice(1)] },
      { pairs: pairs.slice(1) },
      { pairs: pairs.map((p) => (p.relation === 'parallel' ? { ...p, relation: 'meet' } : p)) },
      { coordinates: coordinates.map((c) => c.map((v, k) => (k < 3 ? v : -v))) },
      { coplanar: 0, passing: 3 },
    ]) expect(await checkFile(ID, input, { ...output, ...lie }), JSON.stringify(lie)).toBe(false);
  });

  it('refuses a request it cannot answer exactly', async () => {
    const ok = [0, 0, 0, 1, 0, 0];
    await expect(runFile(ID, { lines: [ok] })).rejects.toThrow(/two lines/);
    await expect(runFile(ID, { lines: [ok, [0, 0, 1]] })).rejects.toThrow(/x1, y1, z1, x2, y2, z2/);
    await expect(runFile(ID, { lines: [ok, 7] })).rejects.toThrow();
    await expect(runFile(ID, { lines: [ok, [0, 1, 0, 1, 1, 1, 9]] })).rejects.toThrow(/x1, y1, z1, x2, y2, z2/);
    await expect(runFile(ID, { lines: [ok, [0, 0, 0.5, 1, 1, 1]] })).rejects.toThrow(/integer/);
    await expect(runFile(ID, { lines: [ok, [0, 0, 50_001, 1, 1, 1]] })).rejects.toThrow(/50 000/);
    await expect(runFile(ID, { lines: [ok, [3, 3, 3, 3, 3, 3]] })).rejects.toThrow(/distinct points/);
  });
});

describe('the drawing of lines in space', () => {
  const axes: V3[] = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, -3], [0, 4, 0.1], [-2, 5, 9], [1, 0.1, 40], [0.1, 1, 40]];

  it('has a right-handed screen square to the direction of view, whatever the direction', () => {
    for (const n of axes) {
      const [e1, e2] = screen(n);
      for (const [a, b, want] of [[e1, e1, 1], [e2, e2, 1], [e1, e2, 0], [e1, n, 0], [e2, n, 0]] as const) expect(dot(a, b)).toBeCloseTo(want, 12);
      expect(dot(cross(e1, e2), n)).toBeCloseTo(Math.sqrt(dot(n, n)), 12);
    }
  });

  it('puts z up and shows the second line on the side the determinant says', () => {
    expect(project([0, 0, 1])[0]).toBeCloseTo(0, 12);
    expect(project([0, 0, 1])[1]).toBeGreaterThan(0.5);
    const { lines } = makeInput('lines3', 'skew-lines', 20, 3);
    for (const l of lines) for (const m of lines) {
      if (l === m) continue;
      const { foot, dir } = alongOnGrid(l, m);
      expect(dir).not.toBeNull();
      expect(foot[0] * dir![0] + foot[1] * dir![1]).toBeCloseTo(0, 6);
      expect(Math.sign(foot[0] * dir![1] - foot[1] * dir![0])).toBe(volume(l, m) > 0n ? 1 : -1);
    }
  });

  it('has no direction for a parallel line, and its distance as the foot', () => {
    const { foot, dir } = alongOnGrid([0, 0, 0, 0, 0, 2], [3, 4, 0, 3, 4, -9]);
    expect(dir).toBeNull();
    expect(Math.hypot(...foot)).toBeCloseTo(5, 12);
  });

  it('tells parallel from nearly parallel as far out as its grid goes, and refuses what lies off it', () => {
    const G = GRID, long = [-G, -G, -G, G, G, G - 1], shifted = [-G, 1 - G, -G, G, G, G - 1];
    expect(alongOnGrid(long, [-G, -G, 1 - G, G, G, G]).dir).toBeNull();
    // their directions' largest cross product is 1
    expect(alongOnGrid(long, [1 - G, -G, -G, G, G - 1, G - 2]).dir).not.toBeNull();
    const { foot, dir } = alongOnGrid(long, shifted);
    expect([...foot, ...dir!].every(Number.isFinite)).toBe(true);
    expect(Math.hypot(...dir!)).toBeCloseTo(1, 12);
    // these two are parallel, but their cross product in doubles is not zero
    const a = [0, 0, 0, 0.1, 0.2, 0.3], b = [1, 0, 0, 1 + 0.1 * 3, 0.2 * 3, 0.3 * 3];
    const off = (l: number[]): V3 => [l[3] - l[0], l[4] - l[1], l[5] - l[2]];
    expect(cross(off(a), off(b))).not.toEqual([0, 0, 0]);
    expect(() => alongOnGrid(a, b)).toThrow(/integer coordinates/);
    expect(() => alongOnGrid([0, 0, 0, 0, 0, G + 1], long)).toThrow(RangeError);
    expect(() => alongOnGrid(long, [0, 0, NaN, 0, 0, 1])).toThrow(RangeError);
  });
});
