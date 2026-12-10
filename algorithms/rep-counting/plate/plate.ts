// Push-ups counted from a noisy elbow angle, by one line and by a Schmitt trigger's two, on the
// same samples: each counter's counts marked on the strip, the trigger's state beside it, and a
// chart of what each counts as the noise grows. Drag a line on the strip to move it.
import { mix, paletteParam, ramp, type RGB } from '../../../src/core/palette';
import { bool, num, type Chart, type PlateCode, type Stat } from '../../../src/core/plate';
import { Pacer, paceParam } from '../../../src/core/pace';
import { dashed, legend, stripFrame, stripX, stripY, typeSize, type Strip } from '../../../src/plates/_shared/motion/draw';
import { fixed } from '../../../src/plates/_shared/motion/stats';
import { ema, naiveCounts, RATE, record, schmitt, type Recording, type Schmitt } from './counter';

/** Seconds of the set the strip shows. */
const VIEW_S = 10;
const KEYS = ['up', 'down', 'naive', 'noise', 'ema', 'dropouts', 'shallow'];
/** The noise levels the chart sweeps (°). */
export const NOISE_SWEEP = Array.from({ length: 13 }, (_, i) => i);

interface Run { rec: Recording; smooth: Float64Array; naive: number[]; trig: Schmitt }

function runOf(seed: number, noise: number, dropouts: number, shallow: boolean, alpha: number, up: number, down: number, line: number): Run {
  const rec = record(seed, { noise, dropouts, shallow });
  const smooth = ema(rec.raw, alpha);
  return { rec, smooth, naive: naiveCounts(smooth, line), trig: schmitt(smooth, up, down) };
}

/** What each counter counts as the noise grows, the rest of the settings as they are. */
export function noiseSweep(seed: number, dropouts: number, shallow: boolean, alpha: number, up: number, down: number, line: number): Chart {
  const naive: [number, number][] = []; const trig: [number, number][] = []; const done: [number, number][] = [];
  for (const s of NOISE_SWEEP) {
    const r = runOf(seed, s, dropouts, shallow, alpha, up, down, line);
    naive.push([s, r.naive.length]);
    trig.push([s, r.trig.reps.length]);
    done.push([s, r.rec.reps.filter((q) => !q.shallow).length]);
  }
  return {
    title: 'Repetitions counted against the noise on the angle',
    x: { label: 'noise (°)' }, y: { label: 'repetitions counted' },
    series: [{ name: 'one line (naive)', points: naive }, { name: 'two lines (Schmitt trigger)', points: trig }, { name: 'full repetitions done', points: done }],
  };
}

export const repCounting: PlateCode = {
  id: 'rep-counting',
  mode: '2d',
  aspect: 16 / 10,
  aspectAt: (width) => (width < 640 ? 4 / 5 : 16 / 10),
  thumbnailFrames: 60,
  params: [
    { kind: 'range', key: 'up', label: 'Upper line, arms locked out (°)', min: 100, max: 175, step: 1, value: 150,
      hint: 'The trigger counts a repetition when the angle comes back up to this line. Or drag it on the strip.' },
    { kind: 'range', key: 'down', label: 'Lower line, the bottom (°)', min: 40, max: 160, step: 1, value: 100,
      hint: 'The angle must reach this line before the way up counts. Or drag it on the strip.' },
    { kind: 'range', key: 'naive', label: 'Single line of the naive counter (°)', min: 60, max: 170, step: 1, value: 125,
      hint: 'The naive counter counts every fall through this one line.' },
    { kind: 'range', key: 'noise', label: 'Noise on the angle (°)', min: 0, max: 15, step: 0.5, value: 4 },
    { kind: 'range', key: 'ema', label: 'Smoothing weight, EMA alpha', min: 0.05, max: 1, step: 0.05, value: 1,
      hint: 'Each sample moves the smoothed angle this fraction of the way; 1 is no smoothing.' },
    { kind: 'range', key: 'dropouts', label: 'Frames lost (%)', min: 0, max: 30, step: 1, value: 0,
      hint: 'Lost frames come in bursts of five and repeat the last angle reported.' },
    { kind: 'toggle', key: 'shallow', label: 'Two shallow repetitions in the set', value: true },
    paceParam(),
    paletteParam('phosphor'),
  ],
  pace: { kind: 'replay', unit: 'frames' },
  create(p, ctx) {
    const params = ctx.params;
    const pacer = new Pacer('replay', 'frames', 12);
    let run: Run; let chart: Chart; let up = 150; let down = 100; let line = 125;
    let sig = ''; let shown = 0; let N = 0;
    let strip: Strip | null = null;
    let grabbed: 'up' | 'down' | 'naive' | null = null;

    function build() {
      sig = KEYS.map((k) => String(params[k])).join('|');
      up = num(params, 'up'); down = Math.min(num(params, 'down'), up); line = num(params, 'naive');
      const alpha = num(params, 'ema'); const drop = num(params, 'dropouts'); const shallow = bool(params, 'shallow');
      run = runOf(ctx.seed, num(params, 'noise'), drop, shallow, alpha, up, down, line);
      chart = noiseSweep(ctx.seed, drop, shallow, alpha, up, down, line);
      N = run.rec.raw.length;
      shown = 0;
      pacer.start(N);
    }
    build();

    const stats = (): Stat[] => {
      const finished = run.rec.reps.filter((r) => r.to <= shown);
      const full = finished.filter((r) => !r.shallow).length;
      const trig = run.trig.reps.filter((k) => k < shown);
      const naive = run.naive.filter((k) => k < shown).length;
      const delays: number[] = [];
      for (const k of trig) {
        const rep = [...run.rec.reps].reverse().find((r) => !r.shallow && r.bottom < k);
        if (rep) delays.push((1000 * (k - rep.bottom)) / RATE);
      }
      let lost = 0;
      for (let k = 0; k < shown; k++) lost += run.rec.lost[k];
      return [
        { label: 'Full repetitions done', value: String(full) },
        { label: 'Shallow repetitions done', value: String(finished.length - full) },
        { label: 'Schmitt trigger count', value: String(trig.length) },
        { label: 'Partial repetitions flagged', value: String(run.trig.partials.filter((k) => k < shown).length) },
        { label: 'Naive count', value: String(naive) },
        { label: 'Naive extra counts', value: String(naive - full) },
        { label: 'Count delay after the bottom', value: fixed(delays.reduce((s, v) => s + v, 0) / delays.length, 0, 'ms') },
        { label: 'Frames lost', value: `${lost} of ${shown}` },
        { label: 'Frames', value: `${shown} of ${N}` },
        pacer.row(params),
      ];
    };

    const nearest = (y: number): typeof grabbed => {
      if (!strip) return null;
      const s = strip;
      const d = (['up', 'down', 'naive'] as const).map((k) => [k, Math.abs(stripY(s, k === 'up' ? up : k === 'down' ? down : line) - y)] as const);
      d.sort((a, b) => a[1] - b[1]);
      return d[0][1] <= Math.max(22, s.h * 0.08) ? d[0][0] : null;
    };
    const inStrip = (x: number, y: number) => !!strip && x >= strip.x0 && x <= strip.x0 + strip.w && y >= strip.y0 - 10 && y <= strip.y0 + strip.h + 10;
    const move = (y: number) => {
      if (!strip || !grabbed) return;
      const v = Math.round(strip.lo + ((strip.y0 + strip.h - y) / strip.h) * (strip.hi - strip.lo));
      const def = repCounting.params.find((d) => d.key === grabbed)!;
      if (def.kind !== 'range') return;
      let w = Math.min(def.max, Math.max(def.min, v));
      if (grabbed === 'up') w = Math.max(w, num(params, 'down') + 1);
      if (grabbed === 'down') w = Math.min(w, num(params, 'up') - 1);
      params[grabbed] = w;
    };

    return {
      pace: () => pacer.report(shown >= N, params),
      setup() {},
      pressed(x, y) { grabbed = inStrip(x, y) ? nearest(y) : null; move(y); },
      dragged(_x, y) { move(y); },
      draw() {
        if (KEYS.map((k) => String(params[k])).join('|') !== sig) build();
        if (shown < N) shown = Math.min(N, shown + (ctx.thumbnail ? 20 : pacer.take(params)));
        const pal = ctx.palette();
        const W = ctx.width; const H = ctx.height;
        const size = typeSize(W);
        const dim: RGB = mix(ctx.bg, ctx.fg, 0.45);
        const ink: RGB = ctx.theme === 'dark' ? ramp(pal, 0.85) : ramp(pal, 0.2);
        const dot: RGB = mix(ctx.bg, ramp(pal, 0.55), 0.8);
        const band: RGB = mix(ctx.bg, ramp(pal, 0.5), 0.16);
        const warn: RGB = ctx.theme === 'dark' ? [255, 150, 120] : [176, 40, 20];
        p.background(...ctx.bg);
        const wide = W >= 640;
        const pad = size * 1.2;
        const legendH = wide ? size * 2.4 : size * 4.4;
        const diagH = wide ? 0 : size * 6.8;
        const span = VIEW_S * RATE;
        const first = Math.max(0, shown - span);
        const sx = pad + size * 2.6;
        const s: Strip = { x0: sx, y0: pad + size * 2.6 + diagH, w: (wide ? W * 0.74 : W - pad) - sx, h: H - legendH - pad * 2 - size * 4.6 - diagH,
          lo: 50, hi: 180, first, span };
        strip = s;
        // the trigger's band, the partial line and the naive counter's line
        p.noStroke(); p.fill(...band);
        p.rect(s.x0, stripY(s, up), s.w, stripY(s, down) - stripY(s, up));
        // the title sits above the row of counts, so the counts never cover it
        stripFrame(p, ctx, s, '', size, dim, [60, 90, 120, 150, 180], '°');
        p.noStroke(); p.fill(...ctx.fg); p.textSize(size); p.textAlign(p.LEFT, p.BOTTOM);
        p.text('elbow angle, as the camera reports it', s.x0, s.y0 - size * 1.4);
        p.stroke(...ink); p.strokeWeight(1.5);
        p.line(s.x0, stripY(s, up), s.x0 + s.w, stripY(s, up));
        p.line(s.x0, stripY(s, down), s.x0 + s.w, stripY(s, down));
        p.stroke(...warn); p.strokeWeight(1.5);
        dashed(p, s.x0, stripY(s, line), s.x0 + s.w, stripY(s, line), 8);
        p.noStroke(); p.textSize(size * 0.85); p.textAlign(p.LEFT, p.CENTER);
        p.fill(...ink);
        p.text(`up ${up}°`, s.x0 + 4, stripY(s, up) - size * 0.7);
        p.text(`down ${down}°`, s.x0 + 4, stripY(s, down) + size * 0.7);
        p.fill(...warn);
        p.text(`naive ${line}°`, s.x0 + s.w * 0.55, stripY(s, line) - size * 0.7);
        // the samples, lost ones hollow, and the angle the counters read
        for (let k = first; k < shown; k++) {
          const x = stripX(s, k); const y = stripY(s, run.rec.raw[k]);
          if (run.rec.lost[k]) { p.noFill(); p.stroke(...dim); p.strokeWeight(1); p.circle(x, y, 4); }
          else { p.noStroke(); p.fill(...dot); p.circle(x, y, 3.5); }
        }
        p.stroke(...ctx.fg); p.strokeWeight(1);
        for (let k = first + 1; k < shown; k++) if (k % 6 < 3) p.line(stripX(s, k - 1), stripY(s, run.rec.clean[k - 1]), stripX(s, k), stripY(s, run.rec.clean[k]));
        p.stroke(...ink); p.strokeWeight(2.5);
        for (let k = first + 1; k < shown; k++) p.line(stripX(s, k - 1), stripY(s, run.smooth[k - 1]), stripX(s, k), stripY(s, run.smooth[k]));
        // the counts: the trigger's numbered above the strip, the naive counter's below it
        p.textAlign(p.CENTER, p.CENTER); p.textSize(size * 0.8);
        run.trig.reps.forEach((k, i) => {
          if (k < first || k >= shown) return;
          const x = stripX(s, k);
          p.noStroke(); p.fill(...ink); p.circle(x, s.y0 - size * 0.6, size * 1.3);
          p.fill(...ctx.bg); p.text(String(i + 1), x, s.y0 - size * 0.6);
        });
        run.naive.forEach((k) => {
          if (k < first || k >= shown) return;
          const x = stripX(s, k); const y = s.y0 + s.h + size * 0.9;
          p.noStroke(); p.fill(...warn); p.triangle(x, y - size * 0.5, x - size * 0.45, y + size * 0.4, x + size * 0.45, y + size * 0.4);
        });
        // the trigger's state machine, the current state filled
        const state = shown > 0 ? run.trig.states[shown - 1] : 'unknown';
        const r = size * 2.1;
        const cx = wide ? W * 0.74 + (W * 0.26) / 2 : W / 2; const cy = wide ? H * 0.36 : pad + size * 2.8;
        const nodes: [string, number, number][] = wide
          ? [['up', cx, cy - r * 1.6], ['down', cx, cy + r * 1.6]] : [['up', cx - r * 2.2, cy], ['down', cx + r * 2.2, cy]];
        p.stroke(...dim); p.strokeWeight(1.5); p.noFill();
        p.line(nodes[0][1], nodes[0][2], nodes[1][1], nodes[1][2]);
        for (const [name, x, y] of nodes) {
          const on = name === state;
          p.stroke(...ink); p.strokeWeight(2);
          p.fill(...(on ? ink : ctx.bg));
          p.circle(x, y, 2 * r);
          p.noStroke(); p.fill(...(on ? ctx.bg : ctx.fg)); p.textSize(size); p.textAlign(p.CENTER, p.CENTER);
          p.text(name.toUpperCase(), x, y);
        }
        p.noStroke(); p.fill(...dim); p.textSize(size * 0.8);
        if (wide) {
          p.textAlign(p.LEFT, p.CENTER);
          p.text(`≤ ${down}°`, cx + size * 0.5, cy - size * 0.7);
          p.text(`≥ ${up}°: count`, cx + size * 0.5, cy + size * 0.7);
          p.textAlign(p.CENTER, p.TOP);
          p.text(state === 'unknown' ? 'waiting for the arms to lock out' : 'Schmitt trigger', cx, cy + r * 2.9);
        } else {
          p.textAlign(p.CENTER, p.TOP);
          p.text(`≤ ${down}° down · ≥ ${up}° up, count`, cx, cy + r + size * 0.3);
        }

        legend(p, ctx, pad, H - legendH + size * 1.1, W - pad, size, [
          { label: 'samples', mark: (x, y, z) => { p.noStroke(); p.fill(...dot); for (const d of [0.3, 0.9, 1.5]) p.circle(x + z * d, y, 3.5); } },
          { label: 'angle counted', mark: (x, y, z) => { p.stroke(...ink); p.strokeWeight(2.5); p.line(x, y, x + z * 1.8, y); } },
          { label: 'true angle', mark: (x, y, z) => { p.stroke(...ctx.fg); p.strokeWeight(1); p.line(x, y, x + z * 0.6, y); p.line(x + z * 1.1, y, x + z * 1.8, y); } },
          { label: 'trigger count', mark: (x, y, z) => { p.noStroke(); p.fill(...ink); p.circle(x + z * 0.9, y, z * 1.1); } },
          { label: 'naive count', mark: (x, y, z) => { p.noStroke(); p.fill(...warn); p.triangle(x + z * 0.9, y - z * 0.5, x + z * 0.45, y + z * 0.4, x + z * 1.35, y + z * 0.4); } },
          { label: 'hysteresis band', mark: (x, y, z) => { p.noStroke(); p.fill(...band); p.rect(x, y - z * 0.5, z * 1.8, z); } },
        ]);
        ctx.stats(stats());
        ctx.chart(chart);
      },
    };
  },
};

export default repCounting;
