// The view of the `pendulum-states` trace adapter (foucault-pendulum): the floor seen from above,
// north up, with the bob's track as far as the states shown, the bob, and a circle as wide as the
// farthest state. Discovered by src/contract/views.ts. Numbers and fixed words only: nothing a
// script returns becomes markup.
import type { ContractView } from '../views';

export const ADAPTER = 'pendulum-states';

interface Row { step: number; k: number; t: number; x: number; y: number; energy: number; j: number }
const W = 640;
const H = 320;
const R = 145;
const f = (v: number): string => v.toFixed(1);

export const view: ContractView = {
  svg(_input, frames, upto) {
    const all = frames as Row[];
    const far = Math.max(...all.map((r) => Math.hypot(r.x, r.y)), 0) || 1;
    const at = (r: Row): string => `${f(W / 2 + (R * r.x) / far)},${f(H / 2 - (R * r.y) / far)}`;
    const shown = all.slice(0, Math.max(0, upto));
    const out = [
      `<circle class="stroke-gray-300 dark:stroke-gray-600" fill="none" cx="${W / 2}" cy="${H / 2}" r="${R}"/>`,
      `<path class="stroke-gray-300 dark:stroke-gray-600" d="M${W / 2 - R} ${H / 2}H${W / 2 + R}M${W / 2} ${H / 2 - R}V${H / 2 + R}"/>`,
      `<text class="fill-gray-900 dark:fill-white" font-size="20" x="${W / 2 + R + 8}" y="${H / 2 + 7}">E</text>`,
      `<text class="fill-gray-900 dark:fill-white" font-size="20" x="${W / 2 + 8}" y="${H / 2 - R + 20}">N</text>`,
      `<polyline class="stroke-green-600 dark:stroke-green-500" fill="none" stroke-width="2" points="${shown.map(at).join(' ')}"/>`,
    ];
    const now = shown.at(-1);
    if (now) {
      const [x, y] = at(now).split(',');
      out.push(`<line class="stroke-gray-500 dark:stroke-gray-400" x1="${W / 2}" y1="${H / 2}" x2="${x}" y2="${y}"/>`);
      out.push(`<circle data-bob class="fill-blue-600 dark:fill-blue-500" cx="${x}" cy="${y}" r="8"/>`);
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="The bob's track on the floor seen from above, north up" viewBox="0 0 ${W} ${H}" class="w-full h-auto">${out.join('')}</svg>`;
  },
  caption(frames, at, mode) {
    if (mode !== 'step') return `${frames.length} state${frames.length === 1 ? '' : 's'} in the trace the script emitted.`;
    const r = (frames as Row[])[Math.max(0, Math.min(at, frames.length) - 1)];
    if (!r) return 'No state yet.';
    const n = (v: number): string => v.toPrecision(4);
    return `State ${r.step} of ${frames.length}: after ${r.k} steps, ${n(r.t)} s, the bob is at x ${n(r.x)}, y ${n(r.y)}; energy ${r.energy.toPrecision(9)}, J ${r.j.toPrecision(9)}`;
  },
};
