// atmospheric-electricity (catalogue/entries/atmospheric-electricity.md) beyond the entry's claims:
// the solver against the discrete current conservation it solves, the exponential-integral
// resistance against an independent quadrature, each relative claim's order 2 under halving and its
// bound above 1.1 × the Richardson estimate of its error, the global current's closed form, and two
// planted slips failing every claim through the instrument: the ground's conductivity 1 % high in
// the solver, and the conductivity's scale height 1 % long in it.
import { afterAll, describe, expect, it, vi } from 'vitest';
import { EARTH_RADIUS, resistance, solve } from '../src/plates/atmospheric-electricity/circuit';
import { columnOf } from '../src/plates/atmospheric-electricity/plate';
// @ts-expect-error -- plain ESM shared with the node tooling
import { loadCatalogue } from '../scripts/lib/catalogue.mjs';
import type { Claim } from './support/claims';

const ID = 'atmospheric-electricity';
const started = performance.now();
afterAll(() => console.log(`${ID}.test.ts: ${((performance.now() - started) / 1000).toFixed(1)} s`));

const { model } = loadCatalogue(process.cwd()) as { model: { entries: { id: string; claims: Claim[] }[] } };
const claims = model.entries.find((e) => e.id === ID)!.claims;
const setting = (c: Claim) => {
  const p = { profile: 'exponential', s0: -13.7, h: 3.1, top: 55, v: 270, probe: 7.3, ...(c.setup?.params ?? {}) } as Record<string, string | number>;
  return [String(p.profile), Number(p.s0), Number(p.h), Number(p.top), Number(p.v), Number(p.probe)] as const;
};
type S = ReturnType<typeof columnOf>;
const rel = (a: number, b: number) => Math.abs(a / b - 1);

/** For each relative readout a claim judges: the solved value and the closed form. */
const READOUTS: Record<string, (s: S) => [number, number]> = {
  'ground field against the closed form, relative': (s) => [s.field, s.fieldExact],
  'probe potential against the closed form, relative': (s) => [s.probe, s.probeExact],
  'R·C against ε₀/σ₀, relative': (s) => [s.tau, s.tauLocal],
};

describe('atmospheric-electricity: the solver and its oracle', () => {
  it('conserves the current across every shell and holds the ground and the ionosphere', () => {
    const col = solve(3.3e-14, 4.7e3, false, 61e3, 233e3, 9.1e3, 97, 211);
    const a = EARTH_RADIUS;
    let worst = 0;
    for (let c = 0; c < col.z.length - 1; c++) {
      const mid = 0.5 * (col.z[c] + col.z[c + 1]);
      const g = (4 * Math.PI * (a + mid) ** 2 * 3.3e-14 * Math.exp(mid / 4.7e3)) / (col.z[c + 1] - col.z[c]);
      worst = Math.max(worst, rel(g * (col.phi[c + 1] - col.phi[c]), col.current));
    }
    // the upper shells' potential differences are millionths of V, so their rounding shows here
    expect(worst).toBeLessThan(1e-8);
    expect(col.phi[0]).toBe(0);
    expect(col.phi[col.z.length - 1]).toBe(233e3);
    expect(col.z[col.probe]).toBeCloseTo(9.1e3, 6);
  });

  it('has the exponential-integral resistance of an independent Gauss–Legendre quadrature', () => {
    // 5-point Gauss–Legendre on 4,000 panels of ∫ e^(−z/h)/(4π(a + z)²σ₀) dz
    const xs = [0, -0.5384693101056831, 0.5384693101056831, -0.906179845938664, 0.906179845938664];
    const ws = [0.5688888888888889, 0.47862867049936647, 0.47862867049936647, 0.23692688505618908, 0.23692688505618908];
    for (const [h, z1, z2] of [[3.1e3, 0, 55e3], [1e3, 0, 7.3e3], [12e3, 2e3, 30e3]]) {
      const panels = 4000; const w = (z2 - z1) / panels;
      let sum = 0;
      for (let k = 0; k < panels; k++) {
        const c = z1 + (k + 0.5) * w;
        for (let j = 0; j < 5; j++) {
          const z = c + 0.5 * w * xs[j];
          sum += 0.5 * w * ws[j] * Math.exp(-z / h) / (4 * Math.PI * (EARTH_RADIUS + z) ** 2 * 2e-14);
        }
      }
      expect(rel(resistance(2e-14, h, false, z1, z2), sum)).toBeLessThan(1e-12);
    }
  });

  it('gives the global current claim its closed form, V over the resistance', () => {
    const c = claims.find((x) => x.id === 'global-current')!;
    const exact = 270e3 / resistance(10 ** -13.7, 3.1e3, false, 0, 55e3);
    expect(Math.abs((c.expect.value as number) - exact)).toBeLessThan(0.005);
    expect(c.expect.tolerance as number).toBeGreaterThan(1.5 * Math.abs(columnOf(...setting(c)).col.current - exact));
  });
});

describe('atmospheric-electricity: each relative claim converges at order 2', () => {
  for (const c of claims.filter((x) => READOUTS[x.readout])) {
    it(`${c.id}: order 2 ± 0.2, and the bound above 1.1 × the Richardson estimate of the error`, () => {
      const f = READOUTS[c.readout];
      const [a, b] = [1, 2].map((k) => columnOf(...setting(c), k));
      const [va, ea] = f(a); const [vb, eb] = f(b);
      expect(Math.abs(Math.log2(rel(va, ea) / rel(vb, eb)) - 2)).toBeLessThan(0.2);
      expect(c.expect.below as number).toBeGreaterThan(1.1 * (4 / 3) * Math.abs(va - vb) / Math.abs(vb));
      expect(rel(va, ea)).toBeLessThan(c.expect.below as number);
    });
  }
});

describe('atmospheric-electricity: planted slips fail every claim', () => {
  type Circuit = typeof import('../src/plates/atmospheric-electricity/circuit');
  type Rest = Parameters<Circuit['solve']> extends [number, number, ...infer R] ? R : never;
  const SLIPS: { name: string; slip: (m: Circuit) => Circuit['solve']; fails: string[] }[] = [
    {
      name: 'the ground\'s conductivity 1 % high in the solver',
      slip: (m) => (s0: number, h: number, ...rest: Rest) => m.solve(s0 * 1.01, h, ...rest),
      fails: ['ground-field-is-the-exponential-integral', 'ground-field-at-the-heaviest-corner', 'uniform-air-relaxes-in-eps0-over-sigma', 'global-current'],
    },
    {
      name: 'the scale height 1 % long in the solver',
      slip: (m) => (s0: number, h: number, ...rest: Rest) => m.solve(s0, h * 1.01, ...rest),
      fails: ['ground-field-is-the-exponential-integral', 'ground-field-at-the-heaviest-corner', 'probe-potential-is-the-closed-form', 'probe-potential-near-the-ground', 'global-current'],
    },
  ];

  it('names every claim under some slip', () => {
    expect([...new Set(SLIPS.flatMap((x) => x.fails))].sort()).toEqual(claims.map((c) => c.id).sort());
  });

  for (const s of SLIPS) {
    it(`${s.name} moves each claim it names out of its band`, async () => {
      vi.resetModules();
      vi.doMock('../src/plates/atmospheric-electricity/circuit', async (orig) => {
        const m = await orig<Circuit>();
        return { ...m, solve: s.slip(m) };
      });
      const planted = await import('./support/claims');
      const held: string[] = [];
      for (const c of claims.filter((x) => s.fails.includes(x.id))) {
        const f = await planted.failures(ID, c);
        if (f.length === 0) held.push(c.id);
        for (const msg of f) expect(msg, c.id).toMatch(/" read .* expected /);
      }
      vi.doUnmock('../src/plates/atmospheric-electricity/circuit');
      vi.resetModules();
      expect(held, 'claims the planted slip did not fail').toEqual([]);
    });
  }
});
