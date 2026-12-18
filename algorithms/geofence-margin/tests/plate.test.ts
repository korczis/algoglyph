// The plate's kernel against a reference that shares no step with it, and the plate as the page
// loads it.
import { describe, expect, it } from 'vitest';
import { makeInput } from '../../../src/engines/geometry/input';
import { record, type Pt } from '../../../src/engines/geometry/trace';
import { loadPlate } from '../../../src/registry';
import { installBrowserStubs } from '../../../test/support/p5-stub';
import { kernel } from '../plate/kernel';

installBrowserStubs();
const SEEDS = [1, 2, 3];

/** Winding number by summing the signed angles the boundary sweeps around p. */
function winding(poly: Pt[], p: Pt): number {
  let sum = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]; const b = poly[(i + 1) % poly.length];
    sum += Math.atan2((a.x - p.x) * (b.y - p.y) - (a.y - p.y) * (b.x - p.x), (a.x - p.x) * (b.x - p.x) + (a.y - p.y) * (b.y - p.y));
  }
  return Math.round(sum / (2 * Math.PI));
}

describe('geofence-margin (the plate)', () => {
  it('gives the margin and the side of every position for every fence', () => {
    // the reference shares no step with the kernel: containment by the winding angle, the distance
    // to an edge by a ternary search along it, the side by its definition
    const along = (a: Pt, b: Pt, p: Pt): number => {
      const at = (t: number) => Math.hypot(a.x + t * (b.x - a.x) - p.x, a.y + t * (b.y - a.y) - p.y);
      let [lo, hi] = [0, 1];
      for (let i = 0; i < 100; i++) {
        const [u, v] = [lo + (hi - lo) / 3, hi - (hi - lo) / 3];
        if (at(u) < at(v)) hi = v; else lo = u;
      }
      return Math.min(at(lo), at(0), at(1));
    };
    const size = 120;
    for (const fence of ['polygon', 'hole', 'circle', 'corridor', 'no such fence']) {
      for (const [m, hysteresis, accuracy] of [[6, 0, 0], [14, 15, 25], [60, 60, 120]]) {
        for (const seed of SEEDS) {
          const params = { m, fence, size, hysteresis, accuracy };
          const input = makeInput('polygon', 'star', 150, seed, params);
          const t = record(kernel, input, params, 7);
          const got = t.outcome.result as { margin: number; side: string }[];
          const c = { x: 800, y: 500 };
          const inner = input.polygon.map((p) => ({ x: c.x + 0.4 * (p.x - c.x), y: c.y + 0.4 * (p.y - c.y) }));
          const rings = fence === 'polygon' || fence === 'corridor' ? [input.polygon] : [input.polygon, inner];
          input.points.forEach((p, i) => {
            const d = Math.min(...rings.flatMap((r) => r.map((a, j) => (fence === 'corridor' && j === r.length - 1 ? Infinity : along(a, r[(j + 1) % r.length], p)))));
            const odd = rings.filter((r) => winding(r, p) !== 0).length % 2 === 1;
            const want = fence === 'circle' ? size - Math.hypot(p.x - c.x, p.y - c.y) : fence === 'corridor' ? size - d : odd ? d : -d;
            expect(got[i].margin, `${fence} m=${m} seed=${seed} position ${i}`).toBeCloseTo(want, 4);
            const band = hysteresis + accuracy;
            expect(got[i].side).toBe(got[i].margin > band ? 'inside' : got[i].margin < -band ? 'outside' : 'unknown');
          });
          const edges = fence === 'circle' ? 1 : fence === 'corridor' ? m - 1 : fence === 'polygon' ? m : 2 * m;
          expect(t.counts.edge, `${fence} examines every edge once for each position`).toBe(edges * got.length);
          expect(t.counts.inside + t.counts.outside + t.counts.unknown).toBe(got.length);
          if (hysteresis + accuracy === 0) expect(t.counts.unknown, `${fence} with no band`).toBe(0);
        }
      }
    }
  }, 120_000);

  it('only blurs with a worse accuracy: a decided side stays or becomes unknown', () => {
    // a position's own accuracy only blurs: a wider band never turns one side into the other
    const input = makeInput('polygon', 'star', 150, 5, { m: 14 });
    const sides = (accuracy: number) => (record(kernel, input, { fence: 'hole', size: 120, hysteresis: 15, accuracy }, 7).outcome.result as { side: string }[]).map((r) => r.side);
    const [sharp, blurred] = [sides(0), sides(120)];
    blurred.forEach((s, i) => expect([sharp[i], 'unknown'], `position ${i}`).toContain(s));
    expect(sharp).not.toEqual(blurred);
  });

  it('is what the page loads: the engine\'s controls and this fence\'s own', async () => {
    const plate = await loadPlate('geofence-margin');
    expect(plate?.params.map((p) => p.key)).toEqual(expect.arrayContaining(['n', 'fence', 'm', 'size', 'hysteresis', 'accuracy', 'pace']));
  });
});
