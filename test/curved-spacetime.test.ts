// curved-spacetime (catalogue/entries/curved-spacetime.md) beyond the entry's claims: the closed forms
// against the equations they solve, the clock rate against the pressure (for uniform density
// e^ν(ρ + p) is constant), Feynman's excess radius as the leading term with the next one 9s/20, each
// claim's order 4 under halving and its bound above 1.1 × the Richardson estimate of its error, and
// a planted slip (the compactness 1 % high in both computations) failing every claim through the
// instrument.
import { afterAll, describe, expect, it, vi } from 'vitest';
import { clockExact, excessExact, interior, pressureExact } from '../src/plates/curved-spacetime/star';
import { starOf } from '../src/plates/curved-spacetime/plate';
// @ts-expect-error -- plain ESM shared with the node tooling
import { loadCatalogue } from '../scripts/lib/catalogue.mjs';
import type { Claim } from './support/claims';

const ID = 'curved-spacetime';
const started = performance.now();
afterAll(() => console.log(`${ID}.test.ts: ${((performance.now() - started) / 1000).toFixed(1)} s`));

const { model } = loadCatalogue(process.cwd()) as { model: { entries: { id: string; claims: Claim[] }[] } };
const claims = model.entries.find((e) => e.id === ID)!.claims;
const setting = (c: Claim) => {
  const p = { s: -0.5, r: 0.73, ...(c.setup?.params ?? {}) } as Record<string, number>;
  return [p.s, p.r] as const;
};
type S = ReturnType<typeof starOf>;
const rel = (a: number, b: number) => Math.abs(a / b - 1);

/** For each relative readout a claim judges: the solved value and the closed form. */
const READOUTS: Record<string, (s: S) => [number, number]> = {
  'excess radius against the closed form, relative': (s) => [s.ex, s.exExact],
  'pressure at the centre against the closed form, relative': (s) => [s.pc, s.pcExact],
  'clock rate at the centre against (3√(1 − r_s/R) − 1)/2, relative': (s) => [s.clockC, s.clockCExact],
  'clock rate at the measuring sphere against the closed form, relative': (s) => [s.clockR, s.clockRExact],
};

describe('curved-spacetime: the closed forms', () => {
  it('satisfy the equations they solve: the excess\'s derivative, TOV and dν/dr, by central differences', () => {
    const s = 0.41; const h = 1e-5;
    for (const x of [0.17, 0.52, 0.88]) {
      const dEx = (excessExact(s, x + h) - excessExact(s, x - h)) / (2 * h);
      expect(Math.abs(dEx - (1 / Math.sqrt(1 - s * x * x) - 1))).toBeLessThan(1e-8);
      const p = pressureExact(s, x);
      const dp = (pressureExact(s, x + h) - pressureExact(s, x - h)) / (2 * h);
      const f = ((1 + 3 * p) * (s / 2) * x) / (1 - s * x * x);
      expect(Math.abs(dp + (1 + p) * f) / Math.abs(dp)).toBeLessThan(1e-7);
      const dnu = (Math.log(clockExact(s, x + h)) - Math.log(clockExact(s, x - h))) / (2 * h);
      expect(Math.abs(dnu - f) / f).toBeLessThan(1e-7);
    }
    expect(pressureExact(s, 1)).toBe(0);
    expect(Math.abs(clockExact(s, 1) - Math.sqrt(1 - s))).toBeLessThan(1e-15);
  });

  it('give the integrated clock rate as √(1 − s)/(1 + p) at every step, uniform density\'s e^ν(ρ + p) = const', () => {
    const s = 0.62;
    const st = interior(s, 0.4, 128);
    let worst = 0;
    for (let i = 0; i < st.r.length; i++) worst = Math.max(worst, rel(Math.exp(st.nu[i]), Math.sqrt(1 - s) / (1 + st.p[i])));
    expect(worst).toBeLessThan(1e-9);
  });

  it('have Feynman\'s G·m(r)/3c² as the leading excess, the next term (9/20)·s·r²', () => {
    for (const [ls, r] of [[-8.86, 1], [-5.37, 1], [-3.29, 0.6]]) {
      const st = starOf(ls, r);
      expect(Math.abs(st.ex / st.feynman - 1 - (9 / 20) * st.s * r * r)).toBeLessThan(1e-12 + 3 * (st.s * r * r) ** 2);
    }
  });
});

describe('curved-spacetime: each relative claim converges at order 4', () => {
  for (const c of claims.filter((x) => READOUTS[x.readout])) {
    it(`${c.id}: order 4 ± 0.2, and the bound above 1.1 × the Richardson estimate of the error`, () => {
      const f = READOUTS[c.readout];
      const [a, b] = [1, 2].map((k) => starOf(...setting(c), k));
      const [va, ea] = f(a); const [vb, eb] = f(b);
      expect(Math.abs(Math.log2(rel(va, ea) / rel(vb, eb)) - 4)).toBeLessThan(0.2);
      // the error at the claim's steps from the steps alone: (16/15)|coarse − fine|/fine
      expect(c.expect.below as number).toBeGreaterThan(1.1 * (16 / 15) * Math.abs(va - vb) / Math.abs(vb));
      expect(rel(va, ea)).toBeLessThan(c.expect.below as number);
    });
  }
});

describe('curved-spacetime: a planted slip fails every claim', () => {
  it('the compactness 1 % high in the quadrature and the integration moves every claim out of its band', async () => {
    type Star = typeof import('../src/plates/curved-spacetime/star');
    vi.resetModules();
    vi.doMock('../src/plates/curved-spacetime/star', async (orig) => {
      const m = await orig<Star>();
      return {
        ...m,
        excess: (s: number, r: number, n: number) => m.excess(s * 1.01, r, n),
        interior: (s: number, r: number, n: number) => m.interior(s * 1.01, r, n),
      };
    });
    const planted = await import('./support/claims');
    const held: string[] = [];
    for (const c of claims) {
      const f = await planted.failures(ID, c);
      if (f.length === 0) held.push(c.id);
      for (const msg of f) expect(msg, c.id).toMatch(/" read .* expected /);
    }
    vi.doUnmock('../src/plates/curved-spacetime/star');
    vi.resetModules();
    expect(held, 'claims the planted slip did not fail').toEqual([]);
  });
});
