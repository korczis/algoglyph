// Complex limits: a sequence in the complex plane walking to its limit. (1 + z/n)ⁿ, computed by
// repeated squaring at n = 2ᵏ, walks to e^z with an error falling as 1/n; the partial sums of e^z,
// 1/(1 − z) and log(1 + z) walk to their sums with an error falling geometrically inside the
// radius of convergence. Each is read against its limit in closed form and its measured rate
// against the one the remainder predicts. A still diagram of the controls.
import { mix, paletteParam, ramp } from '../../../src/core/palette';
import { num, str, type Params, type PlateCode, type Stat } from '../../../src/core/plate';
import { expOf, geometricRemainder, predictedRatio, radius, seriesLimit } from './limit';
import { compound, partialSums, type Path, type SeriesId } from './sequence';

export const R_DIST = 'distance of the last to the limit';
export const R_ORDER = 'order in 1/n, measured from the last two';
export const R_LEAD = 'distance against the leading term |e^z|·|z|²/2n';
export const R_RATE = 'error ratio of the last two partial sums, measured';
export const R_PREDICTED = 'error ratio, as the remainder predicts';
export const R_GEOM = 'distance against |z|^(N+1)/|1 − z|, relative';

const SERIES = ['exp', 'geometric', 'log'];
const COMPOUND = ['compound'];
const ONLY_COMPOUND = 'only for (1 + z/n)ⁿ';
const ONLY_SERIES = 'only for a series';

export interface Setting { sequence: 'compound' | SeriesId; re: number; im: number; doublings: number; terms: number }

export function settingOf(p: Params): Setting {
  return {
    sequence: str(p, 'sequence') as Setting['sequence'],
    re: num(p, 're'), im: num(p, 'im') * Math.PI,
    doublings: num(p, 'doublings'), terms: num(p, 'terms'),
  };
}

/** Everything a setting fixes, computed once per change of the controls. */
export function limitsOf(s: Setting) {
  const { re: zr, im: zi } = s;
  const isCompound = s.sequence === 'compound';
  const path: Path = isCompound ? compound(zr, zi, s.doublings) : partialSums(s.sequence as SeriesId, zr, zi, s.terms);
  const [lr, li] = isCompound ? expOf(zr, zi) : seriesLimit(s.sequence as SeriesId, zr, zi);
  const n = path.re.length;
  const err = Float64Array.from(path.re, (r, i) => Math.hypot(r - lr, path.im[i] - li));
  const last = err[n - 1];
  const prev = err[n - 2];
  const modulus = Math.hypot(zr, zi);
  const out = {
    path, lr, li, err, last, modulus,
    order: undefined as number | undefined,
    lead: undefined as number | undefined,
    rate: undefined as number | undefined,
    predicted: undefined as number | undefined,
    geometric: undefined as number | undefined,
    inside: true,
  };
  if (isCompound) {
    const big = 2 ** s.doublings;
    out.order = Math.log2(prev / last);
    out.lead = last / ((Math.hypot(lr, li) * modulus * modulus) / (2 * big));
  } else {
    const id = s.sequence as SeriesId;
    out.inside = modulus < radius(id);
    out.rate = last / prev;
    out.predicted = predictedRatio(id, zr, zi, s.terms);
    if (id === 'geometric') out.geometric = Math.abs(last / geometricRemainder(zr, zi, s.terms) - 1);
  }
  return out;
}

const cx = (r: number, i: number, d = 9) => `${r.toFixed(d)} ${i < 0 ? '−' : '+'} ${Math.abs(i).toFixed(d)}i`;

export const complexLimits: PlateCode = {
  id: 'complex-limits',
  mode: '2d',
  aspect: 16 / 10,
  params: [
    {
      kind: 'select', key: 'sequence', label: 'Sequence', value: 'compound', options: [
        { value: 'compound', label: '(1 + z/n)ⁿ → e^z' },
        { value: 'exp', label: 'Σ zᵏ/k! → e^z' },
        { value: 'geometric', label: 'Σ zᵏ → 1/(1 − z)' },
        { value: 'log', label: 'Σ (−1)ᵏ⁺¹ zᵏ/k → log(1 + z)' },
      ],
    },
    { kind: 'range', key: 're', label: 'Real part of z', min: -2, max: 2, step: 0.01, value: 0 },
    { kind: 'range', key: 'im', label: 'Imaginary part of z, in units of π', min: -1, max: 1, step: 0.005, value: 1 },
    { kind: 'range', key: 'doublings', label: 'Doublings k, up to n = 2ᵏ', min: 1, max: 30, step: 1, value: 12, when: { key: 'sequence', values: COMPOUND } },
    { kind: 'range', key: 'terms', label: 'Terms N of the series', min: 2, max: 150, step: 1, value: 30, when: { key: 'sequence', values: SERIES } },
    paletteParam('spectral'),
  ],
  pace: { kind: 'still', why: 'a diagram of the controls: the whole sequence is computed once when a control changes and drawn as it stands' },
  create(p, ctx) {
    const params = ctx.params;
    let sig = '';
    let k: ReturnType<typeof limitsOf>;
    let s: Setting;
    return {
      setup() {},
      draw() {
        s = settingOf(params);
        const now = JSON.stringify(s);
        if (now !== sig) { sig = now; k = limitsOf(s); }
        const W = ctx.width; const H = ctx.height;
        const pal = ctx.palette();
        const fg = ctx.fg;
        p.background(ctx.bg[0], ctx.bg[1], ctx.bg[2]);
        p.textSize(Math.max(11, Math.min(14, W * 0.017)));
        const { path, lr, li } = k;
        const n = path.re.length;
        // the plane: the limit, z, the origin and the path, clipped to a box a few times the limit
        const reach = Math.max(1.5, Math.hypot(lr, li) * 1.6, k.modulus * 1.2);
        const side = Math.min(W * 0.6, H) * 0.9;
        const ox = W * 0.32; const oy = H / 2;
        const sc = side / (2 * reach);
        const X = (r: number) => ox + r * sc; const Y = (i: number) => oy - i * sc;
        p.stroke(...mix(ctx.bg, fg, 0.2)); p.strokeWeight(1);
        p.line(ox - side / 2, oy, ox + side / 2, oy); p.line(ox, oy - side / 2, ox, oy + side / 2);
        p.noFill(); p.stroke(...mix(ctx.bg, fg, 0.3));
        p.circle(ox, oy, 2 * sc); // the unit circle: the radius of convergence of two of the series
        const clip = (v: number) => Math.max(-reach * 1.2, Math.min(reach * 1.2, v));
        p.strokeWeight(1.5);
        for (let i = 1; i < n; i++) {
          p.stroke(...ramp(pal, i / Math.max(1, n - 1)));
          p.line(X(clip(path.re[i - 1])), Y(clip(path.im[i - 1])), X(clip(path.re[i])), Y(clip(path.im[i])));
        }
        p.noStroke();
        for (let i = 0; i < n; i++) {
          const c = ramp(pal, i / Math.max(1, n - 1));
          p.fill(c[0], c[1], c[2]);
          p.circle(X(clip(path.re[i])), Y(clip(path.im[i])), 5);
        }
        p.noFill(); p.stroke(fg[0], fg[1], fg[2]); p.strokeWeight(2);
        p.circle(X(lr), Y(li), 14);
        p.noStroke(); p.fill(fg[0], fg[1], fg[2], 220);
        p.circle(X(s.re), Y(s.im), 6);
        p.textAlign(p.LEFT, p.BOTTOM);
        p.text('z', X(s.re) + 6, Y(s.im) - 4);
        p.text('limit', X(lr) + 9, Y(li) - 6);
        p.textAlign(p.LEFT, p.TOP);
        p.text('the sequence in the plane, first to last along the palette; the ring is the limit', 12, 10);
        // the error against the index on a log scale: a line of slope −log₁₀ 2 a doubling for
        // (1 + z/n)ⁿ, of slope log₁₀ of the ratio for a series
        const gx0 = W * 0.66; const gx1 = W * 0.97; const gy0 = H * 0.2; const gy1 = H * 0.85;
        const logs = Array.from(k.err, (e) => Math.log10(Math.max(e, 1e-17)));
        const lo = Math.min(...logs); const hi = Math.max(...logs, lo + 1);
        p.stroke(...mix(ctx.bg, fg, 0.3)); p.strokeWeight(1);
        p.line(gx0, gy1, gx1, gy1); p.line(gx0, gy0, gx0, gy1);
        p.stroke(...ramp(pal, 0.75)); p.strokeWeight(2); p.noFill();
        p.beginShape();
        for (let i = 0; i < n; i++) p.vertex(gx0 + (i / Math.max(1, n - 1)) * (gx1 - gx0), gy1 - ((logs[i] - lo) / (hi - lo)) * (gy1 - gy0));
        p.endShape();
        p.noStroke(); p.fill(fg[0], fg[1], fg[2], 210); p.textAlign(p.LEFT, p.BOTTOM);
        p.text('log₁₀ distance to the limit', gx0, gy0 - 6);
        p.textAlign(p.CENTER, p.TOP);
        p.text(s.sequence === 'compound' ? 'doublings k, n = 2ᵏ' : 'terms N', (gx0 + gx1) / 2, gy1 + 6);
        p.textAlign(p.RIGHT, p.CENTER);
        p.text(hi.toFixed(0), gx0 - 4, gy0); p.text(lo.toFixed(0), gx0 - 4, gy1);

        const isCompound = s.sequence === 'compound';
        const rows: Stat[] = [
          { label: 'z', value: cx(s.re, s.im, 6) },
          { label: 'limit, closed form', value: cx(lr, li) },
          { label: 'last of the sequence', value: `${cx(path.re[n - 1], path.im[n - 1])}, ${isCompound ? `n = ${(2 ** s.doublings).toLocaleString('en')}` : `${s.terms} terms`}` },
          { label: R_DIST, value: k.last.toExponential(6) },
          { label: R_ORDER, value: k.order === undefined ? ONLY_COMPOUND : k.order.toFixed(6) },
          { label: R_LEAD, value: k.lead === undefined ? ONLY_COMPOUND : k.lead.toFixed(6) },
          { label: R_RATE, value: k.rate === undefined ? ONLY_SERIES : `${k.rate.toFixed(8)}${k.inside ? '' : ', outside the radius of convergence: the sums diverge'}` },
          { label: R_PREDICTED, value: k.predicted === undefined ? ONLY_SERIES : k.predicted.toFixed(8) },
          { label: R_GEOM, value: k.geometric === undefined ? 'only for the geometric series' : k.geometric.toExponential(3) },
        ];
        ctx.stats(rows);
      },
    };
  },
};

export default complexLimits;
