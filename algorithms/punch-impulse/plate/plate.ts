// A punch landing, in slow motion: the fist and the target as two bodies, the contact between
// them as a spring and a damper, the force it passes drawn against time with the camera's frames
// beside it, and the speeds of both bodies. Drag across a plot to scrub the replay. The chart
// sweeps the contact's stiffness.
import { mix, paletteParam, ramp, type RGB } from '../../../src/core/palette';
import { num, type Chart, type Params, type PlateCode, type Stat } from '../../../src/core/plate';
import { Pacer, paceParam } from '../../../src/core/pace';
import { mulberry32 } from '../../../src/core/random';
import { dashed, legend, typeSize } from '../../../src/plates/_shared/motion/draw';
import { fixed } from '../../../src/plates/_shared/motion/stats';
import { camera, closedForm, energyTaken, forceAt, position, simulate, speed, type Camera, type Closed, type Contact, type Impact } from './impact';

const KEYS = ['v', 'm', 'M', 'k', 'e', 'fps'];
/** Replay steps across the time window. */
export const STEPS_SHOWN = 300;
/** The stiffnesses the chart sweeps (kN/m). */
export const K_SWEEP = [5, 10, 20, 40, 80, 160, 320, 640, 1000];
const G = 9.81;

function contactOf(params: Params): Contact {
  return { v: num(params, 'v'), m: num(params, 'm'), M: num(params, 'M'), k: 1000 * num(params, 'k'), e: num(params, 'e') };
}

/** The window the replay spans (s): enough before the touch and after it for two camera frames. */
export function windowOf(tc: number, fps: number): [number, number] {
  return [-Math.max(0.015, 1.2 / fps), Math.max(3 * tc, tc + 1.5 / fps)];
}

/** When a frame falls after the touch, as a share of an interval: the camera's clock is its own. */
export const phaseOf = (seed: number): number => mulberry32(seed)();

/** Peak force, the camera's estimate of it and the camera's ceiling, against the stiffness. */
export function stiffnessSweep(c: Contact, fps: number, seed: number): Chart {
  const peak: [number, number][] = []; const cam: [number, number][] = []; const ceil: [number, number][] = [];
  for (const k of K_SWEEP) {
    const cc = { ...c, k: 1000 * k };
    const im = simulate(cc);
    peak.push([k, Math.round(im.peak)]);
    cam.push([k, Math.round(camera(im, cc, fps, phaseOf(seed)).estimate)]);
    ceil.push([k, Math.round(im.J * fps)]);
  }
  return {
    title: 'Peak force and what a camera reads of it, against the contact’s stiffness',
    x: { label: 'stiffness (kN/m)', log: true }, y: { label: 'force (N)' },
    series: [
      { name: 'peak force (simulated)', points: peak },
      { name: 'camera’s estimate', points: cam },
      { name: 'impulse × frame rate (the camera’s ceiling)', points: ceil },
    ],
  };
}

export const punchImpulse: PlateCode = {
  id: 'punch-impulse',
  mode: '2d',
  aspect: 16 / 10,
  aspectAt: (width) => (width < 640 ? 4 / 5 : 16 / 10),
  thumbnailFrames: 60,
  params: [
    { kind: 'range', key: 'v', label: 'Fist speed at contact (m/s)', min: 2, max: 14, step: 0.5, value: 9,
      hint: 'Olympic boxers’ punches measured 9.14 m/s on average, with a standard deviation of 2.06 (Walilko and colleagues).' },
    { kind: 'range', key: 'm', label: 'Effective mass of the fist (kg)', min: 0.5, max: 10, step: 0.1, value: 2.9,
      hint: 'The fist and the share of the body that moves with it. Measured at 2.9 kg with a standard deviation of 2.0: a camera cannot see it.' },
    { kind: 'range', key: 'M', label: 'Target mass (kg)', min: 1, max: 60, step: 0.5, value: 5,
      hint: 'A round 5 kg for a head the neck does not brace; 30 kg for a heavy bag.' },
    { kind: 'range', key: 'k', label: 'Contact stiffness (kN/m)', min: 5, max: 1000, step: 5, value: 80,
      hint: 'The glove’s padding and the tissue in series; a bare fist on bone is stiffer.' },
    { kind: 'range', key: 'e', label: 'Coefficient of restitution', min: 0.35, max: 1, step: 0.05, value: 0.5,
      hint: 'The share of the closing speed that comes back as separating speed; 1 loses no energy.' },
    { kind: 'select', key: 'fps', label: 'Camera frame rate', value: '30',
      options: [{ value: '30', label: '30 frames a second' }, { value: '60', label: '60 frames a second' },
        { value: '120', label: '120 frames a second' }, { value: '240', label: '240 frames a second' },
        { value: '1000', label: '1000 frames a second' }] },
    paceParam(),
    paletteParam('ember'),
  ],
  pace: { kind: 'replay', unit: 'time steps' },
  create(p, ctx) {
    const params = ctx.params;
    const pacer = new Pacer('replay', 'time steps', 12);
    let c: Contact; let cf: Closed; let im: Impact; let cam: Camera; let chart: Chart;
    let from = 0; let to = 0; let fps = 30;
    let sig = ''; let shown = 0;
    let plots: { x: number; w: number; y: number; h: number }[] = [];

    function build() {
      sig = KEYS.map((k) => String(params[k])).join('|');
      c = contactOf(params); fps = Number(params.fps);
      cf = closedForm(c); im = simulate(c);
      [from, to] = windowOf(im.tc, fps);
      cam = camera(im, c, fps, phaseOf(ctx.seed));
      chart = stiffnessSweep(c, fps, ctx.seed);
      shown = 0;
      pacer.start(STEPS_SHOWN);
    }
    build();

    const now = () => from + ((to - from) * shown) / STEPS_SHOWN;
    const stats = (): Stat[] => {
      const t = now();
      const done = t >= im.tc;
      return [
        { label: 'Contact time', value: `${(1000 * im.tc).toFixed(2)} ms (closed form ${(1000 * cf.tc).toFixed(2)} ms)` },
        { label: 'Peak force', value: `${Math.round(im.peak)} N (undamped closed form ${Math.round(cf.peak0)} N)` },
        { label: 'Impulse', value: done ? `${im.J.toFixed(2)} N·s (closed form ${cf.J.toFixed(2)} N·s)` : '—' },
        { label: 'Momentum the fist brings', value: fixed(c.m * c.v, 2, 'N·s') },
        { label: 'Target speed after', value: done ? fixed(im.targetAfter, 2, 'm/s') : '—' },
        { label: 'Target peak acceleration', value: fixed(im.peak / c.M / G, 0, 'g') },
        { label: 'Energy the contact takes', value: done ? `${energyTaken(c, im).toFixed(1)} J (closed form ${cf.lost.toFixed(1)} J)` : '—' },
        { label: 'Camera’s force estimate', value: `${Math.round(cam.estimate)} N, ${Math.round((100 * cam.estimate) / im.peak)} % of the peak` },
        { label: 'Replay', value: `${(1000 * t).toFixed(1)} ms, ${shown} of ${STEPS_SHOWN} steps` },
        pacer.row(params),
      ];
    };

    const scrub = (x: number, y: number): boolean => {
      for (const r of plots) {
        if (x >= r.x && x <= r.x + r.w && y >= r.y - 6 && y <= r.y + r.h + 6) {
          shown = Math.round(Math.min(1, Math.max(0, (x - r.x) / r.w)) * STEPS_SHOWN);
          return true;
        }
      }
      return false;
    };

    return {
      pace: () => pacer.report(shown >= STEPS_SHOWN, params),
      setup() {},
      pressed(x, y) { scrub(x, y); },
      dragged(x, y) { scrub(x, y); },
      draw() {
        if (KEYS.map((k) => String(params[k])).join('|') !== sig) build();
        if (shown < STEPS_SHOWN) shown = Math.min(STEPS_SHOWN, shown + (ctx.thumbnail ? 10 : pacer.take(params)));
        const pal = ctx.palette();
        const W = ctx.width; const H = ctx.height;
        const size = typeSize(W);
        const dim: RGB = mix(ctx.bg, ctx.fg, 0.45);
        const ink: RGB = ctx.theme === 'dark' ? ramp(pal, 0.9) : ramp(pal, 0.15);
        const soft: RGB = ramp(pal, 0.55);
        const warm: RGB = ctx.theme === 'dark' ? [120, 200, 255] : [20, 90, 170];
        const fill: RGB = mix(ctx.bg, ramp(pal, 0.6), 0.28);
        p.background(...ctx.bg);
        const wide = W >= 640; const pad = size * 1.2;
        const legendH = wide ? size * 2.4 : size * 4.4;
        const avail = H - legendH;
        const left = pad + size * 3.2;
        const sceneH = avail * (wide ? 0.3 : 0.24);
        const t = now();
        const tx = (r: { x: number; w: number }, s: number) => r.x + (r.w * (s - from)) / (to - from);

        // the scene: the fist and the target where they are now, the camera's frames as ghosts
        const xs = [position(im, 'fist', from, c.v), position(im, 'target', to, c.v) + 0.1];
        const sx0 = Math.min(...xs) - 0.06; const sx1 = Math.max(...xs) + 0.05;
        const sc = { x: pad, w: W - 2 * pad, y: pad + size * 1.4, h: sceneH - size * 2.4 };
        const mx = (v: number) => sc.x + (sc.w * (v - sx0)) / (sx1 - sx0);
        const pxm = sc.w / (sx1 - sx0);
        // the bodies' sizes follow their masses, kept small enough to leave room for their names
        const rf = Math.min(sc.h * 0.26, 0.05 * pxm * Math.cbrt(c.m / 2.9));
        const rt = Math.min(sc.h * 0.34, 0.08 * pxm * Math.cbrt(c.M / 5));
        const cy = sc.y + sc.h * 0.4;
        p.noStroke(); p.fill(...ctx.fg); p.textSize(size); p.textAlign(p.LEFT, p.BOTTOM);
        p.text(`slow motion: ${((to - from) * 1000).toFixed(0)} ms around the contact`, sc.x, sc.y - size * 0.2);
        p.stroke(...dim); p.strokeWeight(1); p.line(sc.x, cy + Math.max(rf, rt) + 4, sc.x + sc.w, cy + Math.max(rf, rt) + 4);
        // frames closer than a few pixels are thinned, so a fast camera stays cheap to draw
        const every = Math.max(1, Math.ceil((6 * (to - from) * fps) / (wide ? W * 0.5 : W * 0.85)));
        const drawn: number[] = [];
        for (let k = Math.ceil((from - cam.frames[0]) * fps); cam.frames[0] + k / fps <= to; k += every) drawn.push(cam.frames[0] + k / fps);
        for (const ft of drawn) {
          if (ft > t) break;
          p.noFill(); p.stroke(...mix(ctx.bg, warm, 0.45)); p.strokeWeight(1);
          p.circle(mx(position(im, 'fist', ft, c.v)) - rf, cy, 2 * rf);
        }
        const x1 = mx(position(im, 'fist', t, c.v)); const x2 = mx(position(im, 'target', t, c.v));
        p.noStroke(); p.fill(...soft); p.circle(x2 + rt, cy, 2 * rt);
        p.fill(...ink); p.circle(x1 - rf, cy, 2 * rf);
        if (t > 0 && t < im.tc) {
          p.stroke(...warm); p.strokeWeight(2);
          p.line(x2, cy - rf * 1.2, x2, cy + rf * 1.2);
        }
        p.noStroke(); p.textSize(size * 0.85); p.textAlign(p.CENTER, p.TOP);
        p.fill(...ctx.fg);
        const ly = cy + Math.max(rf, rt) + 8;
        const close = Math.abs(x2 + rt - (x1 - rf)) < size * 8;
        p.text(`fist ${c.m} kg`, x1 - rf, ly);
        p.text(`target ${c.M} kg`, x2 + rt + (close ? size * 3 : 0), ly);

        // the force against time, the impulse as the area under it, the camera's frames and estimate
        const fTop = sceneH + size * 1.6;
        const fr = wide
          ? { x: left, w: W * 0.58 - left - pad, y: fTop, h: avail - fTop - size * 2.6 }
          : { x: left, w: W - left - pad, y: fTop, h: (avail - fTop) * 0.55 - size * 2.6 };
        const vr = wide
          ? { x: W * 0.58 + size * 3.4, w: W * 0.42 - size * 3.4 - pad, y: fTop, h: fr.h }
          : { x: left, w: W - left - pad, y: fTop + (avail - fTop) * 0.55 + size * 0.4, h: (avail - fTop) * 0.45 - size * 2.8 };
        plots = [fr, vr];
        const fHi = Math.max(im.peak, cam.estimate) * 1.15;
        const fy = (f: number) => fr.y + fr.h - (fr.h * f) / fHi;
        p.stroke(...dim); p.strokeWeight(1);
        p.line(fr.x, fy(0), fr.x + fr.w, fy(0)); p.line(fr.x, fr.y, fr.x, fr.y + fr.h);
        for (const ft of drawn) { p.stroke(...mix(ctx.bg, warm, 0.5)); dashed(p, tx(fr, ft), fr.y, tx(fr, ft), fr.y + fr.h, 4); }
        p.noStroke(); p.fill(...ctx.fg); p.textAlign(p.LEFT, p.BOTTOM); p.textSize(size);
        p.text('force between fist and target (N)', fr.x, fr.y - size * 0.3);
        p.fill(...dim); p.textSize(size * 0.85); p.textAlign(p.RIGHT, p.CENTER);
        const fStep = fHi > 8000 ? 4000 : fHi > 4000 ? 2000 : fHi > 2000 ? 1000 : 500;
        for (let f = 0; f <= fHi; f += fStep) p.text(String(f), fr.x - size * 0.3, fy(f));
        p.textAlign(p.CENTER, p.TOP);
        const tStep = to - from > 0.15 ? 0.05 : to - from > 0.06 ? 0.02 : 0.01;
        for (let s = Math.ceil(from / tStep) * tStep; s <= to + 1e-9; s += tStep) p.text(`${Math.round(s * 1000)} ms`, tx(fr, s), fr.y + fr.h + size * 0.3);
        // the area, then the curve, up to now
        const n = im.t.length;
        p.noStroke(); p.fill(...fill);
        p.beginShape();
        p.vertex(tx(fr, 0), fy(0));
        for (let i = 0; i < n; i += 8) { if (im.t[i] > t) break; p.vertex(tx(fr, im.t[i]), fy(im.F[i])); }
        p.vertex(tx(fr, Math.min(t, im.tc)), fy(forceAt(im, Math.min(t, im.tc)))); p.vertex(tx(fr, Math.min(t, im.tc)), fy(0));
        p.endShape(p.CLOSE);
        p.stroke(...ink); p.strokeWeight(2.5); p.noFill();
        p.line(tx(fr, from), fy(0), tx(fr, Math.min(0, t)), fy(0));
        for (let i = 8; i < n; i += 8) { if (im.t[i] > t) break; p.line(tx(fr, im.t[i - 8]), fy(im.F[i - 8]), tx(fr, im.t[i]), fy(im.F[i])); }
        if (t > im.tc) p.line(tx(fr, im.tc), fy(0), tx(fr, t), fy(0));
        if (t >= Math.min(to, cam.frames[cam.worst + 1])) {
          p.stroke(...warm); p.strokeWeight(2);
          dashed(p, tx(fr, Math.max(from, cam.frames[cam.worst - 1])), fy(cam.estimate), tx(fr, Math.min(to, cam.frames[cam.worst + 1])), fy(cam.estimate), 6);
          p.noStroke(); p.fill(...warm); p.textAlign(p.LEFT, p.BOTTOM); p.textSize(size * 0.85);
          p.text(`camera: ${Math.round(cam.estimate)} N`, Math.min(tx(fr, cam.frames[cam.worst]), fr.x + fr.w - size * 9), fy(cam.estimate) - 2);
        }
        if (t >= im.tc) {
          p.noStroke(); p.fill(...ink); p.textAlign(p.LEFT, p.BOTTOM); p.textSize(size * 0.85);
          const lx = Math.min(tx(fr, im.tc) + size * 0.6, fr.x + fr.w - size * 12);
          p.text(`peak ${Math.round(im.peak)} N`, lx, fy(im.peak) + size * 0.5);
          p.text(`area = impulse ${im.J.toFixed(1)} N·s`, lx, fy(im.peak) + size * 1.8);
        }

        // the speeds of both bodies
        const vHi = c.v * 1.1; const vLo = Math.min(0, cf.fistAfter) * 1.1;
        const vy = (v: number) => vr.y + vr.h - (vr.h * (v - vLo)) / (vHi - vLo);
        p.stroke(...dim); p.strokeWeight(1);
        p.line(vr.x, vy(0), vr.x + vr.w, vy(0)); p.line(vr.x, vr.y, vr.x, vr.y + vr.h);
        p.noStroke(); p.fill(...ctx.fg); p.textAlign(p.LEFT, p.BOTTOM); p.textSize(size);
        p.text('speeds (m/s)', vr.x, vr.y - size * 0.3);
        p.fill(...dim); p.textSize(size * 0.85); p.textAlign(p.RIGHT, p.CENTER);
        const vStep = vHi > 10 ? 4 : 2;
        for (let v = 0; v <= vHi; v += vStep) p.text(String(v), vr.x - size * 0.3, vy(v));
        const segs = 160;
        for (const [body, col, wgt] of [['fist', ink, 2.5], ['target', soft, 2.5]] as const) {
          p.stroke(...col); p.strokeWeight(wgt);
          let px = tx(vr, from); let py = vy(speed(im, body, from, c.v));
          for (let s = 1; s <= segs; s++) {
            const ts = from + ((to - from) * s) / segs;
            if (ts > t) break;
            const nx = tx(vr, ts); const ny = vy(speed(im, body, ts, c.v));
            p.line(px, py, nx, ny); px = nx; py = ny;
          }
        }
        // the cursor
        p.stroke(...ctx.fg); p.strokeWeight(1);
        for (const r of plots) p.line(tx(r, t), r.y, tx(r, t), r.y + r.h);

        legend(p, ctx, pad, H - legendH + size * 1.1, W - pad, size, [
          { label: 'fist', mark: (x, y, z) => { p.noStroke(); p.fill(...ink); p.circle(x + z * 0.9, y, z); } },
          { label: 'target', mark: (x, y, z) => { p.noStroke(); p.fill(...soft); p.circle(x + z * 0.9, y, z); } },
          { label: 'impulse (area)', mark: (x, y, z) => { p.noStroke(); p.fill(...fill); p.rect(x, y - z * 0.5, z * 1.8, z); } },
          { label: 'camera frames and estimate', mark: (x, y, z) => { p.stroke(...warm); p.strokeWeight(2); dashed(p, x, y, x + z * 1.8, y, z * 0.45); } },
        ]);
        ctx.stats(stats());
        ctx.chart(chart);
      },
    };
  },
};

export default punchImpulse;
