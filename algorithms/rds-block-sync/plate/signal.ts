// A station's name sent in blocks of 26 bits through a channel that turns some of them: which blocks come
// through, which are repaired, and which only seem to, counted over hundreds of groups and held against
// what the code's own table of bursts says.
import { fmtInt, FRAME, type Meter, type SignalKernel, type View } from '../../../src/engines/signal/trace';
import { mulberry32 } from '../../../src/engines/signal/input';

const BLOCK = 26;
const WORDS = [0x0fc, 0x198, 0x168, 0x1b4];
const NAME = 'GLYPH FM';
const PI = 0x232a;
const GROUPS = 1500;
/** Groups drawn, one column each. */
const SHOWN = 30;
const VIEWS = 30;

/** The remainder of a word of 26 bits by the generator. */
export function remainder(word: number): number {
  let r = word;
  for (let i = 25; i >= 10; i--) if ((r >> i) & 1) r ^= 0x5b9 << (i - 10);
  return r;
}

/** A block as the station sends it. */
export const encode = (data: number, word: number): number => (data << 10) | (remainder(data << 10) ^ word);

/** syndrome -> the burst that leaves it, for bursts of up to `most` bits. */
export function bursts(most: number): Map<number, number> {
  const table = new Map<number, number>();
  for (let len = 1; len <= most; len++) {
    for (let mid = 0; mid < 2 ** Math.max(0, len - 2); mid++) {
      const burst = len === 1 ? 1 : (1 << (len - 1)) | (mid << 1) | 1;
      for (let after = 0; after + len <= BLOCK; after++) table.set(remainder(burst << after), burst << after);
    }
  }
  return table;
}

const ones = (v: number): number => { let n = 0; for (let r = v; r; r &= r - 1) n++; return n; };

/** How likely a block comes through right when every bit is wrong with the chance p: no error, or a burst in the table. */
export function rightChance(p: number, table: Map<number, number>): number {
  let sum = (1 - p) ** BLOCK;
  for (const burst of table.values()) { const w = ones(burst); sum += p ** w * (1 - p) ** (BLOCK - w); }
  return sum;
}

export type Fate = 'good' | 'repaired' | 'lost' | 'false';

/** What the receiver makes of a block that came in with these errors. */
export function receive(sent: number, errors: number, word: number, table: Map<number, number>): { fate: Fate; data: number } {
  const wrong = remainder(sent ^ errors) ^ word;
  if (wrong === 0) return { fate: errors ? 'false' : 'good', data: (sent ^ errors) >> 10 };
  const burst = table.get(wrong);
  if (burst === undefined) return { fate: 'lost', data: -1 };
  return { fate: burst === errors ? 'repaired' : 'false', data: (sent ^ errors ^ burst) >> 10 };
}

const TONES: Record<Fate, number> = { good: 0.75, repaired: 0.5, lost: -1, false: 0.05 };
const percent = (v: number): string => `${(100 * v).toFixed(2)} %`;

export const kernel: SignalKernel = {
  aspect: 16 / 9,
  params: [
    { kind: 'range', key: 'errors', label: 'Bits turned (%)', min: 0, max: 10, step: 0.5, value: 2 },
    { kind: 'range', key: 'repair', label: 'Bursts repaired, up to (bits)', min: 0, max: 5, step: 1, value: 2 },
  ],
  *run(params, seed, meter: Meter): Generator<View | null> {
    const p = Number(params.errors) / 100;
    const table = bursts(Number(params.repair));
    const rnd = mulberry32(seed);
    const name = Array.from({ length: 8 }, () => '_');
    const fates: Fate[] = [];
    const tally: Record<Fate, number> = { good: 0, repaired: 0, lost: 0, false: 0 };
    const spelled: string[] = [];
    let whole = -1;
    for (let g = 0; g < GROUPS; g++) {
      const segment = g % 4;
      const data = [PI, 0x0408 | segment, 0xe0cd, (NAME.charCodeAt(2 * segment) << 8) | NAME.charCodeAt(2 * segment + 1)];
      const got = data.map((d, b) => {
        let errors = 0;
        for (let i = 0; i < BLOCK; i++) if (rnd() < p) errors |= 1 << i;
        const r = receive(encode(d, WORDS[b]), errors, WORDS[b], table);
        fates.push(r.fate);
        tally[r.fate]++;
        return r.data;
      });
      if (got[1] >= 0 && got[1] >> 12 === 0 && got[3] >= 0) {
        const s = 2 * (got[1] & 3);
        [got[3] >> 8, got[3] & 0xff].forEach((c, i) => { name[s + i] = c >= 32 && c <= 126 ? String.fromCharCode(c) : '?'; });
      }
      const now = name.join('');
      if (whole < 0 && now === NAME) whole = g + 1;
      if (g < SHOWN) spelled.push(now);
      if (g % 500 === 499) yield null;
    }
    const blocks = 4 * GROUPS;
    meter.add(FRAME, blocks);
    const right = (tally.good + tally.repaired) / blocks;
    const law = rightChance(p, table);
    const plain = (1 - p) ** BLOCK;
    const curve = (of: (q: number) => number): [number, number][] => Array.from({ length: 101 }, (_, i) => [i / 10, 100 * of(i / 1000)]);
    for (let v = 1; v <= VIEWS; v++) {
      const upto = Math.round((SHOWN * v) / VIEWS);
      const dots: { x: number; y: number; tone: number; r: number }[] = [];
      const share: number[] = [];
      let through = 0;
      for (let k = 0; k < 4 * upto; k++) {
        dots.push({ x: Math.floor(k / 4), y: 3 - (k % 4), tone: TONES[fates[k]], r: fates[k] === 'lost' ? 2 : 4 });
        if (fates[k] === 'good' || fates[k] === 'repaired') through++;
        if (k % 4 === 3) share.push((k - 3) / 4, (100 * through) / (k + 1));
      }
      yield {
        layout: [[0], [1]],
        panels: [
          { kind: 'xy', title: `the blocks as they come in; the name so far: ${spelled[upto - 1]}`, range: [-1, SHOWN, -0.7, 4.8], xLabel: 'group', yLabel: 'block D, C, B, A', dots },
          { kind: 'xy', title: 'blocks through and right, so far, against what the code promises', range: [-1, SHOWN, 0, 105], xLabel: 'group', yLabel: '%', lines: [{ pts: [0, 100 * law, SHOWN, 100 * law], tone: -1 }, { pts: share, tone: 0.75, weight: 1.5 }] },
        ],
        stats: [
          { label: 'Name received', value: spelled[upto - 1] },
          { label: 'Name complete after', value: whole < 0 ? 'never' : `${fmtInt(whole)} groups` },
          { label: 'Blocks right (measured)', value: percent(right) },
          { label: 'By the table of bursts', value: percent(law) },
          { label: 'Without any repair', value: percent(plain) },
          { label: 'Blocks repaired', value: percent(tally.repaired / blocks) },
          { label: 'Blocks passed with wrong data', value: percent(tally.false / blocks) },
          { label: 'Blocks lost', value: percent(tally.lost / blocks) },
        ],
        counts: meter.snapshot(),
        chart: { title: 'Blocks that come through right', x: { label: 'bits turned (%)' }, y: { label: 'blocks (%)' },
          series: [{ name: 'with this repair', points: curve((q) => rightChance(q, table)) }, { name: 'without', points: curve((q) => (1 - q) ** BLOCK) }, { name: 'measured', points: [[100 * p, 100 * right]] }] },
      };
    }
  },
};
