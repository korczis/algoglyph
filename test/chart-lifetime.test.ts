// A chart lives as long as its element is on the page (src/core/charts.ts): ECharts keeps an instance
// and its canvas until it is disposed, and a livebook or the flow studio only replaces its elements.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Chart } from '../src/core/plate';

const made: { el: FakeEl; disposed: boolean; sizes: number }[] = [];
const byEl = new Map<unknown, unknown>();
vi.mock('echarts/core', async (original) => {
  const real = await original<typeof import('echarts/core')>();
  return { ...real, getInstanceByDom: (el: unknown) => byEl.get(el), init: (el: FakeEl) => {
    const mine = { el, disposed: false, sizes: 0 };
    made.push(mine);
    const chart = { getWidth: () => 300, getHeight: () => 200, on: () => undefined, setOption: () => undefined, getDom: () => el,
      resize: () => { mine.sizes++; }, isDisposed: () => mine.disposed, dispose: () => { mine.disposed = true; byEl.delete(el); } };
    byEl.set(el, chart);
    return chart;
  } };
});
const { disposeChart, renderChart, renderGraph } = await import('../src/core/charts');
const { FakeEl } = await import('./support/fake-page');
type FakeEl = InstanceType<typeof FakeEl>;

/** What a browser does: it tells of a watched element whose size changed, a removal included. */
const watchers = new Map<unknown, () => void>();
const C: Chart = { title: 't', x: { label: 'x' }, y: { label: 'y' }, series: [{ name: 's', points: [[0, 0], [1, 1]] }] };
const element = (isConnected = true) => Object.assign(new FakeEl('div'), { isConnected });
const draw = (el: FakeEl) => renderChart(el as unknown as HTMLElement, C, 'light');

describe('a chart whose element leaves the page', () => {
  beforeEach(() => {
    vi.stubGlobal('ResizeObserver', class {
      el: unknown;
      constructor(private readonly f: () => void) {}
      observe(el: unknown) { this.el = el; watchers.set(el, this.f); }
      disconnect() { watchers.delete(this.el); }
    });
  });
  afterEach(() => { for (const el of [...byEl.keys()]) disposeChart(el as HTMLElement); made.length = 0; vi.unstubAllGlobals(); });

  it('is given up when its size says so, and resized while it stays', () => {
    const el = element();
    draw(el);
    draw(el);
    watchers.get(el)!();
    expect(made.map((m) => [m.disposed, m.sizes])).toEqual([[false, 1]]);
    el.isConnected = false;
    watchers.get(el)!();
    expect([made[0].disposed, watchers.size]).toEqual([true, 0]);
  });

  it('is given up at the next chart when it was hidden, so that no size changed', () => {
    const [gone, next] = [element(), element()];
    draw(gone);
    gone.isConnected = false;
    draw(next);
    expect(made.map((m) => m.disposed)).toEqual([true, false]);
  });

  it('waits for an element that is drawn before it is placed', () => {
    const [early, other] = [element(false), element()];
    draw(early);
    draw(other);
    expect(made[0].disposed).toBe(false);
    early.isConnected = true;
    watchers.get(early)!();
    early.isConnected = false;
    draw(other);
    expect(made[0].disposed).toBe(true);
  });

  it('holds for a graph as well', () => {
    const el = element();
    renderGraph(el as unknown as HTMLElement, { title: 'g', nodes: [], edges: [] }, 'dark');
    watchers.get(el)!();
    el.isConnected = false;
    watchers.get(el)!();
    expect(made.map((m) => [m.disposed, m.sizes])).toEqual([[true, 1]]);
  });
});
