// Curved space: the geometry inside a star of uniform density. A sphere's measured radius exceeds its
// circumference over 2π by about G·(mass inside)/3c², Feynman's excess radius, and clocks run slower
// the deeper they sit. The plate computes the excess by quadrature of the spatial metric and the
// pressure and clock rate by integrating the Tolman–Oppenheimer–Volkoff equation inward, and reads
// each against Schwarzschild's interior closed forms. A still.
import { mix, paletteParam, ramp } from '../../../src/core/palette';
import { num, type PlateCode, type Stat } from '../../../src/core/plate';
import { clockExact, excess, excessExact, interior, pressureExact } from './star';

/** Simpson intervals for the excess radius, and RK4 steps for each leg of the interior. */
const SIMPSON = 64;
const RK4 = 128;

const exp = (x: number) => x.toExponential(2);

/** Everything a setting fixes, computed once per change of the controls; `refine` divides both
 * step sizes (the tests halve them). */
export function starOf(log10s: number, r: number, refine = 1) {
  const s = 10 ** log10s;
  const ex = excess(s, r, SIMPSON * refine);
  const exExact = excessExact(s, r);
  // Feynman's excess radius, G·m(r)/3c²: m(r) = (s/2)·r³ in these units, so r_s(r)/6 = s·r³/6
  const feynman = (s * r ** 3) / 6;
  const star = interior(s, r, RK4 * refine);
  const last = star.r.length - 1;
  const pc = star.p[last];
  const pcExact = pressureExact(s, 0);
  const clockC = Math.exp(star.nu[last]);
  const clockCExact = clockExact(s, 0);
  const clockR = Math.exp(star.nu[star.at]);
  const clockRExact = clockExact(s, r);
  return { s, r, ex, exExact, feynman, star, pc, pcExact, clockC, clockCExact, clockR, clockRExact };
}

export const curvedSpacetime: PlateCode = {
  id: 'curved-spacetime',
  mode: '2d',
  aspect: 16 / 10,
  params: [
    { kind: 'range', key: 's', label: 'Compactness, log₁₀ r_s/R', min: -9, max: -0.06, step: 0.01, value: -0.5 },
    { kind: 'range', key: 'r', label: 'Measuring sphere, a share of the star\'s radius', min: 0.05, max: 1, step: 0.01, value: 0.73 },
    paletteParam('phosphor'),
  ],
  pace: { kind: 'still', why: 'a static star: its metric does not change in time, so it is solved once when the controls change and drawn as it stands' },
  create(p, ctx) {
    const params = ctx.params;
    let sig = '';
    let st: ReturnType<typeof starOf>;
    return {
      setup() {},
      draw() {
        const ls = num(params, 's'); const r = num(params, 'r');
        const now = `${ls}|${r}`;
        if (now !== sig) {
          sig = now;
          st = starOf(ls, r);
        }
        const { s, star } = st;
        const W = ctx.width; const H = ctx.height;
        const pal = ctx.palette();
        const fg = ctx.fg;
        p.background(ctx.bg[0], ctx.bg[1], ctx.bg[2]);
        p.textSize(Math.max(11, Math.min(15, W * 0.018)));
        // left: the equatorial slice embedded as a surface of revolution, its profile z(ρ) to 3R.
        // Inside, a cap of a sphere of radius 1/√s; outside, Flamm's paraboloid.
        const zIn = (x: number) => (1 - Math.sqrt(1 - s * x * x)) / Math.sqrt(s);
        const zR = zIn(1);
        const z = (x: number) => (x <= 1 ? zIn(x) : zR + 2 * Math.sqrt(s) * (Math.sqrt(x - s) - Math.sqrt(1 - s)));
        const zTop = z(3);
        const ex0 = W * 0.04; const ex1 = W * 0.48; const ey0 = H * 0.18; const ey1 = H * 0.78;
        const cx = (ex0 + ex1) / 2;
        const sx = (ex1 - ex0) / 6;
        const sz = zTop > 0 ? Math.min(sx, (ey1 - ey0) / zTop) : sx;
        const py = (zz: number) => ey1 - zz * sz;
        const inside = ramp(pal, 0.75); const outside = mix(ctx.bg, ctx.fg, 0.45);
        p.noFill(); p.strokeWeight(2);
        for (const sign of [-1, 1]) {
          p.stroke(outside[0], outside[1], outside[2]);
          p.beginShape();
          for (let k = 0; k <= 60; k++) { const x = 1 + (2 * k) / 60; p.vertex(cx + sign * x * sx, py(z(x))); }
          p.endShape();
          p.stroke(inside[0], inside[1], inside[2]);
          p.beginShape();
          for (let k = 0; k <= 60; k++) { const x = k / 60; p.vertex(cx + sign * x * sx, py(z(x))); }
          p.endShape();
        }
        const mark = ramp(pal, 0.3);
        p.stroke(mark[0], mark[1], mark[2]); p.strokeWeight(1.5);
        p.line(cx - r * sx, py(z(r)), cx + r * sx, py(z(r)));
        p.noStroke(); p.fill(fg[0], fg[1], fg[2], 200); p.textAlign(p.LEFT, p.BOTTOM);
        p.text('the equatorial slice, embedded: the star (bright), outside it (grey), the measuring sphere', ex0, H * 0.1);
        p.textAlign(p.CENTER, p.TOP);
        p.text('measured along the surface, the radius is longer than circumference/2π', cx, ey1 + 10);

        // right: the clock rate √g_tt and the pressure from the surface to the centre
        const gx0 = W * 0.56; const gx1 = W * 0.96; const gy0 = H * 0.18; const gy1 = H * 0.78;
        const gx = (x: number) => gx0 + x * (gx1 - gx0);
        p.stroke(fg[0], fg[1], fg[2], 70); p.strokeWeight(1);
        p.line(gx0, gy1, gx1, gy1); p.line(gx0, gy0, gx0, gy1);
        const n = star.r.length;
        const clock = ramp(pal, 0.6); const press = ramp(pal, 0.95);
        const pMax = Math.max(star.p[n - 1], 1e-300);
        p.noFill(); p.strokeWeight(2);
        p.stroke(clock[0], clock[1], clock[2]);
        p.beginShape();
        for (let i = 0; i < n; i++) p.vertex(gx(star.r[i]), gy1 - Math.exp(star.nu[i]) * (gy1 - gy0));
        p.endShape();
        p.stroke(press[0], press[1], press[2]);
        p.beginShape();
        for (let i = 0; i < n; i++) p.vertex(gx(star.r[i]), gy1 - (star.p[i] / pMax) * (gy1 - gy0));
        p.endShape();
        p.stroke(fg[0], fg[1], fg[2], 160); p.strokeWeight(1.5);
        for (let k = 0; k <= 16; k++) {
          const x = k / 16;
          p.circle(gx(x), gy1 - clockExact(s, x) * (gy1 - gy0), 6);
        }
        p.noStroke(); p.fill(fg[0], fg[1], fg[2], 200); p.textAlign(p.LEFT, p.BOTTOM);
        p.text('clock rate (rings: closed form) and pressure, a share of the centre\'s', gx0, H * 0.1);
        p.textAlign(p.LEFT, p.TOP);
        p.text('centre', gx0, gy1 + 6);
        p.textAlign(p.RIGHT, p.TOP);
        p.text('surface', gx1, gy1 + 6);

        const rows: Stat[] = [
          { label: 'compactness r_s/R', value: s.toExponential(4) },
          { label: 'excess radius at the measuring sphere, solved', value: `${st.ex.toExponential(8)} R` },
          { label: 'excess radius against the closed form, relative', value: exp(Math.abs(st.ex / st.exExact - 1)) },
          { label: 'excess radius against G·m(r)/3c², ratio', value: (st.ex / st.feynman).toFixed(12) },
          { label: 'pressure at the centre, solved', value: `${st.pc.toExponential(8)} ρc²` },
          { label: 'pressure at the centre against the closed form, relative', value: exp(Math.abs(st.pc / st.pcExact - 1)) },
          { label: 'clock rate at the centre, solved', value: st.clockC.toFixed(10) },
          { label: 'clock rate at the centre against (3√(1 − r_s/R) − 1)/2, relative', value: exp(Math.abs(st.clockC / st.clockCExact - 1)) },
          { label: 'clock rate at the measuring sphere against the closed form, relative', value: exp(Math.abs(st.clockR / st.clockRExact - 1)) },
          { label: 'clock rate at the surface, √(1 − r_s/R)', value: Math.sqrt(1 - s).toFixed(10) },
          { label: 'steps', value: `${SIMPSON} Simpson intervals, ${RK4} RK4 steps on each leg` },
        ];
        ctx.stats(rows);
      },
    };
  },
};

export default curvedSpacetime;
