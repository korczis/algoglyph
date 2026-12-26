// The plate's own arithmetic (plate/kernel.ts) against the contract's closed form, the rasters it
// draws and the repeats its chart measures.
import { describe, expect, it } from 'vitest';
import { stateAfter, wordOf } from '../../../src/contract/pcg-random.mjs';
import { agreement, kernel, DRAWN_BITS, MEASURED_BITS, words } from '../plate/kernel';

describe('pcg-random plate kernel', () => {
  it('reads the words the closed form gives, on several seeds and streams', () => {
    for (const [seed, stream] of [[42, 54], [1, 0], [2 ** 31 - 1, 100]]) {
      words(seed, stream, 200).forEach((w, n) => {
        const state = stateAfter(seed, stream, BigInt(n));
        expect(w).toEqual({ state, ...wordOf(state) });
      });
    }
  });

  it('measures how often a bit agrees with itself later on', () => {
    expect(agreement([0, 1, 0, 1, 0, 1], 0, 2)).toBe(1);
    expect(agreement([0, 1, 0, 1, 0, 1], 0, 1)).toBe(0);
    expect(agreement([0, 2, 2, 0], 1, 1)).toBeCloseTo(1 / 3);
  });

  it('draws one row per word and shows the state repeat where the word does not', () => {
    const run = kernel.run({ seed: 42, params: { stream: 54, n: 16 } });
    expect(run.panels).toHaveLength(2);
    expect(run.steps).toHaveLength(16);
    expect(run.steps[0].stats.find((s) => s.label === 'Word')!.value).toContain('a15c02b7');
    const grid = run.steps[15].layers[1];
    if (grid.kind !== 'grid') throw new Error('the word is drawn as a grid');
    expect(grid.rowsShown).toBe(16);
    // the first row reads as the end of the first word, its lowest bit last
    expect(parseInt(Array.from({ length: DRAWN_BITS }, (_, k) => grid.values[k]).join(''), 2)).toBe(0xb7);
    // in the state every column repeats after 2^(k+1) rows, k counted from the right
    const state8 = run.steps[15].layers[0];
    if (state8.kind !== 'grid') throw new Error('the state is drawn as a grid');
    for (let k = 0; k < 3; k++) for (let row = 0; row + 2 ** (k + 1) < 16; row++) {
      const at = (r: number) => state8.values[r * DRAWN_BITS + DRAWN_BITS - 1 - k];
      expect(at(row + 2 ** (k + 1))).toBe(at(row));
    }
    const [state, word] = run.chart!.series.map((s) => s.points.map((p) => p[1]));
    expect(state).toEqual(Array(MEASURED_BITS).fill(1));
    for (const share of word) expect(Math.abs(share - 0.5)).toBeLessThan(0.04);
  });

  it('falls back to its defaults', () => {
    expect(kernel.run({ seed: 1, params: {} }).steps).toHaveLength(64);
  });
});
