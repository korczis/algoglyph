// The view of the `posterior-mean-steps` trace adapter (bayes-update): the posterior mean after each
// observation as a polyline in [0, 1]. Discovered by src/contract/views.ts. Numbers and fixed words only.
import type { ContractView } from '../views';

export const ADAPTER = 'posterior-mean-steps';

interface Row { step: number; mean: number }
const W = 640;
const H = 120;
const f = (v: number): string => (Math.round(v * 100) / 100).toFixed(2);

export const view: ContractView = {
  svg(_input, frames, upto) {
    const rows = (frames as Row[]).slice(0, Math.max(0, Math.min(upto, frames.length)));
    const span = Math.max(1, frames.length - 1);
    const pts = rows.map((r, i) => `${f((i / span) * (W - 8) + 4)},${f(H - 4 - Math.min(1, Math.max(0, r.mean)) * (H - 8))}`);
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Posterior mean after each observation" viewBox="0 0 ${W} ${H}" class="w-full h-auto">`
      + `<line class="stroke-gray-300 dark:stroke-gray-600" x1="0" x2="${W}" y1="${H - 4}" y2="${H - 4}"/>`
      + (pts.length ? `<polyline fill="none" class="stroke-green-600 dark:stroke-green-500" stroke-width="2" points="${pts.join(' ')}"/>` : '')
      + '</svg>';
  },
  caption(frames, at, mode) {
    if (mode !== 'step') return `${frames.length} posterior mean${frames.length === 1 ? '' : 's'} in the trace the script emitted.`;
    const r = (frames as Row[])[Math.max(0, Math.min(at, frames.length) - 1)];
    return r ? `Observation ${r.step} of ${frames.length}: posterior mean ${r.mean.toFixed(4)}` : 'No observation yet.';
  },
};
