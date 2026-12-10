// The probe map of a binary search, drawn from the trace the algorithm itself emitted (frames from
// the contract's adapter, src/contract/registry.mjs): the keys as bars, the key looked for as a
// line, and one row per probe made so far with the interval still in play and the middle probed.
// Pure: it returns SVG markup of numbers and fixed words only, so nothing a script returns can
// become markup; test/contract-view.test.ts.
import type { Frame } from './registry.mjs';

const W = 640;
const TOP = 52;
const ROW = 16;

const num = (v: number): string => String(Math.round(v * 100) / 100);

export interface ProbeView {
  keys: readonly number[];
  key: number;
  frames: readonly Frame[];
  /** How many of the frames are drawn (the step the reader is at). */
  upto: number;
}

/** The SVG of a search at `upto` probes. */
export function probeSvg(v: ProbeView): string {
  const n = Math.max(1, v.keys.length);
  const cw = W / n;
  const shown = v.frames.slice(0, Math.max(0, Math.min(v.upto, v.frames.length)));
  const height = TOP + Math.max(1, v.frames.length) * ROW + 6;
  const top = Math.max(...v.keys, v.key, 1);
  const bottom = Math.min(...v.keys, v.key, 0);
  const span = Math.max(1, top - bottom);
  const y = (value: number) => 44 - ((value - bottom) / span) * 36;
  const hit = shown.find((f) => f.went === 'found');
  const out: string[] = [];
  v.keys.forEach((k, i) => {
    const found = hit && hit.mid === i;
    const cls = found ? 'fill-green-600 dark:fill-green-500' : 'fill-gray-300 dark:fill-gray-600';
    out.push(`<rect class="${cls}" data-key="${i}" x="${num(i * cw + 0.5)}" y="${num(y(k))}" width="${num(Math.max(cw - 1, 0.5))}" height="${num(46 - y(k))}"/>`);
  });
  out.push(`<line class="stroke-red-600 dark:stroke-red-400" stroke-dasharray="4 3" x1="0" x2="${W}" y1="${num(y(v.key))}" y2="${num(y(v.key))}" data-key-line="${num(v.key)}"/>`);
  shown.forEach((f, i) => {
    const cy = TOP + i * ROW + ROW / 2;
    const band = `<rect class="fill-primary-200 dark:fill-primary-900" data-band="${i + 1}" x="${num(f.lo * cw)}" y="${num(cy - 6)}" width="${num((f.hi - f.lo + 1) * cw)}" height="12" rx="2"/>`;
    const dot = f.went === 'found' ? 'fill-green-600 dark:fill-green-500' : 'fill-primary-700 dark:fill-primary-400';
    out.push(band, `<circle class="${dot}" data-probe="${i + 1}" data-went="${f.went}" cx="${num((f.mid + 0.5) * cw)}" cy="${num(cy)}" r="4"><title>probe ${f.probe}: ${f.lo}..${f.hi}, middle ${f.mid} holds ${f.value}, went ${f.went}</title></circle>`);
  });
  const label = `Probe map: ${v.keys.length} keys, looking for ${v.key}; ${shown.length} of ${v.frames.length} probes shown`;
  return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${label}" viewBox="0 0 ${W} ${height}" class="w-full h-auto" data-contract-svg data-contract-frames="${v.frames.length}" data-contract-shown="${shown.length}">${out.join('')}</svg>`;
}

/** One line about the probe the reader is at (0 is before the first probe). */
export function caption(frames: readonly Frame[], at: number): string {
  if (at <= 0) return frames.length ? `Before the first probe: the key may be anywhere in 0..${frames[0].hi}.` : 'The run emitted no probes.';
  const f = frames[Math.min(at, frames.length) - 1];
  const verb = f.went === 'found' ? 'found the key' : f.went === 'left' ? 'the key is smaller: continue left' : 'the key is larger: continue right';
  return `Probe ${f.probe} of ${frames.length}: the interval ${f.lo}..${f.hi}, middle ${f.mid} holds ${f.value}, ${verb}.`;
}
