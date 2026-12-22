import { describe, expect, it } from 'vitest';
import { input, trace } from '../../../src/engines/array/trace';
import { checkSelection } from '../../../test/support/selection';
import { kernel } from '../plate/array';

describe('partial-quicksort', () => {
  checkSelection('partial-quicksort', kernel, true);

  it('prunes suffixes and orders the entire array at the last rank', () => {
    const keys = input('random', 64, 18);
    const short = trace(kernel, keys, 2);
    const full = trace(kernel, keys, 63);
    expect(short.counts.compares).toBeLessThan(full.counts.compares);
    expect(short.output).not.toEqual(full.output);
    expect(full.output).toEqual(input('sorted', 64, 1));
  });
});
