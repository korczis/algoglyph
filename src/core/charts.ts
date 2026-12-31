// Interactive charts of measured values, rendered with Apache ECharts (tree-shaken, loaded with
// the first chart). The contract is the declarative Chart a plate publishes; the rules are the
// owner's dataviz method: one y-axis, categorical hues in a fixed order validated on these
// surfaces (white / gray-800), series past eight folded to a muted grey rather than a new hue,
// a legend from two series (a list below the chart when they are many), direct labels up to four,
// a crosshair tooltip, recessive grid.
import { GraphChart, LineChart, ScatterChart } from 'echarts/charts';
import { AriaComponent, GridComponent, LegendComponent, TooltipComponent } from 'echarts/components';
import * as echarts from 'echarts/core';
import { LabelLayout } from 'echarts/features';
import { CanvasRenderer } from 'echarts/renderers';
import { axisStep } from './axis-step';
import { chartRoom, ITEM_GAP, LINE, MARK } from './chart-room';
import { spread } from './end-labels';
import { INK, SERIES } from './ink';
import type { Chart, Theme } from './plate';
import { seriesNames } from '../ui/series-names';

echarts.use([GraphChart, LineChart, ScatterChart, GridComponent, TooltipComponent, LegendComponent, AriaComponent, LabelLayout, CanvasRenderer]);

const fmt = (v: number) => (Math.abs(v) >= 1e5 || (Math.abs(v) > 0 && Math.abs(v) < 1e-2)
  ? v.toExponential(2) : v.toLocaleString('en-US', { maximumFractionDigits: 3 }));

const FONT = 'Inter, ui-sans-serif, system-ui, sans-serif';
/** The width of a chart's text in the font it is drawn with; ECharts measures in its own unless told. */
const textWidth = (s: string) => echarts.format.getTextRect(s, `12px ${FONT}`).width;
/** The size a chart is laid out for before it has one. */
const PANEL = { width: 640, height: 320 };

/** A tooltip stays beside the pointer within its chart: at a phone's edge it would leave the page. */
const INSIDE = { confine: true, extraCssText: 'max-width: 100%; white-space: normal;' };

/** The colour of a chart's series by its place: past the last hue, a grey. */
const seriesColor = (theme: Theme, i: number) => SERIES[theme][i] ?? INK[theme].muted;

/** What ECharts is asked to draw for a chart of this size. */
export function chartOption(c: Chart, theme: Theme, size = PANEL) {
  const ink = INK[theme];
  const many = c.series.length;
  const names = c.series.map((s) => s.name);
  const room = chartRoom({ names, ending: many <= 4 ? c.series.filter((s) => s.kind !== 'scatter').map((s) => s.name) : [], x: c.x.label, y: c.y.label }, size, textWidth);
  const axis = (a: Chart['x'], name: string) => ({
    type: a.log ? 'log' as const : 'value' as const,
    name,
    nameLocation: 'middle' as const,
    nameGap: 28,
    nameTextStyle: { color: ink.secondary, ...(name.includes('\n') ? { lineHeight: LINE } : {}) },
    axisLabel: { color: ink.secondary, formatter: (v: number) => fmt(v) },
    axisLine: { lineStyle: { color: ink.grid } },
    splitLine: { lineStyle: { color: ink.grid } },
    scale: !a.log,
  });
  return {
    animation: false,
    aria: { enabled: true, label: { description: `${c.title}: ${c.y.label} against ${c.x.label}.` } },
    textStyle: { color: ink.primary, fontFamily: FONT },
    grid: { ...room.grid, containLabel: false },
    legend: room.legend === 'none' ? undefined : {
      // a list below the chart hides and shows a series through the legend, which is then not drawn
      show: room.legend === 'rows', type: 'plain' as const, top: 0, itemWidth: MARK, itemHeight: 4, itemGap: ITEM_GAP,
      textStyle: { color: ink.secondary, lineHeight: LINE }, formatter: (name: string) => room.names[names.indexOf(name)] ?? name,
    },
    tooltip: {
      ...INSIDE,
      trigger: 'axis',
      axisPointer: { type: 'cross', label: { formatter: (p: { value: number }) => fmt(Number(p.value)) } },
      valueFormatter: (v: unknown) => fmt(Number(v)),
      backgroundColor: ink.surface,
      borderColor: ink.grid,
      textStyle: { color: ink.primary },
    },
    xAxis: { ...axis(c.x, room.x), nameGap: 26 },
    yAxis: { ...axis(c.y, room.y), nameGap: 44, nameRotate: 90 },
    series: c.series.map((s, i) => {
      const color = seriesColor(theme, i);
      const scatter = s.kind === 'scatter';
      const data = s.points.filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y)
        && (!c.x.log || x > 0) && (!c.y.log || y > 0));
      // a line through one point has no length: the first of a reader's runs is drawn as its point
      const alone = !scatter && data.length === 1;
      return {
        type: scatter ? 'scatter' : 'line',
        name: s.name,
        data,
        showSymbol: alone,
        ...(alone ? { symbol: 'circle' } : {}),
        symbolSize: s.size ?? (scatter ? 6 : 8),
        step: s.step ? 'end' as const : undefined,
        lineStyle: scatter ? undefined : { width: 2, color },
        itemStyle: { color, opacity: scatter && !s.size ? 0.55 : 1 },
        emphasis: { focus: 'series', lineStyle: { width: 3 } },
        endLabel: room.ends && !scatter ? { show: true, formatter: '{a}', color: ink.secondary } : undefined,
      };
    }),
  };
}

/** The height of a series' name at the end of its line, with the air between two of them. */
const END_LABEL = 14;

/** Draw a chart on an instance; the names at the ends of its lines keep clear of one another at any size. */
export function drawChart(chart: echarts.ECharts, c: Chart, theme: Theme): void {
  const option = chartOption(c, theme, { width: chart.getWidth(), height: chart.getHeight() });
  const named = option.series.flatMap((s, i) => (s.endLabel && s.data.length ? [i] : []));
  // asked at every layout, a resize included: only then is it known where the lines end
  const labelLayout = ({ seriesIndex }: { seriesIndex: number }) => {
    const ends = named.map((i) => {
      const [x, y] = chart.convertToPixel({ seriesIndex: i }, option.series[i].data.at(-1)!);
      return { x, y, width: textWidth(option.series[i].name) };
    });
    const moved = spread(ends, END_LABEL, option.grid.top, chart.getHeight() - option.grid.bottom);
    const at = named.indexOf(seriesIndex);
    // a height, not a shift: ECharts keeps a line's last shift and would count it again at the next draw
    return at < 0 ? {} : { y: ends[at].y + moved[at] };
  };
  // the reader's choice, made in the legend or in the list below, holds for the chart's next pictures
  if (!drawn.has(chart)) {
    chart.on('legendselectchanged', (e) => {
      chosen.set(chart, (e as { selected: Record<string, boolean> }).selected);
      nameSeries(chart);
    });
  }
  const legend = option.legend && { ...option.legend, selected: chosen.get(chart) ?? {} };
  chart.setOption({ ...option, legend, series: option.series.map((s) => (s.endLabel ? { ...s, labelLayout } : s)) }, { notMerge: true });
  drawn.set(chart, { c, theme, listed: option.legend?.show === false });
  spaceNumbers(chart, option);
  nameSeries(chart);
}

/** The numbers under the x axis as far apart as they need to be at the chart's width now. */
function spaceNumbers(chart: echarts.ECharts, option: ReturnType<typeof chartOption>): void {
  if (option.xAxis.type !== 'value') return;
  const xs = option.series.flatMap((s) => s.data.map(([x]) => x));
  const px = chart.getWidth() - option.grid.left - option.grid.right;
  const min = xs.reduce((a, b) => Math.min(a, b), Infinity), max = xs.reduce((a, b) => Math.max(a, b), -Infinity);
  const minInterval = axisStep(min, max, px, (v) => textWidth(fmt(v)));
  chart.setOption({ xAxis: { minInterval } });
}

/** What each instance shows, for a change of its size or of its series, and the series a reader hid. */
const drawn = new WeakMap<echarts.ECharts, { c: Chart; theme: Theme; listed: boolean }>();
const chosen = new WeakMap<echarts.ECharts, Record<string, boolean>>();

/** The names below the chart, when its legend has no room for them. */
function nameSeries(chart: echarts.ECharts): void {
  const el = chart.getDom() as HTMLElement | null;
  if (!el) return;
  const { c, theme, listed } = drawn.get(chart)!;
  const colors = new Map(listed ? c.series.map((s, i) => [s.name, seriesColor(theme, i)]) : []);
  const point = (seriesName: string, on: boolean) => chart.dispatchAction({ type: on ? 'highlight' : 'downplay', seriesName });
  seriesNames(el, [...colors].map(([name, color]) => ({ name, color, shown: chosen.get(chart)?.[name] !== false })), {
    toggle: (name) => {
      // the name was pointed at, so the other series are faded: they would stay so beside a hidden one
      point(name, false);
      chart.dispatchAction({ type: 'legendToggleSelect', name });
    },
    point,
  });
}

/** Give a chart the size of its element: its words find their room again when that is another one. */
export function resizeChart(chart: echarts.ECharts, size?: { width: number; height: number }): void {
  // the element's last change of size can come after its chart was given up
  if (chart.isDisposed()) return;
  const [width, height] = [chart.getWidth(), chart.getHeight()];
  chart.resize(size);
  const now = drawn.get(chart);
  if (now && (chart.getWidth() !== width || chart.getHeight() !== height)) drawChart(chart, now.c, now.theme);
}

/** The elements that hold a chart, each with what watches its size, and whether it has been on the page. */
const held = new Map<HTMLElement, { size: ResizeObserver; placed: boolean }>();

/**
 * The chart of an element. ECharts keeps every instance until it is disposed, with its canvas; a view
 * that replaces its elements (a livebook's results, the flow studio's dock) says nothing of it, so an
 * element that has left the page gives its chart up, seen by its size or, hidden before, at the next chart.
 */
function instance(el: HTMLElement, sized: (chart: echarts.ECharts) => void): echarts.ECharts {
  for (const [other, { placed }] of held) if (placed && !other.isConnected) disposeChart(other);
  const there = echarts.getInstanceByDom(el);
  if (there) return there;
  const chart = echarts.init(el, undefined, { renderer: 'canvas' });
  const mine = {
    placed: el.isConnected,
    size: new ResizeObserver(() => {
      if (!el.isConnected) { disposeChart(el); return; }
      mine.placed = true;
      sized(chart);
    }),
  };
  held.set(el, mine);
  mine.size.observe(el);
  return chart;
}

export function renderChart(el: HTMLElement, c: Chart, theme: Theme): void {
  drawChart(instance(el, resizeChart), c, theme);
}

/** One graph the certificate talks about: vertices at fixed places, edges with their costs. */
export interface GraphView {
  title: string;
  nodes: { id: string; x: number; y: number; state: 'idle' | 'settled' | 'frontier' | 'current' | 'good' | 'bad' }[];
  edges: { from: string; to: string; label?: string; state: 'idle' | 'path' | 'bad'; curve?: number }[];
}

/** Draw a graph in the same layer (ECharts, the same inks): positions are the caller's, never a layout's. */
export function renderGraph(el: HTMLElement, g: GraphView, theme: Theme): void {
  const chart = instance(el, (c) => c.resize());
  const ink = INK[theme], hue = SERIES[theme];
  const fill = { idle: ink.surface, settled: hue[2], frontier: hue[3], current: hue[1], good: hue[2], bad: hue[7] };
  chart.setOption({
    animation: false,
    aria: { enabled: true, label: { description: `${g.title}: ${g.nodes.length} vertices, ${g.edges.length} edges.` } },
    textStyle: { color: ink.primary, fontFamily: 'Inter, ui-sans-serif, system-ui, sans-serif' },
    tooltip: { ...INSIDE, backgroundColor: ink.surface, borderColor: ink.grid, textStyle: { color: ink.primary } },
    series: [{
      type: 'graph', layout: 'none', coordinateSystem: undefined, roam: false, symbolSize: 26, edgeSymbol: ['none', 'arrow'], edgeSymbolSize: 8,
      label: { show: true, color: ink.primary, fontSize: 11 }, edgeLabel: { color: ink.secondary, fontSize: 10 },
      data: g.nodes.map((n) => ({ name: n.id, x: n.x, y: n.y, itemStyle: { color: fill[n.state], borderColor: n.state === 'idle' ? ink.muted : ink.primary, borderWidth: n.state === 'current' ? 3 : 1 },
        label: { color: n.state === 'idle' ? ink.primary : '#ffffff' } })),
      links: g.edges.map((e) => ({ source: e.from, target: e.to, label: { show: !!e.label, formatter: e.label ?? '' },
        lineStyle: { color: e.state === 'path' ? hue[0] : e.state === 'bad' ? hue[7] : ink.muted, width: e.state === 'idle' ? 1 : 3, curveness: e.curve ?? 0.1 } })),
      emphasis: { focus: 'adjacency' },
    }],
  }, { notMerge: true });
}

export function disposeChart(el: HTMLElement): void {
  held.get(el)?.size.disconnect();
  held.delete(el);
  echarts.getInstanceByDom(el)?.dispose();
  seriesNames(el, [], { toggle: () => undefined, point: () => undefined });
}
