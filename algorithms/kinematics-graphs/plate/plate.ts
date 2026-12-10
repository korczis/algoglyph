// Kinematics graphs: the position, velocity and acceleration of a 1-D motion, drawn one above the
// other on a common time axis. The plate samples the position only, takes the velocity and the
// acceleration from the samples by finite differences, integrates the acceleration twice back to a
// position from the start, and reads all three against the motion's closed forms. A still diagram
// of the controls.
import { mix, paletteParam, ramp, type RGB } from '../../../src/core/palette';
import { num, str, type Params, type PlateCode, type Stat } from '../../../src/core/plate';
import { DURATION, measure, motion, type Measured, type Motion, type MotionId } from './motion';

const SHAPE = ['drawn'];
const UNIFORM = ['uniform'];
const PERIODIC = ['harmonic', 'damped'];
const KNOTS = ['k0', 'k1', 'k2', 'k3', 'k4'];
/** Below this the differences are exact but for rounding, and an order means nothing. */
const ROUND_OFF = 1e-9;
/** Points of each closed-form curve, independent of the sampling. */
const CURVE = 400;

export const R_VEL = 'velocity by difference against closed form, largest';
export const R_ACC = 'acceleration by difference against closed form, largest';
export const R_VEL_ORDER = 'velocity difference, order measured from n and 2n intervals';
export const R_ACC_ORDER = 'acceleration difference, order measured from n and 2n intervals';
export const R_BACK = 'position integrated back from the start, against closed form at the end';

/** The fewest intervals the slider allows; the one-sided end stencils need a few samples. */
export const MIN_SAMPLES = 10;

export interface Setting {
  motion: MotionId;
  samples: number;
  x0: number; v0: number; acc: number;
  amp: number; period: number; damping: number;
  knots: number[];
}

/** Everything a setting fixes, computed once per change of the controls. */
export function kinematicsOf(s: Setting) {
  const m: Motion = motion(s.motion, s);
  const at: Measured = measure(m, s.samples);
  const fine: Measured = measure(m, 2 * s.samples);
  return {
    m, at,
    vOrder: Math.log2(at.vErr / fine.vErr),
    aOrder: Math.log2(at.aErr / fine.aErr),
  };
}

/**
 * The setting the controls give. The intervals are a count, so a value between the slider's
 * steps (a slider dragged by its input events, a hand-written link) is rounded to a whole one, and
 * none falls below the slider's minimum.
 */
export function settingOf(p: Params): Setting {
  return {
    motion: str(p, 'motion') as MotionId,
    samples: Math.max(MIN_SAMPLES, Math.round(num(p, 'samples'))),
    x0: num(p, 'x0'), v0: num(p, 'v0'), acc: num(p, 'acc'),
    amp: num(p, 'amp'), period: num(p, 'period'), damping: num(p, 'damping'),
    knots: KNOTS.map((k) => num(p, k)),
  };
}

export const kinematicsGraphs: PlateCode = {
  id: 'kinematics-graphs',
  mode: '2d',
  aspect: 16 / 11,
  params: [
    {
      kind: 'select', key: 'motion', label: 'Motion', value: 'harmonic', options: [
        { value: 'uniform', label: 'Uniform acceleration' },
        { value: 'harmonic', label: 'Simple harmonic' },
        { value: 'damped', label: 'Damped oscillation' },
        { value: 'drawn', label: 'Drawn through five points' },
      ],
    },
    { kind: 'range', key: 'samples', label: 'Intervals n over the 10 s', min: MIN_SAMPLES, max: 1000, step: 10, value: 100 },
    { kind: 'range', key: 'x0', label: 'Start position x₀ (m)', min: -5, max: 5, step: 0.1, value: 0, when: { key: 'motion', values: UNIFORM } },
    { kind: 'range', key: 'v0', label: 'Start velocity v₀ (m/s)', min: -5, max: 5, step: 0.1, value: 2, when: { key: 'motion', values: UNIFORM } },
    { kind: 'range', key: 'acc', label: 'Acceleration a (m/s²)', min: -2, max: 2, step: 0.05, value: -0.5, when: { key: 'motion', values: UNIFORM } },
    { kind: 'range', key: 'amp', label: 'Amplitude (m)', min: 0.5, max: 5, step: 0.1, value: 2, when: { key: 'motion', values: PERIODIC } },
    { kind: 'range', key: 'period', label: 'Period (s)', min: 1, max: 10, step: 0.1, value: 4, when: { key: 'motion', values: PERIODIC } },
    { kind: 'range', key: 'damping', label: 'Damping rate γ (1/s)', min: 0, max: 1, step: 0.01, value: 0.2, when: { key: 'motion', values: ['damped'] } },
    ...KNOTS.map((key, i) => ({
      kind: 'range' as const, key, label: `Position at t = ${(i * DURATION) / 4} s (m)`,
      min: -5, max: 5, step: 0.1, value: [0, 3, 1, 4, 2][i], when: { key: 'motion', values: SHAPE },
    })),
    paletteParam('abyss'),
  ],
  pace: { kind: 'still', why: 'a diagram of the controls: the three graphs are computed once when a control changes, and nothing in them moves' },
  create(p, ctx) {
    const params = ctx.params;
    let sig = '';
    let k: ReturnType<typeof kinematicsOf>;
    let setting: Setting;
    return {
      setup() {},
      draw() {
        setting = settingOf(params);
        const now = JSON.stringify(setting);
        if (now !== sig) { sig = now; k = kinematicsOf(setting); }
        const { m, at } = k;
        const W = ctx.width; const H = ctx.height;
        const pal = ctx.palette();
        const fg = ctx.fg;
        p.background(ctx.bg[0], ctx.bg[1], ctx.bg[2]);
        p.textSize(Math.max(11, Math.min(14, W * 0.017)));
        const left = W * 0.09; const right = W * 0.97;
        const tx = (t: number) => left + (t / DURATION) * (right - left);
        const panels: { name: string; unit: string; f: (t: number) => number; dots: Float64Array; extra?: Float64Array; colour: RGB }[] = [
          { name: 'position x', unit: 'm', f: m.x, dots: at.x, extra: at.back, colour: ramp(pal, 0.25) },
          { name: 'velocity v, central difference of x', unit: 'm/s', f: m.v, dots: at.v, colour: ramp(pal, 0.55) },
          { name: 'acceleration a, second difference of x', unit: 'm/s²', f: m.a, dots: at.a, colour: ramp(pal, 0.85) },
        ];
        const gap = H * 0.04; const ph = (H * 0.9 - 2 * gap) / 3;
        const dotStride = Math.max(1, Math.round(at.t.length / 120));
        panels.forEach((pn, row) => {
          const top = H * 0.05 + row * (ph + gap);
          let lo = Infinity; let hi = -Infinity;
          const curve: number[] = [];
          for (let i = 0; i <= CURVE; i++) { const y = pn.f((i / CURVE) * DURATION); curve.push(y); lo = Math.min(lo, y); hi = Math.max(hi, y); }
          for (const y of pn.dots) { lo = Math.min(lo, y); hi = Math.max(hi, y); }
          lo = Math.min(lo, 0); hi = Math.max(hi, 0);
          if (hi - lo < 1e-9) { hi += 1; lo -= 1; }
          const pad = (hi - lo) * 0.08; lo -= pad; hi += pad;
          const ty = (y: number) => top + ph * (1 - (y - lo) / (hi - lo));
          p.stroke(...mix(ctx.bg, fg, 0.25)); p.strokeWeight(1);
          p.line(left, ty(0), right, ty(0));
          p.line(left, top, left, top + ph);
          p.noFill(); p.stroke(...pn.colour); p.strokeWeight(2);
          p.beginShape();
          for (let i = 0; i <= CURVE; i++) p.vertex(tx((i / CURVE) * DURATION), ty(curve[i]));
          p.endShape();
          if (pn.extra) {
            p.stroke(...mix(ctx.bg, fg, 0.7)); p.strokeWeight(1);
            p.beginShape();
            for (let i = 0; i < pn.extra.length; i += dotStride) p.vertex(tx(at.t[i]), ty(pn.extra[i]));
            p.vertex(tx(at.t[at.t.length - 1]), ty(pn.extra[pn.extra.length - 1]));
            p.endShape();
          }
          p.noStroke(); p.fill(fg[0], fg[1], fg[2], 220);
          for (let i = 0; i < pn.dots.length; i += dotStride) p.circle(tx(at.t[i]), ty(pn.dots[i]), 4);
          p.textAlign(p.LEFT, p.TOP);
          p.text(`${pn.name} (${pn.unit})${pn.extra ? '; grey: a integrated twice from the start' : ''}`, left + 6, top + 2);
          p.textAlign(p.RIGHT, p.CENTER);
          p.text(hi.toPrecision(3), left - 4, top + 6);
          p.text(lo.toPrecision(3), left - 4, top + ph - 6);
        });
        p.fill(fg[0], fg[1], fg[2], 200); p.textAlign(p.CENTER, p.TOP);
        p.text('time (s), 0 to 10; lines are the closed forms, dots the samples and their differences', (left + right) / 2, H * 0.955);

        const n = setting.samples;
        const rows: Stat[] = [
          { label: 'step h', value: `${at.h.toFixed(4)} s, ${n.toLocaleString('en')} intervals` },
          { label: R_VEL, value: `${at.vErr.toExponential(8)} m/s` },
          { label: R_ACC, value: `${at.aErr.toExponential(6)} m/s²` },
          { label: R_VEL_ORDER, value: k.vOrder.toFixed(4) + (at.vErr < ROUND_OFF ? ', the error is round-off' : '') },
          { label: R_ACC_ORDER, value: k.aOrder.toFixed(4) + (at.aErr < ROUND_OFF ? ', the error is round-off' : '') },
          { label: R_BACK, value: `${at.backErr.toExponential(4)} m` },
          { label: 'position at the end, closed form', value: `${m.x(DURATION).toFixed(6)} m` },
          { label: 'position at the end, integrated back', value: `${at.back[n].toFixed(6)} m` },
        ];
        ctx.stats(rows);
      },
    };
  },
};

export default kinematicsGraphs;
