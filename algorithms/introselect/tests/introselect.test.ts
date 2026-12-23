import { describe, expect, it } from 'vitest';
import { input, trace } from '../../../src/engines/array/trace';
import { checkSelection } from '../../../test/support/selection';
import { kernel } from '../plate/array';

describe('introselect', () => {
  checkSelection('introselect', kernel);

  it('switches before overspending and avoids a fallback on an immediate hit', () => {
    const keys = input('sorted', 32, 1);
    expect(trace(kernel, keys, 31).labels).toEqual(['Quickselect']);
    expect(trace(kernel, keys, 15).labels).toContain('Median of medians');
  });
});
