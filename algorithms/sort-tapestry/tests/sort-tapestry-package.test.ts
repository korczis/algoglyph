// The Sort Tapestry's package, run from its file, held row by row to the generators the plate draws:
// the same comparisons, writes and keys for each of the ten methods, on the reference request, on short
// rows and on every input shape of the array plates; then the key it refuses.
import { describe, expect, it } from 'vitest';
import { input, SHAPES } from '../../../src/engines/array/trace';
import { example, runFile } from '../../../test/support/package';
import { ALGORITHMS, type Counter } from '../plate/algorithms';

const NAME = 'sort-tapestry';

/** What the plate's generators do to one row. */
const rows = (keys: number[]) => Object.entries(ALGORITHMS).map(([algorithm, algo]) => {
  const a = keys.slice();
  const c: Counter = { cmp: 0, wr: 0 };
  for (const _ of algo.run(a, c)) { /* drain */ }
  return { algorithm, comparisons: c.cmp, writes: c.wr, sorted: a };
});

describe('sort-tapestry (algorithm.rhai)', () => {
  it('agrees with the plate\'s generator of every method, row by row', async () => {
    const { keys: reference } = (await example(NAME)) as { keys: number[] };
    const shaped = SHAPES.flatMap((shape) => [9, 40].map((n) => input(shape, n, 31 * n + 5)));
    for (const keys of [reference, [], [7], ...shaped]) {
      const { output, check } = await runFile(NAME, { keys });
      expect(check, `its own check on ${keys.length} keys`).toBe(true);
      expect(output).toEqual({ n: keys.length, algorithms: rows(keys) });
    }
  });

  it('refuses a negative key, which its radix sort cannot place', async () => {
    await expect(runFile(NAME, { keys: [3, -1, 2] })).rejects.toThrow(/negative/);
  });
});
