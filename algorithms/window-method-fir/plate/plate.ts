// A low-pass FIR designed by the window method: the ideal filter's sinc, cut off and shaped by a
// Kaiser window, by the Rust kernel of the capability algoglyph.dsp.fir-design (through ./engine,
// in the capability worker). The reader drags the pass edge, the stop edge and the attenuation,
// on the sliders or on the response itself; the kernel redesigns the filter and measures it, and
// the plate draws the measured response inside the specification it was asked for, and the taps.
import { mix, paletteParam, ramp, type RGB } from '../../../src/core/palette';
import { num, type Params, type PlateCode, type Stat } from '../../../src/core/plate';
import { TOOL, WorkerCall, type Design, type DesignRequest } from './engine';

/** The readouts, by label. */
export const R = {
  spec: 'Specification',
  taps: 'Taps',
  beta: 'Kaiser beta',
  cutoff: 'Cutoff, midway between the edges',
  delay: 'Delay',
  ripple: 'Passband ripple',
  stopband: 'Worst stopband',
  verdict: 'Meets the attenuation',
  designer: 'Designer',
} as const;

/** The sample rate the plate designs for, in Hz: audio at 48 kHz. */
export const RATE_HZ = 48_000;
/** Frequencies the kernel measures the response at, from 0 to half the rate. */
export const POINTS = 241;
/** The response plot's floor, in dB: 30 dB below the deepest attenuation the control offers. */
const FLOOR_DB = -150;

/** The request the controls make (edges in kHz on the controls, Hz in the request). */
export function request(params: Params): DesignRequest {
  return {
    contract_version: 1, rate_hz: RATE_HZ, pass_hz: num(params, 'pass_khz') * 1000,
    stop_hz: num(params, 'stop_khz') * 1000, atten_db: num(params, 'atten_db'), points: POINTS,
  };
}

/** The readouts of one design. */
export function readouts(q: DesignRequest, d: Design): Stat[] {
  return [
    { label: R.taps, value: String(d.taps) },
    { label: R.beta, value: d.beta.toFixed(4) },
    { label: R.cutoff, value: `${d.cutoff_hz.toFixed(0)} Hz` },
    { label: R.delay, value: `${d.delay_samples} samples, ${((1000 * d.delay_samples) / q.rate_hz).toFixed(3)} ms` },
    { label: R.ripple, value: `${d.passband_ripple_db.toFixed(4)} dB` },
    { label: R.stopband, value: `${d.worst_stopband_db.toFixed(2)} dB` },
    { label: R.verdict, value: d.worst_stopband_db <= -q.atten_db ? 'yes' : `no, ${(d.worst_stopband_db + q.atten_db).toFixed(2)} dB short` },
  ];
}

type Grab = 'pass_khz' | 'stop_khz' | 'atten_db' | null;

export const windowMethodFir: PlateCode = {
  id: 'window-method-fir',
  mode: '2d',
  aspect: 16 / 10,
  aspectAt: (width) => (width < 640 ? 4 / 5 : 16 / 10),
  thumbnailFrames: 2,
  params: [
    { kind: 'range', key: 'pass_khz', label: 'Pass edge (kHz)', min: 0.5, max: 23.5, step: 0.5, value: 4,
      hint: 'Where the passband ends; drag its line on the response.' },
    { kind: 'range', key: 'stop_khz', label: 'Stop edge (kHz)', min: 1, max: 24, step: 0.5, value: 6,
      hint: 'Where the stopband starts, above the pass edge; a narrower transition needs more taps.' },
    { kind: 'range', key: 'atten_db', label: 'Stopband attenuation (dB)', min: 20, max: 120, step: 1, value: 60,
      hint: 'Drag the dashed floor; more attenuation, a larger beta and more taps.' },
    paletteParam('ember'),
  ],
  pace: { kind: 'still', why: 'one design per setting: the kernel designs and measures the filter in the worker and the plate draws its response and taps; nothing in it moves' },
  create(p, ctx) {
    const params = ctx.params;
    const call = new WorkerCall<DesignRequest, Design>(TOOL);
    let plot = { x0: 0, x1: 1, y0: 0, y1: 1, floor: FLOOR_DB };
    let grab: Grab = null;

    const fx = (hz: number) => plot.x0 + ((plot.x1 - plot.x0) * hz) / (RATE_HZ / 2);
    const fy = (dbv: number) => plot.y0 + ((plot.y1 - plot.y0) * (5 - Math.max(plot.floor, Math.min(5, dbv)))) / (5 - plot.floor);
    const range = (key: string) => windowMethodFir.params.find((d) => d.key === key)!;
    const set = (key: 'pass_khz' | 'stop_khz' | 'atten_db', v: number) => {
      const d = range(key);
      if (d.kind !== 'range') return;
      params[key] = Math.min(d.max, Math.max(d.min, Math.round(v / d.step) * d.step));
    };
    const move = (x: number, y: number) => {
      if (!grab) return;
      if (grab === 'atten_db') { set('atten_db', ((y - plot.y0) / (plot.y1 - plot.y0)) * (5 - plot.floor) - 5); return; }
      set(grab, (((x - plot.x0) / (plot.x1 - plot.x0)) * RATE_HZ) / 2 / 1000);
    };

    const stats = (q: DesignRequest): Stat[] => {
      const rows: Stat[] = [{ label: R.spec, value: `pass to ${q.pass_hz} Hz, stop from ${q.stop_hz} Hz at ${q.atten_db} dB, at ${q.rate_hz} samples a second` }];
      if (call.failed && !call.answer) return [...rows, { label: R.designer, value: `no answer: ${call.failed}` }];
      if (!call.answer) return [...rows, { label: R.designer, value: 'designing in the capability worker' }];
      if (!call.answer.ok) return [...rows, { label: R.designer, value: `refused, ${call.answer.error.reason}: ${call.answer.error.message}` }];
      const now = call.answered === JSON.stringify(q);
      return [
        ...rows,
        { label: R.designer, value: now ? `${TOOL}: measured at ${q.points} frequencies` : 'designing the new setting; the readouts are of the last design' },
        ...readouts(JSON.parse(call.answered!) as DesignRequest, call.answer.result),
      ];
    };

    return {
      setup() {},
      pressed(x, y) {
        if (x < plot.x0 - 12 || x > plot.x1 + 12 || y < plot.y0 - 12 || y > plot.y1 + 12) { grab = null; return; }
        const q = request(params);
        const near: [Grab, number][] = [
          ['pass_khz', Math.abs(x - fx(q.pass_hz))], ['stop_khz', Math.abs(x - fx(q.stop_hz))], ['atten_db', Math.abs(y - fy(-q.atten_db))],
        ];
        near.sort((a, b) => a[1] - b[1]);
        grab = near[0][1] <= 24 ? near[0][0] : null;
        move(x, y);
      },
      dragged(x, y) { move(x, y); },
      draw() {
        const q = request(params);
        // the gallery's thumbnail draws the specification only: no worker for a card
        if (!ctx.thumbnail) call.ask(q);
        const pal = ctx.palette();
        const W = ctx.width; const H = ctx.height;
        const size = Math.max(10, Math.min(14, W / 55));
        const dim: RGB = mix(ctx.bg, ctx.fg, 0.45);
        const faint: RGB = mix(ctx.bg, ctx.fg, 0.1);
        const ink: RGB = ctx.theme === 'dark' ? ramp(pal, 0.8) : ramp(pal, 0.25);
        const design = call.answer?.ok ? call.answer.result : null;
        const stale = !!design && call.answered !== JSON.stringify(q);
        p.background(...ctx.bg);
        plot = { x0: size * 3.6, x1: W - size * 1.5, y0: size * 2.4, y1: H * 0.58, floor: FLOOR_DB };

        // the specification: the stopband's forbidden region, above the floor from the stop edge
        p.noStroke(); p.fill(...ctx.fg); p.textSize(size); p.textAlign(p.LEFT, p.BOTTOM);
        p.text('Magnitude response (dB) inside the specification', plot.x0, plot.y0 - size * 0.5);
        p.fill(...faint);
        p.rect(fx(q.stop_hz), plot.y0, fx(RATE_HZ / 2) - fx(q.stop_hz), fy(-q.atten_db) - plot.y0);
        p.stroke(...dim); p.strokeWeight(1);
        p.line(plot.x0, plot.y1, plot.x1, plot.y1); p.line(plot.x0, plot.y0, plot.x0, plot.y1);
        p.noStroke(); p.fill(...dim); p.textSize(size * 0.85);
        p.textAlign(p.RIGHT, p.CENTER);
        for (let v = 0; v >= plot.floor; v -= 20) p.text(String(v), plot.x0 - size * 0.3, fy(v));
        p.textAlign(p.CENTER, p.TOP);
        for (let k = 0; k <= 24; k += 4) p.text(`${k}`, fx(k * 1000), plot.y1 + size * 0.3);
        p.textAlign(p.RIGHT, p.TOP); p.text('kHz', plot.x1, plot.y1 + size * 1.4);

        // the three handles: two edges and the floor, each drawn dashed and draggable
        const dashedV = (x: number) => { for (let y = plot.y0; y < plot.y1; y += 10) p.line(x, y, x, Math.min(plot.y1, y + 5)); };
        p.stroke(...ctx.fg); p.strokeWeight(grab === 'pass_khz' ? 2.5 : 1.2); dashedV(fx(q.pass_hz));
        p.strokeWeight(grab === 'stop_khz' ? 2.5 : 1.2); dashedV(fx(q.stop_hz));
        p.strokeWeight(grab === 'atten_db' ? 2.5 : 1.2);
        for (let x = fx(q.stop_hz); x < plot.x1; x += 10) p.line(x, fy(-q.atten_db), Math.min(plot.x1, x + 5), fy(-q.atten_db));

        // the measured response
        if (design) {
          p.noFill(); p.stroke(...(stale ? dim : ink)); p.strokeWeight(2.5);
          p.beginShape();
          for (const pt of design.response) p.vertex(fx(pt.f_hz), fy(pt.db));
          p.endShape();
        }

        // the taps: the windowed sinc, centred on its delay
        const t0 = plot.y1 + size * 3.2; const t1 = H - size * 1.2;
        p.noStroke(); p.fill(...ctx.fg); p.textSize(size); p.textAlign(p.LEFT, p.BOTTOM);
        p.text(design ? `The ${design.taps} taps (the impulse response), symmetric about tap ${design.delay_samples}` : 'The taps', plot.x0, t0);
        const mid = (t0 + t1) / 2 + size * 0.3;
        p.stroke(...dim); p.strokeWeight(1); p.line(plot.x0, mid, plot.x1, mid);
        if (design) {
          const big = Math.max(...design.coefficients.map(Math.abs));
          const n = design.coefficients.length;
          const tx = (i: number) => plot.x0 + ((plot.x1 - plot.x0) * (i + 0.5)) / n;
          const half = (t1 - t0) / 2 - size * 0.3;
          p.stroke(...(stale ? dim : ink)); p.strokeWeight(Math.max(1, Math.min(3, (plot.x1 - plot.x0) / n / 2)));
          design.coefficients.forEach((c, i) => p.line(tx(i), mid, tx(i), mid - (half * c) / big));
        } else {
          p.noStroke(); p.fill(...dim); p.textAlign(p.LEFT, p.TOP);
          p.text(call.failed ? `no answer from the worker: ${call.failed}` : call.answer && !call.answer.ok ? `refused: ${call.answer.error.message}` : ctx.thumbnail ? 'open the plate to design it' : 'designing…', plot.x0, mid + size * 0.5);
        }
        if (stale) { p.noStroke(); p.fill(...dim); p.textAlign(p.RIGHT, p.BOTTOM); p.text('designing the new setting…', plot.x1, plot.y0 - size * 0.5); }
        ctx.stats(stats(q));
      },
    };
  },
};

export default windowMethodFir;
