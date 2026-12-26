// The view of the `wave-events` trace adapter (kahn-waves): one column per wave, each vertex in the
// column of its wave as soon as it is freed, filled once it is taken; vertices still held back wait
// in the last column. Found by src/contract/views.ts. Numbers and fixed words only: a script's values
// go through `n` and the request through the contract's precondition, so nothing typed or returned
// becomes markup.
import { VALIDATORS } from '../registry.mjs';
import type { WaveFrame } from '../kahn-waves.mjs';
import type { ContractView } from '../views';

export const ADAPTER = 'wave-events';

const W = 640;
const TOP = 30;
const n = (v: unknown): string => String(Math.round(Number(v) * 10) / 10);
const on = (b: boolean, yes: string, no: string): string => (b ? yes : no);

/** What the first `upto` frames establish: the wave of each freed vertex, and the vertices taken. */
export function wavesAt(frames: readonly WaveFrame[], upto: number): { wave: Map<number, number>; taken: Set<number> } {
  const wave = new Map<number, number>();
  const taken = new Set<number>();
  for (const f of frames.slice(0, Math.max(0, upto))) {
    if (f.event === 'take') taken.add(f.vertex); else wave.set(f.vertex, f.wave);
  }
  return { wave, taken };
}

export const view: ContractView = {
  svg(input, all, upto) {
    if (VALIDATORS['digraph-in-range'].check(input)) return '<p class="text-xs">This request is out of range: correct it and run again.</p>';
    const frames = all as WaveFrame[];
    const { vertices, edges } = input as { vertices: number; edges: number[][] };
    const { wave, taken } = wavesAt(frames, upto);
    const shown = Math.max(0, Math.min(upto, frames.length));
    // the columns of the whole run, so nothing moves sideways from step to step but a freed vertex
    const waves = 1 + Math.max(-1, ...frames.map((f) => f.wave));
    const columns: number[][] = Array.from({ length: waves + 1 }, () => []);
    for (let v = 0; v < vertices; v++) columns[wave.get(v) ?? waves].push(v);
    // the final columns set the height, and the full one of the start does
    const row = Math.max(5, Math.min(34, 460 / vertices));
    const H = TOP + row * vertices + 14;
    const R = Math.max(2, Math.min(12, row * 0.36, 260 / (waves + 1)));
    const place = new Map<number, { x: number; y: number }>();
    columns.forEach((members, c) => members.forEach((v, i) => {
      place.set(v, { x: ((c + 0.5) * W) / (waves + 1), y: TOP + ((i + 0.5) * (H - TOP - 14)) / members.length });
    }));
    const lines = edges.map(([u, v], i) => {
      const [a, b] = [place.get(u)!, place.get(v)!];
      const gone = taken.has(u);
      const cls = on(gone, 'stroke-gray-200 dark:stroke-gray-700', 'stroke-gray-500 dark:stroke-gray-400');
      const len = Math.max(1, Math.hypot(b.x - a.x, b.y - a.y));
      const [dx, dy] = [((b.x - a.x) / len) * R, ((b.y - a.y) / len) * R];
      const loop = `<circle class="${cls}" fill="none" data-edge="${i}" cx="${n(a.x)}" cy="${n(a.y - 1.6 * R)}" r="${n(R * 0.7)}"/>`;
      return on(u === v, loop, `<line class="${cls}" marker-end="url(#ag-wave-arrow)" data-edge="${i}" data-gone="${gone}" x1="${n(a.x + dx)}" y1="${n(a.y + dy)}" x2="${n(b.x - dx)}" y2="${n(b.y - dy)}"/>`);
    });
    const fill: Record<string, string> = { taken: 'fill-green-600 dark:fill-green-500', free: 'fill-primary-600 dark:fill-primary-500', 'held back': 'fill-gray-300 dark:fill-gray-600' };
    const state = (v: number) => on(taken.has(v), 'taken', on(wave.has(v), 'free', 'held back'));
    const label = on(vertices <= 40, 'fill-gray-900 dark:fill-white', 'hidden');
    const dots = [...place].map(([v, p]) => `<circle class="${fill[state(v)]}" data-vertex="${v}" data-state="${state(v)}" cx="${n(p.x)}" cy="${n(p.y)}" r="${n(R)}"><title>vertex ${v}: ${state(v)}${on(wave.has(v), `, wave ${n(wave.get(v))}`, '')}</title></circle>`
      + `<text class="${label}" font-size="11" x="${n(p.x + R + 3)}" y="${n(p.y + 4)}">${v}</text>`);
    const heads = columns.map((_, c) => `<text class="${on(waves <= 16, 'fill-gray-700 dark:fill-gray-300', 'hidden')}" font-size="11" text-anchor="middle" x="${n(((c + 0.5) * W) / (waves + 1))}" y="14">${on(c === waves, 'held back', on(waves <= 8, `wave ${c}`, `${c}`))}</text>`);
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Waves of ${vertices} vertices and ${edges.length} dependencies: ${shown} of ${frames.length} events shown, ${taken.size} vertices taken, ${wave.size - taken.size} free, ${vertices - wave.size} held back" viewBox="0 0 ${W} ${n(H)}" class="w-full h-auto" data-contract-svg data-contract-frames="${frames.length}" data-contract-shown="${shown}">`
      + '<defs><marker id="ag-wave-arrow" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" class="fill-gray-400 dark:fill-gray-500"/></marker></defs>'
      + `${heads.join('')}${lines.join('')}${dots.join('')}</svg>`;
  },
  caption(all, at, mode) {
    if (mode !== 'step') return `${all.length} event${on(all.length === 1, '', 's')} in the trace the script emitted.`;
    const f = (all as WaveFrame[])[Math.min(at, all.length) - 1];
    if (!f) return 'Before the first event: every vertex is held back.';
    const what = {
      free: `nothing holds vertex ${n(f.vertex)} back any more: it is free for wave ${n(f.wave)}`,
      take: `take vertex ${n(f.vertex)} in wave ${n(f.wave)}, and the edges that leave it`,
    };
    return `Event ${f.step} of ${all.length}: ${what[f.event]}.`;
  },
};
