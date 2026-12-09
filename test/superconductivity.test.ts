// superconductivity (catalogue/entries/superconductivity.md) beyond the entry's claims: the solver
// against the discrete London equation it solves, the closed form against the London equation and
// its faces, each claim's order 2 under halving and its bound above 1.1 × the Richardson estimate of
// its error, and a planted slip (London's depth 1 % long in the solver) failing every claim through
// the instrument.
import { afterAll, describe, expect, it, vi } from 'vitest';
import { exact, solve } from '../src/plates/superconductivity/london';
import { slabOf } from '../src/plates/superconductivity/plate';
// @ts-expect-error -- plain ESM shared with the node tooling
import { loadCatalogue } from '../scripts/lib/catalogue.mjs';
import type { Claim } from './support/claims';

const ID = 'superconductivity';
const started = performance.now();
afterAll(() => console.log(`${ID}.test.ts: ${((performance.now() - started) / 1000).toFixed(1)} s`));

const { model } = loadCatalogue(process.cwd()) as { model: { entries: { id: string; claims: Claim[] }[] } };
const claims = model.entries.find((e) => e.id === ID)!.claims;
const setting = (c: Claim) => {
  const p = { ns: 28.6, t: 0.62, d: 340, bl: 40, br: 15, ...(c.setup?.params ?? {}) } as Record<string, number>;
  return [p.ns, p.t, p.d, p.bl, p.br] as const;
};
type S = ReturnType<typeof slabOf>;

/** For each readout a claim judges: its error at a grid, and the Richardson estimate of that error
 * from the grid and the grid of half its spacing alone, (4/3)·|coarse − fine|. */
const READOUTS: Record<string, { error: (s: S) => number; estimate: (a: S, b: S) => number }> = {
  'field, solved against the closed form, largest share': {
    error: (s) => s.worst,
    estimate: (a, b) => {
      let m = 0;
      for (let i = 0; i < a.nodes; i++) m = Math.max(m, Math.abs(a.s.b[i] - b.s.b[2 * i]));
      return (4 / 3) * m / Math.max(Math.abs(a.s.b[0]), Math.abs(a.s.b[a.nodes - 1]));
    },
  },
  'field at the middle against (B₁ + B₂)/2cosh(d/2λ), relative': {
    error: (s) => Math.abs(s.mid / s.midExact - 1),
    estimate: (a, b) => (4 / 3) * Math.abs(a.mid - b.mid) / Math.abs(b.mid),
  },
  'flux let in against λ(B₁ + B₂)·tanh(d/2λ), relative': {
    error: (s) => Math.abs(s.flux / s.fluxExact - 1),
    estimate: (a, b) => (4 / 3) * Math.abs(a.flux - b.flux) / Math.abs(b.flux),
  },
  'decay length at the left face against λ, relative': {
    error: (s) => Math.abs(s.decay / s.lambda - 1),
    estimate: (a, b) => (4 / 3) * Math.abs(a.decay - b.decay) / b.decay,
  },
};

describe('superconductivity: the solver and its oracle', () => {
  it('satisfies the discrete London equation at every interior node and holds the faces', () => {
    const lambda = 31.7;
    const s = solve(lambda, 263, 37, 11, 301);
    let worst = 0;
    for (let i = 1; i < s.x.length - 1; i++) {
      const lhs = (s.b[i - 1] - 2 * s.b[i] + s.b[i + 1]) / (s.h * s.h);
      worst = Math.max(worst, Math.abs(lhs - s.b[i] / (lambda * lambda)) / (37 / (lambda * lambda)));
    }
    expect(worst).toBeLessThan(1e-12);
    expect(s.b[0]).toBe(37);
    expect(s.b[s.x.length - 1]).toBe(11);
  });

  it('has a closed form that takes the faces\' fields and satisfies B\'\' = B/λ²', () => {
    const [lambda, d, bl, br] = [23.9, 151, 33, 7];
    expect(Math.abs(exact(-d / 2, lambda, d, bl, br) - bl)).toBeLessThan(1e-12);
    expect(Math.abs(exact(d / 2, lambda, d, bl, br) - br)).toBeLessThan(1e-12);
    const h = 1e-2;
    for (const x of [-61.3, -5.2, 40.8]) {
      const b2 = (exact(x - h, lambda, d, bl, br) - 2 * exact(x, lambda, d, bl, br) + exact(x + h, lambda, d, bl, br)) / (h * h);
      expect(Math.abs(b2 * lambda * lambda / exact(x, lambda, d, bl, br) - 1)).toBeLessThan(1e-5);
    }
  });
});

describe('superconductivity: each claim converges at order 2', () => {
  for (const c of claims) {
    it(`${c.id}: order 2 ± 0.2, and the bound above 1.1 × the Richardson estimate of the error`, () => {
      const r = READOUTS[c.readout];
      expect(r, c.readout).toBeDefined();
      const [a, b, q] = [1, 2, 4].map((k) => slabOf(...setting(c), k));
      expect(Math.abs(Math.log2(r.error(b) / r.error(q)) - 2)).toBeLessThan(0.2);
      expect(c.expect.below as number).toBeGreaterThan(1.1 * r.estimate(a, b));
      expect(r.error(a)).toBeLessThan(c.expect.below as number);
    });
  }
});

describe('superconductivity: a planted slip fails every claim', () => {
  it('London\'s depth 1 % long in the solver moves every claim out of its band', async () => {
    type London = typeof import('../src/plates/superconductivity/london');
    vi.resetModules();
    vi.doMock('../src/plates/superconductivity/london', async (orig) => {
      const m = await orig<London>();
      return { ...m, solve: (lambda: number, ...rest: Parameters<London['solve']> extends [number, ...infer R] ? R : never) =>
        m.solve(lambda * 1.01, ...rest) };
    });
    const planted = await import('./support/claims');
    const held: string[] = [];
    for (const c of claims) {
      const f = await planted.failures(ID, c);
      if (f.length === 0) held.push(c.id);
      for (const msg of f) expect(msg, c.id).toMatch(/" read .* expected /);
    }
    vi.doUnmock('../src/plates/superconductivity/london');
    vi.resetModules();
    expect(held, 'claims the planted slip did not fail').toEqual([]);
  });
});
