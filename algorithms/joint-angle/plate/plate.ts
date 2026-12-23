// The angle at an elbow measured from three noisy landmarks, frame after frame: the cloud each
// landmark makes, the angle each frame reads, and their histogram against the spread that error
// propagation predicts. The arm can be turned away from the camera, so the picture's angle is no
// longer the elbow's. Drag on the arm to bend it. Or the reader's own arm, by the camera (./live).
import type p5 from 'p5';
import { mix, paletteParam, ramp, type RGB } from '../../../src/core/palette';
import { num, str, type Chart, type PlateCode, type PlateContext, type Sim, type Stat } from '../../../src/core/plate';
import { Pacer, paceParam } from '../../../src/core/pace';
import { dashed, legend, typeSize } from '../../../src/plates/_shared/motion/draw';
import { fixed, mean, sd } from '../../../src/plates/_shared/motion/stats';
import { ARM_OFF, MIN_SCORE } from '../../../src/core/pose/arm';
import { CAMERA, STRIP_MS, Strip, why } from './live';
import { angleAt, angleFromPointer, FRAMES, picture, predictedSpread, record, type Arm, type Recording } from './arm';

/** Frames whose landmarks stay on screen as a fading cloud. */
const TRAIL = 24;
/** Histogram bins. */
const BINS = 36;
const KEYS = ['angle', 'noise', 'upper', 'fore', 'turn'];
/** The controls that shape the drawn arm only. */
const DRAWN = { key: 'input', values: ['drawn'] };
/** Elbow angles the chart sweeps, every 10° from 20° to 180°. */
export const SWEEP = Array.from({ length: 17 }, (_, i) => 20 + 10 * i);

/**
 * The spread against the elbow's angle for the current noise, limbs and turn: measured over a
 * run of frames at each angle of SWEEP (from the plate's seed), and predicted to first order.
 */
export function sweep(arm: Arm, sigma: number, seed: number): Chart {
  const measured: [number, number][] = []; const predicted: [number, number][] = [];
  for (const a of SWEEP) {
    const at = { ...arm, angle: a };
    const r = record(at, sigma, seed + a);
    const q = picture(at);
    measured.push([a, sd(r.angles)]);
    predicted.push([a, predictedSpread(q.s, q.e, q.w, sigma)]);
  }
  return {
    title: 'Spread of the angle read, against the elbow’s angle',
    x: { label: 'elbow angle (°)' },
    y: { label: 'spread (°)' },
    series: [{ name: 'measured, 600 frames each', points: measured }, { name: 'predicted, first order', points: predicted }],
  };
}

/** An arm through its three points on the canvas, the arc at the elbow and the angle read there. */
function drawArm(p: p5, ctx: PlateContext, pts: number[][], r: number, size: number, ink: RGB, angle: number): void {
  p.stroke(...ink); p.strokeWeight(3);
  p.line(pts[0][0], pts[0][1], pts[1][0], pts[1][1]);
  p.line(pts[1][0], pts[1][1], pts[2][0], pts[2][1]);
  p.noStroke(); p.fill(...ink);
  for (const [x, y] of pts) p.circle(x, y, 9);
  const a0 = Math.atan2(pts[0][1] - pts[1][1], pts[0][0] - pts[1][0]);
  const a1 = Math.atan2(pts[2][1] - pts[1][1], pts[2][0] - pts[1][0]);
  let d = a1 - a0;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  p.noFill(); p.stroke(...ink); p.strokeWeight(1.5);
  if (d >= 0) p.arc(pts[1][0], pts[1][1], 2 * r, 2 * r, a0, a0 + d);
  else p.arc(pts[1][0], pts[1][1], 2 * r, 2 * r, a0 + d, a0);
  p.noStroke(); p.fill(...ctx.fg); p.textSize(size); p.textAlign(p.CENTER, p.CENTER);
  const mid = a0 + d / 2;
  p.text(`${angle.toFixed(1)}°`, pts[1][0] - Math.cos(mid) * r * 1.9, pts[1][1] - Math.sin(mid) * r * 1.9);
}

export const jointAngle: PlateCode = {
  id: 'joint-angle',
  mode: '2d',
  aspect: 16 / 10,
  aspectAt: (width) => (width < 640 ? 3 / 4 : 16 / 10),
  thumbnailFrames: 60,
  arm: CAMERA,
  params: [
    { kind: 'select', key: 'input', label: 'Arm', rebuild: true,
      options: [{ value: 'drawn', label: 'A drawn arm' }, { value: 'camera', label: 'Your arm, by camera' }], value: 'drawn',
      hint: 'Your arm: press “Use your camera”. Nothing is downloaded and no camera is asked for before that.' },
    { kind: 'range', key: 'angle', label: 'Elbow angle (°)', min: 20, max: 180, step: 1, value: 90, when: DRAWN,
      hint: 'Or drag on the arm. 180° is a straight arm.' },
    { kind: 'range', key: 'noise', label: 'Landmark noise (px)', min: 0, max: 20, step: 0.5, value: 4, when: DRAWN,
      hint: 'The standard deviation of each landmark, in x and in y.' },
    { kind: 'range', key: 'upper', label: 'Upper arm in the picture (px)', min: 40, max: 200, step: 5, value: 120, when: DRAWN },
    { kind: 'range', key: 'fore', label: 'Forearm in the picture (px)', min: 40, max: 200, step: 5, value: 110, when: DRAWN },
    { kind: 'range', key: 'turn', label: 'Arm turned from the camera (°)', min: 0, max: 80, step: 1, value: 0, when: DRAWN,
      hint: 'The arm’s plane turned about the picture’s vertical axis: the camera sees it foreshortened.' },
    { ...paceParam(), when: DRAWN },
    paletteParam('abyss'),
  ],
  pace: { kind: 'replay', unit: 'frames' },
  create(p, ctx) {
    const params = ctx.params;
    // a thumbnail and a card of a running wall have no camera: they show the drawn arm
    if (str(params, 'input') === 'camera' && !ctx.thumbnail && ctx.interactive !== false) return live(p, ctx);
    const pacer = new Pacer('replay', 'frames', 12);
    let arm: Arm; let sigma = 0; let rec: Recording;
    let pic: ReturnType<typeof picture>;
    let shown = 0; let sig = ''; let chart: Chart;
    /** Where the elbow is drawn and the scale of the arm panel, for the drag. */
    let ex = 0; let ey = 0; let inArm = (_x: number, _y: number) => false;

    function build() {
      sig = KEYS.map((k) => String(params[k])).join('|');
      arm = { angle: num(params, 'angle'), upper: num(params, 'upper'), fore: num(params, 'fore'), turn: num(params, 'turn') };
      sigma = num(params, 'noise');
      rec = record(arm, sigma, ctx.seed);
      pic = picture(arm);
      chart = sweep(arm, sigma, ctx.seed);
      shown = 0;
      pacer.start(FRAMES);
    }
    build();

    const stats = (): Stat[] => {
      const seen = angleAt(pic.s[0], pic.s[1], 0, 0, pic.w[0], pic.w[1]);
      const m = mean(rec.angles, 0, shown);
      return [
        { label: 'Angle in the picture', value: fixed(seen, 2, '°') },
        { label: 'Mean measured', value: fixed(m, 2, '°') },
        { label: 'Bias', value: fixed(m - arm.angle, 2, '°') },
        { label: 'Spread, measured', value: fixed(sd(rec.angles, 0, shown), 2, '°') },
        { label: 'Spread, predicted', value: fixed(predictedSpread(pic.s, pic.e, pic.w, sigma), 2, '°') },
        { label: 'Frames', value: `${shown} of ${FRAMES}` },
        pacer.row(params),
      ];
    };

    const bend = (x: number, y: number) => {
      if (!inArm(x, y)) return;
      const a = Math.round(angleFromPointer(x - ex, ey - y, num(params, 'turn')));
      params.angle = Math.min(180, Math.max(20, a));
    };

    return {
      pace: () => pacer.report(shown >= FRAMES, params),
      setup() {},
      pressed: bend,
      dragged: bend,
      draw() {
        if (KEYS.some((k, i) => String(params[k]) !== sig.split('|')[i])) build();
        if (shown < FRAMES) shown = Math.min(FRAMES, shown + (ctx.thumbnail ? 20 : pacer.take(params)));
        const pal = ctx.palette();
        const W = ctx.width; const H = ctx.height;
        const size = typeSize(W);
        const dim: RGB = mix(ctx.bg, ctx.fg, 0.45);
        const ink: RGB = ctx.theme === 'dark' ? ramp(pal, 0.85) : ramp(pal, 0.15);
        const cloud: RGB = ramp(pal, 0.55);
        p.background(...ctx.bg);

        // the two panels: the arm, and the histogram of what it reads
        const wide = W >= 640;
        const pad = size * 1.2;
        const legendH = wide ? size * 2.4 : size * 5.4;
        const armBox = wide ? { x: pad, y: pad, w: W * 0.52 - pad, h: H - legendH - pad }
          : { x: pad, y: pad, w: W - 2 * pad, h: (H - legendH) * 0.55 - pad };
        const histBox = wide ? { x: W * 0.56, y: pad * 2, w: W * 0.44 - pad, h: H - legendH - pad * 3.5 }
          : { x: pad, y: (H - legendH) * 0.55 + pad * 1.5, w: W - 2 * pad, h: (H - legendH) * 0.45 - pad * 3.5 };

        // the arm: the elbow placed so that the longest reach fits the panel
        const reach = arm.upper + arm.fore;
        const k = (Math.min(armBox.w, armBox.h) * 0.48) / Math.max(reach * 0.6, 1);
        ex = armBox.x + armBox.w * 0.55; ey = armBox.y + armBox.h * 0.55;
        inArm = (x, y) => x >= armBox.x && x <= armBox.x + armBox.w && y >= armBox.y && y <= armBox.y + armBox.h;
        const X = (x: number) => ex + k * x; const Y = (y: number) => ey - k * y;
        // the noise-free arm, dashed
        p.stroke(...dim); p.strokeWeight(1.5);
        dashed(p, X(pic.s[0]), Y(pic.s[1]), X(0), Y(0), 7);
        dashed(p, X(0), Y(0), X(pic.w[0]), Y(pic.w[1]), 7);
        // the landmark clouds of the last frames
        p.noStroke();
        const last = Math.max(0, shown - TRAIL);
        for (let f = last; f < shown; f++) {
          const q = f * 6; const age = (shown - f) / TRAIL;
          p.fill(...mix(ctx.bg, cloud, 0.85 - 0.6 * age));
          for (let j = 0; j < 3; j++) p.circle(X(rec.points[q + 2 * j]), Y(rec.points[q + 2 * j + 1]), 4);
        }
        if (shown > 0) {
          // the current frame's arm and the angle it reads
          const q = (shown - 1) * 6;
          const pts = [0, 1, 2].map((j) => [X(rec.points[q + 2 * j]), Y(rec.points[q + 2 * j + 1])]);
          drawArm(p, ctx, pts, Math.min(arm.upper, arm.fore) * k * 0.35, size, ink, rec.angles[shown - 1]);
        }
        p.noStroke(); p.fill(...dim); p.textSize(size * 0.9); p.textAlign(p.LEFT, p.TOP);
        p.text(arm.turn > 0 ? `turned ${arm.turn}° from the camera` : 'facing the camera', armBox.x, armBox.y);

        // the histogram of the angles read so far, the elbow's angle and the predicted spread
        const pred = predictedSpread(pic.s, pic.e, pic.w, sigma);
        const seen = angleAt(pic.s[0], pic.s[1], 0, 0, pic.w[0], pic.w[1]);
        const half = Math.max(1, 4 * pred, Math.abs(seen - arm.angle) + 2 * pred + 1);
        const centre = (seen + arm.angle) / 2;
        const lo = Math.max(0, centre - half); const hi = Math.min(180, Math.max(lo + 1, centre + half));
        const bins = new Array<number>(BINS).fill(0);
        for (let f = 0; f < shown; f++) {
          const b = Math.floor(((rec.angles[f] - lo) / (hi - lo)) * BINS);
          bins[Math.min(BINS - 1, Math.max(0, b))]++;
        }
        const hx = (v: number) => histBox.x + ((v - lo) / (hi - lo)) * histBox.w;
        const binW = histBox.w / BINS;
        const scaleH = Math.max(...bins, (shown * (hi - lo)) / BINS / (pred > 0 ? pred * Math.sqrt(2 * Math.PI) : 1), 1);
        p.noStroke(); p.fill(...mix(ctx.bg, cloud, 0.75));
        bins.forEach((c, i) => {
          const h = (histBox.h * c) / scaleH;
          p.rect(histBox.x + i * binW + 0.5, histBox.y + histBox.h - h, Math.max(1, binW - 1), h);
        });
        // the normal curve the propagation predicts, centred on the picture's angle
        if (pred > 0 && shown > 1) {
          p.noFill(); p.stroke(...ctx.fg); p.strokeWeight(1.5);
          let px = 0; let py = 0;
          for (let i = 0; i <= 80; i++) {
            const v = lo + ((hi - lo) * i) / 80;
            const dens = Math.exp(-0.5 * ((v - seen) / pred) ** 2) / (pred * Math.sqrt(2 * Math.PI));
            const y = histBox.y + histBox.h - (histBox.h * dens * shown * ((hi - lo) / BINS)) / scaleH;
            if (i > 0 && i % 2 === 1) p.line(px, py, hx(v), y);
            px = hx(v); py = y;
          }
        }
        p.stroke(...dim); p.strokeWeight(1);
        p.line(histBox.x, histBox.y + histBox.h, histBox.x + histBox.w, histBox.y + histBox.h);
        p.stroke(...ctx.fg); p.strokeWeight(2);
        p.line(hx(arm.angle), histBox.y, hx(arm.angle), histBox.y + histBox.h);
        if (shown > 0) {
          const m = mean(rec.angles, 0, shown);
          p.stroke(...ink); p.strokeWeight(2.5);
          p.line(hx(m), histBox.y + histBox.h * 0.15, hx(m), histBox.y + histBox.h);
        }
        p.noStroke(); p.fill(...ctx.fg); p.textSize(size); p.textAlign(p.LEFT, p.BOTTOM);
        p.text('angles read, frame by frame', histBox.x, histBox.y - size * 0.4);
        p.fill(...dim); p.textSize(size * 0.85); p.textAlign(p.LEFT, p.TOP);
        p.text(`${lo.toFixed(1)}°`, histBox.x, histBox.y + histBox.h + 4);
        p.textAlign(p.RIGHT, p.TOP);
        p.text(`${hi.toFixed(1)}°`, histBox.x + histBox.w, histBox.y + histBox.h + 4);

        const ly = wide ? H - legendH / 2 : H - legendH + size * 1.1;
        legend(p, ctx, pad, ly, W - pad, size, [
          { label: 'the elbow’s angle', mark: (x, y, s) => { p.stroke(...ctx.fg); p.strokeWeight(2); p.line(x + s * 0.9, y - s * 0.6, x + s * 0.9, y + s * 0.6); } },
          { label: 'mean read', mark: (x, y, s) => { p.stroke(...ink); p.strokeWeight(2.5); p.line(x + s * 0.9, y - s * 0.6, x + s * 0.9, y + s * 0.6); } },
          { label: 'predicted spread', mark: (x, y, s) => { p.stroke(...ctx.fg); p.strokeWeight(1.5); p.line(x, y, x + s * 0.6, y); p.line(x + s * 1.1, y, x + s * 1.8, y); } },
          { label: 'landmarks', mark: (x, y, s) => { p.noStroke(); p.fill(...cloud); for (const d of [0.3, 0.9, 1.5]) p.circle(x + s * d, y, 4); } },
        ]);
        ctx.stats(stats());
        ctx.chart(chart);
      },
    };
  },
};

/**
 * The live plate: the arm the camera reads, mirrored as the preview is, and the angle over the
 * last seconds. No angle is drawn where a point's score is too low, so the strip has gaps there.
 */
function live(p: p5, ctx: PlateContext): Sim {
  const strip = new Strip();
  return {
    setup() {},
    draw() {
      const v = ctx.arm?.() ?? ARM_OFF;
      strip.take(v, performance.now());
      const r = v.reading;
      const angle = v.on && strip.marks.length ? strip.marks[strip.marks.length - 1].angle : NaN;
      const pal = ctx.palette();
      const W = ctx.width; const H = ctx.height;
      const size = typeSize(W);
      const dim: RGB = mix(ctx.bg, ctx.fg, 0.45);
      const ink: RGB = ctx.theme === 'dark' ? ramp(pal, 0.85) : ramp(pal, 0.15);
      const pad = size * 1.2;
      const wide = W >= 640;
      p.background(...ctx.bg);

      // the camera's picture as an empty frame, and the arm where it stands in it
      const box = wide ? { x: pad, y: pad * 2, w: W * 0.54 - pad, h: H - pad * 3 } : { x: pad, y: pad * 2, w: W - 2 * pad, h: H * 0.58 - pad * 2 };
      const aspect = r?.aspect ?? 4 / 3;
      const fw = Math.min(box.w, box.h * aspect); const fh = fw / aspect;
      const fx = box.x + (box.w - fw) / 2; const fy = box.y + (box.h - fh) / 2;
      p.noFill(); p.stroke(...dim); p.strokeWeight(1); p.rect(fx, fy, fw, fh);
      p.noStroke(); p.fill(...dim); p.textSize(size * 0.9); p.textAlign(p.LEFT, p.TOP);
      p.text('your arm, as in a mirror', box.x, pad * 0.6);
      if (r && Number.isFinite(angle)) {
        const pts = [r.shoulder, r.elbow, r.wrist].map((q) => [fx + q.x * fw, fy + q.y * fh]);
        const limb = Math.min(Math.hypot(pts[0][0] - pts[1][0], pts[0][1] - pts[1][1]), Math.hypot(pts[2][0] - pts[1][0], pts[2][1] - pts[1][1]));
        drawArm(p, ctx, pts, limb * 0.35, size * 1.2, ink, angle);
      } else {
        p.fill(...ctx.fg); p.textSize(size); p.textAlign(p.CENTER, p.CENTER);
        p.text(why(v), fx + fw * 0.05, fy, fw * 0.9, fh);
      }

      // the angle over the last seconds, on the whole scale an elbow has
      const s = wide ? { x: W * 0.62, y: pad * 2, w: W * 0.38 - pad, h: H - pad * 4 } : { x: pad * 3, y: H * 0.58 + pad * 2, w: W - pad * 4, h: H * 0.42 - pad * 4 };
      const y = (deg: number) => s.y + s.h * (1 - deg / 180);
      p.noStroke(); p.fill(...dim); p.textSize(size * 0.9); p.textAlign(p.LEFT, p.TOP);
      p.text(`the angle, last ${STRIP_MS / 1000} s`, s.x, s.y - pad * 1.4);
      p.textSize(size * 0.85); p.textAlign(p.RIGHT, p.CENTER);
      for (const deg of [0, 90, 180]) {
        p.noStroke(); p.text(`${deg}°`, s.x - 5, y(deg));
        p.stroke(...mix(ctx.bg, ctx.fg, 0.2)); p.strokeWeight(1); p.line(s.x, y(deg), s.x + s.w, y(deg));
      }
      const m = strip.marks;
      const end = m.length ? m[m.length - 1].t : 0;
      const x = (t: number) => s.x + s.w * (1 - (end - t) / STRIP_MS);
      p.stroke(...ink); p.strokeWeight(2);
      for (let k = 1; k < m.length; k++) {
        if (Number.isFinite(m[k - 1].angle) && Number.isFinite(m[k].angle)) p.line(x(m[k - 1].t), y(m[k - 1].angle), x(m[k].t), y(m[k].angle));
      }
      if (Number.isFinite(angle)) { p.noStroke(); p.fill(...ink); p.circle(x(end), y(angle), 7); }

      ctx.stats([
        { label: 'Input', value: v.on ? 'your arm, live' : 'waiting for the camera' },
        { label: 'Angle in the picture', value: fixed(angle, 1, '°') },
        { label: 'Lowest score', value: r ? `${r.score.toFixed(2)} (no angle under ${MIN_SCORE})` : '—' },
        { label: 'Arm', value: r ? `your ${r.side}` : '—' },
        { label: 'Frames read', value: String(v.frames) },
        { label: 'Frames a second', value: fixed(strip.rate(), 1, '') },
      ]);
    },
  };
}

export default jointAngle;
