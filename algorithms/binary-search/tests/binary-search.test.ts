// Binary search's package against a linear scan, with at most ⌊lg n⌋ + 1 probes.
import { describe, expect, it } from 'vitest';
import { ascending, ints, run } from '../../../test/support/package';

describe('binary-search (algorithm.rhai)', () => {
  it('finds a key exactly when a scan does, within ⌊lg n⌋ + 1 probes', async () => {
    const keys = [...new Set(ascending(ints(300, 2000, 4)))];
    for (const key of [keys[0], keys[keys.length - 1], keys[57], -1, 2001, 1000]) {
      const r = await run('binary-search', { key, keys });
      expect(r.found).toBe(keys.includes(key));
      if (r.found) expect(keys[r.index as number]).toBe(key);
      expect(r.probes as number).toBeLessThanOrEqual(Math.floor(Math.log2(keys.length)) + 1);
    }
  });
});
