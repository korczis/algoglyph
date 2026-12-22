// The One Euro filter on a synthetic pointer: the truth, the noisy samples and the filtered line,
// replayed under one pace; or on the reader's own pointer or wrist, live (./live). The filter is the Rust
// kernel's (capability algoglyph.filter.one-euro, through ./engine), asked once per run for the
// recording and once per frame for the live window; this plate makes the input, draws and measures.
import type p5 from 'p5';
import { gaussian } from '../../../src/core/random';
import { mix, paletteParam, ramp, type RGB } from '../../../src/core/palette';
import { num, str, type PlateCode, type PlateContext, type Sim, type Stat } from '../../../src/core/plate';
import { Pacer, paceParam } from '../../../src/core/pace';
import { filter } from './engine';
import { ARM_OFF } from '../../../src/core/pose/arm';
import { CAMERA, measure, nudge, Pointer, TRAIL_MS, Trace, waiting, Wrist } from './live';
import { jitter, lag, RATE, record } from './recording';

/** Seconds of the recording in view. */
const VIEW_S = 4;
const fixed = (v: number, digits: number, unit: string) => (Number.isFinite(v) ? `${v.toFixed(digits)} ${unit}` : '—');
/** The controls that mean something only for the recording. */
const RECORDED = { key: 'input', values: ['recording'] };

export const oneEuroFilter: PlateCode = {
  id: 'one-euro-filter',
  mode: '2d',
  aspect: 16 / 10,
  aspectAt: (width) => (width < 640 ? 1 : 16 / 10),
  thumbnailFrames: 100,
  arm: CAMERA,
  params: [
    { kind: 'select', key: 'input', label: 'Input', rebuild: true,
      options: [{ value: 'recording', label: 'A recorded pointer' }, { value: 'pointer', label: 'Your pointer, live' }, { value: 'camera', label: 'Your wrist, by camera' }], value: 'recording',
      hint: 'Live: move over the picture, or press “Use your camera”. Click the picture (or Tab to it), then the arrows nudge min_cutoff (up, down) and beta (left, right).' },
    { kind: 'range', key: 'min_cutoff', label: 'Cutoff at rest, min_cutoff (Hz)', min: 0.1, max: 10, step: 0.1, value: 1, rebuild: true,
      hint: 'Lower is steadier at rest and slower to arrive.' },
    { kind: 'range', key: 'beta', label: 'Speed coefficient, beta (Hz per px/s)', min: 0, max: 0.05, step: 0.001, value: 0.007, rebuild: true,
      hint: 'How much speed raises the cutoff; 0 is a plain low-pass.' },
    { kind: 'range', key: 'd_cutoff', label: "Speed's own cutoff, d_cutoff (Hz)", min: 0.1, max: 10, step: 0.1, value: 1, rebuild: true },
    { kind: 'range', key: 'noise', label: 'Sensor noise (px)', min: 0, max: 30, step: 1, value: 8, rebuild: true, when: { key: 'input', values: ['recording', 'pointer'] } },
    { kind: 'range', key: 'speed', label: 'Speed of a move (px/s)', min: 50, max: 2000, step: 50, value: 600, rebuild: true, when: RECORDED },
    { ...paceParam(), when: RECORDED },
    paletteParam('ember'),
  ],
  pace: { kind: 'replay', unit: 'samples' },
  create(p, ctx) {
    const params = ctx.params;
    // a thumbnail and a card of a running wall take no pointer and no camera: they replay the recording
    if (str(params, 'input') !== 'recording' && !ctx.thumbnail && ctx.interactive !== false) return live(p, ctx);
    const speed = num(params, 'speed');
    const noise = num(params, 'noise');
    const rec = record(ctx.seed, speed, noise);
    const env = filter({
      contract_version: 1, min_cutoff: num(params, 'min_cutoff'), beta: num(params, 'beta'),
      d_cutoff: num(params, 'd_cutoff'), t_ms: rec.t, channels: [rec.raw],
    });
    const smooth = env.ok ? env.result.channels[0] : null;
    const total = rec.t.length;
    const top = Math.max(...rec.truth);
    const pacer = new Pacer('replay', 'samples', 12);
    pacer.start(total);
    let shown = 1;

    const stats = (): Stat[] => {
      if (!env.ok) return [{ label: 'Refused', value: `${env.error.code}: ${env.error.message}` }];
      const raw = jitter(rec, rec.raw, shown);
      const out = jitter(rec, smooth!, shown);
      return [
        { label: 'Lag on moves', value: fixed(lag(rec, smooth!, shown, speed), 1, 'ms') },
        { label: 'Jitter at rest, raw', value: fixed(raw, 2, 'px') },
        { label: 'Jitter at rest, filtered', value: fixed(out, 2, 'px') },
        { label: 'Jitter kept', value: raw > 0 ? fixed((100 * out) / raw, 1, '%') : '—' },
        { label: 'Samples', value: `${shown} of ${total}` },
        pacer.row(params),
      ];
    };

    return {
      pace: () => pacer.report(shown >= total, params),
      setup() {},
      draw() {
        if (shown < total) shown = Math.min(total, shown + (ctx.thumbnail ? 4 : pacer.take(params)));
        const pal = ctx.palette();
        const dim: RGB = mix(ctx.bg, ctx.fg, 0.45);
        const dot: RGB = mix(ctx.bg, ramp(pal, 0.55), 0.8);
        const line: RGB = ctx.theme === 'dark' ? ramp(pal, 0.85) : ramp(pal, 0.2);
        const W = ctx.width;
        const size = Math.max(10, Math.min(14, W / 55));
        const legendH = size * 2;
        const gap = size * 2.2;
        const upper = (ctx.height - legendH - gap * 2) * 0.68;
        const lower = (ctx.height - legendH - gap * 2) * 0.32;
        const first = Math.max(0, shown - VIEW_S * RATE);
        const x = (k: number) => 12 + ((W - 24) * (k - first)) / (VIEW_S * RATE);
        p.background(...ctx.bg);
        if (!smooth) { ctx.stats(stats()); return; }

        // one panel: the values of f(k) between lo and hi, the truth dashed, raw dots, filtered solid
        const panel = (y0: number, h: number, lo: number, hi: number, label: string, off: (k: number) => number) => {
          const y = (v: number) => y0 + h - (h * (Math.min(hi, Math.max(lo, v)) - lo)) / (hi - lo);
          p.noStroke(); p.fill(...ctx.fg); p.textSize(size); p.textAlign(p.LEFT, p.BOTTOM);
          p.text(label, 12, y0 - size * 0.4);
          p.fill(...dot);
          for (let k = first; k < shown; k++) p.circle(x(k), y(rec.raw[k] - off(k)), 3.5);
          p.stroke(...ctx.fg); p.strokeWeight(1.5);
          for (let k = first + 1; k < shown; k++) {
            if (k % 6 < 3) p.line(x(k - 1), y(rec.truth[k - 1] - off(k - 1)), x(k), y(rec.truth[k] - off(k)));
          }
          p.stroke(...line); p.strokeWeight(3);
          for (let k = first + 1; k < shown; k++) p.line(x(k - 1), y(smooth[k - 1] - off(k - 1)), x(k), y(smooth[k] - off(k)));
        };
        const margin = 3 * noise + 0.04 * top;
        panel(gap, upper, -margin, top + margin, 'position', () => 0);
        const span = Math.max(10, 4 * noise);
        panel(gap * 2 + upper, lower, -span, span, `error, magnified (±${span} px, clipped)`, (k) => rec.truth[k]);

        // the legend repeats each mark, so none is told by its colour alone
        const ly = ctx.height - legendH / 2;
        let lx = 12;
        p.textAlign(p.LEFT, p.CENTER); p.textSize(size);
        const entry = (label: string, mark: () => void) => {
          mark();
          p.noStroke(); p.fill(...ctx.fg);
          p.text(label, lx + size * 2.2, ly);
          lx += size * 2.2 + p.textWidth(label) + size * 1.4;
        };
        entry('truth', () => { p.stroke(...ctx.fg); p.strokeWeight(1.5); p.line(lx, ly, lx + size * 0.7, ly); p.line(lx + size * 1.1, ly, lx + size * 1.8, ly); });
        entry('raw', () => { p.noStroke(); p.fill(...dot); for (const d of [0.3, 0.9, 1.5]) p.circle(lx + size * d, ly, 3.5); });
        entry('filtered', () => { p.stroke(...line); p.strokeWeight(3); p.line(lx, ly, lx + size * 1.8, ly); });
        const s = rec.stretches.find((q) => shown <= q.to)!;
        p.noStroke(); p.fill(...dim); p.textAlign(p.RIGHT, p.CENTER);
        p.text(s.kind === 'still' ? 'at rest' : 'moving', W - 12, ly);
        ctx.stats(stats());
      },
    };
  },
};

/**
 * The live plate: the reader's pointer, read once a frame with the noise slider's seeded noise
 * added, or their wrist as the camera's model reports it, and the window filtered by the kernel
 * every frame. The trail shows the last TRAIL_MS: the pointer (or the reported wrist) dashed, the
 * raw samples as dots, the filtered line solid.
 */
function live(p: p5, ctx: PlateContext): Sim {
  const params = ctx.params;
  const noise = num(params, 'noise');
  const camera = str(params, 'input') === 'camera';
  const drawn = new Trace();
  const wrist = new Wrist(ctx.width, ctx.height);
  const pointer = new Pointer(() => ({ width: ctx.width, height: ctx.height }), (key) => nudge(params, oneEuroFilter.params, key), !camera);

  return {
    setup() {
      const canvas = (p.drawingContext as CanvasRenderingContext2D | undefined)?.canvas;
      if (typeof EventTarget !== 'undefined' && canvas instanceof EventTarget) pointer.attach(canvas as HTMLCanvasElement);
    },
    draw() {
      const v = ctx.arm?.() ?? ARM_OFF;
      if (camera) wrist.take(v);
      else if (pointer.at) drawn.add(performance.now(), pointer.at.x, pointer.at.y, noise * gaussian(ctx.rnd), noise * gaussian(ctx.rnd));
      const pal = ctx.palette();
      const dim: RGB = mix(ctx.bg, ctx.fg, 0.45);
      const dot: RGB = mix(ctx.bg, ramp(pal, 0.55), 0.8);
      const line: RGB = ctx.theme === 'dark' ? ramp(pal, 0.85) : ramp(pal, 0.2);
      const W = ctx.width;
      const H = ctx.height;
      const size = Math.max(10, Math.min(14, W / 55));
      const tuning = `min_cutoff ${num(params, 'min_cutoff').toFixed(1)} Hz (up, down) · beta ${num(params, 'beta').toFixed(3)} (left, right)`;
      p.background(...ctx.bg);
      p.noStroke(); p.fill(...dim); p.textSize(size); p.textAlign(p.LEFT, p.TOP);
      p.text(tuning, 12, 12);
      const trace = camera ? wrist.trace : drawn;
      const s = trace.samples;
      if (!s.length) {
        p.fill(...ctx.fg); p.textAlign(p.CENTER, p.CENTER); p.textSize(size * 1.4);
        p.text(camera ? waiting(v) : 'Move the pointer over the picture', W / 2, H / 2);
        ctx.stats([{ label: 'Input', value: camera ? 'waiting for the camera' : 'waiting for the pointer' }]);
        return;
      }
      const env = filter(trace.request(params));
      if (!env.ok) { ctx.stats([{ label: 'Refused', value: `${env.error.code}: ${env.error.message}` }]); return; }
      const [fx, fy] = env.result.channels;
      const from = s.findIndex((q) => q.t >= s[s.length - 1].t - TRAIL_MS);
      p.fill(...dot);
      for (let k = from; k < s.length; k++) p.circle(s[k].x, s[k].y, 3.5);
      p.stroke(...ctx.fg); p.strokeWeight(1.5);
      for (let k = from + 1; k < s.length; k++) if (k % 6 < 3) p.line(s[k - 1].tx, s[k - 1].ty, s[k].tx, s[k].ty);
      p.stroke(...line); p.strokeWeight(3);
      for (let k = from + 1; k < s.length; k++) p.line(fx[k - 1], fy[k - 1], fx[k], fy[k]);
      const last = s.length - 1;
      p.noFill(); p.stroke(...ctx.fg); p.strokeWeight(1.5); p.circle(s[last].tx, s[last].ty, 14);
      p.noStroke(); p.fill(...line); p.circle(fx[last], fy[last], 9);

      const m = measure(s, fx, fy, camera);
      const ly = H - size;
      let lx = 12;
      p.textAlign(p.LEFT, p.CENTER); p.textSize(size);
      const entry = (label: string, mark: () => void) => {
        mark();
        p.noStroke(); p.fill(...ctx.fg);
        p.text(label, lx + size * 2.2, ly);
        lx += size * 2.2 + p.textWidth(label) + size * 1.4;
      };
      entry(camera ? 'your wrist, as read' : 'your pointer', () => { p.stroke(...ctx.fg); p.strokeWeight(1.5); p.line(lx, ly, lx + size * 0.7, ly); p.line(lx + size * 1.1, ly, lx + size * 1.8, ly); });
      entry('raw', () => { p.noStroke(); p.fill(...dot); for (const d of [0.3, 0.9, 1.5]) p.circle(lx + size * d, ly, 3.5); });
      entry('filtered', () => { p.stroke(...line); p.strokeWeight(3); p.line(lx, ly, lx + size * 1.8, ly); });
      p.noStroke(); p.fill(...dim); p.textAlign(p.RIGHT, p.CENTER);
      p.text(m.moving ? 'moving' : 'at rest', W - 12, ly);
      ctx.stats([
        { label: 'Input', value: camera ? 'your wrist, live' : 'your pointer, live' },
        { label: 'Lag on moves', value: fixed(m.lag, 1, 'ms') },
        { label: 'Jitter at rest, raw', value: fixed(m.rawJitter, 2, 'px') },
        { label: 'Jitter at rest, filtered', value: fixed(m.outJitter, 2, 'px') },
        { label: 'Jitter kept', value: m.rawJitter > 0 ? fixed((100 * m.outJitter) / m.rawJitter, 1, '%') : '—' },
        { label: 'Samples', value: String(s.length) },
        { label: 'Sample rate', value: fixed(m.rate, 0, 'Hz') },
      ]);
    },
    dispose() { pointer.detach(); },
  };
}

export default oneEuroFilter;
