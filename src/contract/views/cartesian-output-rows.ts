// The view of the `cartesian-output-rows` trace adapter (Cartesian tree sort): one row per key
// written, a green mark at the input position of the node the queue gave up, the nodes already
// written in grey, and in a strip on the right an amber bar as long as the queue after the step,
// on the scale of the widest queue in the trace. Discovered by src/contract/views.ts. Numbers and
// fixed words only.
import type { ContractView } from '../views';

export const ADAPTER = 'cartesian-output-rows';

interface Row { step: number; node: number; key: number; queue: number; comparisons: number }
const W = 640;
const LANE = 520;
const STRIP = 110;
const ROW = 18;
const n = (v: unknown): string => String(Math.round(Number(v)));
const plural = (k: number, word: string): string => `${n(k)} ${word}${k === 1 ? '' : 's'}`;

export const view: ContractView = {
  svg(input, frames, upto) {
    const keys = Array.isArray((input as { keys?: unknown }).keys) ? ((input as { keys: unknown[] }).keys).length : 0;
    const span = Math.max(1, keys);
    const all = frames as Row[];
    const rows = all.slice(0, Math.max(0, Math.min(upto, all.length)));
    const widest = Math.max(1, ...all.map((f) => f.queue));
    const height = 8 + Math.max(1, all.length) * ROW;
    const x = (i: number) => (i / span) * LANE;
    const cell = Math.max(2, LANE / span);
    const out = rows.map((f, i) => {
      const y = 4 + i * ROW;
      const done = rows.slice(0, i).map((g) => `<rect class="fill-gray-300 dark:fill-gray-600" x="${n(x(g.node))}" y="${y}" width="${n(cell)}" height="12"/>`);
      return done.join('')
        + `<rect class="fill-green-600 dark:fill-green-500" x="${n(x(f.node))}" y="${y}" width="${n(cell)}" height="12" data-output="${n(f.step)}"/>`
        + (f.queue > 0 ? `<rect class="fill-amber-400 dark:fill-amber-500" x="${n(W - STRIP)}" y="${y}" width="${n(Math.max(2, (f.queue / widest) * STRIP))}" height="12"/>` : '');
    });
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Cartesian tree sort output steps" viewBox="0 0 ${W} ${height}" class="w-full h-auto">${out.join('')}</svg>`;
  },
  caption(frames, at, mode) {
    if (mode !== 'step') return `${plural(frames.length, 'key')} written in the trace the script emitted.`;
    const f = (frames as Row[])[Math.max(0, Math.min(at, frames.length) - 1)];
    return f ? `Output ${n(f.step)} of ${frames.length}: key ${n(f.key)} from position ${n(f.node)}, ${plural(f.comparisons, 'heap comparison')}, ${plural(f.queue, 'node')} left in the queue` : 'No key written yet.';
  },
};
