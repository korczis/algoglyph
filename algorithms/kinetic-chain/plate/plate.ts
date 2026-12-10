// A straight punch as a kinetic chain, from above: hips, trunk, upper arm and forearm turned by
// muscles that switch on in turn, integrated until the elbow locks out and replayed in slow
// motion. The strips show each segment's angular speed and the fist's speed; the chart sweeps the
// delay between the joints and measures the fist speed each timing gives.
import { mix, paletteParam, ramp, type RGB } from '../../../src/core/palette';
import { num, str, type Chart, type PlateCode, type Stat } from '../../../src/core/plate';
import { Pacer, paceParam } from '../../../src/core/pace';
import { dashed, legend, stripFrame, typeSize } from '../../../src/plates/_shared/motion/draw';
import { fixed } from '../../../src/plates/_shared/motion/stats';
import { LENGTH, peakTimes, punch, SEGMENTS, type Drive, type Run } from './chain';

const KEYS = ['delay', 'order', 'drive'];
/** The delays the chart sweeps (ms). */
export const DELAYS = Array.from({ length: 21 }, (_, i) => 10 * i);
/** Half the hips' width, drawn across the pelvis (m). */
const HIP = 0.16;
const RAD = Math.PI / 180;

export function driveOf(delayMs: number, order: string, drivePct: number): Drive {
  return { delay: delayMs / 1000, order: order === 'distal' ? 'distal' : 'proximal', drive: drivePct / 100 };
}

/** Adjacent pairs of segments (hips–trunk, trunk–arm, arm–forearm) whose distal one peaks later. */
export function inOrder(r: Run): number {
  const p = peakTimes(r);
  const turns = SEGMENTS.map((_, i) => r.omega.some((w) => w[i] > 0));
  let n = 0;
  for (let i = 1; i < p.length; i++) if (turns[i] && turns[i - 1] && p[i] > p[i - 1]) n++;
  return n;
}

export const kineticChain: PlateCode = {
  id: 'kinetic-chain',
  mode: '2d',
  aspect: 16 / 10,
  aspectAt: (width) => (width < 640 ? 3 / 4 : 16 / 10),
  thumbnailFrames: 60,
  params: [
    { kind: 'range', key: 'delay', label: 'Delay from one joint to the next (ms)', min: 0, max: 200, step: 5, value: 100,
      hint: 'How long after one joint’s muscle switches on the next one does. 0 is everything at once.' },
    { kind: 'select', key: 'order', label: 'Which joint starts', value: 'proximal',
      options: [{ value: 'proximal', label: 'hips first, fist last (proximal to distal)' }, { value: 'distal', label: 'elbow first, hips last (distal to proximal)' }] },
    { kind: 'range', key: 'drive', label: 'Hip and trunk drive (% of their torque)', min: 0, max: 150, step: 5, value: 100,
      hint: '0 is an arm punch: the hips and trunk only follow what the arm does to them.' },
    paceParam(),
    paletteParam('spectral'),
  ],
  pace: { kind: 'replay', unit: 'samples' },
  create(p, ctx) {
    const params = ctx.params;
    const pacer = new Pacer('replay', 'samples', 12);
    let run: Run; let flat: Run; let sig = ''; let shown = 1; let n = 1;
    let sweep: { proximal: [number, number][]; distal: [number, number][] } = { proximal: [], distal: [] };
    let pending: [('proximal' | 'distal'), number][] = [];
    let box = { x0: 0, x1: 1, y0: 0, y1: 1 };

    function build() {
      sig = KEYS.map((k) => String(params[k])).join('|');
      const drive = num(params, 'drive');
      run = punch(driveOf(num(params, 'delay'), str(params, 'order'), drive));
      flat = punch(driveOf(0, 'proximal', drive));
      // the sweep is measured one punch a frame, so the plate never stalls a phone
      sweep = { proximal: [], distal: [] };
      pending = (['proximal', 'distal'] as const).flatMap((o) => DELAYS.map((d) => [o, d] as [typeof o, number]));
      n = run.t.length; shown = 1;
      // the drawing's frame: every joint of the run, with the target ahead
      const xs: number[] = [-HIP, HIP]; const ys: number[] = [-HIP, HIP];
      for (let k = 0; k < n; k += 4) {
        let x = 0; let y = 0;
        for (let i = 0; i < 4; i++) { x += LENGTH[i] * Math.cos(run.phi[k][i]); y += LENGTH[i] * Math.sin(run.phi[k][i]); xs.push(x); ys.push(y); }
      }
      xs.push(run.fx[n - 1] + 0.12);
      box = { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
      pacer.start(n);
    }
    build();

    const chart = (): Chart => ({
      title: 'Fist speed at lockout against the delay between joints',
      x: { label: 'delay from one joint to the next (ms)' }, y: { label: 'fist speed at lockout (m/s)' },
      series: [{ name: 'hips first (proximal to distal)', points: sweep.proximal.slice() }, { name: 'elbow first (distal to proximal)', points: sweep.distal.slice() }],
    });

    const stats = (): Stat[] => {
      const done = shown >= n;
      const v = run.speed[n - 1]; const v0 = flat.speed[flat.t.length - 1];
      const peaks = peakTimes(run);
      const sep = Math.max(...run.phi.slice(0, shown).map((q) => Math.abs(q[1] - q[0]))) / RAD;
      const W = run.work[shown - 1]; const E = run.energy[shown - 1];
      return [
        { label: 'Fist speed at lockout', value: done ? fixed(v, 2, 'm/s') : `${run.speed[shown - 1].toFixed(2)} m/s so far` },
        { label: 'All at once', value: fixed(v0, 2, 'm/s') },
        { label: 'Gain from the timing', value: done ? fixed((100 * (v - v0)) / v0, 1, '%') : '—' },
        { label: 'Time to lockout', value: fixed(1000 * run.t[n - 1], 0, 'ms') },
        { label: 'Fastest turn of each segment', value: SEGMENTS.map((s, i) => `${s} ${Math.max(...run.omega.map((w) => w[i])) > 0 ? Math.round(1000 * peaks[i]) : '—'}`).join(' · ') + ' ms' },
        { label: 'Neighbours peaking in order', value: `${inOrder(run)} of 3` },
        { label: 'Widest hip–shoulder separation', value: fixed(sep, 1, '°') },
        { label: 'Work by each muscle', value: `${['hips', 'trunk', 'shoulder', 'elbow'].map((j, i) => `${j} ${run.muscle[shown - 1][i].toFixed(1)}`).join(' · ')} J` },
        { label: 'Work by hip and trunk muscles', value: fixed(run.muscle[shown - 1][0] + run.muscle[shown - 1][1], 1, 'J') },
        { label: 'Work by the range stops', value: fixed(W - run.muscle[shown - 1].reduce((a, b) => a + b, 0), 1, 'J') },
        { label: 'Work done by the joints', value: fixed(W, 2, 'J') },
        { label: 'Energy balance, work − kinetic energy', value: `${(W - E).toFixed(4)} J, ${W > 0 ? ((100 * Math.abs(W - E)) / W).toFixed(4) : '0'} % of the work` },
        { label: 'Time', value: `${Math.round(1000 * run.t[shown - 1])} of ${Math.round(1000 * run.t[n - 1])} ms` },
        pacer.row(params),
      ];
    };

    return {
      pace: () => pacer.report(shown >= n, params),
      setup() {},
      draw() {
        if (KEYS.map((k) => String(params[k])).join('|') !== sig) build();
        if (!ctx.thumbnail && pending.length) {
          const [o, d] = pending.shift()!;
          const r = punch(driveOf(d, o, num(params, 'drive')), 0.001, 8);
          sweep[o].push([d, r.speed[r.t.length - 1]]);
        }
        if (shown < n) shown = Math.min(n, shown + (ctx.thumbnail ? 20 : pacer.take(params)));
        const pal = ctx.palette();
        const W = ctx.width; const H = ctx.height;
        const size = typeSize(W);
        const dim: RGB = mix(ctx.bg, ctx.fg, 0.45);
        const tone = (i: number): RGB => ramp(pal, 0.08 + (0.84 * i) / 3);
        p.background(...ctx.bg);
        const wide = W >= 640; const pad = size * 1.2;
        const legendH = wide ? size * 2.4 : size * 4.4;
        const view = wide ? { x: pad, y: pad * 2, w: W * 0.5 - pad, h: H - legendH - pad * 3 }
          : { x: pad, y: pad * 2, w: W - 2 * pad, h: (H - legendH) * 0.45 - pad * 2 };
        const graphs = wide ? { x: W * 0.53 + size * 2, y: pad, w: W * 0.47 - pad - size * 2, h: H - legendH - pad }
          : { x: pad + size * 2, y: (H - legendH) * 0.45 + pad, w: W - 2 * pad - size * 2, h: (H - legendH) * 0.55 - pad };

        // the chain from above, the target ahead of the fist
        const k = Math.min(view.w / (box.x1 - box.x0), view.h / (box.y1 - box.y0)) * 0.92;
        const ox = view.x + (view.w - k * (box.x1 - box.x0)) / 2 - k * box.x0;
        const oy = view.y + (view.h + k * (box.y1 - box.y0)) / 2 + k * box.y0;
        const X = (x: number) => ox + k * x; const Y = (y: number) => oy - k * y;
        const tx = run.fx[n - 1] + 0.06; const ty = run.fy[n - 1];
        p.noFill(); p.stroke(...dim); p.strokeWeight(1.5);
        p.circle(X(tx), Y(ty), size * 1.6); p.circle(X(tx), Y(ty), size * 0.6);
        // the fist's path so far, thicker where it is faster
        const vmax = Math.max(...run.speed, 1);
        for (let j = 1; j < shown; j++) {
          p.stroke(...tone(3)); p.strokeWeight(1 + (4 * run.speed[j]) / vmax);
          p.line(X(run.fx[j - 1]), Y(run.fy[j - 1]), X(run.fx[j]), Y(run.fy[j]));
        }
        const phi = run.phi[shown - 1];
        const hip = [Math.cos(phi[0]) * HIP, Math.sin(phi[0]) * HIP];
        const sh = [Math.cos(phi[1]) * LENGTH[1], Math.sin(phi[1]) * LENGTH[1]];
        p.stroke(...tone(0)); p.strokeWeight(5);
        p.line(X(-hip[0]), Y(-hip[1]), X(hip[0]), Y(hip[1]));
        p.stroke(...tone(1)); p.strokeWeight(5);
        p.line(X(-sh[0]), Y(-sh[1]), X(sh[0]), Y(sh[1]));
        const el = [sh[0] + LENGTH[2] * Math.cos(phi[2]), sh[1] + LENGTH[2] * Math.sin(phi[2])];
        const fs = [el[0] + LENGTH[3] * Math.cos(phi[3]), el[1] + LENGTH[3] * Math.sin(phi[3])];
        p.stroke(...tone(2)); p.strokeWeight(6); p.line(X(sh[0]), Y(sh[1]), X(el[0]), Y(el[1]));
        p.stroke(...tone(3)); p.strokeWeight(5); p.line(X(el[0]), Y(el[1]), X(fs[0]), Y(fs[1]));
        p.noStroke(); p.fill(...ctx.fg);
        p.circle(X(0), Y(0), 7); p.circle(X(sh[0]), Y(sh[1]), 8); p.circle(X(el[0]), Y(el[1]), 8);
        p.fill(...tone(3)); p.circle(X(fs[0]), Y(fs[1]), size * 1.3);
        p.fill(...ctx.fg); p.textSize(size); p.textAlign(p.LEFT, p.TOP);
        p.text(`${Math.round(1000 * run.t[shown - 1])} ms · fist ${run.speed[shown - 1].toFixed(1)} m/s`, view.x, view.y - pad * 1.2);
        p.fill(...dim); p.textAlign(p.RIGHT, p.TOP); p.textSize(size * 0.85);
        p.text('seen from above', view.x + view.w, view.y - pad * 1.2);

        // each segment's angular speed, and the fist's speed, against time
        const T = run.t[n - 1];
        const gap = size * 2.4;
        const h1 = (graphs.h - gap * 2) * 0.58; const h2 = (graphs.h - gap * 2) * 0.42;
        const wmax = Math.max(1, ...run.omega.flat());
        const wmin = Math.min(0, ...run.omega.flat());
        const s1 = { x0: graphs.x, y0: graphs.y + gap, w: graphs.w, h: h1, lo: wmin, hi: wmax * 1.1, first: 0, span: T };
        const s2 = { x0: graphs.x, y0: graphs.y + gap * 2 + h1, w: graphs.w, h: h2, lo: 0, hi: vmax * 1.1, first: 0, span: T };
        const xs = (t: number) => graphs.x + (graphs.w * t) / T;
        const ys = (s: typeof s1, v: number) => s.y0 + s.h - (s.h * (v - s.lo)) / (s.hi - s.lo);
        stripFrame(p, ctx, s1, 'angular speed of each segment (rad/s)', size, dim, [0, Math.round(wmax / 10) * 10].filter((v) => v > 0 || v === 0));
        stripFrame(p, ctx, s2, 'fist speed (m/s)', size, dim, [0, Math.floor(vmax / 5) * 5].filter((v, i) => i === 0 || v > 0));
        const peaks = peakTimes(run);
        for (let i = 0; i < 4; i++) {
          p.stroke(...tone(i)); p.strokeWeight(2.2);
          for (let j = 1; j < shown; j++) p.line(xs(run.t[j - 1]), ys(s1, run.omega[j - 1][i]), xs(run.t[j]), ys(s1, run.omega[j][i]));
          if (run.t[shown - 1] >= peaks[i] && Math.max(...run.omega.map((w) => w[i])) > 0) {
            const j = run.t.indexOf(peaks[i]);
            p.noStroke(); p.fill(...tone(i)); p.circle(xs(peaks[i]), ys(s1, run.omega[j][i]), size * 0.8);
          }
        }
        p.stroke(...dim); p.strokeWeight(1);
        for (let i = 0; i < 4; i++) if (run.onsets[i] <= T) dashed(p, xs(run.onsets[i]), s1.y0, xs(run.onsets[i]), s1.y0 + s1.h, 4);
        // the fist speed of all at once, for comparison, and this run's
        p.stroke(...ctx.fg); p.strokeWeight(1.2);
        for (let j = 1; j < flat.t.length && flat.t[j] <= T; j++) if (j % 4 < 2) p.line(xs(flat.t[j - 1]), ys(s2, flat.speed[j - 1]), xs(flat.t[j]), ys(s2, flat.speed[j]));
        p.stroke(...tone(3)); p.strokeWeight(2.5);
        for (let j = 1; j < shown; j++) p.line(xs(run.t[j - 1]), ys(s2, run.speed[j - 1]), xs(run.t[j]), ys(s2, run.speed[j]));
        p.stroke(...dim); p.strokeWeight(1);
        p.line(xs(run.t[shown - 1]), s1.y0, xs(run.t[shown - 1]), s2.y0 + s2.h);

        legend(p, ctx, pad, H - legendH + size * 1.1, W - pad, size, [
          ...SEGMENTS.map((s, i) => ({ label: s, mark: (x: number, y: number, z: number) => { p.stroke(...tone(i)); p.strokeWeight(4); p.line(x, y, x + z * 1.8, y); } })),
          { label: 'all at once', mark: (x, y, z) => { p.stroke(...ctx.fg); p.strokeWeight(1.2); dashed(p, x, y, x + z * 1.8, y, z * 0.45); } },
          { label: 'onset', mark: (x, y, z) => { p.stroke(...dim); p.strokeWeight(1); dashed(p, x + z * 0.9, y - z * 0.6, x + z * 0.9, y + z * 0.6, 3); } },
        ]);
        ctx.stats(stats());
        ctx.chart(chart());
      },
    };
  },
};

export default kineticChain;
