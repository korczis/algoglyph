// shape-moments (catalogue/entries/shape-moments.md) beyond the entry's claims: the edge integrals
// against a brute-force sum over a fine grid, the closed forms against each other and against the
// claims' stated values, the round shapes' order against the leading term (2π/n)²/3, and a planted
// slip (the first product of each edge's cross product 1 % large) failing every claim through the
// instrument.
import { afterAll, describe, expect, it, vi } from 'vitest';
import { moments } from '../src/plates/shape-moments/polygon';
import { closedForm, measure, rings, type Setting } from '../src/plates/shape-moments/shapes';
import { R_ORDER, R_ROUND, shapeMoments } from '../src/plates/shape-moments/plate';
// @ts-expect-error -- plain ESM shared with the node tooling
import { loadCatalogue } from '../scripts/lib/catalogue.mjs';
import type { Claim } from './support/claims';

const ID = 'shape-moments';
const { model } = loadCatalogue(process.cwd()) as { model: { entries: { id: string; claims: Claim[] }[] } };
const claims = model.entries.find((e) => e.id === ID)!.claims;
const started = performance.now();
// the runtime is reported, never judged: time is the budget gate's, in CPU time (test/suite-contract.test.ts)
afterAll(() => console.log(`shape-moments.test.ts: ${((performance.now() - started) / 1000).toFixed(1)} s`));

function setting(over: Record<string, unknown> = {}): Setting {
  const d: Record<string, unknown> = {};
  for (const p of shapeMoments.params) d[p.key] = p.value;
  Object.assign(d, over);
  return {
    shape: d.shape as Setting['shape'], width: Number(d.width), height: Number(d.height), apex: Number(d.apex),
    radius: Number(d.radius), inner: Number(d.inner), sides: Number(d.sides),
    rotation: Number(d.rotation), pivot: Number(d.pivot), bearing: Number(d.bearing),
  };
}

/** Whether (x, y) is inside the rings, by the parity of the crossings of a ray to the right. */
function inside(xs: Float64Array[], ys: Float64Array[], x: number, y: number): boolean {
  let odd = false;
  for (let r = 0; r < xs.length; r++) {
    const X = xs[r]; const Y = ys[r]; const n = X.length;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      if ((Y[i] > y) !== (Y[j] > y) && x < X[j] + ((y - Y[j]) * (X[i] - X[j])) / (Y[i] - Y[j])) odd = !odd;
    }
  }
  return odd;
}

describe('shape-moments: the edge integrals', () => {
  it('agree with a midpoint sum over a 600 × 600 grid for every shape, turned', () => {
    for (const shape of ['rectangle', 'triangle', 'disc', 'annulus'] as const) {
      const s = setting({ shape, rotation: 37, apex: -0.3 });
      const { xs, ys } = rings(s);
      const m = moments(xs, ys);
      let x0 = Infinity; let x1 = -Infinity; let y0 = Infinity; let y1 = -Infinity;
      for (const X of xs) for (const v of X) { x0 = Math.min(x0, v); x1 = Math.max(x1, v); }
      for (const Y of ys) for (const v of Y) { y0 = Math.min(y0, v); y1 = Math.max(y1, v); }
      const N = 600; const hx = (x1 - x0) / N; const hy = (y1 - y0) / N;
      let a = 0; let sx = 0; let jj = 0;
      for (let i = 0; i < N; i++) {
        for (let j = 0; j < N; j++) {
          const x = x0 + (i + 0.5) * hx; const y = y0 + (j + 0.5) * hy;
          if (!inside(xs, ys, x, y)) continue;
          a += hx * hy; sx += x * hx * hy; jj += (x * x + y * y) * hx * hy;
        }
      }
      expect(Math.abs(a / m.area - 1), `${shape} area`).toBeLessThan(5e-3);
      expect(Math.abs(sx / m.sx - 1), `${shape} ∫x`).toBeLessThan(5e-3);
      expect(Math.abs(jj / (m.xx + m.yy) - 1), `${shape} ∫r²`).toBeLessThan(5e-3);
    }
  });

  it('are the same for a ring started at any vertex, and change sign with its winding', () => {
    const { xs, ys } = rings(setting({ shape: 'triangle' }));
    const a = moments(xs, ys);
    const roll = (v: Float64Array) => Float64Array.from(v, (_, i) => v[(i + 1) % v.length]);
    const b = moments([roll(xs[0])], [roll(ys[0])]);
    const rev = moments([xs[0].slice().reverse()], [ys[0].slice().reverse()]);
    for (const k of ['area', 'sx', 'sy', 'xx', 'yy', 'xy'] as const) {
      expect(Math.abs(b[k] - a[k])).toBeLessThan(1e-12);
      expect(Math.abs(rev[k] + a[k])).toBeLessThan(1e-12);
    }
  });
});

describe('shape-moments: the closed forms', () => {
  it('the regular polygon\'s area and polar moment tend to the disc\'s', () => {
    const s = setting({ shape: 'disc', sides: 1 << 16 });
    const c = closedForm(s);
    expect(Math.abs(c.area / (Math.PI * s.radius ** 2) - 1)).toBeLessThan(1e-8);
    expect(Math.abs(c.jc / (c.round as number) - 1)).toBeLessThan(1e-8);
  });

  it('the disc-shortfall claim states 1 − (n/6π)·sin(2π/n)·(2 + cos(2π/n)) at its n', () => {
    const c = claims.find((x) => x.id === 'disc-shortfall')!;
    const n = setting(c.setup?.params).sides;
    const t = (2 * Math.PI) / n;
    expect(Math.abs((c.expect.value as number) - (1 - (n / (6 * Math.PI)) * Math.sin(t) * (2 + Math.cos(t))))).toBeLessThan(5e-12);
    expect(c.readout).toBe(R_ROUND);
  });

  it('each order claim\'s band holds 2 and the leading term (2π/n)²/3 gives the measured order', () => {
    for (const c of claims.filter((x) => x.readout === R_ORDER)) {
      const s = setting(c.setup?.params);
      const tol = c.expect.tolerance as number;
      expect(Math.abs((c.expect.value as number) - 2)).toBeLessThanOrEqual(tol);
      const lead = (n: number) => ((2 * Math.PI) / n) ** 2 / 3;
      const exact = (n: number) => { const t = (2 * Math.PI) / n; return 1 - (n / (6 * Math.PI)) * Math.sin(t) * (2 + Math.cos(t)); };
      // the shortfall is the leading term to a relative O(1/n²), and its order 2 within the band
      expect(Math.abs(exact(s.sides) / lead(s.sides) - 1)).toBeLessThan(10 / s.sides ** 2);
      expect(Math.abs(Math.log2(exact(s.sides) / exact(2 * s.sides)) - 2)).toBeLessThan(tol);
    }
  });

  it('the pivot is where its distance and bearing put it', () => {
    const s = setting();
    const m = measure(s);
    expect(Math.abs(Math.hypot(m.px - m.cx, m.py - m.cy) - s.pivot)).toBeLessThan(1e-12);
  });
});

describe('shape-moments: a planted slip fails every claim', () => {
  it('the first product of each edge\'s cross product 1 % large moves every claim out of its band', async () => {
    type Mod = typeof import('../src/plates/shape-moments/polygon');
    vi.resetModules();
    vi.doMock('../src/plates/shape-moments/polygon', async (): Promise<Mod> => ({
      // moments() as in polygon.ts, but for c = 1.01·x₀y₁ − x₁y₀
      moments(xs, ys) {
        let area = 0; let sx = 0; let sy = 0; let xx = 0; let yy = 0; let xy = 0;
        for (let r = 0; r < xs.length; r++) {
          const X = xs[r]; const Y = ys[r]; const n = X.length;
          for (let i = 0; i < n; i++) {
            const j = i + 1 === n ? 0 : i + 1;
            const x0 = X[i]; const y0 = Y[i]; const x1 = X[j]; const y1 = Y[j];
            const c = 1.01 * x0 * y1 - x1 * y0;
            area += c; sx += c * (x0 + x1); sy += c * (y0 + y1);
            xx += c * (x0 * x0 + x0 * x1 + x1 * x1); yy += c * (y0 * y0 + y0 * y1 + y1 * y1);
            xy += c * (x0 * y1 + 2 * x0 * y0 + 2 * x1 * y1 + x1 * y0);
          }
        }
        return { area: area / 2, sx: sx / 6, sy: sy / 6, xx: xx / 12, yy: yy / 12, xy: xy / 24 };
      },
    }));
    const planted = await import('./support/claims');
    const held: string[] = [];
    for (const c of claims) {
      const f = await planted.failures(ID, c);
      if (f.length === 0) held.push(c.id);
      for (const msg of f) expect(msg, c.id).toMatch(/" read .* expected /);
    }
    vi.doUnmock('../src/plates/shape-moments/polygon');
    vi.resetModules();
    expect(held, 'claims the planted slip did not fail').toEqual([]);
  });
});
