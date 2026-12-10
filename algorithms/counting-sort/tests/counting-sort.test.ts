// Counting sort's package: its counts are the keys' occurrences, and it compares no keys.
import { describe, expect, it } from 'vitest';
import { ascending, ints, run } from '../../../test/support/package';

describe('counting-sort (algorithm.rhai)', () => {
  it('sorts by counting, with the occurrences of every key and no comparison', async () => {
    const keys = ints(200, 12, 9);
    const r = await run('counting-sort', { keys, range: 12 });
    expect(r.sorted).toEqual(ascending(keys));
    expect(r.counts).toEqual(Array.from({ length: 12 }, (_, v) => keys.filter((k) => k === v).length));
    expect(r.comparisons).toBe(0);
  });

  it('refuses a key outside its range', async () => {
    await expect(run('counting-sort', { keys: [0, 5], range: 3 })).rejects.toThrow();
  });
});
