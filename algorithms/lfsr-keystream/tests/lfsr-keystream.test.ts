// The register package against the plate's kernel, a walk over every state, and an attack that
// recovers the taps from the keystream alone.
import { describe, expect, it } from 'vitest';
import cases from '../cases.json';
import { ints, runChecked } from '../../../test/support/package';
import { TAPS, step } from '../../../src/kernels/string/lfsr-keystream';

type Input = { width: number; taps: number[]; state: number; message: number[] };
type Result = { period: number; keystream: number[]; cipher: number[] };
const lfsr = async (input: Input) => (await runChecked('lfsr-keystream', input)) as unknown as Result;

/** Berlekamp–Massey: the length of the shortest register that gives these bits, and its taps. */
function shortestRegister(s: number[]): { length: number; taps: number[] } {
  let c = [1];
  let b = [1];
  let length = 0;
  let gap = 1;
  for (let n = 0; n < s.length; n++) {
    let d = s[n];
    for (let i = 1; i <= length; i++) d ^= (c[i] ?? 0) & s[n - i];
    if (!d) { gap++; continue; }
    const before = c;
    c = Array.from({ length: Math.max(c.length, b.length + gap) }, (_, i) => (c[i] ?? 0) ^ (b[i - gap] ?? 0));
    if (2 * length <= n) { length = n + 1 - length; b = before; gap = 1; } else gap++;
  }
  return { length, taps: c.flatMap((v, i) => (v && i ? [i] : [])) };
}

describe('lfsr-keystream (algorithm.rhai)', () => {
  it('gives every reference case', async () => {
    for (const c of cases.cases) {
      const r = await lfsr(c.input);
      expect([r.period, r.keystream], c.id).toEqual([c.expect.period, c.expect.keystream]);
    }
  });

  it('has the full period 2^w − 1 with the taps of the plate, and its keystream', async () => {
    for (let w = 3; w <= 16; w++) {
      const input = { width: w, taps: TAPS[w], state: 5, message: [0, 255, 170] };
      const r = await lfsr(input);
      expect(r.period, `width ${w}`).toBe(2 ** w - 1);
      const want: number[] = [];
      for (let s = 5; want.length < 24;) {
        const [out, next] = step(s, w, TAPS[w]);
        want.push(out);
        s = next;
      }
      expect(r.keystream, `width ${w}`).toEqual(want);
    }
  });

  it('splits the states of a register that is not primitive into cycles', async () => {
    let turns = 0;
    for (let state = 1; state < 16; state++) turns += 1 / (await lfsr({ width: 4, taps: [4, 2], state, message: [] })).period;
    // 15 states in cycles of 6, 6 and 3
    expect(turns).toBeCloseTo(3, 9);
  });

  it('decrypts by encrypting again', async () => {
    const input = { width: 8, taps: TAPS[8], state: 103, message: ints(40, 256, 3) };
    const { cipher } = await lfsr(input);
    expect(cipher).not.toEqual(input.message);
    expect((await lfsr({ ...input, message: cipher })).cipher).toEqual(input.message);
  });

  it('gives its taps away to anyone who sees 2w bits of keystream', async () => {
    for (const w of [5, 8, 12, 16]) {
      const { keystream } = await lfsr({ width: w, taps: TAPS[w], state: 9, message: ints(4, 256) });
      const found = shortestRegister(keystream.slice(0, 2 * w));
      expect(found.length, `width ${w}`).toBe(w);
      expect(found.taps).toEqual([...TAPS[w]].sort((a, b) => a - b));
    }
  });

  it('refuses a register whose step cannot be undone and a state outside it', async () => {
    const input = { width: 4, taps: [4, 3], state: 1, message: [] };
    await expect(lfsr({ ...input, taps: [3] })).rejects.toThrow(/the width is one of the taps/);
    await expect(lfsr({ ...input, taps: [4, 4] })).rejects.toThrow(/distinct/);
    await expect(lfsr({ ...input, state: 16 })).rejects.toThrow(/below 2\^width/);
    await expect(lfsr({ ...input, state: 0 })).rejects.toThrow(/out_of_range/);
  });
});
