// Forward kinematics of an arm in the plane: a shoulder, an upper arm, an elbow and a forearm
// whose end is the wrist. The wrist is the sum of the two link vectors, each turned by the sum of
// the joint angles up to it; the plate draws the chain, each link's share of x and of y, the
// reach bounds, and the trace the wrist leaves as the angles move. Drag a link to turn its joint.
import type p5 from 'p5';
import { mix, paletteParam, ramp, type RGB } from '../../../src/core/palette';
import { num, type Chart, type PlateCode, type Stat } from '../../../src/core/plate';
import { dashed, legend, typeSize } from '../../../src/plates/_shared/motion/draw';
import { angleSum, chain, endShift, jointToward, RAD, reach, reachBounds, type Pt } from './model';

/** Wrist positions the trace keeps; the oldest is dropped past this. */
export const TRACE = 720;
/** The longest arm the controls allow (cm): the drawing's scale is fixed on it. */
const MAX_REACH = 80;
/** Elbow angles the chart sweeps, every 5° over the control's range. */
export const SWEEP = Array.from({ length: 31 }, (_, i) => 5 * i);

const SHOULDER = { lo: -90, hi: 180 };
const ELBOW = { lo: 0, hi: 150 };

/** The wrist's reach against the elbow's angle, measured by the chain at each angle of SWEEP. */
export function reachCurve(upper: number, fore: number, elbow: number): Chart {
  return {
    title: 'Reach against the elbow’s angle',
    x: { label: 'elbow angle (°)' },
    y: { label: 'reach (cm)' },
    series: [
      { name: 'any shoulder angle', points: SWEEP.map((a) => [a, reach([upper, fore], [0, a])]) },
      { name: 'this pose', points: [[elbow, reach([upper, fore], [0, elbow])]] },
    ],
  };
}

const fmt = (v: number, d: number): string => (Math.abs(v) < 0.5 * 10 ** -d ? 0 : v).toFixed(d);

export const forwardKinematics: PlateCode = {
  id: 'forward-kinematics-of-a-limb',
  mode: '2d',
  aspect: 16 / 10,
  aspectAt: (width) => (width < 640 ? 1 : 16 / 10),
  thumbnailFrames: 2,
  params: [
    { kind: 'range', key: 'shoulder', label: 'Shoulder angle (°)', min: SHOULDER.lo, max: SHOULDER.hi, step: 1, value: 30,
      hint: 'The upper arm’s direction from straight ahead; 90° points up. Or drag the upper arm.' },
    { kind: 'range', key: 'elbow', label: 'Elbow angle (°)', min: ELBOW.lo, max: ELBOW.hi, step: 1, value: 45,
      hint: 'The forearm’s turn from the upper arm’s line; 0° is a straight arm. Or drag the forearm or the wrist.' },
    { kind: 'range', key: 'upper', label: 'Upper arm (cm)', min: 20, max: 40, step: 1, value: 30 },
    { kind: 'range', key: 'fore', label: 'Forearm (cm)', min: 20, max: 40, step: 1, value: 27 },
    paletteParam('abyss'),
  ],
  pace: { kind: 'still', why: 'one pose at the angles the controls set, redrawn as they change; the wrist’s trace grows only as the reader moves a joint' },
  create(p, ctx) {
    const params = ctx.params;
    /** The trace, as a ring of wrist positions (cm), and the limb it belongs to. */
    const tx = new Float64Array(TRACE); const ty = new Float64Array(TRACE);
    let head = 0; let count = 0; let limb = '';
    let chart: Chart | null = null; let chartKey = '';
    /** The drawing's frame, kept for the pointer: shoulder in pixels and pixels per cm. */
    let sx = 0; let sy = 0; let k = 1;
    let grab: 'shoulder' | 'elbow' | null = null;

    const pose = () => {
      const L = [num(params, 'upper'), num(params, 'fore')];
      const A = [num(params, 'shoulder'), num(params, 'elbow')];
      return { L, A, pts: chain(L, A) };
    };

    const record = (wrist: Pt, key: string) => {
      if (key !== limb) { limb = key; count = 0; head = 0; }
      const last = (head + TRACE - 1) % TRACE;
      if (count > 0 && Math.hypot(wrist[0] - tx[last], wrist[1] - ty[last]) < 0.05) return;
      tx[head] = wrist[0]; ty[head] = wrist[1];
      head = (head + 1) % TRACE;
      count = Math.min(TRACE, count + 1);
    };

    const toCm = (x: number, y: number): Pt => [(x - sx) / k, (sy - y) / k];

    /** Turn the grabbed joint so that its link points at the pointer, within the joint's range. */
    const turn = (x: number, y: number) => {
      if (!grab) return;
      const { pts, A } = pose();
      const at = toCm(x, y);
      if (grab === 'shoulder') params.shoulder = Math.round(jointToward(pts[0], at, 0, SHOULDER.lo, SHOULDER.hi));
      else params.elbow = Math.round(jointToward(pts[1], at, A[0], ELBOW.lo, ELBOW.hi));
    };

    /** The pointer takes the joint whose link it is nearest: the upper arm the shoulder, the forearm or the wrist the elbow. */
    const press = (x: number, y: number) => {
      const { pts } = pose();
      const at = toCm(x, y);
      grab = segDist(at, pts[0], pts[1]) < segDist(at, pts[1], pts[2]) ? 'shoulder' : 'elbow';
      turn(x, y);
    };

    return {
      setup() {},
      pressed: press,
      dragged: turn,
      reset() { count = 0; head = 0; },
      draw() {
        const { L, A, pts } = pose();
        const [l1, l2] = L;
        const wrist = pts[2];
        record(wrist, `${l1}|${l2}`);

        const W = ctx.width; const H = ctx.height;
        const size = typeSize(W);
        const pal = ctx.palette();
        const dim: RGB = mix(ctx.bg, ctx.fg, 0.45);
        const cUpper: RGB = ramp(pal, ctx.theme === 'dark' ? 0.85 : 0.2);
        const cFore: RGB = ramp(pal, 0.55);
        const cTrace: RGB = mix(ctx.bg, ramp(pal, 0.7), 0.7);
        p.background(...ctx.bg);

        const wide = W >= 640;
        const pad = size * 1.2;
        const legendH = wide ? size * 2.4 : size * 4;
        const box = { x: pad, y: pad, w: W - 2 * pad, h: H - legendH - pad };
        k = (Math.min(box.w, box.h) * 0.5 - size) / MAX_REACH;
        sx = box.x + box.w / 2; sy = box.y + box.h / 2;
        const X = (x: number) => sx + k * x; const Y = (y: number) => sy - k * y;

        // the reach bounds, and the straight-ahead line every shoulder angle is measured from
        const [rIn, rOut] = reachBounds(l1, l2);
        p.noFill(); p.stroke(...dim); p.strokeWeight(1);
        p.circle(sx, sy, 2 * k * rOut);
        if (rIn > 0) p.circle(sx, sy, 2 * k * rIn);
        dashed(p, sx, sy, X(rOut), sy, 5);

        // the trace, oldest first
        if (count > 1) {
          p.stroke(...cTrace); p.strokeWeight(2);
          const first = (head + TRACE - count) % TRACE;
          for (let i = 1; i < count; i++) {
            const a = (first + i - 1) % TRACE; const b = (first + i) % TRACE;
            p.line(X(tx[a]), Y(ty[a]), X(tx[b]), Y(ty[b]));
          }
        }

        // each link's share of x (along the straight-ahead line) and of y (along the vertical)
        const off = size * 0.5;
        p.strokeWeight(4);
        p.stroke(...cUpper); p.line(sx, sy + off, X(pts[1][0]), sy + off);
        p.stroke(...cFore); p.line(X(pts[1][0]), sy + off, X(wrist[0]), sy + off);
        p.stroke(...cUpper); p.line(sx - off, sy, sx - off, Y(pts[1][1]));
        p.stroke(...cFore); p.line(sx - off, Y(pts[1][1]), sx - off, Y(wrist[1]));
        p.stroke(...dim); p.strokeWeight(1);
        dashed(p, X(wrist[0]), Y(wrist[1]), X(wrist[0]), sy + off, 4);
        dashed(p, X(wrist[0]), Y(wrist[1]), sx - off, Y(wrist[1]), 4);

        // the joint angles: the shoulder's from straight ahead, the elbow's from the upper arm's line
        const r = Math.min(l1, l2) * k * 0.35;
        const sum = angleSum(A);
        p.noFill(); p.stroke(...ctx.fg); p.strokeWeight(1.5);
        arcBetween(p, sx, sy, r, 0, A[0]);
        p.stroke(...dim); p.strokeWeight(1);
        dashed(p, X(pts[1][0]), Y(pts[1][1]), X(pts[1][0] + Math.cos(A[0] * RAD) * l2 * 0.5), Y(pts[1][1] + Math.sin(A[0] * RAD) * l2 * 0.5), 4);
        p.stroke(...ctx.fg); p.strokeWeight(1.5);
        arcBetween(p, X(pts[1][0]), Y(pts[1][1]), r, A[0], sum);

        // the links and the joints
        p.strokeWeight(6);
        p.stroke(...cUpper); p.line(sx, sy, X(pts[1][0]), Y(pts[1][1]));
        p.stroke(...cFore); p.line(X(pts[1][0]), Y(pts[1][1]), X(wrist[0]), Y(wrist[1]));
        p.noStroke(); p.fill(...ctx.fg);
        p.circle(sx, sy, 11); p.circle(X(pts[1][0]), Y(pts[1][1]), 10);
        p.noFill(); p.stroke(...ctx.fg); p.strokeWeight(2);
        p.circle(X(wrist[0]), Y(wrist[1]), 14);

        // the angle labels, outside their arcs
        p.noStroke(); p.fill(...ctx.fg); p.textSize(size * 0.9); p.textAlign(p.CENTER, p.CENTER);
        const m1 = (A[0] / 2) * RAD;
        p.text(`θ₁ ${A[0]}°`, sx + Math.cos(m1) * r * 2, sy - Math.sin(m1) * r * 2);
        const m2 = ((A[0] + sum) / 2) * RAD;
        p.text(`θ₂ ${A[1]}°`, X(pts[1][0]) + Math.cos(m2) * r * 2, Y(pts[1][1]) - Math.sin(m2) * r * 2);

        // the sum written out with this pose's numbers
        p.textAlign(p.LEFT, p.TOP); p.textSize(size);
        p.text(`x = ${l1}·cos ${A[0]}° + ${l2}·cos ${sum}° = ${fmt(wrist[0], 2)} cm`, box.x, box.y);
        p.text(`y = ${l1}·sin ${A[0]}° + ${l2}·sin ${sum}° = ${fmt(wrist[1], 2)} cm`, box.x, box.y + size * 1.4);

        const ly = wide ? H - legendH / 2 : H - legendH + size * 1.1;
        legend(p, ctx, pad, ly, W - pad, size, [
          { label: 'upper arm and its share', mark: (x, y, s) => { p.stroke(...cUpper); p.strokeWeight(4); p.line(x, y, x + s * 1.8, y); } },
          { label: 'forearm and its share', mark: (x, y, s) => { p.stroke(...cFore); p.strokeWeight(4); p.line(x, y, x + s * 1.8, y); } },
          { label: 'wrist’s trace', mark: (x, y, s) => { p.stroke(...cTrace); p.strokeWeight(2); p.line(x, y + s * 0.3, x + s * 1.8, y - s * 0.3); } },
          { label: 'reach bounds', mark: (x, y, s) => { p.noFill(); p.stroke(...dim); p.strokeWeight(1); p.circle(x + s * 0.9, y, s * 1.2); } },
        ]);

        const reachNow = Math.hypot(wrist[0], wrist[1]);
        const rows: Stat[] = [
          { label: 'End-point x', value: `${fmt(wrist[0], 2)} cm` },
          { label: 'End-point y', value: `${fmt(wrist[1], 2)} cm` },
          { label: 'Reach', value: `${fmt(reachNow, 2)} cm` },
          { label: 'Reach bounds', value: `${fmt(rIn, 2)} to ${fmt(rOut, 2)} cm` },
          { label: 'Angle sum', value: `${sum}°` },
          { label: 'Wrist moved by 1° at the shoulder', value: `${endShift(L, A, 0).toFixed(4)} cm` },
          { label: 'Wrist moved by 1° at the elbow', value: `${endShift(L, A, 1).toFixed(4)} cm` },
          { label: 'Trace', value: `${count} wrist positions` },
        ];
        ctx.stats(rows);
        const key = `${l1}|${l2}|${A[1]}`;
        if (key !== chartKey) { chartKey = key; chart = reachCurve(l1, l2, A[1]); }
        ctx.chart(chart!);
      },
    };
  },
};

/** The distance from point q to the segment a–b. */
function segDist(q: Pt, a: Pt, b: Pt): number {
  const dx = b[0] - a[0]; const dy = b[1] - a[1];
  const len2 = dx * dx + dy * dy;
  const t = len2 > 0 ? Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / len2)) : 0;
  return Math.hypot(q[0] - a[0] - t * dx, q[1] - a[1] - t * dy);
}

/** An arc of radius r about (cx, cy) between two directions in degrees, counter-clockwise, y up. */
function arcBetween(p: p5, cx: number, cy: number, r: number, from: number, to: number): void {
  if (from === to) return;
  // the screen's y points down, so a counter-clockwise angle θ is drawn at −θ
  const a = -Math.max(from, to) * RAD; const b = -Math.min(from, to) * RAD;
  p.arc(cx, cy, 2 * r, 2 * r, a, b);
}

export default forwardKinematics;
