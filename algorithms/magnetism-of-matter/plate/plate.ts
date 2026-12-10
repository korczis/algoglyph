// The magnetism of matter: a paramagnet's moments turned by a field against the jostling of
// temperature. The plate sums Boltzmann's factor over the 2J + 1 states of a quantum moment, or
// integrates it over every direction of a classical one, and reads the result against the
// Brillouin and Langevin closed forms, Curie's law at low field and the approach to saturation at
// high field. With a molecular field (Weiss) it solves for the self-consistent magnetisation and
// measures the Curie temperature. A still diagram of the controls.
import { mix, paletteParam, ramp } from '../../../src/core/palette';
import { num, str, type PlateCode, type Stat } from '../../../src/core/plate';
import {
  brillouin, brillouinClosed, langevin, langevinClosed, MU_B_OVER_K, onsetTemperature, selfConsistent,
  type Mag,
} from './paramagnet';

/** The reduced field at which the zero-field susceptibility is taken by differences. */
export const X_SMALL = 1e-4;
export const JS = ['0.5', '1', '1.5', '2', '2.5', '3', '3.5'];
const half = (j: string) => (j.endsWith('.5') ? `${Math.round(2 * Number(j))}/2` : j);

const exp = (x: number) => x.toExponential(2);

/** Everything a setting fixes, computed once per change of the controls. */
export function magnetOf(model: string, jText: string, g: number, field: number, t: number, lambda: number) {
  const j = Number(jText);
  const classical = model === 'classical';
  const resp = (x: number) => (classical ? langevin(x) : brillouin(j, x));
  const f: Mag = (x) => resp(x).m;
  const gj = g * j;
  // x = gμ_B J B/kT, and the molecular field λM with M = gJ·m in Bohr magnetons
  const xOf = (b: number, temp: number) => (gj * MU_B_OVER_K * b) / temp;
  const aOf = (temp: number) => (gj * gj * lambda * MU_B_OVER_K) / temp;
  const x = xOf(field, t);
  const free = resp(x);
  // the oracle: closed forms from the controls alone
  const s = classical ? 1 / 3 : (j + 1) / (3 * j);
  const curie = s * gj * gj * MU_B_OVER_K;
  // with no field the closed forms are 0/0; their limit is 0
  const closed = x === 0 ? 0 : classical ? langevinClosed(x) : brillouinClosed(j, x);
  const lead = classical ? 1 / x : Math.exp(-x / j) / j;
  const tcClosed = curie * lambda;
  // the zero-field susceptibility by central differences, M = gJ·m Bohr magnetons
  const db = (X_SMALL * t) / (gj * MU_B_OVER_K);
  const chi = (gj * (f(X_SMALL) - f(-X_SMALL))) / (2 * db);
  const weiss = lambda > 0 ? (() => {
    const tc = onsetTemperature(f, aOf);
    const m = selfConsistent(f, x, aOf(t));
    const spontaneous = selfConsistent(f, 0, aOf(t));
    // above T_c: the susceptibility of the self-consistent state, M odd in B
    const chiW = t > tcClosed ? (gj * selfConsistent(f, X_SMALL, aOf(t))) / db : NaN;
    return { tc, m, spontaneous, chiW };
  })() : null;
  return { j, g, classical, x, free, closed, lead, curie, chi, tcClosed, weiss, f, aOf, xOf, field, t, lambda };
}

export const magnetismOfMatter: PlateCode = {
  id: 'magnetism-of-matter',
  mode: '2d',
  aspect: 16 / 10,
  params: [
    { kind: 'select', key: 'model', label: 'Moments', value: 'quantum', options: [{ value: 'quantum', label: 'Quantum, 2J + 1 states (Brillouin)' }, { value: 'classical', label: 'Classical, any direction (Langevin)' }] },
    { kind: 'select', key: 'j', label: 'Angular momentum J', value: '3.5', options: JS.map((j) => ({ value: j, label: `J = ${half(j)}` })) },
    { kind: 'range', key: 'g', label: 'Landé g factor', min: 0.5, max: 2.5, step: 0.01, value: 2 },
    { kind: 'range', key: 'field', label: 'Field B (T)', min: 0, max: 30, step: 0.1, value: 2 },
    { kind: 'range', key: 'temperature', label: 'Temperature T (K)', min: 0.5, max: 400, step: 0.5, value: 4 },
    { kind: 'range', key: 'lambda', label: 'Molecular field λ (T per Bohr magneton; 0: none)', min: 0, max: 20, step: 0.1, value: 0 },
    paletteParam('spectral'),
  ],
  pace: { kind: 'still', why: 'thermal equilibrium: the moments\' mean is computed once when the controls change and drawn as it stands' },
  create(p, ctx) {
    const params = ctx.params;
    let sig = '';
    let s: ReturnType<typeof magnetOf>;
    let curves: { j: string; pts: [number, number][] }[] = [];
    let classicalCurve: [number, number][] = [];
    let tSweep: [number, number][] = [];
    let xMax = 8;
    let curvesFor = -1;
    let sweepSig = '';
    /** Drawn curves to a thousandth of a pixel at most; the readouts never read them. */
    const DRAW_TOL = 1e-9;
    return {
      setup() {},
      draw() {
        const now = ['model', 'j', 'g', 'field', 'temperature', 'lambda'].map((k) => String(params[k])).join('|');
        if (now !== sig) {
          sig = now;
          s = magnetOf(str(params, 'model'), str(params, 'j'), num(params, 'g'), num(params, 'field'), num(params, 'temperature'), num(params, 'lambda'));
          // the left panel's x range in steps of 8, so the curves are redrawn only when it changes
          xMax = 8 * Math.max(1, Math.min(8, Math.ceil((s.x * 1.3) / 8)));
          if (xMax !== curvesFor) {
            curvesFor = xMax;
            const xs = Array.from({ length: 161 }, (_, i) => (xMax * i) / 160);
            curves = JS.map((j) => ({ j, pts: xs.map((x) => [x, brillouin(Number(j), x).m] as [number, number]) }));
            classicalCurve = xs.map((x) => [x, langevin(x).m]);
          }
          // right panel: the magnetisation against T/T_c, or 1/χ against T for none; neither
          // depends on the temperature control, which only moves the marker
          const key = ['model', 'j', 'g', 'field', 'lambda'].map((k) => String(params[k])).join('|');
          if (key === sweepSig) {
            // nothing on the right to recompute
          } else if (s.weiss && s.weiss.tc > 0) {
            sweepSig = key;
            tSweep = [];
            for (let i = 1; i <= 40; i++) {
              const tt = (s.weiss.tc * 1.4 * i) / 40;
              tSweep.push([tt / s.weiss.tc, selfConsistent(s.f, s.xOf(s.field, tt), s.aOf(tt), DRAW_TOL)]);
            }
          } else {
            sweepSig = key;
            tSweep = [];
            for (let i = 1; i <= 40; i++) {
              const tt = (400 * i) / 40;
              const db = (X_SMALL * tt) / (s.g * s.j * MU_B_OVER_K);
              tSweep.push([tt, (2 * db) / (s.g * s.j * (s.f(X_SMALL) - s.f(-X_SMALL)))]);
            }
          }
        }
        const W = ctx.width; const H = ctx.height;
        const pal = ctx.palette(); const fg = ctx.fg;
        p.background(ctx.bg[0], ctx.bg[1], ctx.bg[2]);
        p.textSize(Math.max(11, Math.min(15, W * 0.018)));

        // left: M/M_s against x, every J faint, the chosen model bold, Curie's tangent and the point
        const x0 = W * 0.07; const x1 = W * 0.5; const y0 = H * 0.1; const y1 = H * 0.84;
        const X = (x: number) => x0 + (x / xMax) * (x1 - x0);
        const Y = (m: number) => y1 - m * (y1 - y0);
        p.stroke(fg[0], fg[1], fg[2], 90); p.strokeWeight(1);
        p.line(x0, y1, x1, y1); p.line(x0, y0, x0, y1);
        p.line(x0, Y(1), x1, Y(1));
        const line = (pts: [number, number][], c: [number, number, number], w: number) => {
          p.noFill(); p.stroke(c[0], c[1], c[2]); p.strokeWeight(w); p.beginShape();
          for (const [a, b] of pts) p.vertex(X(a), Y(b));
          p.endShape();
        };
        curves.forEach((c, i) => line(c.pts, mix(ctx.bg, ramp(pal, i / 7), 0.45), 1));
        line(classicalCurve, mix(ctx.bg, fg, 0.45), 1);
        line(s.classical ? classicalCurve : curves[JS.indexOf(str(params, 'j'))].pts, ramp(pal, 0.5), 3);
        const slope = s.classical ? 1 / 3 : (s.j + 1) / (3 * s.j);
        p.stroke(...ramp(pal, 0.85)); p.strokeWeight(1);
        p.line(X(0), Y(0), X(Math.min(xMax, 1 / slope)), Y(Math.min(1, xMax * slope)));
        const mx = Math.min(s.x, xMax);
        p.noStroke(); p.fill(...ramp(pal, 0.1)); p.circle(X(mx), Y(s.free.m), 10);
        p.fill(fg[0], fg[1], fg[2], 200); p.textAlign(p.LEFT, p.BOTTOM);
        p.text('M/M_s against x = gμ_B J B/kT: every J, the classical limit, Curie\'s tangent', x0, y0 - 4);
        p.textAlign(p.CENTER, p.TOP); p.text('x', (x0 + x1) / 2, y1 + 4);

        // right: the molecular field's spontaneous magnetisation, or Curie's straight 1/χ
        const u0 = W * 0.58; const u1 = W * 0.97;
        let ux = 1; let uy = 1;
        for (const [a, b] of tSweep) { ux = Math.max(ux, a); uy = Math.max(uy, b); }
        const U = (a: number) => u0 + (a / ux) * (u1 - u0);
        const V = (b: number) => y1 - (b / uy) * (y1 - y0);
        p.stroke(fg[0], fg[1], fg[2], 90); p.strokeWeight(1);
        p.line(u0, y1, u1, y1); p.line(u0, y0, u0, y1);
        p.noFill(); p.stroke(...ramp(pal, 0.5)); p.strokeWeight(2.5); p.beginShape();
        for (const [a, b] of tSweep) p.vertex(U(a), V(b));
        p.endShape();
        p.noStroke(); p.fill(fg[0], fg[1], fg[2], 200); p.textAlign(p.LEFT, p.BOTTOM);
        p.text(s.weiss ? 'M/M_s with the molecular field, against T/T_c' : '1/χ against T: Curie\'s straight line', u0, y0 - 4);
        if (s.weiss && s.weiss.tc > 0) {
          p.stroke(...ramp(pal, 0.1)); p.line(U(1), y0, U(1), y1);
          p.noStroke(); p.fill(...ramp(pal, 0.1)); p.circle(U(s.t / s.weiss.tc), V(s.weiss.m), 10);
        }

        const rows: Stat[] = [
          { label: 'reduced field x = gμ_B J B/kT', value: s.x.toFixed(9) },
          { label: 'free moments, M/M_s from the sums', value: s.free.m.toFixed(15) },
          { label: 'free moments against the closed form, relative', value: exp(s.closed === 0 ? Math.abs(s.free.m) : Math.abs(s.free.m / s.closed - 1)) },
          { label: 'χT at zero field', value: `${(s.chi * s.t).toFixed(9)} μ_B·K/T` },
          { label: 'χT against the Curie constant, relative', value: exp(Math.abs((s.chi * s.t) / s.curie - 1)) },
          { label: 'unsaturated, 1 − M/M_s', value: s.free.deficit.toExponential(9) },
          { label: 'unsaturated against its leading term, relative', value: exp(Math.abs(s.free.deficit / s.lead - 1)) },
        ];
        if (s.weiss) {
          rows.push(
            { label: 'Curie temperature, measured', value: `${s.weiss.tc.toFixed(6)} K` },
            { label: 'Curie temperature against its closed form, relative', value: exp(Math.abs(s.weiss.tc / s.tcClosed - 1)) },
            { label: 'M/M_s with the molecular field', value: s.weiss.m.toFixed(12) },
            s.t > s.tcClosed
              ? { label: 'χ(T − T_c) against the Curie constant, relative', value: exp(Math.abs((s.weiss.chiW * (s.t - s.tcClosed)) / s.curie - 1)) }
              : { label: 'spontaneous M/M_s', value: s.weiss.spontaneous.toFixed(12) },
          );
        }
        ctx.stats(rows);
      },
    };
  },
};

export default magnetismOfMatter;
