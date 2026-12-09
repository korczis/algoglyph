// kinematics-graphs (catalogue/entries/kinematics-graphs.md) beyond the entry's claims: the closed
// forms against each other, the harmonic velocity claim's value against its own formula, each
// order claim against the scheme's order and each bound against the Richardson estimate of the
// error, and a planted slip (the step 1 % long in the difference quotients) failing every claim
// through the instrument.
import { afterAll, describe, expect, it, vi } from 'vitest';
import { differences, integrateBack } from '../src/plates/kinematics-graphs/difference';
import { DURATION, knotPolynomial, measure, motion } from '../src/plates/kinematics-graphs/motion';
import { kinematicsGraphs, kinematicsOf, R_BACK, MIN_SAMPLES, R_VEL, settingOf, type Setting } from '../src/plates/kinematics-graphs/plate';
// @ts-expect-error -- plain ESM shared with the node tooling
import { loadCatalogue } from '../scripts/lib/catalogue.mjs';
import type { Claim } from './support/claims';

const ID = 'kinematics-graphs';
const { model } = loadCatalogue(process.cwd()) as { model: { entries: { id: string; claims: Claim[] }[] } };
const claims = model.entries.find((e) => e.id === ID)!.claims;
const started = performance.now();
// the runtime is reported, never judged: time is the budget gate's, in CPU time (test/suite-contract.test.ts)
afterAll(() => console.log(`kinematics-graphs.test.ts: ${((performance.now() - started) / 1000).toFixed(1)} s`));

/** The plate's defaults with a claim's setup over them. */
function setting(c?: Claim): Setting {
  const d: Record<string, number | string> = {};
  for (const p of kinematicsGraphs.params) d[p.key] = p.value as number | string;
  Object.assign(d, c?.setup?.params ?? {});
  return {
    motion: d.motion as Setting['motion'], samples: Number(d.samples),
    x0: Number(d.x0), v0: Number(d.v0), acc: Number(d.acc),
    amp: Number(d.amp), period: Number(d.period), damping: Number(d.damping),
    knots: ['k0', 'k1', 'k2', 'k3', 'k4'].map((k) => Number(d[k])),
  };
}

describe('kinematics-graphs: the closed forms', () => {
  it('each velocity is the derivative of its position and each acceleration that of its velocity', () => {
    for (const id of ['uniform', 'harmonic', 'damped', 'drawn'] as const) {
      const m = motion(id, setting());
      const d = 1e-5;
      for (const t of [0.3, 2.7, 6.1, 9.4]) {
        const scale = 1 + Math.abs(m.v(t)) + Math.abs(m.a(t));
        expect(Math.abs((m.x(t + d) - m.x(t - d)) / (2 * d) - m.v(t)) / scale, `${id} v at ${t}`).toBeLessThan(1e-7);
        expect(Math.abs((m.v(t + d) - m.v(t - d)) / (2 * d) - m.a(t)) / scale, `${id} a at ${t}`).toBeLessThan(1e-7);
      }
    }
  });

  it('the drawn motion passes through its five knots', () => {
    const knots = [0, 3, 1, 4, 2];
    const c = knotPolynomial(knots);
    const m = motion('drawn', { ...setting(), knots });
    knots.forEach((y, i) => expect(Math.abs(m.x((i * DURATION) / 4) - y)).toBeLessThan(1e-12));
    expect(c).toHaveLength(5);
  });

  it('the differences are exact on a cubic inside and on a quadratic everywhere', () => {
    const h = 0.05;
    const x = Float64Array.from({ length: 41 }, (_, i) => (i * h) ** 3);
    const { v } = differences(x, h);
    // the central difference of t³ is 3t² + h²: its error is h², independent of t
    for (let i = 1; i < 40; i++) expect(Math.abs(v[i] - 3 * (i * h) ** 2 - h * h)).toBeLessThan(1e-12);
    const q = Float64Array.from({ length: 41 }, (_, i) => 1 - 2 * (i * h) + 0.75 * (i * h) ** 2);
    const dq = differences(q, h);
    for (let i = 0; i <= 40; i++) {
      expect(Math.abs(dq.v[i] - (-2 + 1.5 * i * h))).toBeLessThan(1e-11);
      expect(Math.abs(dq.a[i] - 1.5)).toBeLessThan(1e-9);
    }
    const back = integrateBack(dq.a, h, 1, -2);
    expect(Math.abs(back[40] - q[40])).toBeLessThan(1e-12);
  });
});

describe('kinematics-graphs: the controls', () => {
  it('a count of intervals between the slider\'s steps is rounded to a whole one, never below the slider\'s minimum', () => {
    // the budget gate drags the slider in eighths of its range, e.g. 10 + 990/8 = 133.75
    const d: Record<string, number | string> = {};
    for (const p of kinematicsGraphs.params) d[p.key] = p.value as number | string;
    for (const [asked, whole] of [[133.75, 134], [10.4, 10], [999.5, 1000], [0.2, MIN_SAMPLES]]) {
      const s = settingOf({ ...d, samples: asked });
      expect(s.samples, `${asked}`).toBe(whole);
      const { at } = kinematicsOf(s);
      expect(at.back.length, `${asked}`).toBe(whole + 1);
      expect(Number.isFinite(at.back[s.samples]), `${asked}`).toBe(true);
    }
  });
});

describe('kinematics-graphs: each claim against its oracle', () => {
  it('the harmonic claim\'s value is A·(ω − sin(ωh)/h) from the declared controls', () => {
    const c = claims.find((x) => x.id === 'harmonic-velocity-error-is-the-closed-form')!;
    const s = setting(c);
    const w = (2 * Math.PI) / s.period; const h = DURATION / s.samples;
    expect(Math.abs((c.expect.value as number) - s.amp * (w - Math.sin(w * h) / h))).toBeLessThan(1e-9);
    expect(c.readout).toBe(R_VEL);
  });

  for (const c of claims.filter((x) => /order/.test(x.readout))) {
    it(`${c.id}: the scheme's order 2 lies inside the claimed band`, () => {
      const lo = (c.expect.value as number) - (c.expect.tolerance as number);
      const hi = (c.expect.value as number) + (c.expect.tolerance as number);
      expect(lo).toBeLessThanOrEqual(2);
      expect(hi).toBeGreaterThanOrEqual(2);
      // and the measured order converges to 2: at 4n and 8n it is closer to 2 than the claim's band
      const s = setting(c);
      const k = kinematicsOf({ ...s, samples: 4 * s.samples });
      const order = /velocity/.test(c.readout) ? k.vOrder : k.aOrder;
      expect(Math.abs(order - 2)).toBeLessThan(c.expect.tolerance as number);
    });
  }

  for (const c of claims.filter((x) => x.readout === R_BACK && (x.expect.below as number) > 1e-6)) {
    it(`${c.id}: the bound sits above 1.1 × the Richardson estimate of the error`, () => {
      const s = setting(c);
      const m = motion(s.motion, s);
      const a = measure(m, s.samples);
      const b = measure(m, 2 * s.samples);
      const estimate = (4 / 3) * Math.abs(a.back[s.samples] - b.back[2 * s.samples]);
      expect(c.expect.below as number).toBeGreaterThan(1.1 * estimate);
      expect(a.backErr).toBeLessThan(c.expect.below as number);
    });
  }
});

describe('kinematics-graphs: a planted slip fails every claim', () => {
  it('the step 1 % long in the difference quotients moves every claim out of its band', async () => {
    type Mod = typeof import('../src/plates/kinematics-graphs/difference');
    vi.resetModules();
    vi.doMock('../src/plates/kinematics-graphs/difference', async (orig) => {
      const m = await orig<Mod>();
      return { ...m, differences: (x: Float64Array, h: number) => m.differences(x, h * 1.01) };
    });
    const planted = await import('./support/claims');
    const held: string[] = [];
    for (const c of claims) {
      const f = await planted.failures(ID, c);
      if (f.length === 0) held.push(c.id);
      for (const msg of f) expect(msg, c.id).toMatch(/" read .* expected /);
    }
    vi.doUnmock('../src/plates/kinematics-graphs/difference');
    vi.resetModules();
    expect(held, 'claims the planted slip did not fail').toEqual([]);
  });
});
