import { describe, expect, it } from 'vitest';
import { input, trace } from '../../../src/engines/array/trace';
import { ORACLES } from '../../../src/contract/registry.mjs';
import { checkSelection } from '../../../test/support/selection';
import { kernel } from '../plate/array';

describe('partial-quicksort', () => {
  checkSelection('partial-quicksort', kernel, true);

  it('refuses missing keys and a truncated prefix even when the reported value is correct', () => {
    const oracle = ORACLES['selection-reference'];
    const input = { keys: [3, 1, 2], k: 1 };
    const c = { input, expect: { value: 2, prefix: [1, 2] } };
    const answer = { value: 2, keys: [1, 2, 3] };
    expect(oracle.matchesCase(c, answer)).toBeNull();
    expect(oracle.matchesCase(c, { value: 2 })).toBe('Wrong prefix');
    expect(oracle.matchesCase(c, null)).toBe('Wrong key');
    expect(oracle.matchesCase(oracle.contradict(c), answer)).toBe('Wrong prefix');
    expect(oracle.matchesCase(c, { ...answer, keys: [3, 2, 1] })).toBe('Wrong prefix');
  });

  it('prunes suffixes and orders the entire array at the last rank', () => {
    const keys = input('random', 64, 18);
    const short = trace(kernel, keys, 2);
    const full = trace(kernel, keys, 63);
    expect(short.counts.compares).toBeLessThan(full.counts.compares);
    expect(short.output).not.toEqual(full.output);
    expect(full.output).toEqual(input('sorted', 64, 1));
  });
});
