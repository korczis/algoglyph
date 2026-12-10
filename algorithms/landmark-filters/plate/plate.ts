// Four ways to clean a tracked wrist, side by side on one seeded run of jabs: the raw samples, an
// exponential moving average, the One Euro filter (the capability's Rust kernel) and a
// constant-velocity Kalman filter. The strips show position and speed; the readouts measure lag,
// jitter and the peak speed each one reports; the chart sweeps each filter's own setting and
// draws the lag it pays for the jitter it keeps.
import { mix, paletteParam, ramp, type RGB } from '../../../src/core/palette';
import { num, str, type Chart, type PlateCode, type Stat } from '../../../src/core/plate';
import { Pacer, paceParam } from '../../../src/core/pace';
import { dashed, legend, stripFrame, stripX, stripY, typeSize, type Strip } from '../../../src/plates/_shared/motion/draw';
import { ema, kalman, measure, oneEuro, RATE, record, type Measures, type Recording } from './filters';

/** Seconds of the run the strips show. */
const VIEW_S = 6;
const KEYS = ['noise', 'alpha', 'min_cutoff', 'beta', 'kalman_q'];
/** The settings the chart sweeps, one filter at a time, the others as they are. */
export const ALPHAS = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1];
export const BETAS = [0, 0.0025, 0.005, 0.01, 0.02, 0.04, 0.08, 0.16];
export const LOG_QS = [2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5, 6, 6.5, 7];

export type FilterId = 'raw' | 'ema' | 'euro' | 'kalman';
export const NAMES: Record<FilterId, string> = { raw: 'Raw samples', ema: 'Moving average (EMA)', euro: 'One Euro filter', kalman: 'Kalman filter' };

export interface Outputs { rec: Recording; out: Record<FilterId, Float64Array | null>; refusal?: string }

/** The recording and every filter's output at the given settings. */
export function outputs(seed: number, noise: number, alpha: number, minCutoff: number, beta: number, logQ: number): Outputs {
  const rec = record(seed, noise);
  const euro = oneEuro(rec, rec.raw, minCutoff, beta);
  return {
    rec, refusal: euro.refusal,
    out: { raw: rec.raw, ema: ema(rec.raw, alpha), euro: euro.y, kalman: kalman(rec.raw, 10 ** logQ, Math.max(noise * noise, 1e-4)) },
  };
}

/** Lag against the share of jitter kept as each filter's own setting is swept. */
export function frontier(o: Outputs, noise: number, minCutoff: number): Chart {
  const raw = measure(o.rec, o.rec.raw).jitter;
  const point = (y: ArrayLike<number> | null): [number, number] | null => {
    if (!y) return null;
    const m = measure(o.rec, y);
    return raw > 0 && Number.isFinite(m.lag) ? [(100 * m.jitter) / raw, m.lag] : null;
  };
  const keep = (pts: ([number, number] | null)[]) => pts.filter((q): q is [number, number] => q !== null);
  return {
    title: 'Lag against jitter kept, each filter’s setting swept',
    x: { label: 'jitter kept at rest (%)' },
    y: { label: 'lag at half extension (ms)' },
    series: [
      { name: 'EMA, alpha 0.1 to 1', points: keep(ALPHAS.map((a) => point(ema(o.rec.raw, a)))) },
      { name: 'One Euro, beta 0 to 0.16', points: keep(BETAS.map((b) => point(oneEuro(o.rec, o.rec.raw, minCutoff, b).y))) },
      { name: 'Kalman, q 10² to 10⁷', points: keep(LOG_QS.map((q) => point(kalman(o.rec.raw, 10 ** q, Math.max(noise * noise, 1e-4))))) },
    ],
  };
}

const row = (m: Measures, raw: number, digits = 1): string => {
  const lag = Number.isFinite(m.lag) ? `${m.lag.toFixed(digits)} ms lag`
    : m.jabs ? `lag undefined, it passes half extension in ${m.crossed} of ${m.jabs} jabs` : '— lag';
  const kept = raw > 0 && Number.isFinite(m.jitter) ? `${((100 * m.jitter) / raw).toFixed(1)} % jitter kept` : '— jitter kept';
  const peak = Number.isFinite(m.peak) ? `${m.peak.toFixed(1)} % of peak speed` : '— of peak speed';
  return `${lag} · ${kept} · ${peak}`;
};

export const landmarkFilters: PlateCode = {
  id: 'landmark-filters',
  mode: '2d',
  aspect: 16 / 10,
  aspectAt: (width) => (width < 640 ? 4 / 5 : 16 / 10),
  thumbnailFrames: 60,
  params: [
    { kind: 'range', key: 'noise', label: 'Landmark noise (cm)', min: 0, max: 5, step: 0.1, value: 1.5,
      hint: 'The standard deviation of the wrist’s tracked position.' },
    { kind: 'range', key: 'alpha', label: 'EMA weight, alpha', min: 0.05, max: 1, step: 0.05, value: 0.5,
      hint: 'Each sample moves the average this fraction of the way; 1 is no smoothing.' },
    { kind: 'range', key: 'min_cutoff', label: 'One Euro cutoff at rest, min_cutoff (Hz)', min: 0.1, max: 10, step: 0.1, value: 1 },
    { kind: 'range', key: 'beta', label: 'One Euro speed coefficient, beta (Hz per cm/s)', min: 0, max: 0.2, step: 0.0025, value: 0.02 },
    { kind: 'range', key: 'kalman_q', label: 'Kalman process noise, log₁₀ q (cm²/s³)', min: 2, max: 7, step: 0.1, value: 4.5,
      hint: 'How hard the filter believes the wrist may accelerate; higher follows faster and smooths less.' },
    { kind: 'select', key: 'focus', label: 'Draw in front', value: 'all', cosmetic: true,
      options: [{ value: 'all', label: 'every filter' }, { value: 'ema', label: 'the moving average' },
        { value: 'euro', label: 'the One Euro filter' }, { value: 'kalman', label: 'the Kalman filter' }] },
    paceParam(),
    paletteParam('ember'),
  ],
  pace: { kind: 'replay', unit: 'frames' },
  create(p, ctx) {
    const params = ctx.params;
    const pacer = new Pacer('replay', 'frames', 12);
    let o: Outputs; let chart: Chart;
    let sig = ''; let shown = 0; let N = 0;

    function build() {
      sig = KEYS.map((k) => String(params[k])).join('|');
      const noise = num(params, 'noise');
      o = outputs(ctx.seed, noise, num(params, 'alpha'), num(params, 'min_cutoff'), num(params, 'beta'), num(params, 'kalman_q'));
      chart = frontier(o, noise, num(params, 'min_cutoff'));
      N = o.rec.t.length;
      shown = 0;
      pacer.start(N);
    }
    build();

    const stats = (): Stat[] => {
      const rawNow = measure(o.rec, o.rec.raw, shown);
      const rows: Stat[] = (['raw', 'ema', 'euro', 'kalman'] as FilterId[]).map((f) => {
        const y = o.out[f];
        if (!y) return { label: NAMES[f], value: `refused, ${o.refusal}` };
        return { label: NAMES[f], value: row(measure(o.rec, y, shown), rawNow.jitter) };
      });
      return [
        ...rows,
        { label: 'Jitter at rest, raw', value: Number.isFinite(rawNow.jitter) ? `${rawNow.jitter.toFixed(2)} cm` : '—' },
        { label: 'Jabs measured', value: `${rawNow.jabs} of ${o.rec.jabs.length}` },
        { label: 'Frames', value: `${shown} of ${N}` },
        pacer.row(params),
      ];
    };

    return {
      pace: () => pacer.report(shown >= N, params),
      setup() {},
      draw() {
        if (KEYS.map((k) => String(params[k])).join('|') !== sig) build();
        if (shown < N) shown = Math.min(N, shown + (ctx.thumbnail ? 20 : pacer.take(params)));
        const pal = ctx.palette();
        const W = ctx.width; const H = ctx.height;
        const size = typeSize(W);
        const dim: RGB = mix(ctx.bg, ctx.fg, 0.45);
        const dot: RGB = mix(ctx.bg, ramp(pal, 0.55), 0.7);
        const focus = str(params, 'focus');
        const style: Record<Exclude<FilterId, 'raw'>, { c: RGB; w: number; dash: boolean }> = {
          ema: { c: ramp(pal, ctx.theme === 'dark' ? 0.45 : 0.3), w: 1.8, dash: false },
          euro: { c: ramp(pal, ctx.theme === 'dark' ? 0.95 : 0.05), w: 3, dash: false },
          kalman: { c: ramp(pal, 0.7), w: 2.2, dash: true },
        };
        p.background(...ctx.bg);
        const pad = size * 1.2; const sx = pad + size * 3;
        const wide = W >= 640;
        const legendH = wide ? size * 2.4 : size * 4.4;
        const gap = size * 2.6;
        const avail = H - legendH - pad - gap * 2;
        const first = Math.max(0, shown - VIEW_S * RATE);
        const span = VIEW_S * RATE;
        const top = Math.max(...o.rec.jabs.map((j) => j.reach));
        const noise = num(params, 'noise');
        const pos: Strip = { x0: sx, y0: gap, w: W - sx - pad, h: avail * 0.55, lo: -3 * noise - 4, hi: top + 3 * noise + 4, first, span };
        const vmax = Math.max(...o.rec.jabs.map((j) => (1.875 * j.reach) / j.out));
        const spd: Strip = { x0: sx, y0: gap * 2 + avail * 0.55, w: W - sx - pad, h: avail * 0.45, lo: -0.7 * vmax, hi: 1.35 * vmax, first, span };
        stripFrame(p, ctx, pos, 'wrist forward (cm)', size, dim, [0, 20, 40, 60].filter((v) => v <= pos.hi));
        stripFrame(p, ctx, spd, 'wrist speed, frame to frame (cm/s)', size, dim, [0, Math.round(vmax / 100) * 100]);
        const curve = (s: Strip, y: ArrayLike<number>, speed: boolean, f: Exclude<FilterId, 'raw'>) => {
          const st = style[f];
          const back = focus !== 'all' && focus !== f;
          p.stroke(...(back ? mix(ctx.bg, st.c, 0.35) : st.c)); p.strokeWeight(back ? 1.2 : st.w);
          for (let k = Math.max(first + 1, 1 + (speed ? 1 : 0)); k < shown; k++) {
            const a = speed ? (y[k - 1] - y[k - 2]) * RATE : y[k - 1];
            const b = speed ? (y[k] - y[k - 1]) * RATE : y[k];
            if (st.dash && k % 4 >= 2) continue;
            p.line(stripX(s, k - 1), stripY(s, a), stripX(s, k), stripY(s, b));
          }
        };
        for (const [s, speed] of [[pos, false], [spd, true]] as [Strip, boolean][]) {
          // the truth, dashed, and the raw samples as dots
          p.stroke(...ctx.fg); p.strokeWeight(1.2);
          for (let k = Math.max(first + 1, 2); k < shown; k++) {
            if (k % 6 >= 3) continue;
            const tr = o.rec.truth;
            const a = speed ? (tr[k - 1] - tr[k - 2]) * RATE : tr[k - 1]; const b = speed ? (tr[k] - tr[k - 1]) * RATE : tr[k];
            p.line(stripX(s, k - 1), stripY(s, a), stripX(s, k), stripY(s, b));
          }
          p.noStroke(); p.fill(...dot);
          for (let k = Math.max(first, 1); k < shown; k++) p.circle(stripX(s, k), stripY(s, speed ? (o.rec.raw[k] - o.rec.raw[k - 1]) * RATE : o.rec.raw[k]), 3.5);
          const order = (['ema', 'kalman', 'euro'] as const).filter((f) => f !== focus);
          if (focus !== 'all') order.push(focus as Exclude<FilterId, 'raw'>);
          for (const f of order) if (o.out[f]) curve(s, o.out[f]!, speed, f);
        }
        if (!o.out.euro) {
          p.noStroke(); p.fill(...ctx.fg); p.textAlign(p.CENTER, p.CENTER); p.textSize(size);
          p.text(`The One Euro kernel refused: ${o.refusal}`, W / 2, pos.y0 + pos.h / 2);
        }
        legend(p, ctx, pad, H - legendH + size * 1.1, W - pad, size, [
          { label: 'truth', mark: (x, y, z) => { p.stroke(...ctx.fg); p.strokeWeight(1.2); dashed(p, x, y, x + z * 1.8, y, z * 0.45); } },
          { label: 'raw', mark: (x, y, z) => { p.noStroke(); p.fill(...dot); for (const d of [0.3, 0.9, 1.5]) p.circle(x + z * d, y, 3.5); } },
          ...(['ema', 'euro', 'kalman'] as const).map((f) => ({
            label: f === 'ema' ? 'EMA' : f === 'euro' ? 'One Euro' : 'Kalman',
            mark: (x: number, y: number, z: number) => {
              p.stroke(...style[f].c); p.strokeWeight(style[f].w);
              if (style[f].dash) dashed(p, x, y, x + z * 1.8, y, z * 0.5); else p.line(x, y, x + z * 1.8, y);
            },
          })),
        ]);
        ctx.stats(stats());
        ctx.chart(chart);
      },
    };
  },
};

export default landmarkFilters;
