import { describe, expect, it } from 'vitest';
import { input, trace } from '../../../src/engines/array/trace';
import { checkSelection } from '../../../test/support/selection';
import { kernel } from '../plate/array';

describe('floyd-rivest-selection', () => {
  checkSelection('floyd-rivest-selection', kernel);

  it('samples above the cutoff and visits the target in that window', () => {
    expect(trace(kernel, input('sorted', 16, 1), 7).labels).toEqual(['Direct pivot']);
    const t = trace(kernel, input('sorted', 32, 1), 15);
    expect(t.labels).toEqual(['Sample', 'Direct pivot', 'Sample pivot']);
    expect(t.marks.rounds).toBe(2);
  });
});
