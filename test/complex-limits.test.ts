// complex-limits (catalogue/entries/complex-limits.md) beyond the entry's claims: the sequences
// against independent constructions, the closed-form limits against the series summed to
// convergence, each rate claim's prediction tightening as N grows, the stated leading terms
// against their formulas, and a planted slip (z's imaginary part 1 % large inside the sequences)
// failing every claim through the instrument.
import { afterAll, describe, expect, it, vi } from 'vitest';
import { expOf, predictedRatio, seriesLimit } from '../src/plates/complex-limits/limit';
import { compound, partialSums } from '../src/plates/complex-limits/sequence';
import { limitsOf, R_RATE, type Setting } from '../src/plates/complex-limits/plate';
// @ts-expect-error -- plain ESM shared with the node tooling
import { loadCatalogue } from '../scripts/lib/catalogue.mjs';
import type { Claim } from './support/claims';

const ID = 'complex-limits';
const { model } = loadCatalogue(process.cwd()) as { model: { entries: { id: string; claims: Claim[] }[] } };
const claims = model.entries.find((e) => e.id === ID)!.claims;
const started = performance.now();
// the runtime is reported, never judged: time is the budget gate's, in CPU time (test/suite-contract.test.ts)
afterAll(() => console.log(`complex-limits.test.ts: ${((performance.now() - started) / 1000).toFixed(1)} s`));

function setting(c?: Claim): Setting {
  const p = { sequence: 'compound', re: 0, im: 1, doublings: 12, terms: 30, ...(c?.setup?.params ?? {}) } as Record<string, unknown>;
  return { sequence: p.sequence as Setting['sequence'], re: Number(p.re), im: Number(p.im) * Math.PI, doublings: Number(p.doublings), terms: Number(p.terms) };
}

describe('complex-limits: the sequences', () => {
  it('(1 + z/n)ⁿ by squaring equals n multiplications of 1 + z/n, for n up to 2⁸', () => {
    const zr = 0.7; const zi = -1.9;
    const { re, im } = compound(zr, zi, 8);
    for (let k = 0; k <= 8; k++) {
      const n = 2 ** k;
      let a = 1; let b = 0;
      for (let j = 0; j < n; j++) { const a2 = a * (1 + zr / n) - b * (zi / n); b = a * (zi / n) + b * (1 + zr / n); a = a2; }
      expect(Math.hypot(re[k] - a, im[k] - b)).toBeLessThan(1e-12 * n);
    }
  });

  it('each partial sum adds the next term of its series, computed afresh', () => {
    const zr = 0.3; const zi = 0.45;
    const pow = (k: number) => { let a = 1; let b = 0; for (let j = 0; j < k; j++) { const a2 = a * zr - b * zi; b = a * zi + b * zr; a = a2; } return [a, b]; };
    let fact = 1;
    for (const id of ['exp', 'geometric', 'log'] as const) {
      const s = partialSums(id, zr, zi, 12);
      fact = 1;
      for (let k = 1; k <= 12; k++) {
        fact *= k;
        const [a, b] = pow(k);
        const w = id === 'exp' ? 1 / fact : id === 'geometric' ? 1 : (k % 2 ? 1 : -1) / k;
        expect(Math.abs(s.re[k] - s.re[k - 1] - w * a), `${id} ${k}`).toBeLessThan(1e-15);
        expect(Math.abs(s.im[k] - s.im[k - 1] - w * b), `${id} ${k}`).toBeLessThan(1e-15);
      }
    }
  });

  it('the closed-form limits are the series summed far past rounding', () => {
    const zr = 0.35; const zi = -0.5;
    for (const id of ['exp', 'geometric', 'log'] as const) {
      const s = partialSums(id, zr, zi, 200);
      const [lr, li] = seriesLimit(id, zr, zi);
      expect(Math.hypot(s.re[200] - lr, s.im[200] - li), id).toBeLessThan(1e-14);
    }
    const [er, ei] = expOf(0, Math.PI);
    expect(Math.hypot(er + 1, ei)).toBeLessThan(1e-15);
  });
});

describe('complex-limits: each claim against its oracle', () => {
  it('the a-million claim\'s bound sits just above its leading term π²/2n', () => {
    const c = claims.find((x) => x.id === 'euler-at-a-million')!;
    const lead = Math.PI ** 2 / (2 * 2 ** setting(c).doublings);
    expect(c.expect.below as number).toBeGreaterThan(lead);
    expect(c.expect.below as number).toBeLessThan(1.05 * lead);
  });

  for (const c of claims.filter((x) => x.readout === R_RATE)) {
    it(`${c.id}: measured and predicted ratios close in as N grows, and the band holds at N`, () => {
      const s = setting(c);
      const gap = (N: number) => { const k = limitsOf({ ...s, terms: N }); return Math.abs((k.rate as number) - (k.predicted as number)); };
      expect(gap(s.terms)).toBeLessThan(c.expect.tolerance as number);
      // the prediction is the remainder's leading term: its gap shrinks when N grows by a third
      if (s.sequence !== 'geometric') expect(gap(Math.round(s.terms * 4 / 3))).toBeLessThan(gap(s.terms));
      expect(predictedRatio(s.sequence as 'exp', s.re, s.im, s.terms)).toBeLessThan(1);
    });
  }
});

describe('complex-limits: a planted slip fails every claim', () => {
  it('z\'s imaginary part 1 % large inside the sequences moves every claim out of its band', async () => {
    type Mod = typeof import('../src/plates/complex-limits/sequence');
    vi.resetModules();
    vi.doMock('../src/plates/complex-limits/sequence', async (orig) => {
      const m = await orig<Mod>();
      return {
        ...m,
        compound: (zr: number, zi: number, K: number) => m.compound(zr, zi * 1.01, K),
        partialSums: (id: Parameters<Mod['partialSums']>[0], zr: number, zi: number, N: number) => m.partialSums(id, zr, zi * 1.01, N),
      };
    });
    const planted = await import('./support/claims');
    const held: string[] = [];
    for (const c of claims) {
      const f = await planted.failures(ID, c);
      if (f.length === 0) held.push(c.id);
      for (const msg of f) expect(msg, c.id).toMatch(/" read .* expected /);
    }
    vi.doUnmock('../src/plates/complex-limits/sequence');
    vi.resetModules();
    expect(held, 'claims the planted slip did not fail').toEqual([]);
  });
});
