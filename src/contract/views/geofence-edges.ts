// The view of the `geofence-edges` trace adapter (geofence-margin): the shape in its place, the
// edges tried so far, the ones the ray crosses in green, and the position. Discovered by
// src/contract/views.ts. Numbers and fixed words only: nothing a script returns becomes markup.
import type { ContractView } from '../views';

export const ADAPTER = 'geofence-edges';

interface Row { step: number; ring: number; edge: number; distance_m: number; crosses: boolean; nearest_m: number }
interface Input { shape: string; geometry: [number, number][][]; size_m: number; point: [number, number] }
const W = 640;
const H = 320;
const PAD = 16;
/** Metres per 10^-7 degree of latitude on the mean sphere. */
const METRES = 0.0111195;
const f = (v: number): string => (Math.round(v * 10) / 10).toFixed(1);
const m = (v: number): string => `${(Math.round(v * 10) / 10).toFixed(1)} m`;

export const view: ContractView = {
  svg(input, frames, upto) {
    const { shape, geometry, size_m, point } = input as Input;
    // metres from the position, longitudes the short way round and scaled by its latitude's cosine
    const k = Math.cos((point[0] / 1e7) * (Math.PI / 180));
    const at = (p: [number, number]): [number, number] => {
      const d = p[1] - point[1];
      return [(d > 1.8e9 ? d - 3.6e9 : d < -1.8e9 ? d + 3.6e9 : d) * METRES * k, (p[0] - point[0]) * METRES];
    };
    const lists = geometry.map((g) => g.map(at));
    const all: [number, number][] = [[0, 0], ...lists.flat().flatMap(([x, y]): [number, number][] => [[x - size_m, y - size_m], [x + size_m, y + size_m]])];
    const [xs, ys] = [all.map((p) => p[0]), all.map((p) => p[1])];
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const s = Math.min((W - 2 * PAD) / Math.max(x1 - x0, 1), (H - 2 * PAD) / Math.max(y1 - y0, 1));
    const X = (x: number): string => f((x - (x0 + x1) / 2) * s + W / 2);
    const Y = (y: number): string => f((y0 + y1) / 2 * s - y * s + H / 2);
    const line = (a: [number, number], b: [number, number], cls: string, width: number, data = ''): string =>
      `<line ${data}class="${cls}" stroke-width="${width}" stroke-linecap="round" x1="${X(a[0])}" y1="${Y(a[1])}" x2="${X(b[0])}" y2="${Y(b[1])}"/>`;
    const closed = shape === 'polygon';
    const edges = lists.map((l) => l.map((a, i): [[number, number], [number, number]] => [a, l[(i + 1) % l.length]]).slice(0, closed ? undefined : -1));
    const out: string[] = [];
    if (shape === 'circle') {
      const [x, y] = lists[0][0];
      out.push(`<circle class="fill-blue-100 stroke-gray-400 dark:fill-blue-900 dark:stroke-gray-500" cx="${X(x)}" cy="${Y(y)}" r="${f(size_m * s)}"/>`);
    }
    for (const [a, b] of edges.flat()) {
      if (shape === 'corridor') out.push(line(a, b, 'stroke-blue-100 dark:stroke-blue-900', Math.max(1, Math.round(2 * size_m * s))));
      else out.push(line(a, b, 'stroke-gray-300 dark:stroke-gray-600', 1));
    }
    for (const r of (frames as Row[]).slice(0, Math.max(0, Math.min(upto, frames.length)))) {
      const [a, b] = shape === 'circle' ? [lists[0][0], [0, 0] as [number, number]] : edges[r.ring]?.[r.edge] ?? [[0, 0], [0, 0]];
      const tone = r.crosses ? 'stroke-green-600 dark:stroke-green-500' : 'stroke-blue-600 dark:stroke-blue-500';
      out.push(line(a, b, tone, 3, `data-edge="${Math.round(r.step)}" `));
    }
    out.push(`<circle class="fill-gray-900 dark:fill-white" cx="${X(0)}" cy="${Y(0)}" r="5"/>`);
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Geofence, its edges and the position" viewBox="0 0 ${W} ${H}" class="w-full h-auto">${out.join('')}</svg>`;
  },
  caption(frames, at, mode) {
    if (mode !== 'step') return `${frames.length} edge${frames.length === 1 ? '' : 's'} in the trace the script emitted.`;
    const r = (frames as Row[])[Math.max(0, Math.min(at, frames.length) - 1)];
    if (!r) return 'No edge yet.';
    return `Edge ${r.step} of ${frames.length}: ${m(r.distance_m)} away${r.crosses ? ', crossed by the ray' : ''}; nearest so far ${m(r.nearest_m)}`;
  },
};
