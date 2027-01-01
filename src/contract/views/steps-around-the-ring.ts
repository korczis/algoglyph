// The view of the `steps-around-the-ring` trace adapter (metropolis-hastings): for every state its share of the
// weight as an outline and its share of the visits so far as a green bar in it, with a mark over the state the
// walk stands on. Discovered by src/contract/views.ts. Numbers and fixed words only.
import type { ContractView } from '../views';

export const ADAPTER = 'steps-around-the-ring';

interface Step { from: number; to: number; chance: number; taken: boolean }
const W = 640;
const H = 180;
const TOP = 20;
const f = (v: number): string => v.toFixed(2);

export const view: ContractView = {
  svg(input, frames, upto) {
    const all = frames as Step[];
    const shown = all.slice(0, Math.max(0, Math.min(upto, all.length)));
    const given = (input as { weights?: unknown } | null)?.weights;
    const weights = (Array.isArray(given) ? given : []).map((w) => (Number(w) > 0 && Number.isFinite(Number(w)) ? Number(w) : 0));
    const total = weights.reduce((s, w) => s + w, 0) || 1;
    const visits = weights.map(() => 0);
    for (const s of shown) visits[s.taken ? s.to : s.from]++;
    const high = Math.max(...weights.map((w) => w / total), ...visits.map((v) => v / Math.max(1, shown.length)), 1e-9);
    const slot = W / Math.max(1, weights.length);
    const bar = (k: number, share: number, look: string): string => `<rect ${look} x="${f((k + 0.1) * slot)}" width="${f(slot * 0.8)}" y="${f(H - (share / high) * (H - TOP))}" height="${f((share / high) * (H - TOP))}"/>`;
    const last = shown.at(-1);
    const here = last ? (last.taken ? last.to : last.from) : -1;
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="For every state an outline as high as its share of the weight and a bar as high as its share of the visits; a mark stands over the state the walk is on" viewBox="0 0 ${W} ${H}" class="w-full h-auto">`
      + visits.map((v, k) => bar(k, v / Math.max(1, shown.length), 'class="fill-green-600 dark:fill-green-500"')).join('')
      + weights.map((w, k) => bar(k, w / total, `data-state="${k}" fill="none" stroke-width="1.5" class="stroke-gray-900 dark:stroke-white"`)).join('')
      + (here >= 0 ? `<circle class="fill-gray-900 dark:fill-white" cx="${f((here + 0.5) * slot)}" cy="9" r="6"/>` : '')
      + '</svg>';
  },
  caption(frames, at, mode) {
    if (mode !== 'step') return `${frames.length} steps in the trace the script emitted.`;
    const k = Math.max(0, Math.min(at, frames.length) - 1);
    const s = (frames as Step[])[k];
    return s ? `Step ${k + 1} of ${frames.length}: from state ${s.from} to ${s.to} with the chance ${s.chance.toFixed(4)}, ${s.taken ? 'taken' : 'not taken'}.` : 'No step made yet.';
  },
};
