// compound-eye (catalogue/entries/compound-eye.md) beyond the entry's claims: the pupil sum against
// Bessel's series across the far field, the blur's 1/D scaling, the sweep's best facet against
// √(cλR) at every corner of the controls, and two planted slips (a slit's pupil for the circle's,
// and the facets' spacing halved) that between them fail every claim through the instrument.
import { describe, expect, it, vi } from 'vitest';
import {
  airyConstant, blurAngle, circularPupil, closedForm, resolvable, spacingAngle, sweep,
  type Combine, type Criterion,
} from '../src/plates/compound-eye/eye';
import { eyeOf, SWEEP_HI, SWEEP_LO, SWEEP_N } from '../src/plates/compound-eye/plate';
// @ts-expect-error -- plain ESM shared with the node tooling
import { loadCatalogue } from '../scripts/lib/catalogue.mjs';
import type { Claim } from './support/claims';

const ID = 'compound-eye';
const MODULE = '../src/plates/compound-eye/eye';
const { model } = loadCatalogue(process.cwd()) as { model: { entries: { id: string; claims: Claim[] }[] } };
const claims = model.entries.find((e) => e.id === ID)!.claims;

/** 2J₁(u)/u from the power series, the pupil's independent check. */
const besselAmplitude = (u: number) => {
  let term = u / 2; let s = term;
  for (let k = 1; k < 80; k++) { term *= -(u * u) / (4 * k * (k + 1)); s += term; }
  return u === 0 ? 1 : (2 * s) / u;
};

describe('compound-eye: the pupil', () => {
  it('is 2J₁(u)/u across the central lobe and the first ring, within 1e−13', () => {
    let worst = 0;
    for (let u = 0; u <= 7.2; u += 0.005) worst = Math.max(worst, Math.abs(circularPupil(u) - besselAmplitude(u)));
    expect(worst).toBeLessThan(1e-13);
  });

  it('blurs as 1/D: the blur times D/λ is the same constant at every facet size', () => {
    for (const criterion of ['zero', 'fwhm'] as const) {
      const c = airyConstant(criterion);
      for (const d of [2, 7.3, 31, 120, 499]) {
        for (const lambda of [0.3, 0.55, 0.7]) {
          expect(Math.abs((blurAngle(d, lambda, criterion) * d) / lambda / c - 1)).toBeLessThan(1e-13);
        }
      }
    }
  });

  it('has the textbook constants: the first dark ring at 1.22 λ/D and half intensity across 1.03 λ/D', () => {
    expect(airyConstant('zero')).toBeCloseTo(1.2197, 4);
    expect(airyConstant('fwhm')).toBeCloseTo(1.0290, 4);
  });
});

describe('compound-eye: the sweep', () => {
  it('finds √(cλR) within 1e−7 at every corner of the controls, inside the swept range', () => {
    for (const criterion of ['zero', 'fwhm'] as Criterion[]) {
      for (const kind of ['quadrature', 'sum', 'max'] as Combine[]) {
        for (const [radius, lambda] of [[0.2, 300], [0.2, 700], [10, 300], [10, 700]]) {
          const e = eyeOf(radius, lambda, criterion, kind, 60);
          expect(e.s.best).toBeGreaterThan(SWEEP_LO * 2);
          expect(e.s.best).toBeLessThan(SWEEP_HI / 2);
          expect(Math.abs(e.s.best / e.exact.best - 1)).toBeLessThan(1e-7);
          expect(Math.abs(e.s.bestDelta / e.exact.delta - 1)).toBeLessThan(1e-11);
        }
      }
    }
  });

  it('puts the minimum where blur equals spacing, for each rule of combining them', () => {
    const r = 1500; const lambda = 0.5;
    for (const kind of ['quadrature', 'sum', 'max'] as Combine[]) {
      const s = sweep((d) => resolvable(kind, spacingAngle(d, r), blurAngle(d, lambda, 'zero')), SWEEP_LO, SWEEP_HI, SWEEP_N);
      expect(Math.abs(blurAngle(s.best, lambda, 'zero') / spacingAngle(s.best, r) - 1)).toBeLessThan(1e-7);
      expect(Math.abs(s.best / closedForm(airyConstant('zero'), lambda, r, kind).best - 1)).toBeLessThan(1e-7);
    }
  });
});

/** Run every claim with `slip` planted in the eye module; return the ids that still hold. */
async function heldUnder(slip: (m: typeof import('../src/plates/compound-eye/eye')) => Record<string, unknown>) {
  vi.resetModules();
  vi.doMock(MODULE, async (orig) => {
    const m = await orig<typeof import('../src/plates/compound-eye/eye')>();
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

describe('compound-eye: planted slips fail every claim between them', () => {
  it('a slit\'s pupil for the circle\'s (cos t for cos² t) fails all but the balance of blur and spacing', async () => {
    const slit = (u: number) => {
      const n = 48; const h = Math.PI / n; let s = 0;
      for (let k = 0; k < n; k++) { const t = -Math.PI / 2 + (k + 0.5) * h; s += Math.cos(u * Math.sin(t)) * Math.cos(t); }
      return (s * h) / 2;
    };
    const held = await heldUnder((m) => ({
      blurAngle: (d: number, l: number, c: Criterion) => m.blurAngle(d, l, c, slit),
    }));
    expect(held).toEqual(['blur-equals-spacing-at-the-best']);
  });

  it('the facets\' spacing halved, D/2R, fails every claim of the sweep and leaves the pupil\'s', async () => {
    const held = await heldUnder(() => ({ spacingAngle: (d: number, r: number) => d / (2 * r) }));
    expect(held).toEqual(['pupil-is-airy', 'pupil-is-airy-at-half-intensity']);
  });
});
