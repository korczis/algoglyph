// The view of the `rows-so-far` trace adapter (evenly-spaced-lines): every line of the request along the
// frequencies, those of the row high and filled, the others short, and the places of the row under them.
// Discovered by src/contract/views.ts. Numbers and fixed words only.
import type { ContractView } from '../views';

export const ADAPTER = 'rows-so-far';

interface Step { from: number; to: number; spacing: number; start: number; at: number[] }
const W = 640;
const H = 150;
const EDGE = 16;
const FOOT = 104;
/** More places than this are not drawn: they would run together. */
const PLACES = 200;

const numbers = (v: unknown): number[] => (Array.isArray(v) ? v.filter((x): x is number => Number.isFinite(x)) : []);
const khz = (hz: number): string => (Math.round(hz / 10) / 100).toFixed(2);

export const view: ContractView = {
  svg(input, frames, upto) {
    const row = (frames as Step[])[Math.min(upto, frames.length) - 1];
    const given = numbers((input as { lines?: unknown } | null)?.lines);
    const all = [...given, ...(row?.at ?? [])];
    const low = all.reduce((a, b) => Math.min(a, b), Infinity);
    const span = Math.max(1, all.reduce((a, b) => Math.max(a, b), -Infinity) - low);
    const x = (hz: number): string => (EDGE + ((hz - low) / span) * (W - 2 * EDGE)).toFixed(1);
    const mine = new Set(row?.at);
    const stroke = (hz: number, top: number, look: string, kind: string): string => `<line class="${look}" data-${kind} x1="${x(hz)}" x2="${x(hz)}" y1="${top}" y2="${FOOT}" stroke-width="3" stroke-linecap="round"/>`;
    const places = row && row.spacing > 0 ? Math.min(PLACES, Math.round((row.at[row.at.length - 1] - row.start) / row.spacing) + 1) : 0;
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="The lines along the frequencies: high where they are of the row, short where they are not, with the places of the row as ticks below and a dot over the two lines that suggested it" viewBox="0 0 ${W} ${H}" class="w-full h-auto">`
      + `<line class="stroke-gray-300 dark:stroke-gray-600" x1="0" x2="${W}" y1="${FOOT}" y2="${FOOT}"/>`
      + given.filter((hz) => !mine.has(hz)).map((hz) => stroke(hz, 70, 'stroke-gray-500 dark:stroke-gray-400', 'stranger')).join('')
      + (row?.at ?? []).map((hz) => stroke(hz, 28, 'stroke-green-600 dark:stroke-green-500', 'line')).join('')
      + Array.from({ length: places }, (_, k) => `<line class="stroke-gray-900 dark:stroke-white" data-place x1="${x(row.start + k * row.spacing)}" x2="${x(row.start + k * row.spacing)}" y1="${FOOT + 4}" y2="${FOOT + 14}"/>`).join('')
      + (row ? [row.from, row.to] : []).map((hz) => `<circle class="fill-gray-900 dark:fill-white" cx="${x(hz)}" cy="14" r="5"/>`).join('')
      + (row ? `<text class="fill-gray-900 dark:fill-white" x="${W / 2}" y="${H - 8}" text-anchor="middle" font-size="16">${khz(row.spacing)} kHz apart</text>` : '')
      + '</svg>';
  },
  caption(frames, at, mode) {
    if (!frames.length) return 'No two lines suggest a row.';
    if (mode !== 'step') return `${frames.length} ${frames.length === 1 ? 'row was' : 'rows were'} the best so far in the trace the script emitted.`;
    const k = Math.max(1, Math.min(at, frames.length));
    const s = (frames as Step[])[k - 1];
    return `Row ${k} of ${frames.length}: ${s.at.length} lines ${khz(s.spacing)} kHz apart, suggested by the lines at ${khz(s.from)} and ${khz(s.to)} kHz.`;
  },
};
