// The view of the `level-events` trace adapter (direction-optimizing-bfs): the vertices in columns by
// their distance from the source, filled in as the search reaches them, with the link each was
// reached by; under each finished level the side it was found from, up or down, and how many links
// that cost. Discovered by src/contract/views.ts. Numbers and fixed words only: a script's values go
// through `n` and the request through the contract's precondition (the panel redraws while a reader
// edits it), so nothing typed or returned becomes markup.
import { VALIDATORS } from '../registry.mjs';
import type { ContractView } from '../views';

export const ADAPTER = 'level-events';

/** One frame of the trace: a vertex reached, or a level finished. */
export type LevelFrame = {
  step: number; event: 'reach' | 'level'; vertex?: number; distance?: number; parent?: number;
  level?: number; direction?: 'down' | 'up'; frontier?: number; examined?: number; found?: number;
};

const W = 640;
const H = 380;
const TOP = 24;
const FOOT = 60;
const n = (v: unknown): string => String(Math.round(Number(v) * 10) / 10);
const on = (b: boolean, yes: string, no: string): string => (b ? yes : no);
const SIDE = { down: 'top-down', up: 'bottom-up' } as const;
const side = (f: LevelFrame): string => SIDE[f.direction === 'up' ? 'up' : 'down'];

/** What the first `upto` frames establish: the vertices reached, by level, and the levels finished. */
export function levelsAt(frames: readonly LevelFrame[], upto: number): { reached: LevelFrame[][]; done: LevelFrame[] } {
  const reached: LevelFrame[][] = [];
  const done: LevelFrame[] = [];
  for (const f of frames.slice(0, Math.max(0, upto))) {
    if (f.event === 'level') done.push(f);
    else (reached[Math.max(0, Number(f.distance))] ??= []).push(f);
  }
  return { reached: Array.from(reached, (l) => l ?? []), done };
}

export const view: ContractView = {
  svg(input, all, upto) {
    if (VALIDATORS['links-in-range'].check(input)) return '<p class="text-xs">This request is out of range: correct it and run again.</p>';
    const frames = all as LevelFrame[];
    const { links, source } = input as { links: number[][]; source: number };
    const shown = Math.max(0, Math.min(upto, frames.length));
    // the columns keep their places while the trace is stepped: laid out from the whole run
    const whole = levelsAt(frames, frames.length).reached;
    const { reached, done } = levelsAt(frames, shown);
    const column = (W - 40) / Math.max(1, whole.length);
    const most = whole.reduce((m, l) => Math.max(m, l.length), 1);
    const R = Math.max(1, Math.min(12, (H - TOP - FOOT) / most / 2.4, column / 4));
    const place = new Map<number, { x: number; y: number }>();
    whole.forEach((l, k) => l.forEach((f, i) => place.set(Number(f.vertex), { x: 20 + column * (k + 0.5), y: TOP + ((H - TOP - FOOT) * (i + 0.5)) / l.length })));
    const now = reached.flat();
    const lines = now.flatMap((f) => {
      const [a, b] = [place.get(Number(f.parent)), place.get(Number(f.vertex))!];
      return a ? [`<line class="stroke-gray-400 dark:stroke-gray-500" stroke-width="1" data-tree="${n(f.vertex)}" x1="${n(a.x)}" y1="${n(a.y)}" x2="${n(b.x)}" y2="${n(b.y)}"/>`] : [];
    });
    const label = on(R >= 7, 'fill-white dark:fill-gray-900', 'hidden');
    const dots = now.map((f) => {
      const p = place.get(Number(f.vertex))!;
      const fill = on(f.vertex === source, 'fill-primary-700 dark:fill-primary-400', 'fill-green-700 dark:fill-green-400');
      return `<circle class="${fill}" data-vertex="${n(f.vertex)}" cx="${n(p.x)}" cy="${n(p.y)}" r="${n(R)}"><title>vertex ${n(f.vertex)}: distance ${n(f.distance)}</title></circle>`
        + `<text class="${label}" font-size="${n(R)}" text-anchor="middle" dominant-baseline="central" x="${n(p.x)}" y="${n(p.y)}">${n(f.vertex)}</text>`;
    });
    const words = on(column >= 70, 'fill-gray-900 dark:fill-white', 'hidden');
    // level k leads from column k to column k + 1: its side and cost stand between the two
    const notes = done.map((f) => {
      const x = n(Math.min(W - 34, 20 + column * (Number(f.level) + 1)));
      return `<g data-level="${n(f.level)}" data-side="${side(f)}"><title>level ${n(f.level)}: found ${side(f)}, ${n(f.examined)} links examined, ${n(f.found)} vertices found</title>`
        + `<path class="${on(f.direction === 'up', 'fill-amber-600 dark:fill-amber-400', 'fill-primary-700 dark:fill-primary-400')}" d="${on(f.direction === 'up', 'M-6,5 L0,-5 L6,5 z', 'M-6,-5 L0,5 L6,-5 z')}" transform="translate(${x} ${H - 44})"/>`
        + `<text class="${words}" font-size="12" text-anchor="middle" x="${x}" y="${H - 22}">${side(f)}</text>`
        + `<text class="${words}" font-size="12" text-anchor="middle" x="${x}" y="${H - 7}">${n(f.examined)}</text></g>`;
    });
    const cost = done.reduce((s, f) => s + Number(f.examined), 0);
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Distances from vertex ${n(source)} over ${links.length} vertices: ${shown} of ${frames.length} steps shown, ${now.length} vertices reached, ${done.length} levels finished, ${n(cost)} links examined" viewBox="0 0 ${W} ${H}" class="w-full h-auto" data-contract-svg data-contract-frames="${frames.length}" data-contract-shown="${shown}">${lines.join('')}${dots.join('')}${notes.join('')}</svg>`;
  },
  caption(all, at, mode) {
    if (mode !== 'step') return `${all.length} step${on(all.length === 1, '', 's')} in the trace the script emitted.`;
    const f = (all as LevelFrame[])[Math.min(at, all.length) - 1];
    if (!f) return 'Before the first step: no vertex is reached.';
    const what = f.event === 'reach'
      ? on(Number(f.parent) < 0, `the search starts at vertex ${n(f.vertex)}, distance 0`, `vertex ${n(f.vertex)} is reached from vertex ${n(f.parent)}, distance ${n(f.distance)}`)
      : `level ${n(f.level)} is finished ${side(f)}: from ${n(f.frontier)} on the frontier, ${n(f.examined)} links examined, ${n(f.found)} found`;
    return `Step ${f.step} of ${all.length}: ${what}.`;
  },
};
