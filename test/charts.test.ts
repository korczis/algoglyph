// What the chart layer asks ECharts to draw (src/core/charts.ts): the first of a reader's runs is one
// point, and a line through one point has no length, so the chart of a first run looked empty; and lines
// that end together (every count of a sort at its start) printed their names on one another.
import * as echarts from 'echarts/core';
import { SVGRenderer } from 'echarts/renderers';
import { describe, expect, it } from 'vitest';
import { chartOption, drawChart, resizeChart } from '../src/core/charts';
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

echarts.use([SVGRenderer]);

describe('the names at the ends of the lines', () => {
  const NAMES = ['Comparisons', 'Array writes', 'Auxiliary writes', 'Moves'];
  const chartOf = (ends: number[]): Chart => ({ title: 't', x: { label: 'x' }, y: { label: 'y' }, series: ends.map((y, i) => ({ name: NAMES[i], points: [[0, 0], [35, y]] })) });
  /** One chart drawn with each set of ends in turn, then made larger: the heights of its names, the legend's row left out. */
  const heights = (width: number, ...draws: number[][]) => {
    const chart = echarts.init(null, null, { renderer: 'svg', ssr: true, width, height: 260 });
    const read = (ends: number[]) => {
      const texts = [...chart.renderToSVGString().matchAll(/<text[^>]*translate\(([\d.]+) ([\d.]+)\)[^>]*>([^<]*)</g)];
      return ends.flatMap((_, i) => texts.filter((t) => t[3] === NAMES[i] && Number(t[2]) > 30).map((t) => Math.round(Number(t[2]))));
    };
    const seen = draws.map((ends) => { drawChart(chart, chartOf(ends), 'light'); return read(ends); });
    resizeChart(chart, { width: width + 200, height: 320 });
    seen.push(read(draws.at(-1)!));
    chart.dispose();
    return seen;
  };
  const BOTTOM = 216; // 260 less the room of the x axis

  it.each([['a phone', 310], ['a side column', 250], ['a wide panel', 900]])('stand one above the other while every line is at 0, on %s', (_, width) => {
    const stack = [BOTTOM - 42, BOTTOM - 28, BOTTOM - 14, BOTTOM];
    expect(heights(width, [0, 0, 0, 0], [0, 0, 0, 0])).toEqual([stack, stack, stack.map((y) => y + 60)]);
  });

  it('return to their lines once these part: a picture before leaves no trace', () => {
    const [alone] = heights(310, [90, 60, 30, 0]);
    expect(alone).toEqual([58, 110, 163, BOTTOM]);
    expect(heights(310, [0, 0, 0, 0], [90, 60, 30, 0], [0, 0, 0, 0], [90, 60, 30, 0]).filter((_, i) => i % 2)).toEqual([alone, alone]);
  });

  it('keep the order of their lines when these end close together', () => {
    const [at] = heights(310, [100, 99, 98, 0]);
    expect(at).toEqual([40, 54, 68, BOTTOM]);
  });
});

describe('the words of a chart', () => {
  const LONG: Chart = { title: 't', x: { label: 'čas od začátku záznamu v sekundách, jak jej udává kamera' }, y: { label: 'úhel v lokti ve stupních, 180 je natažená paže' },
    series: [{ name: 'naměřeno, po 60 snímcích', points: [[0, 0], [35, 90]] }, { name: 'vyhlazeno filtrem jednoho eura', points: [[0, 0], [35, 60]] }] };
  /** Each text of a drawn chart with its box: SVG places it by its anchor and, for an axis's side, turned. */
  const boxes = (svg: string) => [...svg.matchAll(/<text([^>]*)>([^<]*)</g)].map(([, a, text]) => {
    const w = echarts.format.getTextRect(text).width;
    const from = /text-anchor="middle"/.test(a) ? -w / 2 : /text-anchor="end"/.test(a) ? -w : 0;
    const m = /matrix\(([^)]*)\)/.exec(a)?.[1].split(/[ ,]+/).map(Number);
    const [x, y] = /translate\(([-\d.]+) ([-\d.]+)\)/.exec(a)?.slice(1).map(Number) ?? [m?.[4] ?? 0, m?.[5] ?? 0];
    const turned = !!m && Math.abs(m[1]) > 0.5;
    return turned ? { text, left: x, right: x, top: y - w / 2, bottom: y + w / 2 } : { text, left: x + from, right: x + from + w, top: y, bottom: y };
  });
  const draw = (c: Chart, width: number, height = 260) => {
    const chart = echarts.init(null, null, { renderer: 'svg', ssr: true, width, height });
    drawChart(chart, c, 'light');
    return { chart, texts: () => boxes(chart.renderToSVGString()) };
  };
  const past = (texts: ReturnType<typeof boxes>, width: number, height = 260) => texts.filter((t) => t.left < 0 || t.right > width || t.top < 0 || t.bottom > height).map((t) => t.text);

  it.each([[1, 250], [2, 250], [1, 310], [2, 310], [2, 900]])('of %i lines stay inside its edges at %i px', (n, width) => {
    const { chart, texts } = draw({ ...LONG, series: LONG.series.slice(0, n) }, width);
    expect(past(texts(), width)).toEqual([]);
    const said = texts().map((t) => t.text).join(' ');
    for (const s of LONG.series.slice(0, n)) for (const word of s.name.split(' ')) expect(said).toContain(word);
    for (const word of `${LONG.x.label} ${LONG.y.label}`.split(' ')) expect(said).toContain(word);
    chart.dispose();
  });

  it('move from the lines to the legend and back as the chart changes its width', () => {
    const { chart } = draw(LONG, 900);
    const ends = () => (chart.getOption().series as { endLabel?: { show?: boolean } }[]).filter((s) => s.endLabel?.show).length;
    expect(ends()).toBe(2);
    resizeChart(chart, { width: 250, height: 260 });
    expect(ends()).toBe(0);
    resizeChart(chart, { width: 900, height: 260 });
    expect(ends()).toBe(2);
    chart.dispose();
    // a size that comes after the chart was given up changes nothing
    expect(() => resizeChart(chart, { width: 250, height: 260 })).not.toThrow();
  });
});
