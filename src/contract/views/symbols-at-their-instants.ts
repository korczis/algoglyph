// The view of the `symbols-at-their-instants` trace adapter (raised-cosine-pulse-shaping): the line made of the
// symbols sent so far, the pulse of the last one, and a dot at the instant of each. Discovered by
// src/contract/views.ts. Numbers and fixed words only.
import type { ContractView } from '../views';

export const ADAPTER = 'symbols-at-their-instants';

interface Step { symbol: number; at: number; before: number; value: number }
const W = 640;
const H = 200;
const FINE = 8;
const f = (v: number): string => v.toFixed(2);
const within = (v: unknown, lo: number, hi: number, otherwise: number): number => (typeof v === 'number' && v >= lo && v <= hi ? v : otherwise);

/** The pulse t symbols from its middle, for the drawing alone. */
function pulse(t: number, rolloff: number): number {
  const swing = (x: number): number => (Math.abs(x) < 1e-9 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x));
  const u = 2 * rolloff * Math.abs(t);
  return (swing(t) * (Math.PI / 2) * swing((1 - u) / 2)) / (1 + u);
}

export const view: ContractView = {
  svg(input, frames, upto) {
    const given = (input ?? {}) as { reach?: unknown; rolloff?: unknown };
    const [reach, rolloff] = [within(given.reach, 1, 8, 1), within(given.rolloff, 0, 1, 0)];
    const all = frames as Step[];
    const shown = all.slice(0, Math.max(0, Math.min(upto, all.length)));
    const high = 1.4 * (all.reduce((m, s) => Math.max(m, Math.abs(s.value)), 0) || 1);
    const long = 2 * reach + Math.max(0, all.length - 1);
    const x = (t: number): string => f(((t + reach) / long) * W);
    const y = (v: number): string => f(H / 2 - (Math.max(-high, Math.min(high, v)) / high) * (H / 2 - 4));
    const curve = (of: Step[], tone: string, name: string): string => {
      const pts = Array.from({ length: long * FINE + 1 }, (_, i) => {
        const t = i / FINE - reach;
        return `${x(t)},${y(of.reduce((s, u) => s + (Math.abs(t - u.symbol) <= reach ? (u.value - u.before) * pulse(t - u.symbol, rolloff) : 0), 0))}`;
      });
      return `<polyline class="fill-none ${tone}" data-curve="${name}" stroke-width="2" points="${pts.join(' ')}"/>`;
    };
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="The line made of the symbols sent so far, the pulse of the last one, and a dot at the instant of each" viewBox="0 0 ${W} ${H}" class="w-full h-auto">`
      + `<line class="stroke-gray-400 dark:stroke-gray-500" x1="0" x2="${W}" y1="${H / 2}" y2="${H / 2}"/>`
      + (shown.length ? curve(shown.slice(-1), 'stroke-amber-400 dark:stroke-amber-600', 'pulse') + curve(shown, 'stroke-blue-600 dark:stroke-blue-500', 'line') : '')
      + shown.map((s) => `<circle class="fill-green-600 dark:fill-green-500" r="5" cx="${x(s.symbol)}" cy="${y(s.value)}"/>`).join('')
      + '</svg>';
  },
  caption(frames, at, mode) {
    if (mode !== 'step') return `${frames.length} symbols in the trace the script emitted.`;
    const k = Math.max(1, Math.min(at, frames.length));
    const s = (frames as Step[])[k - 1];
    // what stood there before is nothing but rounding: no sign, no digits
    return s ? `Symbol ${k} of ${frames.length} at sample ${Math.round(s.at)}: ${Math.abs(s.before).toFixed(4)} stood there before, ${s.value.toFixed(4)} now.` : 'No symbol yet.';
  },
};
