// The view of the `envelope-samples` trace adapter (am-envelope-detector): the envelope as a dot a
// sample with the carrier through it above, and the audio, in carriers, as a line below, drawn as far
// as the samples shown. Discovered by src/contract/views.ts. Numbers and fixed words only.
import type { ContractView } from '../views';

export const ADAPTER = 'envelope-samples';

interface Step { n: number; envelope: number; carrier: number; audio: number }
const W = 640;
const H = 90;
const f = (v: number): string => v.toFixed(2);

export const view: ContractView = {
  svg(_input, frames, upto) {
    const all = frames as Step[];
    const shown = all.slice(0, Math.max(0, Math.min(upto, all.length)));
    const top = Math.max(...all.map((u) => u.envelope), 0) || 1;
    const loud = Math.max(...all.map((u) => Math.abs(u.audio)), 0) || 1;
    const at = (n: number): string => f(((n + 0.5) / Math.max(1, all.length)) * W);
    const up = (v: number): string => f(H - 4 - (v / top) * (H - 8));
    const line = (y: number): string => `<line class="stroke-gray-300 dark:stroke-gray-600" x1="0" x2="${W}" y1="${y}" y2="${y}"/>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="The envelope and its carrier above, the audio below" viewBox="0 0 ${W} ${2 * H}" class="w-full h-auto">`
      + line(H) + line(H * 1.5)
      + shown.map((u) => `<circle class="fill-gray-500 dark:fill-gray-400" data-sample="${f(u.n)}" cx="${at(u.n)}" cy="${up(u.envelope)}" r="2.5"/>`).join('')
      + `<polyline fill="none" class="stroke-gray-500 dark:stroke-gray-400" stroke-width="1.5" points="${shown.map((u) => `${at(u.n)},${up(u.carrier)}`).join(' ')}"/>`
      + `<polyline fill="none" class="stroke-green-600 dark:stroke-green-500" stroke-width="2" points="${shown.map((u) => `${at(u.n)},${f(H * 1.5 - (u.audio / loud) * (H / 2 - 6))}`).join(' ')}"/>`
      + '</svg>';
  },
  caption(frames, at, mode) {
    if (mode !== 'step') return `${frames.length} samples in the trace the script emitted.`;
    const u = (frames as Step[])[Math.max(0, Math.min(at, frames.length) - 1)];
    return u ? `Sample ${Math.round(u.n) + 1} of ${frames.length}: envelope ${u.envelope.toFixed(3)}, carrier ${u.carrier.toFixed(3)}, audio ${u.audio.toFixed(3)}.` : 'No sample read yet.';
  },
};
