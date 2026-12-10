// Reaction time measured by a camera: a cue among N choices, a punch, and a detector that decides
// when the punch began. Each trial is drawn as the wrist speed the camera reports with the cue,
// the punch's true start and the detector's firing on it; every trial done lands on Hick's plot,
// where the line fitted to the measured reactions is set beside the line the session was drawn
// from. The chart sweeps the detector's on line.
import { mix, paletteParam, ramp, type RGB } from '../../../src/core/palette';
import { num, type Chart, type Params, type PlateCode, type Stat } from '../../../src/core/plate';
import { Pacer, paceParam } from '../../../src/core/pace';
import { dashed, legend, typeSize } from '../../../src/plates/_shared/motion/draw';
import { fixed } from '../../../src/plates/_shared/motion/stats';
import {
  bits, judge, LEVELS, peakSpeed, session, summarise, TRIALS,
  type SessionOptions, type Trial, type TrialResult,
} from './session';

const KEYS = ['a', 'b', 'spread', 'punch_ms', 'fps', 'noise', 'on', 'off'];
/** The on lines the chart sweeps (m/s). */
export const ON_SWEEP = Array.from({ length: 13 }, (_, i) => 0.5 + 0.25 * i);

function optionsOf(params: Params): SessionOptions {
  return {
    a: num(params, 'a'), b: num(params, 'b'), spread: num(params, 'spread'),
    punchMs: num(params, 'punch_ms'), fps: Number(params.fps), noise: num(params, 'noise'),
  };
}

/** The detector's latency and the intercept's error as its on line moves, the rest as set. */
export function onSweep(seed: number, o: SessionOptions, off: number): Chart {
  const trials = session(seed, o);
  const lag: [number, number][] = []; const back: [number, number][] = []; const icpt: [number, number][] = [];
  for (const on of ON_SWEEP) {
    const res = trials.map((t) => judge(t, on, Math.min(off, on)));
    const s = summarise(trials, res);
    if (!Number.isFinite(s.lag)) continue;
    lag.push([on, +s.lag.toFixed(1)]);
    back.push([on, +s.lagBack.toFixed(1)]);
    icpt.push([on, +(s.fit[0] - o.a).toFixed(1)]);
  }
  return {
    title: 'How late the detector reads the punch’s start, against its on line',
    x: { label: 'on line (m/s)' }, y: { label: 'ms after the true start' },
    series: [
      { name: 'firing (on line crossed)', points: lag },
      { name: 'back-dated to the off line', points: back },
      { name: 'Hick intercept fitted − true', points: icpt },
    ],
  };
}

export const reactionTime: PlateCode = {
  id: 'reaction-time',
  mode: '2d',
  aspect: 16 / 10,
  aspectAt: (width) => (width < 640 ? 4 / 5 : 16 / 10),
  thumbnailFrames: 60,
  params: [
    { kind: 'range', key: 'a', label: 'Hick intercept, a (ms)', min: 100, max: 400, step: 5, value: 200,
      hint: 'Where the line meets zero bits. A single cue is one bit, so the simple reaction is a + b.' },
    { kind: 'range', key: 'b', label: 'Hick slope (ms a bit)', min: 0, max: 250, step: 5, value: 150,
      hint: 'How much longer each doubling of the choices, counted as log2(N + 1), makes the reaction.' },
    { kind: 'range', key: 'spread', label: 'Spread from trial to trial (ms)', min: 0, max: 100, step: 5, value: 40 },
    { kind: 'range', key: 'punch_ms', label: 'Punch extension time (ms)', min: 150, max: 450, step: 10, value: 250,
      hint: 'The wrist travels 0.5 m in this time on a minimum-jerk profile; a slower punch peaks lower.' },
    { kind: 'select', key: 'fps', label: 'Camera frame rate', value: '30',
      options: [{ value: '30', label: '30 frames a second' }, { value: '60', label: '60 frames a second' },
        { value: '120', label: '120 frames a second' }, { value: '240', label: '240 frames a second' }] },
    { kind: 'range', key: 'noise', label: 'Noise on the wrist speed (m/s)', min: 0, max: 1.5, step: 0.05, value: 0.3 },
    { kind: 'range', key: 'on', label: 'Detector on line (m/s)', min: 0.5, max: 3.5, step: 0.05, value: 2.5,
      hint: 'The detector fires when the speed reaches this line. Or drag it on the strip.' },
    { kind: 'range', key: 'off', label: 'Detector off line (m/s)', min: 0.1, max: 2, step: 0.05, value: 0.8,
      hint: 'The detector re-arms below this line, and back-dates a firing to the last frame under it.' },
    paceParam(),
    paletteParam('phosphor'),
  ],
  pace: { kind: 'replay', unit: 'trials' },
  create(p, ctx) {
    const params = ctx.params;
    const pacer = new Pacer('replay', 'trials', 12);
    let trials: Trial[] = []; let results: TrialResult[] = []; let chart: Chart;
    let sig = ''; let shown = 0; let since = 0;
    let tLo = -0.5; let tHi = 2; let vHi = 4; let rtHi = 1000;
    let strip: { x: number; y: number; w: number; h: number } | null = null;
    let grabbed: 'on' | 'off' | null = null;

    function build() {
      sig = KEYS.map((k) => String(params[k])).join('|');
      const o = optionsOf(params);
      const on = num(params, 'on'); const off = Math.min(num(params, 'off'), on);
      trials = session(ctx.seed, o);
      results = trials.map((t) => judge(t, on, off));
      chart = onSweep(ctx.seed, o, off);
      tLo = -0.5; tHi = Math.max(...trials.map((t) => t.end_s - t.cue_s));
      vHi = Math.max(peakSpeed(o.punchMs / 1000), on, 3 * o.noise) * 1.15;
      rtHi = 100 * Math.ceil(Math.max(o.a + o.b * bits(8) + 2.5 * o.spread,
        ...results.map((r) => (Number.isFinite(r.rt) ? r.rt : 0))) / 100);
      shown = 0; since = 0;
      pacer.start(TRIALS);
    }
    build();

    const stats = (): Stat[] => {
      const s = summarise(trials, results, shown);
      const a = num(params, 'a'); const b = num(params, 'b');
      return [
        { label: 'Hick slope fitted', value: fixed(s.fit[1], 1, `ms a bit (true ${b})`) },
        { label: 'Hick intercept fitted, firing', value: fixed(s.fit[0], 0, `ms (true ${a})`) },
        { label: 'Hick intercept fitted, back-dated', value: fixed(s.fitBack[0], 0, `ms (true ${a})`) },
        { label: 'Detector latency, firing', value: Number.isFinite(s.lag) ? `${s.lag.toFixed(1)} ms ± ${fixed(s.lagSd, 1, 'ms')}` : '—' },
        { label: 'Detector latency, back-dated', value: Number.isFinite(s.lagBack) ? `${s.lagBack.toFixed(1)} ms ± ${fixed(s.lagBackSd, 1, 'ms')}` : '—' },
        { label: 'False firings', value: String(s.early) },
        { label: 'Punches missed', value: String(s.missed) },
        { label: 'Peak wrist speed', value: fixed(peakSpeed(num(params, 'punch_ms') / 1000), 2, 'm/s') },
        { label: 'Trials', value: `${shown} of ${TRIALS}` },
        pacer.row(params),
      ];
    };

    const vOfY = (y: number) => (strip ? ((strip.y + strip.h - y) / strip.h) * vHi : 0);
    const yOfV = (v: number) => (strip ? strip.y + strip.h - (strip.h * Math.min(vHi, Math.max(0, v))) / vHi : 0);
    const move = (y: number) => {
      if (!grabbed) return;
      const def = reactionTime.params.find((d) => d.key === grabbed)!;
      if (def.kind !== 'range') return;
      let v = Math.round(vOfY(y) / def.step) * def.step;
      v = Math.min(def.max, Math.max(def.min, v));
      if (grabbed === 'on') v = Math.max(v, num(params, 'off'));
      else v = Math.min(v, num(params, 'on'));
      params[grabbed] = +v.toFixed(2);
    };

    return {
      pace: () => pacer.report(shown >= TRIALS, params),
      setup() {},
      pressed(x, y) {
        grabbed = null;
        if (!strip || x < strip.x || x > strip.x + strip.w || y < strip.y - 10 || y > strip.y + strip.h + 10) return;
        const dOn = Math.abs(yOfV(num(params, 'on')) - y); const dOff = Math.abs(yOfV(num(params, 'off')) - y);
        const near = Math.min(dOn, dOff);
        if (near <= Math.max(22, strip.h * 0.08)) grabbed = dOn <= dOff ? 'on' : 'off';
        move(y);
      },
      dragged(_x, y) { move(y); },
      draw() {
        if (KEYS.map((k) => String(params[k])).join('|') !== sig) build();
        if (shown < TRIALS) {
          const step = ctx.thumbnail ? 2 : pacer.take(params);
          if (step > 0) { shown = Math.min(TRIALS, shown + step); since = 0; } else since++;
        }
        const pal = ctx.palette();
        const W = ctx.width; const H = ctx.height;
        const size = typeSize(W);
        const dim: RGB = mix(ctx.bg, ctx.fg, 0.45);
        const ink: RGB = ctx.theme === 'dark' ? ramp(pal, 0.9) : ramp(pal, 0.1);
        const soft: RGB = ramp(pal, 0.55);
        const warm: RGB = ctx.theme === 'dark' ? [255, 170, 110] : [190, 70, 20];
        p.background(...ctx.bg);
        const wide = W >= 640; const pad = size * 1.2;
        const legendH = wide ? size * 4.2 : size * 6.2;
        const avail = H - legendH;
        const lampH = size * 3.2;
        const left = wide ? W * 0.58 : W;
        const sx = pad + size * 2.2;
        const s = wide
          ? { x: sx, y: pad + lampH + size * 1.4, w: left - sx - pad, h: avail - lampH - pad * 2 - size * 3.4 }
          : { x: sx, y: pad + lampH + size * 1.4, w: W - sx - pad, h: avail * 0.46 - lampH - size * 3.4 };
        strip = s;
        const g = wide
          ? { x: left + pad + size * 2.4, y: pad + size * 1.4, w: W - left - pad * 2 - size * 2.4, h: avail - pad * 2 - size * 3.4 }
          : { x: sx + size * 0.4, y: avail * 0.46 + size * 2.2, w: W - sx - pad - size * 0.4, h: avail * 0.54 - size * 5 };

        // the trial on show: the one being drawn, or the last when the session is over
        const cur = Math.min(shown, TRIALS - 1);
        const t = trials[cur]; const r = results[cur];
        const perFrame = pacer.report(false, params).perFrame;
        const reveal = shown >= TRIALS || ctx.thumbnail ? 1 : Math.min(1, (since + 1) * perFrame * 1.15);
        const tAt = (x: number) => s.x + (s.w * (x - t.cue_s - tLo)) / (tHi - tLo);
        const cutoff = t.cue_s + tLo + reveal * (tHi - tLo);

        // the lamps: the choices in play, the cued one lit once the cue has come
        p.noStroke(); p.fill(...ctx.fg); p.textSize(size); p.textAlign(p.LEFT, p.CENTER);
        const head = `trial ${cur + 1}: ${t.n} choice${t.n > 1 ? 's' : ''}, ${bits(t.n).toFixed(2)} bits`;
        p.text(head, pad, pad + lampH / 2);
        // eight lamps in the room the heading leaves, so the last one never leaves the canvas
        const room = left - 2 * pad - size - (Number(p.textWidth(head)) || head.length * size * 0.55);
        const lampR = Math.min(size * 1.1, room / (8 * 2.4));
        const lx0 = left - pad - 8 * lampR * 2.4;
        for (let i = 0; i < 8; i++) {
          const x = lx0 + lampR + i * lampR * 2.4; const y = pad + lampH / 2;
          const lit = i === t.cue && cutoff >= t.cue_s;
          p.strokeWeight(1.5);
          if (i < t.n) { p.stroke(...ink); if (lit) p.fill(...warm); else p.noFill(); } else { p.stroke(...dim); p.noFill(); }
          p.circle(x, y, lampR * 2 * (i < t.n ? 1 : 0.6));
        }

        // the strip: the speed the camera reports for this trial, the detector's lines and marks
        const on = num(params, 'on'); const off = Math.min(num(params, 'off'), on);
        p.stroke(...dim); p.strokeWeight(1);
        p.line(s.x, s.y + s.h, s.x + s.w, s.y + s.h);
        p.noStroke(); p.fill(...ctx.fg); p.textSize(size); p.textAlign(p.LEFT, p.BOTTOM);
        p.text('wrist speed the camera reports (m/s)', s.x, s.y - size * 0.3);
        p.fill(...dim); p.textSize(size * 0.85); p.textAlign(p.RIGHT, p.CENTER);
        for (let v = 0; v <= vHi; v += 1) p.text(String(v), s.x - size * 0.4, yOfV(v));
        p.textAlign(p.CENTER, p.TOP);
        for (let x = 0; x <= tHi; x += 0.5) p.text(`${x.toFixed(1)} s`, tAt(t.cue_s + x), s.y + s.h + size * 0.3);
        p.stroke(...ink); p.strokeWeight(1.5);
        p.line(s.x, yOfV(on), s.x + s.w, yOfV(on));
        p.stroke(...dim); p.strokeWeight(1.5);
        dashed(p, s.x, yOfV(off), s.x + s.w, yOfV(off), 7);
        p.noStroke(); p.textSize(size * 0.85); p.textAlign(p.RIGHT, p.BOTTOM);
        p.fill(...ink); p.text(`on ${on.toFixed(2)}`, s.x + s.w, yOfV(on) - 2);
        p.fill(...dim); p.text(`off ${off.toFixed(2)}`, s.x + s.w, yOfV(off) - 2);
        // the cue, and the punch's true start once the reveal has reached it
        p.stroke(...ctx.fg); p.strokeWeight(1.5);
        p.line(tAt(t.cue_s), s.y, tAt(t.cue_s), s.y + s.h);
        p.noStroke(); p.fill(...ctx.fg); p.textAlign(p.LEFT, p.TOP); p.text('cue', tAt(t.cue_s) + 3, s.y);
        if (cutoff >= t.onset_s) {
          p.stroke(...warm); p.strokeWeight(1.5);
          dashed(p, tAt(t.onset_s), s.y, tAt(t.onset_s), s.y + s.h, 5);
        }
        // the samples up to the reveal
        for (let k = 0; k < t.times.length; k++) {
          if (t.times[k] > cutoff) break;
          if (t.times[k] - t.cue_s < tLo) continue;
          const x = tAt(t.times[k]); const y = yOfV(t.speed[k]);
          if (k > 0 && t.times[k - 1] - t.cue_s >= tLo) {
            p.stroke(...mix(ctx.bg, soft, 0.6)); p.strokeWeight(1);
            p.line(tAt(t.times[k - 1]), yOfV(t.speed[k - 1]), x, y);
          }
          p.noStroke(); p.fill(...soft); p.circle(x, y, t.times.length > 200 ? 2.5 : 4);
        }
        // the firing and its back-dated frame, with the latency between the true start and each
        if (r.at >= 0 && t.times[r.at] <= cutoff) {
          const fx = tAt(t.times[r.at]); const bx = tAt(t.times[r.back]);
          p.noStroke(); p.fill(...ink); p.circle(fx, yOfV(t.speed[r.at]), size * 0.9);
          p.noFill(); p.stroke(...ink); p.strokeWeight(2); p.circle(bx, yOfV(t.speed[r.back]), size * 0.9);
          const ox = tAt(t.onset_s);
          const by = s.y + size * 1.6;
          p.stroke(...ink); p.strokeWeight(1.5);
          p.line(ox, by, fx, by); p.line(fx, by - 4, fx, by + 4); p.line(ox, by - 4, ox, by + 4);
          p.noStroke(); p.fill(...ink); p.textAlign(p.LEFT, p.CENTER); p.textSize(size * 0.85);
          p.text(`firing ${r.lag >= 0 ? '+' : ''}${r.lag.toFixed(0)} ms, back-dated ${r.lagBack >= 0 ? '+' : ''}${r.lagBack.toFixed(0)} ms`,
            Math.min(fx + size * 0.5, s.x + s.w - size * 14), by + size * 1.1);
        } else if (r.missed && reveal >= 1) {
          p.noStroke(); p.fill(...warm); p.textAlign(p.CENTER, p.CENTER);
          p.text('missed: the speed never reached the on line', s.x + s.w / 2, s.y + size * 1.6);
        }

        // Hick's plot: every trial done, its reaction by firing (filled) and back-dated (ring)
        const bx0 = 0.7; const bx1 = 3.4;
        const gx = (v: number) => g.x + (g.w * (v - bx0)) / (bx1 - bx0);
        const gy = (v: number) => g.y + g.h - (g.h * Math.min(rtHi, Math.max(0, v))) / rtHi;
        p.stroke(...dim); p.strokeWeight(1);
        p.line(g.x, g.y + g.h, g.x + g.w, g.y + g.h); p.line(g.x, g.y, g.x, g.y + g.h);
        p.noStroke(); p.fill(...ctx.fg); p.textSize(size); p.textAlign(p.LEFT, p.BOTTOM);
        p.text('reaction (ms) against log2(N + 1)', g.x, g.y - size * 0.3);
        p.fill(...dim); p.textSize(size * 0.85); p.textAlign(p.CENTER, p.TOP);
        for (const n of LEVELS) p.text(`N ${n}`, gx(bits(n)), g.y + g.h + size * 0.3);
        p.textAlign(p.RIGHT, p.CENTER);
        for (let v = 0; v <= rtHi; v += rtHi > 1000 ? 400 : 200) p.text(String(v), g.x - size * 0.3, gy(v));
        const a = num(params, 'a'); const b = num(params, 'b');
        p.stroke(...warm); p.strokeWeight(2);
        dashed(p, gx(bx0), gy(a + b * bx0), gx(bx1), gy(a + b * bx1), 8);
        for (let i = 0; i < shown; i++) {
          const q = results[i]; if (q.missed) continue;
          const x = gx(bits(trials[i].n)) + ((i * 7) % 11 - 5) * size * 0.12;
          p.noFill(); p.stroke(...dim); p.strokeWeight(1); p.circle(x, gy(q.rtBack), size * 0.6);
          p.noStroke(); p.fill(...soft); p.circle(x, gy(q.rt), size * 0.6);
        }
        const sum = summarise(trials, results, shown);
        if (Number.isFinite(sum.fit[1])) {
          p.stroke(...ink); p.strokeWeight(2.5);
          p.line(gx(bx0), gy(sum.fit[0] + sum.fit[1] * bx0), gx(bx1), gy(sum.fit[0] + sum.fit[1] * bx1));
          p.stroke(...dim); p.strokeWeight(1.5);
          dashed(p, gx(bx0), gy(sum.fitBack[0] + sum.fitBack[1] * bx0), gx(bx1), gy(sum.fitBack[0] + sum.fitBack[1] * bx1), 7);
        }

        legend(p, ctx, pad, H - legendH + size * 1.1, W - pad, size, [
          { label: 'camera samples', mark: (x, y, z) => { p.noStroke(); p.fill(...soft); for (const d of [0.3, 0.9, 1.5]) p.circle(x + z * d, y, 4); } },
          { label: 'firing', mark: (x, y, z) => { p.noStroke(); p.fill(...ink); p.circle(x + z * 0.9, y, z * 0.9); } },
          { label: 'back-dated', mark: (x, y, z) => { p.noFill(); p.stroke(...ink); p.strokeWeight(2); p.circle(x + z * 0.9, y, z * 0.9); } },
          { label: 'true start, true Hick line', mark: (x, y, z) => { p.stroke(...warm); p.strokeWeight(2); dashed(p, x, y, x + z * 1.8, y, z * 0.45); } },
          { label: 'line fitted to firings', mark: (x, y, z) => { p.stroke(...ink); p.strokeWeight(2.5); p.line(x, y, x + z * 1.8, y); } },
          { label: 'off line, back-dated fit', mark: (x, y, z) => { p.stroke(...dim); p.strokeWeight(1.5); dashed(p, x, y, x + z * 1.8, y, z * 0.4); } },
        ]);
        ctx.stats(stats());
        ctx.chart(chart);
      },
    };
  },
};

export default reactionTime;
