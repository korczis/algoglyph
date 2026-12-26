// What the chart layer asks ECharts to draw (src/core/charts.ts): the first of a reader's runs is one
// point, and a line through one point has no length, so the chart of a first run looked empty.
import { describe, expect, it } from 'vitest';
import { chartOption } from '../src/core/charts';
import type { Chart } from '../src/core/plate';

const option = (points: [number, number][], more: Partial<Chart['series'][number]> = {}, log = false) => chartOption({
  title: 't', x: { label: 'x', log }, y: { label: 'y' }, series: [{ name: 's', points, ...more }],
}, 'dark').series[0];

describe('a series of a chart', () => {
  it('shows its point when it has one, and a line alone when it has more', () => {
    expect(option([[1, 2]])).toMatchObject({ type: 'line', showSymbol: true, symbol: 'circle', data: [[1, 2]] });
    expect(option([[1, 2], [3, 4]]).showSymbol).toBe(false);
    expect(option([]).showSymbol).toBe(false);
  });

  it('counts the points that can be drawn, not those given', () => {
    expect(option([[1, 2], [3, NaN]]).showSymbol).toBe(true);
    expect(option([[1, 2], [0, 4]], {}, true)).toMatchObject({ showSymbol: true, data: [[1, 2]] });
  });

  it('leaves a scatter as it is', () => {
    expect(option([[1, 2]], { kind: 'scatter', size: 9 })).toMatchObject({ type: 'scatter', showSymbol: false, symbolSize: 9 });
  });
});
