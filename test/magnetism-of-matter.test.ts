// magnetism-of-matter (catalogue/entries/magnetism-of-matter.md) beyond the entry's claims: the
// sums and the sphere's quadrature against the closed forms over the whole range of x, Gauss–
// Legendre's nodes, the self-consistent solution's equation, the Curie temperature at every J,
// the large-J limit, and two planted slips (Boltzmann's weight without its 1/J, and the sphere's
// sin θ forgotten) that between them fail every claim through the instrument.
import { describe, expect, it, vi } from 'vitest';
import {
  brillouin, brillouinClosed, gaussLegendre, langevin, langevinClosed, MU_B_OVER_K, onsetTemperature,
  selfConsistent,
} from '../src/plates/magnetism-of-matter/paramagnet';
import { JS, magnetOf } from '../src/plates/magnetism-of-matter/plate';
// @ts-expect-error -- plain ESM shared with the node tooling
import { loadCatalogue } from '../scripts/lib/catalogue.mjs';
import type { Claim } from './support/claims';

const ID = 'magnetism-of-matter';
const MODULE = '../src/plates/magnetism-of-matter/paramagnet';
type Para = typeof import('../src/plates/magnetism-of-matter/paramagnet');
const { model } = loadCatalogue(process.cwd()) as { model: { entries: { id: string; claims: Claim[] }[] } };
const claims = model.entries.find((e) => e.id === ID)!.claims;

describe('magnetism-of-matter: the responses', () => {
  it('sums every J to Brillouin\'s closed form, x from 0.1 to 300, within 1e−13', () => {
    for (const j of JS.map(Number)) {
      for (let x = 0.1; x < 300; x *= 1.05) {
        expect(Math.abs(brillouin(j, x).m / brillouinClosed(j, x) - 1), `J ${j} x ${x}`).toBeLessThan(1e-13);
        expect(Math.abs(brillouin(j, -x).m + brillouin(j, x).m)).toBe(0);
      }
    }
  });

  it('integrates the sphere to Langevin\'s closed form, x from 0.1 to 3000, within 1e−13', () => {
    for (let x = 0.1; x < 3000; x *= 1.05) expect(Math.abs(langevin(x).m / langevinClosed(x) - 1), `x ${x}`).toBeLessThan(1e-13);
  });

  it('keeps the deficit\'s digits: 1 − m summed directly matches 1 − B_J where that is exact', () => {
    for (const j of JS.map(Number)) {
      for (const x of [0.5, 2, 8]) expect(Math.abs(brillouin(j, x).deficit - (1 - brillouinClosed(j, x)))).toBeLessThan(1e-14);
    }
  });

  it('tends to Langevin as J grows with gJ fixed', () => {
    const x = 1.7;
    const gap = (j: number) => Math.abs(brillouin(j, x).m - langevinClosed(x));
    expect(gap(50)).toBeLessThan(gap(5));
    expect(gap(500)).toBeLessThan(gap(50) / 5);
  });

  it('has Gauss–Legendre nodes that integrate polynomials of degree 2n − 1 exactly', () => {
    const { x, w } = gaussLegendre(10);
    for (let d = 0; d < 20; d++) {
      let s = 0;
      for (let i = 0; i < 10; i++) s += w[i] * x[i] ** d;
      expect(Math.abs(s - (d % 2 ? 0 : 2 / (d + 1)))).toBeLessThan(1e-14);
    }
  });
});

describe('magnetism-of-matter: the molecular field', () => {
  it('solves m = f(x + a·m) to rounding, and finds no spontaneous moment above T_c', () => {
    const f = (x: number) => brillouin(2.5, x).m;
    for (const [xb, a] of [[0.3, 1], [0, 4], [2, 6], [0.01, 2.9]]) {
      const m = selfConsistent(f, xb, a);
      expect(Math.abs(f(xb + a * m) - m)).toBeLessThan(1e-15);
    }
    // a·B_J'(0) = a(J+1)/3J < 1: the paramagnetic state is the only one
    expect(selfConsistent(f, 0, 0.9 * (3 * 2.5) / 3.5)).toBe(0);
  });

  it('measures T_c = λC at every J, quantum and classical, within 1e−8', () => {
    for (const j of JS) {
      for (const mdl of ['quantum', 'classical']) {
        for (const lambda of [0.5, 5, 20]) {
          const s = magnetOf(mdl, j, 2, 1, 50, lambda);
          expect(Math.abs(s.weiss!.tc / s.tcClosed - 1), `${mdl} J ${j} λ ${lambda}`).toBeLessThan(1e-8);
        }
      }
    }
  });

  it('measures Curie–Weiss above T_c with the bisection\'s own temperature', () => {
    const f = (x: number) => brillouin(3.5, x).m;
    const aOf = (t: number) => (7 * 7 * 5 * MU_B_OVER_K) / t;
    const tc = onsetTemperature(f, aOf);
    expect(selfConsistent(f, 0, aOf(tc * 0.999))).toBeGreaterThan(0);
    expect(selfConsistent(f, 0, aOf(tc * 1.001))).toBe(0);
  });
});

/** Run every claim with `slip` planted in the paramagnet module; return the ids that still hold. */
async function heldUnder(slip: (m: Para) => Record<string, unknown>) {
  vi.resetModules();
  vi.doMock(MODULE, async (orig) => {
    const m = await orig<Para>();
    return { ...m, ...slip(m) };
  });
  const planted = await import('./support/claims');
  const held: string[] = [];
  for (const c of claims) {
    const f = await planted.failures(ID, c);
    if (f.length === 0) held.push(c.id);
    for (const msg of f) expect(msg, c.id).toMatch(/" read .* expected /);
  }
  vi.doUnmock(MODULE);
  vi.resetModules();
  return held;
}

describe('magnetism-of-matter: planted slips fail every claim between them', () => {
  const classical = claims.filter((c) => c.setup?.params?.model === 'classical').map((c) => c.id);
  const quantum = claims.map((c) => c.id).filter((id) => !classical.includes(id));

  it('Boltzmann\'s weight e^(x·m_J) for e^(x·m_J/J) fails every quantum claim', async () => {
    const held = await heldUnder((m) => ({ brillouin: (j: number, x: number) => m.brillouin(j, x * j) }));
    expect(held).toEqual(classical);
  });

  it('the sphere weighted by dθ, its sin θ forgotten, fails every classical claim', async () => {
    const held = await heldUnder((m) => ({ langevin: (x: number) => m.langevin(x, false) }));
    expect(held).toEqual(quantum);
  });
});
