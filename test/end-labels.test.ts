// Names at the ends of a chart's lines (src/core/end-labels.ts): apart where they would meet, else left alone.
import { describe, expect, it } from 'vitest';
import { spread } from '../src/core/end-labels';

const at = (x: number, y: number, width = 60) => ({ x, y, width });

describe('spread', () => {
  it('moves nothing that is clear', () => {
    expect(spread([], 14, 0, 100)).toEqual([]);
    expect(spread([at(0, 20), at(0, 50)], 14, 0, 100)).toEqual([0, 0]);
  });

  it('leaves names at one height that stand at different ends', () => {
    expect(spread([at(0, 50), at(60, 50)], 14, 0, 100)).toEqual([0, 0]);
  });

  it('stacks names of one end, upwards from the bottom and downwards from the top', () => {
    expect(spread([at(0, 100), at(0, 100), at(0, 100)], 14, 0, 100)).toEqual([-28, -14, 0]);
    expect(spread([at(0, 0), at(0, 0), at(0, 0)], 14, 0, 100).map((d) => d + 0)).toEqual([0, 14, 28]);
  });

  it('keeps the order of the heights, whatever the order of the names', () => {
    const labels = [at(0, 52), at(0, 50), at(0, 51)];
    const y = spread(labels, 14, 0, 100).map((d, i) => labels[i].y + d);
    expect(y).toEqual([78, 50, 64]);
  });
});
