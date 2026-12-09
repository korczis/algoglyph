// forward-kinematics-of-a-limb (src/plates/forward-kinematics-of-a-limb): the wrist of a planar
// chain as a sum of turned links. References come from outside the code under test: a product of
// 3x3 homogeneous rotate-translate matrices, the law of cosines, and the chord of a circle.
import { describe, expect, it } from 'vitest';
import { GROUNDS, palette as lookupPalette } from '../src/core/palette';
import type { Chart, Params, PlateContext, Stat, Theme } from '../src/core/plate';
import { mulberry32 } from '../src/core/random';
import { angleSum, chain, endPoint, endShift, jointToward, reach, reachBounds } from '../src/plates/forward-kinematics-of-a-limb/model';
import plate, { reachCurve, SWEEP, TRACE } from '../src/plates/forward-kinematics-of-a-limb/plate';
import { installBrowserStubs, p5Stub } from './support/p5-stub';

installBrowserStubs();

type M = number[][];
const mul = (a: M, b: M): M => a.map((row) => b[0].map((_, j) => row.reduce((s, v, k) => s + v * b[k][j], 0)));
/** Rotate by `deg` about the current origin, then translate `len` along the new x axis. */
const joint = (deg: number, len: number): M => {
  const t = (deg * Math.PI) / 180; const c = Math.cos(t); const s = Math.sin(t);
  return [[c, -s, c * len], [s, c, s * len], [0, 0, 1]];
};
/** The end of the chain as the product of its joints' homogeneous matrices, base outwards. */
function byMatrices(lengths: number[], angles: number[]): [number, number] {
  let T: M = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  for (let i = 0; i < lengths.length; i++) T = mul(T, joint(angles[i], lengths[i]));
  return [T[0][2], T[1][2]];
}
/** The last link's direction (degrees), read off the rotation block of the same product. */
function headingByMatrices(lengths: number[], angles: number[]): number {
  let T: M = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  for (let i = 0; i < lengths.length; i++) T = mul(T, joint(angles[i], lengths[i]));
  return (Math.atan2(T[1][0], T[0][0]) * 180) / Math.PI;
}
/** a − b wrapped into [−180, 180). */
const wrapDeg = (a: number, b: number): number => ((((a - b) % 360) + 540) % 360) - 180;

function mount(params: Params = {}, theme: Theme = 'dark', width = 800, thumbnail = false) {
  let rows: Stat[] = []; let chart: Chart | null = null;
  const all: Params = { ...Object.fromEntries(plate.params.map((d) => [d.key, d.value])), ...params };
  const ctx: PlateContext = {
    width, height: Math.round(width / plate.aspectAt!(width)), params: all, seed: 4242, rnd: mulberry32(4242), theme,
    ...GROUNDS[theme], thumbnail, palette: () => lookupPalette('abyss'), stats: (r) => { rows = r; }, chart: (c) => { chart = c; },
  };
  const sim = plate.create(p5Stub(), ctx);
  sim.setup();
  const run = (frames = 1) => { for (let i = 0; i < frames; i++) sim.draw(); };
  const read = (label: string) => rows.find((r) => r.label === label)?.value ?? '';
  const n = (label: string) => Number(read(label).replace('−', '-').split(' ')[0]);
  /** Canvas pixels of a point in cm, from the plate's own fixed scale (80 cm fill half the short side less a type size). */
  const px = (x: number, y: number): [number, number] => {
    const size = Math.max(10, Math.min(14, width / 55)); const pad = size * 1.2;
    const wide = width >= 640; const legendH = wide ? size * 2.4 : size * 4;
    const bw = width - 2 * pad; const bh = ctx.height - legendH - pad;
    const k = (Math.min(bw, bh) * 0.5 - size) / 80;
    return [pad + bw / 2 + k * x, pad + bh / 2 - k * y];
  };
  return { sim, ctx, run, read, n, px, chart: () => chart, all };
}

describe('forward-kinematics-of-a-limb: the chain', () => {
  it('equals the product of homogeneous rotate-translate matrices, at several sizes and seeds', () => {
    for (const seed of [1, 7, 42, 4242]) {
      const rnd = mulberry32(seed);
      for (const n of [1, 2, 3, 5, 8]) {
        const L = Array.from({ length: n }, () => 5 + 40 * rnd());
        const A = Array.from({ length: n }, () => -180 + 360 * rnd());
        const [x, y] = endPoint(L, A);
        const [mx, my] = byMatrices(L, A);
        expect(x).toBeCloseTo(mx, 9);
        expect(y).toBeCloseTo(my, 9);
        // every intermediate joint is the product of the matrices up to it
        const pts = chain(L, A);
        expect(pts).toHaveLength(n + 1);
        expect(pts[0]).toEqual([0, 0]);
        for (let i = 1; i <= n; i++) {
          const [jx, jy] = byMatrices(L.slice(0, i), A.slice(0, i));
          expect(pts[i][0]).toBeCloseTo(jx, 9);
          expect(pts[i][1]).toBeCloseTo(jy, 9);
        }
        expect(reach(L, A)).toBeCloseTo(Math.hypot(mx, my), 9);
        // the last link points along the angle sum, as the matrix product's rotation says
        expect(wrapDeg(angleSum(A), headingByMatrices(L, A))).toBeCloseTo(0, 9);
      }
    }
  });

  it('keeps a two-link reach between |L1 − L2| and L1 + L2, and on the law of cosines', () => {
    const rnd = mulberry32(99);
    for (let i = 0; i < 500; i++) {
      const l1 = 1 + 50 * rnd(); const l2 = 1 + 50 * rnd();
      const a = -360 + 720 * rnd(); const b = -360 + 720 * rnd();
      const r = reach([l1, l2], [a, b]);
      const [lo, hi] = reachBounds(l1, l2);
      expect(lo).toBe(Math.abs(l1 - l2)); expect(hi).toBe(l1 + l2);
      expect(r).toBeGreaterThanOrEqual(lo - 1e-9);
      expect(r).toBeLessThanOrEqual(hi + 1e-9);
      expect(r).toBeCloseTo(Math.sqrt(l1 * l1 + l2 * l2 + 2 * l1 * l2 * Math.cos((b * Math.PI) / 180)), 9);
    }
  });

  it('reaches L1 + L2 exactly with the elbow straight, and |L1 − L2| folded back', () => {
    for (const [l1, l2] of [[30, 27], [20, 40], [40, 40]]) {
      for (const a of [-90, 0, 37, 180]) {
        expect(reach([l1, l2], [a, 0])).toBeCloseTo(l1 + l2, 12);
        expect(reach([l1, l2], [a, 180])).toBeCloseTo(Math.abs(l1 - l2), 9);
      }
    }
  });

  it('moves the end by the chord 2·d·sin(δ/2) for a turn δ at a joint d from the end, never more than the arc', () => {
    const rnd = mulberry32(5);
    for (let i = 0; i < 200; i++) {
      const L = [20 + 20 * rnd(), 20 + 20 * rnd()]; const A = [-90 + 270 * rnd(), 150 * rnd()];
      const pts = chain(L, A); const end = pts[2];
      for (const j of [0, 1]) {
        const d = Math.hypot(end[0] - pts[j][0], end[1] - pts[j][1]);
        const shift = endShift(L, A, j);
        expect(shift).toBeCloseTo(2 * d * Math.sin(Math.PI / 360), 9);
        expect(shift).toBeLessThanOrEqual(((L[0] + L[1]) * Math.PI) / 180 + 1e-12);
      }
      expect(endShift(L, A, 1, 3)).toBeCloseTo(2 * L[1] * Math.sin((3 * Math.PI) / 360), 9);
    }
    // straight: the shoulder's degree is the chord on the outer circle
    expect(endShift([30, 27], [10, 0], 0)).toBeCloseTo(57 * 2 * Math.sin(Math.PI / 360), 12);
  });

  it('points a joint at a target, held to its range by the nearer limit round the circle', () => {
    expect(jointToward([0, 0], [1, 1], 0, -90, 180)).toBeCloseTo(45, 9);
    expect(jointToward([0, 0], [-1, 0], 0, -90, 180)).toBe(180);
    expect(jointToward([0, 0], [-1, -0.2], 0, -90, 180)).toBe(180);
    expect(jointToward([0, 0], [-0.2, -1], 0, -90, 180)).toBe(-90);
    expect(jointToward([0, 0], [0, -1], 0, -90, 180)).toBeCloseTo(-90, 9);
    // relative to the link before: a forearm pointing up from an upper arm pointing ahead is 90°
    expect(jointToward([30, 0], [30, 10], 0, 0, 150)).toBeCloseTo(90, 9);
    expect(jointToward([30, 0], [40, -1], 0, 0, 150)).toBe(0);
    expect(jointToward([30, 0], [20, -1], 0, 0, 150)).toBe(150);
    expect(jointToward([0, 0], [1, 0], 200, 0, 150)).toBe(150);
  });
});

describe('forward-kinematics-of-a-limb: the plate', () => {
  it('publishes the readouts the oracle predicts at the defaults', () => {
    const m = mount();
    m.run();
    const [x, y] = byMatrices([30, 27], [30, 45]);
    expect(m.n('End-point x')).toBeCloseTo(x, 2);
    expect(m.n('End-point y')).toBeCloseTo(y, 2);
    expect(m.n('Reach')).toBeCloseTo(Math.sqrt(900 + 729 + 1620 * Math.cos(Math.PI / 4)), 2);
    expect(m.read('Reach bounds')).toBe('3.00 to 57.00 cm');
    expect(m.read('Angle sum')).toBe('75°');
    expect(m.n('Wrist moved by 1° at the elbow')).toBeCloseTo(2 * 27 * Math.sin(Math.PI / 360), 4);
    expect(m.read('Trace')).toBe('1 wrist positions');
    const c = m.chart()!;
    expect(c.series[0].points).toHaveLength(SWEEP.length);
    expect(c.series[1].points[0][0]).toBe(45);
  });

  it('prints a coordinate that rounds to zero without a minus sign', () => {
    const m = mount({ shoulder: 90, elbow: 0 });
    m.run();
    expect(m.read('End-point x')).toBe('0.00 cm');
    expect(m.n('End-point y')).toBe(57);
  });

  it('draws the chart of reach against the elbow from the chain itself', () => {
    const c = reachCurve(20, 40, 150);
    for (const [a, r] of c.series[0].points) expect(r).toBeCloseTo(Math.sqrt(400 + 1600 + 1600 * Math.cos((a * Math.PI) / 180)), 9);
    // this pose's point, by the law of cosines: √(20² + 40² + 2·20·40·cos 150°)
    expect(c.series[1].points).toHaveLength(1);
    const [[a150, r150]] = c.series[1].points;
    expect(a150).toBe(150);
    expect(r150).toBeCloseTo(Math.sqrt(400 + 1600 + 1600 * Math.cos((150 * Math.PI) / 180)), 9);
  });

  it('turns the shoulder when the upper arm is dragged, carrying the forearm, and holds the elbow', () => {
    const m = mount();
    m.run();
    // press on the middle of the upper arm, then drag to straight up from the shoulder
    const mid = chain([30, 27], [30, 45])[1];
    m.sim.pressed!(...m.px(mid[0] / 2, mid[1] / 2));
    m.sim.dragged!(...m.px(0, 20));
    expect(m.all.shoulder).toBe(90);
    expect(m.all.elbow).toBe(45);
    // past straight down the shoulder holds at its limit
    m.sim.dragged!(...m.px(-1, -20));
    expect(m.all.shoulder).toBe(-90);
    m.run();
    expect(m.read('Angle sum')).toBe('-45°');
  });

  it('turns only the elbow when the wrist is dragged: the wrist stays on a circle about the elbow', () => {
    const m = mount();
    m.run();
    const pts = chain([30, 27], [30, 45]);
    m.sim.pressed!(...m.px(pts[2][0], pts[2][1]));
    // a pointer far outside the arm's reach still only turns the elbow
    m.sim.dragged!(...m.px(pts[1][0] + 2, pts[1][1] + 70));
    expect(m.all.shoulder).toBe(30);
    m.run();
    const e = chain([30, 27], [30, Number(m.all.elbow)]);
    expect(Math.hypot(e[2][0] - e[1][0], e[2][1] - e[1][1])).toBeCloseTo(27, 9);
    expect(Number(m.all.elbow)).toBeGreaterThan(45);
    expect(Number(m.all.elbow)).toBeLessThanOrEqual(150);
    // without a press, a drag turns nothing
    const fresh = mount();
    fresh.sim.dragged!(...fresh.px(0, 50));
    expect(fresh.all.shoulder).toBe(30);
  });

  it('keeps a trace of the wrist as the angles move, bounded, cleared by a new limb and by reset', () => {
    const m = mount();
    for (let a = -90; a <= 180; a++) { m.all.shoulder = a; m.run(); }
    expect(m.read('Trace')).toBe('271 wrist positions');
    // an unmoved wrist adds nothing
    m.run(5);
    expect(m.read('Trace')).toBe('271 wrist positions');
    for (let i = 0; i < 3; i++) for (let a = 0; a <= 150; a++) { m.all.elbow = a; m.run(); }
    expect(m.read('Trace')).toBe(`${TRACE} wrist positions`);
    m.all.upper = 40; m.run();
    expect(m.read('Trace')).toBe('1 wrist positions');
    m.all.shoulder = 0; m.run();
    expect(m.read('Trace')).toBe('2 wrist positions');
    m.sim.reset!(); m.run();
    expect(m.read('Trace')).toBe('1 wrist positions');
  });

  it('draws in light and dark, narrow and wide, and as a thumbnail, at every control extreme', () => {
    for (const theme of ['light', 'dark'] as const) {
      for (const width of [390, 1440]) {
        for (const over of <Params[]>[{}, { shoulder: -90, elbow: 0, upper: 20, fore: 40 }, { shoulder: 180, elbow: 150, upper: 40, fore: 40 }, { shoulder: 0, elbow: 0 }]) {
          const m = mount(over, theme, width, width === 390);
          m.run(3);
          expect(m.n('Reach')).toBeGreaterThan(0);
        }
      }
    }
    expect(plate.aspectAt!(390)).toBe(1);
    expect(plate.aspectAt!(1440)).toBe(16 / 10);
  });
});
