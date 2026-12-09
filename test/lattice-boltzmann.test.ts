// The D2Q9 BGK lattice (src/plates/lattice-boltzmann) beyond the entry's claims: the equilibrium's
// moments, mass and momentum kept by a step, the driven channel against both closed forms at
// several τ, the linearised lattice's decay tending to the continuum's at second order in k, the
// Strouhal band built from the fits, and two planted slips, a wrong equilibrium weight in the
// lattice and a viscosity read without its −½, each failing every claim through the instrument.
import { describe, expect, it, vi } from 'vitest';
// @ts-expect-error -- plain ESM shared with the node tooling
import { loadCatalogue } from '../scripts/lib/catalogue.mjs';
import { CX, CY, Flow, WEIGHTS } from '../src/plates/lattice-boltzmann/lbm';
import { poiseuilleMax, shearDecay, STROUHAL_FITS, strouhalBand, viscosity } from '../src/plates/lattice-boltzmann/oracles';
import { obstacle, vertex } from '../src/plates/lattice-boltzmann/plate';
import type { Claim } from './support/claims';
import { installBrowserStubs } from './support/p5-stub';

installBrowserStubs();
const ID = 'lattice-boltzmann';
const { model } = loadCatalogue(process.cwd()) as { model: { entries: { id: string; claims: Claim[] }[] } };
const claims = model.entries.find((e) => e.id === ID)!.claims;

/** The steady peak of a channel H wide driven to a centreline speed U, measured as the plate does. */
function channel(tau: number, H: number, U = 0.05): { measured: number; closed: number } {
  const nu = viscosity(tau);
  const F = (8 * nu * U) / (H * H);
  const f = new Flow({ nx: 1, ny: H, tau, x: 'periodic', y: 'noslip', force: F });
  f.equilibrate(new Float64Array(H).fill(1), new Float64Array(H), new Float64Array(H));
  for (let s = 0; s < Math.ceil((2.5 * H * H) / nu); s++) f.step();
  const u = new Float64Array(H);
  for (let j = 0; j < H; j++) u[j] = f.velocity(j)[0];
  return { measured: vertex(u, H), closed: poiseuilleMax(F, H, nu) };
}

describe('lattice-boltzmann: the lattice', () => {
  it('has the equilibrium moments of D2Q9: Σw = 1, Σwc = 0, Σw cc = I/3, Σw c⁴ isotropic', () => {
    const m = (f: (q: number) => number) => WEIGHTS.reduce((s, w, q) => s + w * f(q), 0);
    expect(m(() => 1)).toBeCloseTo(1, 15);
    expect(m((q) => CX[q])).toBeCloseTo(0, 15);
    expect(m((q) => CX[q] * CX[q])).toBeCloseTo(1 / 3, 15);
    expect(m((q) => CX[q] * CY[q])).toBeCloseTo(0, 15);
    // fourth moments: xxxx = 3 xxyy = 3 c_s⁴, so the viscous stress is isotropic
    expect(m((q) => CX[q] ** 4)).toBeCloseTo(1 / 3, 15);
    expect(m((q) => CX[q] ** 2 * CY[q] ** 2)).toBeCloseTo(1 / 9, 15);
  });

  it('keeps mass and momentum to round-off over a step of a periodic box, and mass past an obstacle', () => {
    const N = 24;
    const n = N * N;
    const f = new Flow({ nx: N, ny: N, tau: 0.7, x: 'periodic', y: 'periodic', solid: obstacle('cylinder', N, N, 6, 12, 12) });
    const r = new Float64Array(n);
    const u = new Float64Array(n);
    const v = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      r[i] = 1 + 0.01 * Math.sin(i);
      u[i] = f.solid[i] ? 0 : 0.05 * Math.cos(0.3 * i);
      v[i] = f.solid[i] ? 0 : 0.04 * Math.sin(0.7 * i);
    }
    // solid cells hold nothing
    for (let i = 0; i < n; i++) if (f.solid[i]) r[i] = 0;
    f.equilibrate(r, u, v);
    const mass = () => f.f.reduce((s, x) => s + x, 0);
    const m0 = mass();
    for (let s = 0; s < 50; s++) f.step();
    expect(Math.abs(mass() - m0) / m0).toBeLessThan(1e-13);
    const g = new Flow({ nx: N, ny: N, tau: 0.7, x: 'periodic', y: 'periodic' });
    g.equilibrate(r.map((x) => x || 1), u, v);
    const mom = () => {
      let px = 0;
      let py = 0;
      for (let q = 0; q < 9; q++) for (let i = 0; i < n; i++) { px += CX[q] * g.f[q * n + i]; py += CY[q] * g.f[q * n + i]; }
      return [px, py];
    };
    const p0 = mom();
    for (let s = 0; s < 50; s++) g.step();
    const p1 = mom();
    expect(Math.abs(p1[0] - p0[0]) + Math.abs(p1[1] - p0[1])).toBeLessThan(1e-12);
  });

  it('drives a channel to the lattice’s closed form at every τ, and to Poiseuille’s at second order', () => {
    for (const tau of [0.6, 0.75, 1.2, 1.8]) {
      const nu = viscosity(tau);
      const errs: number[] = [];
      for (const H of [12, 24]) {
        const { measured, closed } = channel(tau, H);
        expect(Math.abs(measured - closed * (1 + (48 * nu * nu - 1) / (H * H))), `τ ${tau} H ${H}`).toBeLessThan(1e-11);
        errs.push(Math.abs(measured - closed) / closed);
      }
      expect(Math.abs(Math.log2(errs[0] / errs[1]) - 2), `τ ${tau}`).toBeLessThan(0.01);
    }
  });
});

describe('lattice-boltzmann: the oracles', () => {
  it('has the linearised lattice’s shear decay tend to the continuum’s, its correction falling as k²', () => {
    for (const tau of [0.6, 1, 1.6]) {
      const nu = viscosity(tau);
      const gap = (N: number) => {
        const k = (2 * Math.PI) / N;
        return -2 * Math.log(shearDecay(nu, k)) / (4 * nu * k * k) - 1;
      };
      expect(Math.abs(gap(256))).toBeLessThan(1e-3);
      expect(gap(64) / gap(128)).toBeCloseTo(4, 1);
    }
    // at τ = 1 the step forgets the populations entirely; the decay is still positive and below one
    const lam = shearDecay(viscosity(1), (2 * Math.PI) / 16);
    expect(lam).toBeGreaterThan(0.9);
    expect(lam).toBeLessThan(1);
  });

  it('builds the Strouhal band from the fits valid at Re, its top widened by H/(H − D)', () => {
    const at100 = STROUHAL_FITS.map((f) => f.st(100));
    const band = strouhalBand(100, 0.125)!;
    expect(band[0]).toBe(Math.min(...at100));
    expect(band[1]).toBeCloseTo(Math.max(...at100) / 0.875, 14);
    // Roshko's 0.212 − 4.5/Re and Williamson's curve agree within 2% at Re = 100
    expect(Math.max(...at100) / Math.min(...at100)).toBeLessThan(1.02);
    expect(strouhalBand(40, 0.125)).toBeNull();
    expect(strouhalBand(200, 0.125)).toBeNull();
    // only Williamson's and Fey's reach Re = 170
    expect(STROUHAL_FITS.filter((f) => 170 >= f.lo && 170 <= f.hi)).toHaveLength(2);
  });
});

/** Every claim of the entry read through the instrument with `slip` mocked in; the ids that held. */
async function heldUnder(path: string, slip: (m: Record<string, unknown>) => Record<string, unknown>): Promise<string[]> {
  vi.resetModules();
  vi.doMock(path, async (orig) => slip(await orig<Record<string, unknown>>()));
  const planted = await import('./support/claims');
  const held: string[] = [];
  for (const c of claims) {
    const f = await planted.failures(ID, c);
    if (f.length === 0) held.push(c.id);
    // a reading that fails, never a claim that names a readout the plate does not publish
    for (const m of f) expect(m, c.id).not.toMatch(/publishes no readout|is not a parameter/);
  }
  vi.doUnmock(path);
  vi.resetModules();
  return held;
}

describe('lattice-boltzmann: planted slips fail every claim', () => {
  it('a diagonal weight of 1/37 instead of 1/36 (the rest weight taking up the mass), a run that still runs', async () => {
    const held = await heldUnder('../src/plates/lattice-boltzmann/lbm', (m) => {
      const Base = m.Flow as typeof Flow;
      class Slipped extends Base {
        constructor(...a: ConstructorParameters<typeof Flow>) {
          super(...a);
          // heavier diagonals, from 1/35 on, make the viscosity negative and the run blow up; lighter
          // ones thicken the fluid until the wake stops shedding and the channel barely moves
          const d = 1 / 37;
          this.w = [1 - 4 / 9 - 4 * d, 1 / 9, 1 / 9, 1 / 9, 1 / 9, d, d, d, d];
        }
      }
      return { ...m, Flow: Slipped };
    });
    expect(held, 'claims the planted weight did not fail').toEqual([]);
  });

  it('the viscosity read as τ/3, without its −½', async () => {
    const held = await heldUnder('../src/plates/lattice-boltzmann/oracles', (m) => ({ ...m, viscosity: (tau: number) => tau / 3 }));
    expect(held, 'claims the planted viscosity did not fail').toEqual([]);
  });
});
