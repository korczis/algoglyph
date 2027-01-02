// What the chart layer asks ECharts to draw (src/core/charts.ts): the first of a reader's runs is one
// point, and a line through one point has no length, so the chart of a first run looked empty; and lines
// that end together (every count of a sort at its start) printed their names on one another.
import * as echarts from 'echarts/core';
import { SVGRenderer } from 'echarts/renderers';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { axisStep } from '../src/core/axis-step';
import { chartOption, disposeChart, drawChart, resizeChart } from '../src/core/charts';
import type { Chart } from '../src/core/plate';
import { FakeEl, stubPage } from './support/fake-page';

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
  /** One chart drawn with each set of ends in turn, then made larger: the heights of its names, the legend's rows left out. */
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

  it.each([['a side column', 480], ['a tablet', 620], ['a wide panel', 900]])('stand one above the other while every line is at 0, on %s', (_, width) => {
    const stack = [BOTTOM - 42, BOTTOM - 28, BOTTOM - 14, BOTTOM];
    expect(heights(width, [0, 0, 0, 0], [0, 0, 0, 0])).toEqual([stack, stack, stack.map((y) => y + 60)]);
  });

  it('return to their lines once these part: a picture before leaves no trace', () => {
    const [alone] = heights(620, [90, 60, 30, 0]);
    expect(alone).toEqual([58, 110, 163, BOTTOM]);
    expect(heights(620, [0, 0, 0, 0], [90, 60, 30, 0], [0, 0, 0, 0], [90, 60, 30, 0]).filter((_, i) => i % 2)).toEqual([alone, alone]);
  });

  it('keep the order of their lines when these end close together', () => {
    const [at] = heights(620, [100, 99, 98, 0]);
    expect(at).toEqual([40, 54, 68, BOTTOM]);
  });
});

describe('the numbers under the x axis', () => {
  /** The numbers drawn on the axis: where each stands and how wide it is. */
  const numbers = (chart: echarts.ECharts) => [...chart.renderToSVGString().matchAll(/<text[^>]*translate\(([\d.]+) ([\d.]+)\)[^>]*>([\d.,−-]+)</g)]
    .filter((t) => Number(t[2]) > 216).map((t) => ({ x: Number(t[1]), text: t[3], width: echarts.format.getTextRect(t[3]).width }));
  const gaps = (chart: echarts.ECharts) => numbers(chart).slice(1)
    .map((n, i, all) => { const before = i ? all[i - 1] : numbers(chart)[0]; return n.x - n.width / 2 - (before.x + before.width / 2); });
  const draw = (width: number, max: number, log = false) => {
    const chart = echarts.init(null, null, { renderer: 'svg', ssr: true, width, height: 260 });
    drawChart(chart, { title: 't', x: { label: 'x', log }, y: { label: 'y' }, series: [{ name: 's', points: [[log ? 1 : 0, 0], [max, 5]] }] }, 'light');
    return chart;
  };

  it.each([[250, 180], [250, 205], [250, 12_000], [310, 98_000], [250, 0.9], [900, 205]])('keep clear of one another at %i px up to %d', (width, max) => {
    const chart = draw(width, max);
    expect(numbers(chart).length).toBeGreaterThan(1);
    expect(Math.min(...gaps(chart))).toBeGreaterThan(4);
    chart.dispose();
  });

  it('are spaced again when the chart changes its size', () => {
    const chart = draw(900, 205);
    const wide = numbers(chart).length;
    resizeChart(chart, { width: 180, height: 260 });
    expect(numbers(chart).length).toBeLessThan(wide);
    expect(Math.min(...gaps(chart))).toBeGreaterThan(4);
    chart.dispose();
  });

  it('leave a logarithmic axis and a chart nothing was drawn on alone', () => {
    const chart = draw(250, 1000, true);
    expect(numbers(chart).map((n) => n.text)).toContain('1,000');
    chart.dispose();
    const empty = echarts.init(null, null, { renderer: 'svg', ssr: true, width: 250, height: 260 });
    expect(() => resizeChart(empty, { width: 300, height: 260 })).not.toThrow();
    empty.dispose();
  });

  it('take the smallest round step with room for its numbers', () => {
    const ten = () => 10;
    expect(axisStep(0, 200, 98, ten)).toBe(50);
    expect(axisStep(0, 200, 98, () => 30)).toBe(100);
    expect(axisStep(0, 200, 10, ten)).toBe(200);
    expect(axisStep(0, 6, 600, ten)).toBe(1);
    expect(axisStep(3, 3, 98, ten)).toBeUndefined();
    expect(axisStep(Infinity, -Infinity, 98, ten)).toBeUndefined();
    expect(axisStep(0, 1, 0, ten)).toBeUndefined();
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

  it('leave a phone the plot: the names stand in the legend alone, and no margin waits for them', () => {
    const grid = (c: Chart, width: number) => chartOption(c, 'light', { width, height: 288 }).grid as { left: number; right: number };
    const one: Chart = { title: 't', x: { label: 'x' }, y: { label: 'y' }, series: [{ name: 'p0', points: [[0, 0], [9, 1]] }, { name: 'p1', points: [[0, 0], [9, 2]] }] };
    expect(grid(one, 326).right).toBe(24);
    expect(grid(one, 480).right).toBe(96);
    expect(grid({ ...one, series: one.series.map((s) => ({ ...s, kind: 'scatter' as const })) }, 900).right).toBe(24);
    const { chart, texts } = draw(one, 326);
    expect(texts().filter((t) => t.text === 'p0')).toHaveLength(1);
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

describe('the tooltip of a chart', () => {
  it('stays within its chart, however long its names are', () => {
    const { tooltip } = chartOption({ title: 't', x: { label: 'x' }, y: { label: 'y' }, series: [] }, 'light');
    expect(tooltip).toMatchObject({ confine: true, extraCssText: expect.stringContaining('max-width: 100%') });
  });
});

describe('a chart of many series', () => {
  afterEach(() => { vi.unstubAllGlobals(); });
  const KERNELS = ['Block merge sort', 'Binary insertion sort', 'Cartesian tree sort', 'Double selection sort', 'Exchange sort', 'Insertion sort', 'Library sort', 'Odd-even sort', 'Shellsort, Knuth\'s gaps', 'Strand sort', 'Tournament sort', 'Two-way insertion sort'];
  const many = (n: number): Chart => ({ title: 't', x: { label: 'x' }, y: { label: 'y' }, series: KERNELS.slice(0, n).map((name, i) => ({ name, points: [[0, 0], [9, i]] })) });
  /** A chart of 390 px's column with an element of its own on a page. */
  const mount = (c: Chart, width = 310) => {
    stubPage();
    const el = new FakeEl('div'), panel = new FakeEl('div');
    panel.append(el);
    const chart = echarts.init(null, null, { renderer: 'svg', ssr: true, width, height: 288 });
    vi.spyOn(chart, 'getDom').mockReturnValue(el as unknown as HTMLElement);
    drawChart(chart, c, 'light');
    const buttons = () => panel.kids[1]?.kids ?? [];
    return { chart, el, panel, buttons, states: () => buttons().map((b) => b.getAttribute('aria-pressed')), svg: () => chart.renderToSVGString() };
  };
  const legend = (n: number, width: number, height: number) => chartOption(many(n), 'light', { width, height }).legend;

  it('has its legend while that leaves the plot its place, on as many rows as it needs, and never pages', () => {
    expect([legend(5, 900, 320), legend(5, 310, 288), legend(12, 310, 288), legend(12, 900, 320), legend(12, 900, 100)].map((l) => [l?.show, l?.type])).toEqual([[true, 'plain'], [true, 'plain'], [false, 'plain'], [true, 'plain'], [false, 'plain']]);
    expect(legend(1, 310, 288)).toMatchObject({ show: true });
    expect(legend(1, 900, 320)).toBeUndefined();
  });

  it('gives the plot the room of the legend it does not draw', () => {
    const top = (n: number) => chartOption(many(n), 'light', { width: 310, height: 288 }).grid.top;
    expect([top(1), top(2), top(12)]).toEqual([35, 35, 16]);
  });

  it('lists every name below, and a press hides its series until the next, also when the chart is drawn again', () => {
    const { chart, buttons, states, svg } = mount(many(12));
    expect(buttons().map((b) => b.textContent)).toEqual(KERNELS);
    expect(buttons().map((b) => b.kids[0].style.borderColor).slice(6)).toEqual(['#6250d6', '#e34948', '#9ca3af', '#9ca3af', '#9ca3af', '#9ca3af']);
    const lines = () => svg().match(/<path[^>]*stroke-width="2"/g)?.length;
    const [all, second] = [lines()!, buttons()[1]];
    second.fire('click');
    expect([states().filter((x) => x === 'false').length, second.getAttribute('aria-pressed'), lines()]).toEqual([1, 'false', all - 1]);
    drawChart(chart, many(12), 'dark');
    expect([buttons()[1] === second, second.getAttribute('aria-pressed'), lines()]).toEqual([true, 'false', all - 1]);
    second.fire('click');
    expect([second.getAttribute('aria-pressed'), lines()]).toEqual(['true', all]);
    chart.dispose();
  });

  it('brings a series forward while its name is pointed at', () => {
    const { chart, buttons } = mount(many(12));
    const asked = vi.spyOn(chart, 'dispatchAction');
    const [seriesName, name] = [KERNELS[2], KERNELS[2]];
    for (const type of ['pointerenter', 'pointerleave', 'click']) buttons()[2].fire(type);
    // a press lets go of it first, or the other series would stay faded beside a hidden one
    expect(asked.mock.calls.map(([a]) => a)).toMatchObject([{ type: 'highlight', seriesName }, { type: 'downplay', seriesName }, { type: 'downplay', seriesName }, { type: 'legendToggleSelect', name }]);
    chart.dispose();
  });

  it('has no list once the chart is wide enough, or given up', () => {
    const { chart, el, panel } = mount(many(12));
    expect(panel.kids.length).toBe(2);
    resizeChart(chart, { width: 900, height: 320 });
    expect(panel.kids).toEqual([el]);
    resizeChart(chart, { width: 310, height: 288 });
    expect(panel.kids.length).toBe(2);
    disposeChart(el as unknown as HTMLElement);
    expect(panel.kids).toEqual([el]);
    chart.dispose();
  });
});
