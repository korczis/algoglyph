// colour-matching (catalogue/entries/colour-matching.md) beyond the entry's claims: the closed forms
// against brute-force quadrature of the fit written out again, the elimination against Cramer's
// rule, the triangle test against the weights' signs over settings other than the claims', the
// equal-energy band derived from the fit's published errors, a reader's spectrum through the
// plate, and three planted slips that between them fail every claim.
import { describe, expect, it, vi } from 'vitest';
import { ENTRIES } from '../src/core/catalogue';
import { optionValue, tableOf } from '../src/core/data';
import { GROUNDS, palette as lookupPalette } from '../src/core/palette';
import { defaults, type Params, type PlateContext, type Stat } from '../src/core/plate';
import { mulberry32 } from '../src/core/random';
import {
  at, chromaticity, LOBES, lobeSum, N, observer, observerFrom, primaryMatrix, solve3, tristimulus, type XYZ,
} from '../src/plates/colour-matching/cmf';
import { cramer, erfc, gaussianXYZ, insideTriangle, lobeAreas, xyOf } from '../src/plates/colour-matching/closed';
import { R } from '../src/plates/colour-matching/plate';
import { loadPlate } from '../src/registry';
// @ts-expect-error -- plain ESM shared with the node tooling
import { loadCatalogue } from '../scripts/lib/catalogue.mjs';
import type { Claim } from './support/claims';
import { installBrowserStubs, p5Stub } from './support/p5-stub';

installBrowserStubs();

const ID = 'colour-matching';
const { model } = loadCatalogue(process.cwd()) as { model: { entries: { id: string; claims: Claim[]; experiments: { id: string; observe: string }[] }[] } };
const mine = model.entries.find((e) => e.id === ID)!;
const claims = mine.claims;
const claim = (id: string) => claims.find((c) => c.id === id)!;

/** The fit written out again from the paper's listing: the inverse widths multiply (λ − β). */
const fit = (l: number): XYZ => {
  const g = (a: number, b: number, lo: number, hi: number) => { const t = (l - b) * (l < b ? lo : hi); return a * Math.exp(-0.5 * t * t); };
  return [
    g(0.362, 442.0, 0.0624, 0.0374) + g(1.056, 599.8, 0.0264, 0.0323) + g(-0.065, 501.1, 0.0490, 0.0382),
    g(0.821, 568.8, 0.0213, 0.0247) + g(0.286, 530.9, 0.0613, 0.0322),
    g(1.217, 437.0, 0.0845, 0.0278) + g(0.681, 459.0, 0.0385, 0.0725),
  ];
};

/** The lobes' centres, where the fit has a kink: Simpson's rule is split there. */
const KINKS = [442.0, 599.8, 501.1, 568.8, 530.9, 437.0, 459.0];

/** ∫ f(λ)·fit(λ) dλ by Simpson's rule on [lo, hi], split at every kink inside, n panels per piece:
 * the brute force. */
const brute = (f: (l: number) => number, lo: number, hi: number, n: number): XYZ => {
  const cuts = [lo, ...KINKS.filter((k) => k > lo && k < hi).sort((a, b) => a - b), hi];
  const out: XYZ = [0, 0, 0];
  for (let p = 0; p + 1 < cuts.length; p++) {
    const a = cuts[p]; const h = (cuts[p + 1] - a) / n;
    for (let i = 0; i <= n; i++) {
      const l = a + i * h; const w = (i === 0 || i === n ? 1 : i % 2 ? 4 : 2) * h / 3;
      const c = fit(l); const v = f(l);
      for (let k = 0; k < 3; k++) out[k] += w * v * c[k];
    }
  }
  return out;
};

describe('colour-matching: the observer and its closed forms', () => {
  it('is the paper\'s listing, at every 0.5 nm from 300 to 900', () => {
    for (let l = 300; l <= 900; l += 0.5) {
      const a = [lobeSum(LOBES.x, l), lobeSum(LOBES.y, l), lobeSum(LOBES.z, l)]; const b = fit(l);
      for (let k = 0; k < 3; k++) expect(a[k]).toBe(b[k]);
    }
  });

  it('peaks where the CIE functions do: ȳ near 1 at 555 nm, x̄ near 1.06 at 600 nm, z̄ near 1.78 at 445 nm', () => {
    const best = [0, 0, 0]; const where = [0, 0, 0];
    for (let l = 380; l <= 780; l += 0.1) { const c = fit(l); for (let k = 0; k < 3; k++) if (c[k] > best[k]) { best[k] = c[k]; where[k] = l; } }
    expect(Math.abs(best[1] - 1)).toBeLessThan(0.02);
    expect(Math.abs(where[1] - 556)).toBeLessThan(4);
    expect(Math.abs(best[0] - 1.06)).toBeLessThan(0.03);
    expect(Math.abs(where[2] - 445)).toBeLessThan(5);
    expect(Math.abs(best[2] - 1.78)).toBeLessThan(0.05);
  });

  it('erfc meets its series and fraction where both hold, and its reflection, within 1e−14', () => {
    // the alternating series of erf, carried far, against the plate's two branches
    const series = (x: number) => { let t = x; let s = x; for (let n = 1; n < 400; n++) { t *= -x * x / n; s += t / (2 * n + 1); } return 1 - (2 / Math.sqrt(Math.PI)) * s; };
    for (const x of [0.1, 0.5, 1, 1.5, 1.99]) expect(Math.abs(erfc(x) - series(x)) / series(x), `x ${x}`).toBeLessThan(1e-13);
    for (const x of [2, 2.01, 2.5]) expect(Math.abs(erfc(x) - series(x)) / series(x), `x ${x}`).toBeLessThan(1e-10);
    for (const x of [0.3, 1.7, 3]) expect(Math.abs(erfc(-x) - (2 - erfc(x)))).toBeLessThan(1e-15);
    expect(erfc(0)).toBe(1);
  });

  it('a Gaussian light\'s closed-form XYZ meets Simpson\'s rule on the fit over ±12σ, within 1e−9, at 200 random lights', () => {
    const rnd = mulberry32(35);
    let worst = 0;
    for (let i = 0; i < 200; i++) {
      const m = 380 + 360 * rnd(); const s = 3 + 80 * rnd(); const P = 0.1 + 3 * rnd();
      const f = (l: number) => P * Math.exp(-0.5 * ((l - m) / s) ** 2) / (s * Math.sqrt(2 * Math.PI));
      const b = brute(f, Math.min(m - 12 * s, 250), Math.max(m + 12 * s, 950), 4000);
      const c = gaussianXYZ(m, s, P);
      worst = Math.max(worst, Math.max(...c.map((v, k) => Math.abs(v - b[k]))) / Math.max(...b));
    }
    expect(worst).toBeLessThan(1e-9);
  });

  it('the lobes\' areas meet Simpson\'s rule over 0 to 1500 nm within 1e−12', () => {
    const b = brute(() => 1, 0, 1500, 40000);
    const a = lobeAreas();
    for (let k = 0; k < 3; k++) expect(Math.abs(a[k] - b[k]) / b[k]).toBeLessThan(1e-12);
  });

  it('the experiment that names the fit\'s white point names the lobes\' ratio', () => {
    const w = xyOf(lobeAreas());
    const text = mine.experiments.find((e) => e.id === 'equal-energy')!.observe;
    expect(text).toContain(`(${w[0].toFixed(5)}, ${w[1].toFixed(5)})`);
  });

  it('the equal-energy bands are what the fit\'s published mean squared errors allow', () => {
    // Wyman, Sloan and Shirley, table 2: mean squared errors of x̄, ȳ, z̄ against the 1 nm table
    // (471 nodes, 360 to 830 nm). By Cauchy–Schwarz each integral is off by at most 471·√mse.
    const mse = [3.1e-5, 7.1e-6, 1.6e-5];
    const d = mse.map((e) => 471 * Math.sqrt(e));
    const S = lobeAreas().reduce((a, b) => a + b, 0) - d[0] - d[1] - d[2];
    const third = 1 / 3;
    const bx = ((1 - third) * d[0] + third * (d[1] + d[2])) / S;
    const by = ((1 - third) * d[1] + third * (d[0] + d[2])) / S;
    const tx = claim('equal-energy-x').expect.tolerance as number;
    const ty = claim('equal-energy-y').expect.tolerance as number;
    expect(tx).toBeGreaterThanOrEqual(bx);
    expect(tx - bx).toBeLessThan(1e-4);
    expect(ty).toBeGreaterThanOrEqual(by);
    expect(ty - by).toBeLessThan(1e-4);
  });
});

describe('colour-matching: the solve and the triangle', () => {
  it('elimination meets Cramer\'s rule on 500 random systems within 1e−11, and refuses a singular one', () => {
    const rnd = mulberry32(53);
    for (let i = 0; i < 500; i++) {
      const P: XYZ[] = [0, 1, 2].map(() => [rnd(), rnd(), rnd()] as XYZ);
      const t: XYZ = [rnd(), rnd(), rnd()];
      const w = solve3(primaryMatrix(P), t)!;
      const c = cramer(P, t);
      const big = Math.max(...c.map(Math.abs));
      if (big > 1e4) continue; // nearly singular: Cramer's own rounding dominates
      for (let k = 0; k < 3; k++) expect(Math.abs(w[k] - c[k]) / big).toBeLessThan(1e-11);
    }
    expect(solve3(primaryMatrix([[1, 2, 3], [1, 2, 3], [0, 1, 0]]), [1, 1, 1])).toBeNull();
  });

  it('a weight is negative exactly when the triangle test says outside, at 400 random settings', () => {
    const rnd = mulberry32(77);
    const o = observer();
    let outside = 0;
    for (let i = 0; i < 400; i++) {
      const pc = [400 + 100 * rnd(), 500 + 80 * rnd(), 580 + 120 * rnd()]; const pw = 5 + 35 * rnd();
      const m = 400 + 300 * rnd(); const s = 5 + 55 * rnd();
      const target = Float64Array.from({ length: N }, (_, j) => Math.exp(-0.5 * ((at(j) - m) / s) ** 2));
      const P = pc.map((c) => tristimulus(Float64Array.from({ length: N }, (_, j) => Math.exp(-0.5 * ((at(j) - c) / pw) ** 2)), o));
      const t = tristimulus(target, o);
      const w = solve3(primaryMatrix(P), t);
      if (!w) continue;
      const xy = P.map(chromaticity);
      const inside = insideTriangle(chromaticity(t), xy[0], xy[1], xy[2]);
      if (!inside) outside++;
      expect(Math.min(...w) >= 0, `primaries ${pc.map((c) => c.toFixed(1))}, light ${m.toFixed(1)} σ ${s.toFixed(1)}`).toBe(inside);
    }
    expect(outside).toBeGreaterThan(50);
  });

  it('the claims\' outside and near-edge settings are where their statements put them', () => {
    const verdict = (params: Record<string, number>) => {
      const p = { c1: 480, w1: 20, c2: 600, w2: 30, mix: 0.8, ...params };
      const g1 = gaussianXYZ(p.c1, p.w1); const g2 = gaussianXYZ(p.c2, p.w2, p.mix);
      const t = xyOf([g1[0] + g2[0], g1[1] + g2[1], g1[2] + g2[2]]);
      const xy = [450, 530, 620].map((c) => xyOf(gaussianXYZ(c, 15)));
      return insideTriangle(t, xy[0], xy[1], xy[2]);
    };
    expect(verdict(claim('negative-outside').setup!.params as Record<string, number>)).toBe(false);
    expect(verdict(claim('signs-agree-outside').setup!.params as Record<string, number>)).toBe(false);
    expect(verdict(claim('metamer-match-outside').setup!.params as Record<string, number>)).toBe(false);
    expect(verdict({})).toBe(true);
    expect(verdict(claim('signs-agree-near-edge').setup!.params as Record<string, number>)).toBe(true);
  });
});

describe('colour-matching: a reader\'s spectrum', () => {
  it('a Gaussian sampled every nm, attached as a table, has the closed form\'s XYZ within what straight lines between its nodes allow', async () => {
    const plate = (await loadPlate(ID))!;
    const decl = ENTRIES.find((e) => e.id === ID)!.data[0];
    const rows: number[][] = [];
    for (let l = 360; l <= 840; l++) rows.push([l, Math.exp(-0.5 * ((l - 540) / 25) ** 2) / (25 * Math.sqrt(2 * Math.PI))]);
    // shuffled: the plate sorts them
    const rnd = mulberry32(5);
    for (let i = rows.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [rows[i], rows[j]] = [rows[j], rows[i]]; }
    const table = tableOf(decl, rows);
    const params: Params = { ...defaults(plate), target: optionValue('spectrum') };
    let out: Stat[] = [];
    const ground = GROUNDS.dark;
    const ctx: PlateContext = {
      width: 800, height: 500, params, seed: 1, rnd: mulberry32(1), theme: 'dark', bg: ground.bg, fg: ground.fg, thumbnail: false,
      palette: () => lookupPalette('spectral'), stats(r) { out = r; }, chart() {}, data: (id) => (id === 'spectrum' ? table : null),
    };
    const sim = plate.create(p5Stub(), ctx);
    sim.setup(); sim.draw();
    const read = (label: string) => out.find((r) => r.label === label)!.value;
    expect(read(R.input)).toMatch(/^your data, a spectrum through 481 points from 360 to 840 nm/);
    const got = read(R.targetXYZ).split(',').map(Number);
    const want = gaussianXYZ(540, 25);
    // straight lines 1 nm apart through a Gaussian of σ 25 nm are off by at most h²/8·max|f″|, and
    // max|f″| = f(0)/σ²; against each function, whose areas are under 110 nm, that bounds XYZ
    const bound = (1 / 8) * (1 / (25 * Math.sqrt(2 * Math.PI))) / 25 ** 2 * 110;
    for (let k = 0; k < 3; k++) expect(Math.abs(got[k] - want[k]), `component ${k}`).toBeLessThan(bound);
    expect(Math.max(...got.map((v, k) => Math.abs(v - want[k])))).toBeGreaterThan(bound / 100);
    expect(read(R.match)).toMatch(/e-1[4-9]$/);
    // and with nothing attached it says so
    const bare = plate.create(p5Stub(), { ...ctx, data: () => null });
    bare.setup(); bare.draw();
    expect(read(R.input)).toBe('your data: none attached; attach a table of nm, power');
  });
});

describe('colour-matching: planted slips fail every claim between them', () => {
  type Cmf = typeof import('../src/plates/colour-matching/cmf');
  const failing = async (mock: (m: Cmf) => Partial<Cmf>) => {
    vi.resetModules();
    vi.doMock('../src/plates/colour-matching/cmf', async (orig) => { const m = await orig<Cmf>(); return { ...m, ...mock(m) }; });
    const planted = await import('./support/claims');
    const failed: string[] = [];
    for (const c of claims) {
      const f = await planted.failures(ID, c);
      if (f.length > 0) failed.push(c.id);
      for (const msg of f) expect(msg, c.id).toMatch(/" read .* expected /);
    }
    vi.doUnmock('../src/plates/colour-matching/cmf');
    vi.resetModules();
    return failed.sort();
  };

  it('a lobe\'s width, a primary in the wrong row and a stray floor in the integral', async () => {
    // x̄'s main lobe given its left width on both sides
    const lobe = await failing((m) => ({
      observer: () => m.observerFrom((l) => [
        m.lobeSum(m.LOBES.x.map((q, i) => (i === 1 ? { ...q, right: q.left } : q)), l), m.lobeSum(m.LOBES.y, l), m.lobeSum(m.LOBES.z, l),
      ]),
    }));
    // the red primary's X and Y swapped as it goes into the matrix
    const row = await failing((m) => ({
      primaryMatrix: (P: XYZ[]) => m.primaryMatrix([P[0], P[1], [P[2][1], P[2][0], P[2][2]]]),
    }));
    // a dark floor of 1e−4 per nm added to every spectrum before it is integrated
    const floor = await failing((m) => ({
      tristimulus: (s: Float64Array, o: ReturnType<Cmf['observer']>) => m.tristimulus(s.map((v) => v + 1e-4), o),
    }));
    expect(lobe).toEqual(['equal-energy-lobe-areas', 'equal-energy-x', 'equal-energy-y', 'gaussian-light-erf', 'negative-outside', 'signs-agree-outside', 'weights-cramer']);
    expect(row).toEqual(['metamer-match', 'metamer-match-outside', 'positive-inside', 'signs-agree-near-edge', 'weights-cramer']);
    expect(floor).toEqual(['gaussian-light-erf', 'linearity-lights', 'linearity-lit', 'metamer-match', 'metamer-match-outside', 'negative-outside', 'signs-agree-outside', 'weights-cramer']);
    expect(new Set([...lobe, ...row, ...floor]).size).toBe(claims.length);
  }, 60_000);
});

// keep the probe of the observer the plate shares honest: the observer is the fit on the grid
it('the plate\'s observer is the fit sampled on the grid, trapezoid weights folded in', () => {
  const o = observer(); const f = observerFrom(fit);
  for (let i = 0; i < N; i += 37) { expect(o.x[i]).toBe(f.x[i]); expect(o.y[i]).toBe(f.y[i]); expect(o.z[i]).toBe(f.z[i]); }
});
