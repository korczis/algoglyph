// PCG32 drawn bit by bit: one row per word, on the left the eight lowest bits of the state, on the
// right those of the word read from that state. The state's lowest bits repeat every 2, 4, 8, ... words and show as
// stripes; in the word no column does. The chart measures it: how often a bit agrees with itself as
// many words later as the state's bit takes to repeat.
import { fmt, int, type Layer, type NumericKernel, type NumericRun, type XY } from '../../../src/engines/numeric/trace';

const MULTIPLIER = 6_364_136_223_846_793_005n;
const WRAP = (1n << 64n) - 1n;

export interface Word { state: bigint; folded: number; turn: number; word: number }

/** The first n words of a seed on a stream, with the state each is read from. */
export function words(seed: number, stream: number, n: number): Word[] {
  const c = (BigInt(stream) << 1n) | 1n;
  let s = ((c + BigInt(seed)) * MULTIPLIER + c) & WRAP;
  const out: Word[] = [];
  for (let i = 0; i < n; i++) {
    const folded = Number((((s >> 18n) ^ s) >> 27n) & 0xffffffffn);
    const turn = Number(s >> 59n);
    out.push({ state: s, folded, turn, word: ((folded >>> turn) | (folded << (32 - turn))) >>> 0 });
    s = (s * MULTIPLIER + c) & WRAP;
  }
  return out;
}

const low = (s: bigint): number => Number(s & 0xffffffffn);
const bit = (v: number, k: number): number => (v >>> k) & 1;

/** How often bit k of a list agrees with itself `lag` places on, from 0 to 1. */
export function agreement(values: number[], k: number, lag: number): number {
  let same = 0;
  for (let i = lag; i < values.length; i++) if (bit(values[i], k) === bit(values[i - lag], k)) same++;
  return same / (values.length - lag);
}

/** The bits whose repeat the chart measures: bit k of the state comes back after 2^(k+1) words. */
export const MEASURED_BITS = 11;
const SAMPLE = 6144;

const hex = (v: bigint | number, digits: number): string => v.toString(16).padStart(digits, '0');

/** The lowest bits drawn: as many as repeat within the longest picture. */
export const DRAWN_BITS = 8;

export const kernel: NumericKernel = {
  params: [
    { kind: 'range', key: 'stream', label: 'Stream', min: 0, max: 100, step: 1, value: 54, rebuild: true },
    { kind: 'range', key: 'n', label: 'Words', min: 16, max: 256, step: 16, value: 64, rebuild: true },
  ],
  aspect: 16 / 9,
  run({ seed, params }): NumericRun {
    const n = Math.round(Number(params.n ?? 64));
    const all = words(seed, Math.round(Number(params.stream ?? 54)), SAMPLE);
    const shown = all.slice(0, n);
    // the highest bit on the left, as a number is written
    const raster = (f: (w: Word) => number): number[] => shown.flatMap((w) => Array.from({ length: DRAWN_BITS }, (_, k) => bit(f(w), DRAWN_BITS - 1 - k)));
    const left = raster((w) => low(w.state));
    const right = raster((w) => w.word);
    const states = all.map((w) => low(w.state));
    const outs = all.map((w) => w.word);
    const curve = (values: number[]): XY[] => Array.from({ length: MEASURED_BITS }, (_, k) => [k, agreement(values, k, 2 ** (k + 1))]);
    const ofState = curve(states);
    const ofWord = curve(outs);
    const steps = shown.map((w, i) => {
      const grid = (values: number[], panel: number): Layer => ({ kind: 'grid', panel, rows: n, cols: DRAWN_BITS, values, lo: 0, hi: 1, rowsShown: i + 1 });
      return {
        layers: [grid(left, 0), grid(right, 1)],
        stats: [
          { label: 'Words read', value: int(i + 1) },
          { label: 'State', value: `${hex(w.state >> 32n, 8)} ${hex(low(w.state), 8)}` },
          { label: 'Folded', value: hex(w.folded, 8) },
          { label: 'Turned right by', value: `${w.turn}, the top five bits` },
          { label: 'Word', value: `${hex(w.word, 8)} = ${int(w.word)}` },
          { label: 'Lowest bit, 2 words on', value: `the same in ${fmt(100 * ofState[0][1])} % of the states, ${fmt(100 * ofWord[0][1])} % of the words` },
        ],
      };
    });
    return {
      panels: [
        { title: 'The state, its 8 lowest bits', x: [0, DRAWN_BITS], y: [0, n] },
        { title: 'The word, its 8 lowest bits', x: [0, DRAWN_BITS], y: [0, n] },
      ],
      steps,
      chart: {
        title: "How often a bit repeats after the state's own period",
        x: { label: 'bit, 0 is the lowest' }, y: { label: 'share of equal pairs' },
        series: [{ name: 'State', points: ofState }, { name: 'Word', points: ofWord }],
      },
    };
  },
};
