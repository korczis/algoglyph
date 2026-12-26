// The view of the `flanged-samples` trace adapter (flanger-chorus): every sample that came in as a grey stem and, beside it,
// the value that went out as a green one; below them the delay as a line.
// Discovered by src/contract/views.ts. Numbers and fixed words only.
import type { ContractView } from '../views';

export const ADAPTER = 'flanged-samples';

interface Step { n: number; late: number; copy: number; fed: number; value: number }
const W = 640;
const H = 140;
/** The strip under the stems, for the delay. */
const STRIP = 40;
const f = (v: number): string => v.toFixed(2);

export const view: ContractView = {
  svg(input, frames, upto) {
    const all = frames as Step[];
    const shown = all.slice(0, Math.max(0, Math.min(upto, all.length)));
    const given = (input as { samples?: unknown } | null)?.samples;
    const samples = Array.isArray(given) ? given.map(Number) : [];
    const high = Math.max(samples.reduce((m, v) => Math.max(m, Math.abs(v)), 0), all.reduce((m, u) => Math.max(m, Math.abs(u.value)), 0)) || 1;
    const slot = W / Math.max(1, all.length);
    const stem = (at: number, v: number, tone: string, mark: string): string => {
      const tall = (Math.abs(v) / high) * (H / 2 - 6);
      return `<rect class="${tone}"${mark} x="${f(at * slot)}" width="${f(slot * 0.36)}" y="${f(v < 0 ? H / 2 : H / 2 - tall)}" height="${f(tall)}"/>`;
    };
    const least = all.reduce((m, u) => Math.min(m, u.late), Infinity);
    const most = all.reduce((m, u) => Math.max(m, u.late), -Infinity);
    const line = shown.map((u) => `${f((u.n + 0.5) * slot)},${f(H + STRIP - 4 - ((u.late - least) / (most - least || 1)) * (STRIP - 8))}`).join(' ');
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="For every sample two bars from the middle: what came in, grey, and what went out, green; below them the delay as a line" viewBox="0 0 ${W} ${H + STRIP}" class="w-full h-auto">`
      + `<line class="stroke-gray-400 dark:stroke-gray-500" x1="0" x2="${W}" y1="${H / 2}" y2="${H / 2}"/>`
      + samples.slice(0, all.length).map((v, n) => stem(n + 0.12, v, 'fill-gray-400 dark:fill-gray-500', '')).join('')
      + shown.map((u) => stem(u.n + 0.52, u.value, 'fill-green-600 dark:fill-green-500', ` data-sample="${f(u.n)}"`)).join('')
      + `<polyline class="stroke-blue-600 dark:stroke-blue-500" fill="none" stroke-width="2" points="${line}"/>`
      + '</svg>';
  },
  caption(frames, at, mode) {
    if (mode !== 'step') return `${frames.length} samples in the trace the script emitted.`;
    const u = (frames as Step[])[Math.max(0, Math.min(at, frames.length) - 1)];
    return u ? `Sample ${Math.round(u.n) + 1} of ${frames.length}: the line is read ${u.late.toFixed(3)} samples back and gives ${u.copy.toFixed(4)}; ${u.fed.toFixed(4)} is fed in, ${u.value.toFixed(4)} goes out.` : 'No sample read yet.';
  },
};
