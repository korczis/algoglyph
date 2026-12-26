// The view of the `averaged-segments` trace adapter (welch-psd): the signal as grey stems and below it a bar for
// every segment read, where it lies in the signal, the darker the more power it has. Overlapping segments
// lie in rows of their own. Discovered by src/contract/views.ts. Numbers and fixed words only.
import type { ContractView } from '../views';

export const ADAPTER = 'averaged-segments';

interface Step { n: number; start: number; power: number; strongest: number }
const W = 640;
const TOP = 90;
const ROW = 12;
const f = (v: number): string => v.toFixed(2);

export const view: ContractView = {
  svg(input, frames, upto) {
    const all = frames as Step[];
    const shown = all.slice(0, Math.max(0, Math.min(upto, all.length)));
    const { samples: given, segment } = (input ?? {}) as { samples?: unknown; segment?: unknown };
    const samples = (Array.isArray(given) ? given : []).map((v) => Number(v) || 0);
    const long = Number(segment) || 1;
    const high = samples.reduce((m, v) => Math.max(m, Math.abs(v)), 0) || 1;
    const most = all.reduce((m, u) => Math.max(m, u.power), 0) || 1;
    const slot = W / Math.max(1, samples.length);
    const rows = Math.max(1, Math.min(4, Math.ceil(long / Math.max(1, (all[1]?.start ?? long)))));
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="The signal, and below it a bar for every segment averaged, darker for more power" viewBox="0 0 ${W} ${TOP + rows * ROW}" class="w-full h-auto">`
      + samples.map((v, n) => { const tall = (Math.abs(v) / high) * (TOP / 2 - 4); return `<rect class="fill-gray-400 dark:fill-gray-500" x="${f((n + 0.2) * slot)}" width="${f(slot * 0.6)}" y="${f(v < 0 ? TOP / 2 : TOP / 2 - tall)}" height="${f(tall)}"/>`; }).join('')
      + shown.map((u) => `<rect class="fill-green-600 dark:fill-green-500" data-segment="${f(u.n)}" opacity="${f(0.2 + (0.8 * Math.max(0, u.power)) / most)}" x="${f(u.start * slot)}" width="${f(long * slot - 1)}" y="${f(TOP + (Math.abs(Math.round(u.n)) % rows) * ROW + 1)}" height="${ROW - 2}"/>`).join('')
      + '</svg>';
  },
  caption(frames, at, mode) {
    if (mode !== 'step') return `${frames.length} segments in the trace the script emitted.`;
    const u = (frames as Step[])[Math.max(0, Math.min(at, frames.length) - 1)];
    return u ? `Segment ${Math.round(u.n) + 1} of ${frames.length}: from sample ${Math.round(u.start) + 1}, power ${u.power.toPrecision(4)}, strongest at place ${Math.round(u.strongest)}.` : 'No segment read yet.';
  },
};
