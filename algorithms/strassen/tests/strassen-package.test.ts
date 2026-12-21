// Strassen's package against the plate's kernel and the triple loop: the same product and
// counts on the reference request and on the plate's own matrices.
import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../../../src/core/random';
import { Meter } from '../../../src/engines/numeric/trace';
import { strassen } from '../../../src/kernels/numeric/strassen';
import { checks, example, runChecked } from '../../../test/support/package';

type Mat = number[][];

/** The triple loop, written here. */
const tripleLoop = (A: Mat, B: Mat): Mat =>
  A.map((row) => B[0].map((_, j) => row.reduce((s, v, k) => s + v * B[k][j], 0)));

/** The plate's two n × n operands at a seed, entries in [−9, 9], drawn as its kernel draws them. */
function plateOperands(n: number, seed: number): { a: Mat; b: Mat } {
  const rnd = mulberry32(seed);
  const rand = () => Array.from({ length: n }, () => Array.from({ length: n }, () => Math.floor(rnd() * 19) - 9));
  const a = rand();
  return { a, b: rand() };
}

describe('strassen (algorithm.rhai)', () => {
  it('the reference request is the plate\'s 4 × 4 operands, multiplied as the triple loop does', async () => {
    const req = (await example('strassen')) as { a: Mat; b: Mat };
    expect(req).toEqual(plateOperands(4, 4242));
    const out = await runChecked('strassen', req);
    expect(out.c).toEqual(tripleLoop(req.a, req.b));
    // 7² multiplications and 6(7² − 4²) additions, by hand
    expect([out.multiplications, out.additions, out.triple_loop]).toEqual([49, 198, 64]);
    const m = new Meter();
    expect(out.c).toEqual(strassen(req.a, req.b, m));
    expect([out.multiplications, out.additions]).toEqual([m.get('mul'), m.get('add')]);
  });

  it('agrees with the kernel on the plate\'s matrices at every size, with the claimed counts', async () => {
    const claimed: Record<number, [number, number]> = { 16: [2401, 12870], 32: [16807, 94698] };
    for (const n of [1, 2, 8, 16, 32]) {
      const { a, b } = plateOperands(n, 4242);
      const out = await runChecked('strassen', { a, b });
      const m = new Meter();
      expect(out.c, `n ${n}`).toEqual(strassen(a, b, m));
      expect(out.c).toEqual(tripleLoop(a, b));
      expect([out.multiplications, out.additions]).toEqual([m.get('mul'), m.get('add')]);
      if (claimed[n]) expect([out.multiplications, out.additions]).toEqual(claimed[n]);
    }
  });

  it('refuses a size that is not a power of two and mismatched operands', async () => {
    const three = [[1, 2, 3], [4, 5, 6], [7, 8, 9]];
    await expect(runChecked('strassen', { a: three, b: three })).rejects.toThrow();
    await expect(runChecked('strassen', { a: [[1, 2], [3, 4]], b: [[1]] })).rejects.toThrow();
    await expect(runChecked('strassen', { a: [[1, 2], [3]], b: [[1, 2], [3, 4]] })).rejects.toThrow();
  });

  it('its check refuses a planted lie', async () => {
    const req = await example('strassen');
    const out = await runChecked('strassen', req);
    expect(await checks('strassen', req, out)).toBe(true);
    const c = (out.c as Mat).map((r) => [...r]);
    c[2][1] -= 1;
    expect(await checks('strassen', req, { ...out, c })).toBe(false);
    expect(await checks('strassen', req, { ...out, multiplications: 64 })).toBe(false);
  });
});
