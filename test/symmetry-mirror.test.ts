// symmetry-mirror (catalogue/entries/symmetry-mirror.md) beyond the entry's claims: the reflection
// is an involution with determinant −1, the sign rules over random helices and mirrors, the exact
// segment field against brute-force Biot–Savart, the triple product's closed form, Horn's rotation
// against the scatter-matrix oracle, and five planted slips that between them fail every claim
// through the instrument.
import { describe, expect, it, vi } from 'vitest';
import {
  angularMomentum, biotSavart, bondTriple, helix, helixTriple, mirrorDistance, mirrorPoint, momentum,
  norm, normalOf, reflectLinear, reflectPoints, reflectVectors, sub, superpose, type V3,
} from '../src/plates/symmetry-mirror/mirror';
import { mirrorOf } from '../src/plates/symmetry-mirror/plate';
// @ts-expect-error -- plain ESM shared with the node tooling
import { loadCatalogue } from '../scripts/lib/catalogue.mjs';
import type { Claim } from './support/claims';
import { mulberry32 } from '../src/core/random';

const ID = 'symmetry-mirror';
const MODULE = '../src/plates/symmetry-mirror/mirror';
type Mirror = typeof import('../src/plates/symmetry-mirror/mirror');
const { model } = loadCatalogue(process.cwd()) as { model: { entries: { id: string; claims: Claim[] }[] } };
const claims = model.entries.find((e) => e.id === ID)!.claims;
const neg = (v: V3): V3 => [-v[0], -v[1], -v[2]];
const rel = (a: V3, b: V3) => norm(sub(a, b)) / norm(b);

describe('symmetry-mirror: the reflection', () => {
  it('is an involution, keeps distances, and has determinant −1', () => {
    const rnd = mulberry32(7);
    for (let t = 0; t < 200; t++) {
      const n = normalOf(rnd() * 180, rnd() * 180 - 90); const d = rnd() * 6 - 3;
      const x: V3 = [rnd() * 4 - 2, rnd() * 4 - 2, rnd() * 4 - 2]; const y: V3 = [rnd(), rnd(), rnd()];
      expect(norm(sub(mirrorPoint(mirrorPoint(x, n, d), n, d), x))).toBeLessThan(1e-14);
      expect(Math.abs(norm(sub(mirrorPoint(x, n, d), mirrorPoint(y, n, d))) - norm(sub(x, y)))).toBeLessThan(1e-14);
      const cols = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((e) => reflectLinear(e as V3, n));
      const det = cols[0][0] * (cols[1][1] * cols[2][2] - cols[2][1] * cols[1][2]) - cols[1][0] * (cols[0][1] * cols[2][2] - cols[2][1] * cols[0][2]) + cols[2][0] * (cols[0][1] * cols[1][2] - cols[1][1] * cols[0][2]);
      expect(Math.abs(det + 1)).toBeLessThan(1e-14);
    }
  });
});

describe('symmetry-mirror: the sign rules over random helices and mirrors', () => {
  it('momentum polar, angular momentum and field axial, the triple product a pseudoscalar', () => {
    const rnd = mulberry32(11);
    for (let t = 0; t < 60; t++) {
      const turns = 1 + Math.floor(rnd() * 8); const per = 3 + Math.floor(rnd() * 46);
      const pitch = (rnd() * 8 - 4) || 0.5;
      const n = normalOf(rnd() * 180, rnd() * 180 - 90); const d = rnd() * 6 - 3;
      const h = helix(turns, per, pitch);
      const xs = reflectPoints(h.beads, n, d); const vs = reflectVectors(h.velocities, n);
      expect(rel(momentum(vs), reflectLinear(momentum(h.velocities), n))).toBeLessThan(1e-12);
      expect(rel(angularMomentum(xs, vs), neg(reflectLinear(angularMomentum(h.beads, h.velocities), n)))).toBeLessThan(1e-11);
      const probe: V3 = [0.45, -0.3, 0.2];
      expect(rel(biotSavart(reflectPoints(h.wire, n, d), mirrorPoint(probe, n, d)), neg(reflectLinear(biotSavart(h.wire, probe), n)))).toBeLessThan(1e-11);
      expect(Math.abs(bondTriple(xs) / -helixTriple(h.c, h.delta) - 1)).toBeLessThan(1e-9);
    }
  });
});

describe('symmetry-mirror: the computations behind the checks', () => {
  it('sums the exact segment field to Biot–Savart\'s integral by fine midpoint sums, within 1e−6', () => {
    const h = helix(2, 7, 1.3);
    const probe: V3 = [0.45, -0.3, 0.2];
    const exact = biotSavart(h.wire, probe);
    // midpoint sums of r × dl / |r|³, 4000 points a segment, converge at order 2 towards it
    const fine: V3 = [0, 0, 0];
    for (let i = 0; i + 1 < h.wire.length; i++) {
      const a = sub(h.wire[i], probe); const dl = sub(h.wire[i + 1], h.wire[i]);
      for (let j = 0; j < 4000; j++) {
        const t = (j + 0.5) / 4000;
        const r: V3 = [a[0] + t * dl[0], a[1] + t * dl[1], a[2] + t * dl[2]];
        const q: V3 = [r[1] * dl[2] - r[2] * dl[1], r[2] * dl[0] - r[0] * dl[2], r[0] * dl[1] - r[1] * dl[0]];
        const w = 1 / (4000 * norm(r) ** 3);
        fine[0] += q[0] * w; fine[1] += q[1] * w; fine[2] += q[2] * w;
      }
    }
    expect(rel(fine, exact)).toBeLessThan(1e-6);
  });

  it('has the bonds\' triple product of the closed form on the helix itself, either hand', () => {
    for (const [per, pitch] of [[3, 1], [12, 0.8], [48, -4], [7, -0.05]]) {
      const h = helix(3, per, pitch);
      expect(Math.abs(bondTriple(h.beads) / helixTriple(h.c, h.delta) - 1)).toBeLessThan(1e-12);
      expect(Math.sign(bondTriple(h.beads))).toBe(Math.sign(pitch));
    }
  });

  it('finds Horn\'s rotation as the best: no random rotation does better, and a turned copy is found exactly', () => {
    const rnd = mulberry32(3);
    const h = helix(3, 12, 0.8);
    const img = reflectPoints(h.beads, normalOf(35, 25), 1.6);
    const best = superpose(h.beads, img).rms;
    expect(Math.abs(best / mirrorDistance(h.beads) - 1)).toBeLessThan(1e-12);
    for (let t = 0; t < 300; t++) {
      // a random proper rotation from a random unit quaternion
      const q = [rnd() - 0.5, rnd() - 0.5, rnd() - 0.5, rnd() - 0.5]; const s = Math.hypot(...q);
      const [a, b, c, d] = q.map((x) => x / s);
      const R = [[a * a + b * b - c * c - d * d, 2 * (b * c - a * d), 2 * (b * d + a * c)], [2 * (b * c + a * d), a * a - b * b + c * c - d * d, 2 * (c * d - a * b)], [2 * (b * d - a * c), 2 * (c * d + a * b), a * a - b * b - c * c + d * d]];
      const turned = h.beads.map((x) => R.map((r) => r[0] * x[0] + r[1] * x[1] + r[2] * x[2]) as V3);
      expect(superpose(h.beads, turned).rms).toBeLessThan(1e-12);
      const ci = img.reduce((m, x) => [m[0] + x[0] / img.length, m[1] + x[1] / img.length, m[2] + x[2] / img.length], [0, 0, 0]);
      let ss = 0;
      for (let k = 0; k < h.beads.length; k++) {
        const y = sub(img[k], ci as V3); const x = turned[k];
        ss += norm(sub(x, y)) ** 2;
      }
      expect(Math.sqrt(ss / h.beads.length)).toBeGreaterThanOrEqual(best);
    }
  });

  it('reads every claim\'s readout from mirrorOf at its setting', () => {
    const m = mirrorOf(3, 12, 0.8, 35, 25, 1.6);
    expect(m.polar).toBeLessThan(1e-12);
    expect(m.axial).toBeLessThan(1e-12);
    expect(m.field).toBeLessThan(1e-12);
    expect(m.handed).toBeLessThan(1e-12);
  });
});

/** Run every claim with `slip` planted in the mirror module; return the ids that still hold. */
async function heldUnder(slip: (m: Mirror) => Record<string, unknown>) {
  vi.resetModules();
  vi.doMock(MODULE, async (orig) => {
    const m = await orig<Mirror>();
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

const ALL = claims.map((c) => c.id);
const except = (...failed: string[]) => ALL.filter((id) => !failed.includes(id));

describe('symmetry-mirror: planted slips fail every claim between them', () => {
  it('S1, the mirror taken as a half turn about its normal, fails the polar and pseudoscalar claims', async () => {
    const half = (x: V3, n: V3, d: number): V3 => {
      const y: V3 = [x[0] - d * n[0], x[1] - d * n[1], x[2] - d * n[2]];
      const k = 2 * (y[0] * n[0] + y[1] * n[1] + y[2] * n[2]);
      return [k * n[0] - y[0] + d * n[0], k * n[1] - y[1] + d * n[1], k * n[2] - y[2] + d * n[2]];
    };
    const held = await heldUnder(() => ({
      mirrorPoint: half,
      reflectPoints: (xs: V3[], n: V3, d: number) => xs.map((x) => half(x, n, d)),
      reflectVectors: (vs: V3[], n: V3) => vs.map((v) => half(v, n, 0)),
    }));
    expect(held).toEqual(except('momentum-is-polar', 'handedness-flips', 'handedness-flips-tight', 'chiral-helix-is-not-its-image'));
  });

  it('S2, the velocities carried over unreflected, fails momentum and angular momentum', async () => {
    const held = await heldUnder(() => ({ reflectVectors: (vs: V3[]) => vs }));
    expect(held).toEqual(except('momentum-is-polar', 'angular-momentum-is-axial', 'angular-momentum-is-axial-left-handed'));
  });

  it('S3, the image\'s field read at the probe itself, not at its image, fails the field claim', async () => {
    const held = await heldUnder(() => ({ mirrorPoint: (x: V3) => x }));
    expect(held).toEqual(except('field-is-axial'));
  });

  it('S4, the superposition without centring, fails both nearest-rotation claims', async () => {
    const held = await heldUnder((m) => ({ superpose: (a: V3[], b: V3[]) => m.superpose(a, b, false) }));
    expect(held).toEqual(except('chiral-helix-is-not-its-image', 'flat-coil-is-its-image'));
  });

  it('S5, Biot–Savart falling as 1/r instead of 1/r², fails the flat coil\'s field', async () => {
    const held = await heldUnder((m) => ({ biotSavart: (w: V3[], x: V3) => m.biotSavart(w, x, 2) }));
    expect(held).toEqual(except('flat-coil-field'));
  });
});
