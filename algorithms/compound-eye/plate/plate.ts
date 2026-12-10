// The compound eye: how big should each facet be? Diffraction blurs a facet's view by about λ/D,
// and the facets' axes are D/R apart, so the finest angle the eye resolves is least where the two
// meet, at D ≈ √(λR). The plate measures each facet's blur from the far field of its circular
// pupil, sweeps the facet size for the finest angle, and reads the sweep's best facet against
// √(cλR), with the Airy constant c taken from Bessel's series. A still diagram of the controls.
import { mix, paletteParam, ramp } from '../../../src/core/palette';
import { num, str, type PlateCode, type Stat } from '../../../src/core/plate';
import {
  airyConstant, blurAngle, closedForm, COMBINES, CRITERIA, resolvable, spacingAngle, sweep,
  type Combine, type Criterion,
} from './eye';

/** The swept facet diameters, µm: wide enough for every corner of the controls. */
export const SWEEP_LO = 1;
export const SWEEP_HI = 500;
export const SWEEP_N = 121;

const exp = (x: number) => x.toExponential(2);
const DEG = 180 / Math.PI;

/** Everything a setting fixes, in µm and radians, computed once per change of the controls. */
export function eyeOf(radiusMm: number, lambdaNm: number, criterion: Criterion, kind: Combine, facetUm: number) {
  const r = radiusMm * 1000;
  const lambda = lambdaNm / 1000;
  const delta = (d: number) => resolvable(kind, spacingAngle(d, r), blurAngle(d, lambda, criterion));
  const s = sweep(delta, SWEEP_LO, SWEEP_HI, SWEEP_N);
  // the oracle: Bessel's series for c, and the closed forms from the controls alone
  const c = airyConstant(criterion);
  const exact = closedForm(c, lambda, r, kind);
  const blurAtBest = blurAngle(s.best, lambda, criterion);
  const facetBlur = blurAngle(facetUm, lambda, criterion);
  return {
    r, lambda, c, s, exact, blurAtBest,
    measuredC: (facetBlur * facetUm) / lambda,
    facetDelta: delta(facetUm),
    facetBlur,
    facetSpacing: spacingAngle(facetUm, r),
  };
}

export const compoundEye: PlateCode = {
  id: 'compound-eye',
  mode: '2d',
  aspect: 16 / 10,
  params: [
    { kind: 'range', key: 'radius', label: 'Eye radius R (mm)', min: 0.2, max: 10, step: 0.1, value: 1.5 },
    { kind: 'range', key: 'lambda', label: 'Wavelength λ (nm)', min: 300, max: 700, step: 5, value: 500 },
    { kind: 'range', key: 'facet', label: 'Your facet diameter D (µm)', min: 2, max: 200, step: 1, value: 60 },
    { kind: 'select', key: 'criterion', label: 'Blur measured as', value: 'zero', options: CRITERIA.map((c) => ({ value: c.id, label: c.label })) },
    { kind: 'select', key: 'combine', label: 'Spacing and blur combined', value: 'quadrature', options: COMBINES.map((c) => ({ value: c.id, label: c.label })) },
    paletteParam('spectral'),
  ],
  pace: { kind: 'still', why: 'a diagram of the controls: the facet sizes are swept once when they change, and nothing in it moves' },
  create(p, ctx) {
    const params = ctx.params;
    let sig = '';
    let e: ReturnType<typeof eyeOf>;
    return {
      setup() {},
      draw() {
        const radius = num(params, 'radius'); const lambdaNm = num(params, 'lambda');
        const criterion = str(params, 'criterion') as Criterion; const kind = str(params, 'combine') as Combine;
        const facet = num(params, 'facet');
        const now = [radius, lambdaNm, criterion, kind, facet].join('|');
        if (now !== sig) { sig = now; e = eyeOf(radius, lambdaNm, criterion, kind, facet); }
        const W = ctx.width; const H = ctx.height;
        const pal = ctx.palette(); const fg = ctx.fg;
        p.background(ctx.bg[0], ctx.bg[1], ctx.bg[2]);
        p.textSize(Math.max(11, Math.min(15, W * 0.018)));

        // left: a section of the eye, the facets at your size, each with its blur cone
        const cx = W * 0.05; const cy = H * 0.5; const rr = Math.min(W * 0.3, H * 0.42);
        const span = Math.min(Math.PI / 2.2, 14 * e.facetSpacing);
        const cone = e.facetBlur;
        p.noFill(); p.stroke(...mix(ctx.bg, fg, 0.35)); p.strokeWeight(1.5);
        p.arc(cx, cy, 2 * rr, 2 * rr, -span, span);
        const count = Math.max(1, Math.floor(span / e.facetSpacing));
        for (let i = -count; i <= count; i++) {
          const a = i * e.facetSpacing;
          const x = cx + rr * Math.cos(a); const y = cy + rr * Math.sin(a);
          const reach = rr * 0.55;
          p.noStroke(); p.fill(...ramp(pal, 0.3), 70);
          p.triangle(x, y, x + reach * Math.cos(a - cone), y + reach * Math.sin(a - cone), x + reach * Math.cos(a + cone), y + reach * Math.sin(a + cone));
          p.stroke(...ramp(pal, 0.8)); p.strokeWeight(1);
          p.line(x, y, x + reach * Math.cos(a), y + reach * Math.sin(a));
        }
        p.noStroke(); p.fill(fg[0], fg[1], fg[2], 200); p.textAlign(p.LEFT, p.TOP);
        p.text(`facets ${facet.toFixed(0)} µm wide: axes ${(e.facetSpacing * DEG).toFixed(3)}° apart, blur ${(e.facetBlur * DEG).toFixed(3)}°`, W * 0.02, H * 0.92);

        // right: the resolvable angle against the facet size, on log axes
        const px0 = W * 0.48; const px1 = W * 0.97; const py0 = H * 0.1; const py1 = H * 0.82;
        const { d, delta } = e.s;
        let lo = Infinity; let hi = -Infinity;
        for (let i = 0; i < d.length; i++) { lo = Math.min(lo, delta[i]); hi = Math.max(hi, delta[i]); }
        lo = Math.log(lo / 2); hi = Math.log(hi);
        const X = (x: number) => px0 + ((Math.log(x) - Math.log(SWEEP_LO)) / (Math.log(SWEEP_HI) - Math.log(SWEEP_LO))) * (px1 - px0);
        const Y = (y: number) => py1 - ((Math.log(y) - lo) / (hi - lo)) * (py1 - py0);
        p.stroke(fg[0], fg[1], fg[2], 90); p.strokeWeight(1);
        p.line(px0, py1, px1, py1); p.line(px0, py0, px0, py1);
        const curve = (f: (i: number) => number, c: [number, number, number], w: number) => {
          p.noFill(); p.stroke(c[0], c[1], c[2]); p.strokeWeight(w); p.beginShape();
          for (let i = 0; i < d.length; i++) { const v = f(i); if (v > 0 && Math.log(v) >= lo) p.vertex(X(d[i]), Y(v)); }
          p.endShape();
        };
        curve((i) => d[i] / e.r, ramp(pal, 0.15), 1.5);
        curve((i) => (e.c * e.lambda) / d[i], ramp(pal, 0.85), 1.5);
        curve((i) => delta[i], ramp(pal, 0.5), 3);
        p.stroke(fg[0], fg[1], fg[2], 160); p.strokeWeight(1);
        p.line(X(e.s.best), py0, X(e.s.best), py1);
        p.stroke(...ramp(pal, 0.65)); p.line(X(facet), py0, X(facet), py1);
        p.noStroke(); p.fill(fg[0], fg[1], fg[2], 200);
        p.textAlign(p.LEFT, p.BOTTOM);
        p.text('finest angle against facet size: spacing D/R, blur cλ/D and their sum', px0, py0 - 4);
        p.textAlign(p.CENTER, p.TOP);
        p.text(`best ${e.s.best.toFixed(1)} µm`, X(e.s.best), py1 + 4);
        p.text('facet diameter (µm, log)', (px0 + px1) / 2, py1 + 22);

        const rows: Stat[] = [
          { label: 'best facet, from the sweep', value: `${e.s.best.toFixed(6)} µm` },
          { label: 'best facet, closed form √(cλR)', value: `${e.exact.best.toFixed(6)} µm` },
          { label: 'sweep against the closed form, relative', value: exp(Math.abs(e.s.best / e.exact.best - 1)) },
          { label: 'blur against spacing at the best facet, relative', value: exp(Math.abs(e.blurAtBest / (e.s.best / e.r) - 1)) },
          { label: 'finest angle, from the sweep', value: `${(e.s.bestDelta * DEG * 60).toFixed(6)}′` },
          { label: 'finest angle against its closed form, relative', value: exp(Math.abs(e.s.bestDelta / e.exact.delta - 1)) },
          { label: 'Airy constant c from the pupil', value: e.measuredC.toFixed(12) },
          { label: 'pupil against Bessel\'s series, relative', value: exp(Math.abs(e.measuredC / e.c - 1)) },
          { label: 'your facet resolves', value: `${(e.facetDelta * DEG * 60).toFixed(4)}′, ${(e.facetDelta / e.s.bestDelta).toFixed(3)} × the best` },
          { label: 'sweep', value: `${SWEEP_N} facet sizes, ${e.s.evaluations} pupil far fields` },
        ];
        ctx.stats(rows);
      },
    };
  },
};

export default compoundEye;
