// A cell's result, drawn from its views (ADR 0015). The views are inferred from the shape of the
// value (crates/algoglyph-runtime/src/cell.rs: readouts, compare, table, chart, points, grid,
// list, value); nothing here knows a capability. One composite is inferred here from data too:
// when the request carries a grid ({width, height, walls}) and the result carries paths, distance
// grids or traces, they are drawn on that grid as maps, one per algorithm, and a trace of queue
// events ({type, cell}) is replayed by a shared slider. Text is only ever set as text.
import { fmt, h } from '../core/dom';
import { INK, SERIES } from '../core/ink';
import type { Chart, Theme } from '../core/plate';
import { codeBlock } from '../ui/shell';
import { at, type Result, type View } from './session';

const chartModule = () => import('../core/charts');

type Pt = [number, number];
interface GridIn { width: number; height: number; walls: Pt[] }
interface MapLayer { name: string; path?: Pt[]; distances?: number[][]; trace?: { type: string; cell: Pt }[] }

const isPt = (x: unknown): x is Pt => Array.isArray(x) && x.length === 2 && x.every((n) => typeof n === 'number');
const words = (k: string) => k.replace(/[._]/g, ' ');

export function show(v: unknown): string {
  if (typeof v === 'number') return fmt(v);
  if (typeof v === 'boolean') return v ? 'yes' : 'no';
  if (v === null || v === undefined) return '—';
  if (typeof v === 'string') return v;
  const s = JSON.stringify(v);
  return s.length > 80 ? `${s.slice(0, 77)}…` : s;
}

function gridOf(input: unknown): GridIn | null {
  const g = at(input, 'grid') as Partial<GridIn> | undefined;
  if (!g || typeof g.width !== 'number' || typeof g.height !== 'number' || !Array.isArray(g.walls)) return null;
  if (g.width < 1 || g.height < 1 || g.width * g.height > 1 << 16) return null;
  return { width: g.width, height: g.height, walls: g.walls.filter(isPt) };
}

/** The maps a result draws on its request's grid, and the view keys they take over. */
export function maps(value: unknown, input: unknown, views: View[]): { layers: MapLayer[]; used: Set<string> } | null {
  const grid = gridOf(input);
  if (!grid) return null;
  const used = new Set<string>();
  const byOwner = new Map<string, MapLayer>();
  const layer = (key: string) => {
    const owner = key.includes('.') ? key.slice(0, key.lastIndexOf('.')) : '';
    let l = byOwner.get(owner);
    if (!l) byOwner.set(owner, l = { name: owner });
    return l;
  };
  for (const v of views) {
    if (!v.key) continue;
    const x = at(value, v.key);
    if (v.kind === 'points' && Array.isArray(x) && x.every(isPt) && x.every(([a, b]) => a >= 0 && b >= 0 && a < grid.width && b < grid.height)) {
      layer(v.key).path = x as Pt[];
      used.add(v.key);
    }
    if (v.kind === 'grid' && Array.isArray(x) && x.length === grid.height && (x[0] as unknown[]).length === grid.width) {
      layer(v.key).distances = x as number[][];
      used.add(v.key);
    }
  }
  for (const v of views) {
    if (v.kind !== 'table' || !v.key || !(v.columns ?? []).includes('type')) continue;
    const x = at(value, v.key);
    if (Array.isArray(x) && x.every((e) => e && typeof e === 'object' && isPt((e as { cell?: unknown }).cell))) {
      layer(v.key).trace = x as MapLayer['trace'];
      used.add(v.key);
    }
  }
  const layers = [...byOwner.values()].filter((l) => l.path || l.distances || l.trace);
  return layers.length ? { layers, used } : null;
}

function drawMap(cv: HTMLCanvasElement, grid: GridIn, l: MapLayer, colour: string, theme: Theme, input: unknown, step: number) {
  const ink = INK[theme];
  const cell = Math.max(4, Math.min(28, Math.floor(560 / grid.width)));
  const dpr = window.devicePixelRatio || 1;
  cv.width = grid.width * cell * dpr;
  cv.height = grid.height * cell * dpr;
  cv.style.width = `${grid.width * cell}px`;
  cv.style.maxWidth = '100%';
  const g = cv.getContext('2d')!;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.fillStyle = ink.surface;
  g.fillRect(0, 0, grid.width * cell, grid.height * cell);
  if (l.distances) {
    const max = Math.max(1, ...l.distances.flat().filter((d) => d >= 0));
    l.distances.forEach((row, y) => row.forEach((d, x) => {
      if (d < 0) return;
      g.globalAlpha = 0.12 + 0.5 * (1 - d / max);
      g.fillStyle = colour;
      g.fillRect(x * cell, y * cell, cell, cell);
    }));
    g.globalAlpha = 1;
  }
  if (l.trace) {
    const seen = new Map<string, string>();
    for (const e of l.trace.slice(0, step)) seen.set(e.cell.join(','), e.type);
    for (const [k, type] of seen) {
      const [x, y] = k.split(',').map(Number);
      g.globalAlpha = type === 'process' ? 0.45 : 0.18;
      g.fillStyle = colour;
      g.fillRect(x * cell, y * cell, cell, cell);
    }
    g.globalAlpha = 1;
  }
  g.fillStyle = ink.primary;
  for (const [x, y] of grid.walls) g.fillRect(x * cell, y * cell, cell, cell);
  g.strokeStyle = ink.grid;
  g.lineWidth = 1;
  for (let x = 0; x <= grid.width; x++) { g.beginPath(); g.moveTo(x * cell + 0.5, 0); g.lineTo(x * cell + 0.5, grid.height * cell); g.stroke(); }
  for (let y = 0; y <= grid.height; y++) { g.beginPath(); g.moveTo(0, y * cell + 0.5); g.lineTo(grid.width * cell, y * cell + 0.5); g.stroke(); }
  const showPath = l.path && (!l.trace || step >= l.trace.length);
  if (showPath && l.path!.length) {
    g.strokeStyle = colour;
    g.lineWidth = Math.max(2, cell / 4);
    g.lineJoin = 'round';
    g.beginPath();
    l.path!.forEach(([x, y], i) => (i ? g.lineTo : g.moveTo).call(g, x * cell + cell / 2, y * cell + cell / 2));
    g.stroke();
  }
  const mark = (p: unknown, label: string) => {
    if (!isPt(p)) return;
    g.fillStyle = ink.primary;
    g.font = `bold ${Math.max(9, cell * 0.7)}px Inter, ui-sans-serif, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(label, p[0] * cell + cell / 2, p[1] * cell + cell / 2 + 1);
  };
  mark(at(input, 'start'), 'S');
  mark(at(input, 'goal'), 'G');
}

function mapView(m: { layers: MapLayer[] }, input: unknown, theme: Theme): HTMLElement {
  const grid = gridOf(input)!;
  const longest = Math.max(0, ...m.layers.map((l) => l.trace?.length ?? 0));
  let step = longest;
  const panes = m.layers.map((l, i) => {
    const cv = h('canvas', { role: 'img', 'data-map': l.name || 'result', class: 'rounded border border-gray-200 dark:border-gray-700' });
    const caption = h('figcaption', { class: 'mt-1 text-sm text-gray-700 dark:text-gray-300' });
    return { l, cv, caption, colour: SERIES[theme][i % SERIES[theme].length], fig: h('figure', { class: 'min-w-0' }, cv, caption) };
  });
  const draw = () => {
    for (const p of panes) {
      drawMap(p.cv, grid, p.l, p.colour, theme, input, step);
      const shown = p.l.trace ? Math.min(step, p.l.trace.length) : 0;
      const processed = p.l.trace ? p.l.trace.slice(0, shown).filter((e) => e.type === 'process').length : 0;
      const text = `${p.l.name || 'result'}: ${p.l.path ? `path of ${Math.max(0, p.l.path.length - 1)} moves` : 'no path'}`
        + (p.l.trace ? `, ${processed} cells processed after ${shown} of ${p.l.trace.length} queue events` : '');
      p.caption.textContent = text;
      p.cv.setAttribute('aria-label', `Map of the grid, ${grid.width} by ${grid.height}: ${text}`);
    }
  };
  const box = h('div', { class: 'space-y-3', 'data-view': 'map' },
    h('div', { class: `grid gap-4 ${panes.length > 1 ? 'lg:grid-cols-2' : ''}` }, ...panes.map((p) => p.fig)));
  if (longest) {
    const slider = h('input', { type: 'range', min: 0, max: longest, value: longest, class: 'w-full accent-primary-700', 'aria-label': 'Queue event replayed', 'data-replay': '' }) as HTMLInputElement;
    let timer = 0;
    const play = h('button', {
      type: 'button', class: 'inline-flex items-center px-3 py-1.5 text-sm font-medium text-white rounded-lg bg-primary-700 hover:bg-primary-800 focus:ring-4 focus:ring-primary-300', 'data-replay-play': '',
      onclick: () => {
        if (timer) { cancelAnimationFrame(timer); timer = 0; play.textContent = 'Replay'; return; }
        step = 0;
        play.textContent = 'Pause';
        const tick = () => {
          if (!play.isConnected) return;
          step = Math.min(longest, step + Math.max(1, Math.round(longest / 240)));
          slider.value = String(step);
          draw();
          if (step < longest) timer = requestAnimationFrame(tick);
          else { timer = 0; play.textContent = 'Replay'; }
        };
        timer = requestAnimationFrame(tick);
      },
    }, 'Replay');
    slider.addEventListener('input', () => { step = Number(slider.value); draw(); });
    box.append(h('div', { class: 'flex items-center gap-3' }, play, slider));
  }
  draw();
  return box;
}

function readouts(value: unknown, keys: string[]): HTMLElement {
  return h('dl', { class: 'grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4', 'data-view': 'readouts' },
    ...keys.map((k) => h('div', { class: 'p-3 rounded-lg bg-gray-50 dark:bg-gray-700', 'data-readout': k },
      h('dt', { class: 'text-xs font-medium text-gray-600 dark:text-gray-300' }, words(k)),
      h('dd', { class: 'text-lg font-semibold text-gray-900 dark:text-white break-words' }, show(at(value, k))))));
}

const TABLE = 'w-full text-sm text-left text-gray-700 dark:text-gray-300';
const TH = 'px-3 py-2 text-xs font-medium uppercase text-gray-600 bg-gray-50 dark:bg-gray-700 dark:text-gray-300';

function compare(value: unknown, of: string[], fields: string[]): HTMLElement {
  return h('div', { class: 'overflow-x-auto', 'data-view': 'compare' }, h('table', { class: TABLE },
    h('thead', {}, h('tr', {}, h('th', { scope: 'col', class: TH }, ''), ...of.map((o) => h('th', { scope: 'col', class: TH }, o)))),
    h('tbody', {}, ...fields.map((f) => h('tr', { class: 'border-b border-gray-200 dark:border-gray-700' },
      h('th', { scope: 'row', class: 'px-3 py-2 font-medium text-gray-900 dark:text-white' }, words(f)),
      ...of.map((o) => h('td', { class: 'px-3 py-2 font-mono' }, show(at(value, `${o}.${f}`)))))))));
}

function table(rows: Record<string, unknown>[], columns: string[], key: string): HTMLElement {
  let limit = 12;
  const box = h('div', { 'data-view': 'table', 'data-key': key });
  const draw = () => {
    const more = rows.length - limit;
    box.replaceChildren(
      h('p', { class: 'mb-1 text-sm font-medium text-gray-900 dark:text-white' }, `${words(key)} (${rows.length} rows)`),
      h('div', { class: 'overflow-x-auto' }, h('table', { class: TABLE },
        h('thead', {}, h('tr', {}, ...columns.map((c) => h('th', { scope: 'col', class: TH }, c)))),
        h('tbody', {}, ...rows.slice(0, limit).map((r) => h('tr', { class: 'border-b border-gray-200 dark:border-gray-700' },
          ...columns.map((c) => h('td', { class: 'px-3 py-1.5 font-mono' }, show(r[c])))))))),
      more > 0 ? h('button', { type: 'button', class: 'mt-2 text-sm font-medium text-primary-700 hover:underline dark:text-primary-400', onclick: () => { limit = Math.min(rows.length, limit + 200); draw(); } }, `Show ${Math.min(more, 200)} more of ${more}`) : '',
    );
  };
  draw();
  return box;
}

function chart(values: number[], key: string, theme: Theme): HTMLElement {
  const el = h('div', { class: 'h-56 w-full', 'data-view': 'chart', 'data-key': key, role: 'img', 'aria-label': `${words(key)}: ${values.length} values` });
  const c: Chart = { title: words(key), x: { label: 'index' }, y: { label: words(key) }, series: [{ name: words(key), points: values.map((v, i) => [i, v]) }] };
  void chartModule().then(({ renderChart }) => renderChart(el, c, theme));
  return el;
}

function points(pts: Pt[], key: string, theme: Theme): HTMLElement {
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const W = 320;
  const H = 200;
  const sx = (x: number) => 10 + ((x - x0) / Math.max(1e-9, x1 - x0)) * (W - 20);
  const sy = (y: number) => 10 + ((y - y0) / Math.max(1e-9, y1 - y0)) * (H - 20);
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.setAttribute('class', 'w-full max-w-sm h-auto');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', `${words(key)}: ${pts.length} points`);
  const line = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
  line.setAttribute('points', pts.map(([x, y]) => `${sx(x)},${sy(y)}`).join(' '));
  line.setAttribute('fill', 'none');
  line.setAttribute('stroke', SERIES[theme][0]);
  line.setAttribute('stroke-width', '2');
  svg.append(line);
  return h('figure', { 'data-view': 'points', 'data-key': key }, svg, h('figcaption', { class: 'text-sm text-gray-700 dark:text-gray-300' }, `${words(key)}: ${pts.length} points`));
}

function heat(rows: number[][], key: string, theme: Theme): HTMLElement {
  const hgt = rows.length;
  const w = rows[0].length;
  const cell = Math.max(2, Math.min(16, Math.floor(480 / Math.max(w, 1))));
  const cv = h('canvas', { role: 'img', 'aria-label': `${words(key)}: ${hgt} by ${w} values`, class: 'max-w-full' });
  cv.width = w * cell;
  cv.height = hgt * cell;
  const g = cv.getContext('2d')!;
  const flat = rows.flat().filter(Number.isFinite);
  const lo = Math.min(...flat);
  const hi = Math.max(...flat);
  g.fillStyle = INK[theme].surface;
  g.fillRect(0, 0, cv.width, cv.height);
  rows.forEach((r, y) => r.forEach((v, x) => {
    if (!Number.isFinite(v)) return;
    g.globalAlpha = 0.1 + 0.9 * ((v - lo) / Math.max(1e-12, hi - lo));
    g.fillStyle = SERIES[theme][0];
    g.fillRect(x * cell, y * cell, cell, cell);
  }));
  return h('figure', { 'data-view': 'grid', 'data-key': key }, cv, h('figcaption', { class: 'text-sm text-gray-700 dark:text-gray-300' }, `${words(key)}: ${hgt} × ${w}, from ${show(lo)} to ${show(hi)}`));
}

function value(v: unknown): HTMLElement {
  const text = JSON.stringify(v, null, 2) ?? 'null';
  // the value in the terminal shell's frame (src/ui/shell.ts, ADR 0024), highlighted as JSON
  return codeBlock(text.length > 20000 ? `${text.slice(0, 20000)}\n… ${text.length - 20000} more characters` : text, 'json',
    { label: 'value', attrs: { 'data-view': 'value', 'aria-label': 'The value' } });
}

/** The views of a result, in the order they were inferred. */
export function renderResult(r: Result, theme: Theme): HTMLElement {
  const box = h('div', { class: 'space-y-4', 'data-result': '' });
  if (r.prints.length) {
    box.append(codeBlock(r.prints.join('\n'), 'text', { label: 'printed', numbers: false, attrs: { 'data-prints': '', 'aria-label': 'Printed' } }));
  }
  if (r.assertions) {
    box.append(h('ul', { class: 'space-y-1', 'data-assertions': '' }, ...r.assertions.map((a) => h('li', { class: 'flex items-center gap-2 text-sm', 'data-assertion': a.name, 'data-ok': String(a.ok) },
      h('span', { class: `inline-flex px-2 py-0.5 text-xs font-medium rounded ${a.ok ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300' : 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300'}` }, a.ok ? 'holds' : 'fails'),
      h('span', { class: 'text-gray-900 dark:text-white' }, words(a.name))))));
    return box;
  }
  const m = r.input !== undefined ? maps(r.value, r.input, r.views) : null;
  if (m) box.append(mapView(m, r.input, theme));
  for (const v of r.views) {
    if (v.key && m?.used.has(v.key)) continue;
    const x = v.key ? at(r.value, v.key) : r.value;
    if (v.kind === 'readouts' && v.keys) box.append(readouts(r.value, v.keys));
    else if (v.kind === 'compare' && v.of && v.fields) box.append(compare(r.value, v.of, v.fields));
    else if (v.kind === 'table' && Array.isArray(x)) box.append(table(x as Record<string, unknown>[], v.columns ?? [], v.key ?? ''));
    else if (v.kind === 'chart' && Array.isArray(x)) box.append(chart(x as number[], v.key ?? '', theme));
    else if (v.kind === 'points' && Array.isArray(x) && x.length) box.append(points(x as Pt[], v.key ?? '', theme));
    else if (v.kind === 'grid' && Array.isArray(x) && x.length) box.append(heat(x as number[][], v.key ?? '', theme));
    else if (v.kind === 'list' && Array.isArray(x)) box.append(h('ul', { class: 'list-disc ps-5 text-sm', 'data-view': 'list' }, ...x.slice(0, 50).map((s) => h('li', {}, show(s)))));
    else if (v.kind === 'value') box.append(value(r.value));
  }
  if (!box.childElementCount) box.append(value(r.value));
  return box;
}

