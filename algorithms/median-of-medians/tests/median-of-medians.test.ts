import { describe, expect, it } from 'vitest';
import { input, trace } from '../../../src/engines/array/trace';
import { checkSelection } from '../../../test/support/selection';
import { kernel } from '../plate/array';

describe('median-of-medians', () => {
  checkSelection('median-of-medians', kernel);

  it('uses the supplied key order in the recursive median selection', () => {
    const keys = input('random', 93, 1);
    const t = trace(kernel, keys, 12, undefined, (x, y) => x > y);
    expect(t.output[12]).toBe(81);
    expect(t.labels).toContain('Collect medians');
  });
});
