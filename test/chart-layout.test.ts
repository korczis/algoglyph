import { describe, expect, it } from 'vitest';
import { chartLayout, type ChartLayout, LAYOUTS, nextLayout, storedLayout, WIDE_PX } from '../src/core/layout';

describe('chart layout', () => {
  it('defaults to beside on a wide viewport and below on a narrow one', () => {
    expect(chartLayout(null, WIDE_PX)).toBe('beside');
    expect(chartLayout(null, WIDE_PX - 1)).toBe('below');
    expect(chartLayout(null, 390)).toBe('below');
  });

  it('keeps a stored choice at every width and ignores a value that is no layout', () => {
    for (const l of LAYOUTS) {
      expect(chartLayout(l, 390)).toBe(l);
      expect(chartLayout(l, 1440)).toBe(l);
    }
    expect(chartLayout('sideways', 1440)).toBe('beside');
    expect(chartLayout('', 390)).toBe('below');
  });

  it('cycles through every layout and back', () => {
    const seen: ChartLayout[] = [LAYOUTS[0]];
    for (let i = 1; i <= LAYOUTS.length; i++) seen.push(nextLayout(seen[i - 1]));
    expect(seen).toEqual([...LAYOUTS, LAYOUTS[0]]);
  });

  it('reads storage defensively', () => {
    expect(storedLayout(() => 'over')).toBe('over');
    expect(storedLayout(() => 'nonsense')).toBeNull();
    expect(storedLayout(() => null)).toBeNull();
    expect(storedLayout(() => { throw new Error('blocked'); })).toBeNull();
  });
});
