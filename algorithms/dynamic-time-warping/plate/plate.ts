// Dynamic time warping between a template jab and an attempt at another tempo: the accumulated
// cost matrix filled column by column inside its band, the optimal path traced back through it
// beside the true warp, and the two curves joined where the path pairs them. The chart sweeps the
// warp's strength and compares DTW's cost with a frame-for-frame comparison.
import { mix, paletteParam, ramp, type RGB } from '../../../src/core/palette';
import { num, type Chart, type PlateCode, type Stat } from '../../../src/core/plate';
import { Pacer, paceParam } from '../../../src/core/pace';
import { dashed, legend, typeSize } from '../../../src/plates/_shared/motion/draw';
import { fixed } from '../../../src/plates/_shared/motion/stats';
import { dtw, EXTEND, GUARD, inBand, lockStep, pair, warpError, type Alignment, type Pair } from './warp';

const KEYS = ['tempo', 'warp', 'reach', 'noise', 'band'];
/** The warp strengths the chart sweeps. */
export const WARPS = Array.from({ length: 11 }, (_, i) => i / 10);

/** DTW's cost per step and the frame-for-frame difference as the warp grows, the rest as set. */
export function warpSweep(seed: number, tempo: number, reach: number, noise: number, band: number): Chart {
  const d: [number, number][] = []; const l: [number, number][] = [];
  for (const w of WARPS) {
    const q = pair(seed, tempo, w, reach, noise);
    d.push([w, dtw(q.template, q.attempt, band).perStep]);
    l.push([w, lockStep(q.template, q.attempt)]);
  }
  return {
    title: 'Distance between attempt and template as the warp grows',
    x: { label: 'warp strength' }, y: { label: 'mean difference (°)' },
    series: [{ name: 'dynamic time warping, per step', points: d }, { name: 'frame for frame, after resampling', points: l }],
  };
}

export const dynamicTimeWarping: PlateCode = {
  id: 'dynamic-time-warping',
  mode: '2d',
  aspect: 16 / 10,
  aspectAt: (width) => (width < 640 ? 3 / 4 : 16 / 10),
  thumbnailFrames: 60,
  params: [
    { kind: 'range', key: 'tempo', label: 'Attempt’s length against the template’s', min: 0.6, max: 1.6, step: 0.05, value: 1.3,
      hint: '1.3 is an attempt that takes 30 % longer.' },
    { kind: 'range', key: 'warp', label: 'Warp strength (slow start, quick finish)', min: 0, max: 1, step: 0.05, value: 0.6,
      hint: 'The attempt’s time runs as s^(1 + warp): 0 is an even tempo.' },
    { kind: 'range', key: 'reach', label: 'Extension reached (share of the template’s)', min: 0.5, max: 1, step: 0.05, value: 1,
      hint: 'Below 1 the attempt stops short of the template’s lockout: an error of form, not of tempo.' },
    { kind: 'range', key: 'noise', label: 'Noise on the attempt (°)', min: 0, max: 10, step: 0.5, value: 2 },
    { kind: 'range', key: 'band', label: 'Sakoe–Chiba band radius (frames)', min: 1, max: 60, step: 1, value: 60,
      hint: 'How far from the diagonal the alignment may stray; 60 leaves it free.' },
    paceParam(),
    paletteParam('abyss'),
  ],
  pace: { kind: 'replay', unit: 'steps' },
  create(p, ctx) {
    const params = ctx.params;
    const pacer = new Pacer('replay', 'steps', 12);
    let q: Pair; let al: Alignment; let chart: Chart; let lock = 0; let err = 0;
    let sig = ''; let shown = 0; let total = 0; let maxD = 1;

    function build() {
      sig = KEYS.map((k) => String(params[k])).join('|');
      q = pair(ctx.seed, num(params, 'tempo'), num(params, 'warp'), num(params, 'reach'), num(params, 'noise'));
      al = dtw(q.template, q.attempt, num(params, 'band'));
      lock = lockStep(q.template, q.attempt);
      err = warpError(al, q.truth);
      chart = warpSweep(ctx.seed, num(params, 'tempo'), num(params, 'reach'), num(params, 'noise'), num(params, 'band'));
      maxD = 1;
      for (const v of al.D) if (Number.isFinite(v) && v > maxD) maxD = v;
      // the columns fill first, then the path is traced back from the far corner
      total = al.N + al.path.length;
      shown = 0;
      pacer.start(total);
    }
    build();

    const stats = (): Stat[] => {
      const filled = Math.min(shown, al.N);
      let cells = 0;
      for (let j = 0; j < filled; j++) for (let i = 0; i < al.M; i++) if (inBand(i, j, al.M, al.N, num(params, 'band'))) cells++;
      const done = shown >= total;
      return [
        { label: 'DTW cost per step', value: done ? fixed(al.perStep, 2, '°') : '—' },
        { label: 'Frame for frame, after resampling', value: fixed(lock, 2, '°') },
        { label: 'Warp recovered, mean error', value: done ? fixed(err, 2, 'template frames') : '—' },
        { label: 'Cells computed', value: `${cells} of ${al.M * al.N}` },
        { label: 'Path length', value: done ? `${al.path.length} steps` : '—' },
        { label: 'Frames', value: `template ${al.M}, attempt ${al.N}` },
        { label: 'Progress', value: `${shown} of ${total} steps` },
        pacer.row(params),
      ];
    };

    return {
      pace: () => pacer.report(shown >= total, params),
      setup() {},
      draw() {
        if (KEYS.map((k) => String(params[k])).join('|') !== sig) build();
        if (shown < total) shown = Math.min(total, shown + (ctx.thumbnail ? 20 : pacer.take(params)));
        const pal = ctx.palette();
        const W = ctx.width; const H = ctx.height;
        const size = typeSize(W);
        const dim: RGB = mix(ctx.bg, ctx.fg, 0.45);
        const ink: RGB = ctx.theme === 'dark' ? ramp(pal, 0.95) : ramp(pal, 0.05);
        const warm: RGB = ctx.theme === 'dark' ? [255, 170, 110] : [190, 70, 20];
        p.background(...ctx.bg);
        const wide = W >= 640; const pad = size * 1.2;
        const legendH = wide ? size * 2.4 : size * 4.4;
        const avail = H - legendH - pad;
        const mat = wide ? { x: pad + size * 1.5, y: pad * 2, w: W * 0.45 - pad * 2, h: avail - pad * 3 }
          : { x: pad + size * 1.5, y: pad * 2, w: W - 2 * pad - size * 1.5, h: avail * 0.5 - pad * 3 };
        const crv = wide ? { x: W * 0.5, y: pad * 2, w: W * 0.5 - pad, h: avail - pad * 2 }
          : { x: pad, y: avail * 0.5 + pad, w: W - 2 * pad, h: avail * 0.5 - pad * 2 };
        const M = al.M; const N = al.N;
        const cw = mat.w / N; const ch = mat.h / M;
        const filled = Math.min(shown, N);
        const band = num(params, 'band');
        // the accumulated cost, further along the palette where it is larger; columns not yet
        // filled stay empty
        p.noStroke();
        for (let j = 0; j < filled; j++) {
          for (let i = 0; i < M; i++) {
            const v = al.D[i * N + j];
            if (!Number.isFinite(v)) continue;
            p.fill(...mix(ctx.bg, ramp(pal, 0.15 + 0.7 * Math.sqrt(v / maxD)), 0.85));
            p.rect(mat.x + j * cw, mat.y + mat.h - (i + 1) * ch, cw + 0.5, ch + 0.5);
          }
        }
        p.noFill(); p.stroke(...dim); p.strokeWeight(1);
        p.rect(mat.x, mat.y, mat.w, mat.h);
        const mx = (j: number) => mat.x + (j + 0.5) * cw; const my = (i: number) => mat.y + mat.h - (i + 0.5) * ch;
        // the band's edges and the true warp
        if (band < M - 1) {
          p.stroke(...dim); p.strokeWeight(1);
          // each edge runs parallel to the diagonal; only the part inside the matrix is drawn
          const cut = Math.min(1, band / (M - 1));
          dashed(p, mx(0), my(band), mx((N - 1) * (1 - cut)), my(M - 1), 5);
          dashed(p, mx((N - 1) * cut), my(0), mx(N - 1), my(M - 1 - band), 5);
        }
        p.stroke(...warm); p.strokeWeight(2);
        for (let j = 1; j < N; j++) if (j % 2 === 0) p.line(mx(j - 1), my(q.truth[j - 1]), mx(j), my(q.truth[j]));
        // the path, traced back from the far corner
        const traced = Math.max(0, shown - N);
        const from = al.path.length - traced;
        p.stroke(...ink); p.strokeWeight(3);
        for (let k = Math.max(1, from); k < al.path.length; k++) {
          p.line(mx(al.path[k - 1][1]), my(al.path[k - 1][0]), mx(al.path[k][1]), my(al.path[k][0]));
        }
        p.noStroke(); p.fill(...ctx.fg); p.textSize(size * 0.9); p.textAlign(p.LEFT, p.BOTTOM);
        p.text('accumulated cost: attempt frame → , template frame ↑', mat.x, mat.y - size * 0.4);

        // the two curves, template above, attempt below, joined where the path pairs them
        const gap = size * 1.6;
        const th = (crv.h - gap * 2) / 2;
        const lo = GUARD - 15; const hi = GUARD + EXTEND + 15;
        const tx = (i: number, n: number) => crv.x + (crv.w * i) / Math.max(1, n - 1);
        const ty = (v: number, y0: number) => y0 + th - (th * (v - lo)) / (hi - lo);
        const y1 = crv.y + gap; const y2 = crv.y + gap * 2 + th;
        p.noStroke(); p.fill(...ctx.fg); p.textAlign(p.LEFT, p.BOTTOM); p.textSize(size * 0.9);
        p.text(`template, ${M} frames`, crv.x, y1 - 2);
        p.text(`attempt, ${N} frames`, crv.x, y2 - 2);
        if (traced > 0) {
          p.stroke(...mix(ctx.bg, ctx.fg, 0.3)); p.strokeWeight(1);
          for (let k = from; k < al.path.length; k += 2) {
            const [i, j] = al.path[k];
            p.line(tx(i, M), ty(q.template[i], y1), tx(j, N), ty(q.attempt[j], y2));
          }
        }
        p.stroke(...ink); p.strokeWeight(2.5);
        for (let i = 1; i < M; i++) p.line(tx(i - 1, M), ty(q.template[i - 1], y1), tx(i, M), ty(q.template[i], y1));
        p.stroke(...ramp(pal, 0.55)); p.strokeWeight(2.5);
        for (let j = 1; j < N; j++) p.line(tx(j - 1, N), ty(q.attempt[j - 1], y2), tx(j, N), ty(q.attempt[j], y2));

        legend(p, ctx, pad, H - legendH + size * 1.1, W - pad, size, [
          { label: 'DTW path', mark: (x, y, z) => { p.stroke(...ink); p.strokeWeight(3); p.line(x, y, x + z * 1.8, y); } },
          { label: 'true warp', mark: (x, y, z) => { p.stroke(...warm); p.strokeWeight(2); dashed(p, x, y, x + z * 1.8, y, z * 0.45); } },
          { label: 'band edge', mark: (x, y, z) => { p.stroke(...dim); p.strokeWeight(1); dashed(p, x, y, x + z * 1.8, y, z * 0.3); } },
          { label: 'attempt', mark: (x, y, z) => { p.stroke(...ramp(pal, 0.55)); p.strokeWeight(2.5); p.line(x, y, x + z * 1.8, y); } },
        ]);
        ctx.stats(stats());
        ctx.chart(chart);
      },
    };
  },
};

export default dynamicTimeWarping;
