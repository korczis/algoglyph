// Atmospheric electricity: the fair-weather field and the global circuit. The ionosphere, held some
// 270 kV above the ground by the world's thunderstorms, leaks a current through the air everywhere
// else; the plate solves the steady current between the two spheres on a grid of shells and reads
// the field at the ground, the potential at a probe altitude and the circuit's relaxation time
// against closed forms: the exponential-integral resistance of an exponential conductivity profile,
// and the leaky spherical capacitor whose R·C is ε₀/σ. A still.
import { mix, paletteParam, ramp } from '../../../src/core/palette';
import { num, str, type PlateCode, type Stat } from '../../../src/core/plate';
import { capacitance, EARTH_RADIUS, EPS0, resistance, solve } from './circuit';

/** Shells per conductivity scale height (per an eighth of the column when the air is uniform), and
 * the fewest shells either side of the probe. */
const PER_SCALE = 32;
const MIN_SHELLS = 16;

const exp = (x: number) => x.toExponential(2);

/** Everything a setting fixes, computed once per change of the controls; `refine` divides the
 * shells (the tests halve them). Altitudes in km and the potential in kV, as the controls are. */
export function columnOf(profile: string, log10s0: number, hKm: number, topKm: number, vKv: number, probeKm: number, refine = 1) {
  const uniform = profile === 'uniform';
  const sigma0 = 10 ** log10s0;
  const h = hKm * 1e3; const top = topKm * 1e3; const v = vKv * 1e3;
  const zp = Math.min(probeKm, topKm) * 1e3;
  const scale = uniform ? top / 8 : h;
  const shells = (len: number) => Math.max(MIN_SHELLS, Math.ceil((len / scale) * PER_SCALE)) * refine;
  const col = solve(sigma0, h, uniform, top, v, zp, shells(zp), shells(top - zp));
  const a = EARTH_RADIUS;
  const area = 4 * Math.PI * a * a;
  const field = col.current / (area * sigma0);
  const rTotal = resistance(sigma0, h, uniform, 0, top);
  const fieldExact = v / (rTotal * area * sigma0);
  const probe = col.phi[col.probe];
  const probeExact = (v * resistance(sigma0, h, uniform, 0, zp)) / rTotal;
  const rSolved = v / col.current;
  const c = capacitance(top);
  return { uniform, sigma0, h, top, v, zp, col, area, field, fieldExact, probe, probeExact, rSolved, c, tau: rSolved * c, tauLocal: EPS0 / sigma0 };
}

export const atmosphericElectricity: PlateCode = {
  id: 'atmospheric-electricity',
  mode: '2d',
  aspect: 16 / 10,
  params: [
    { kind: 'select', key: 'profile', label: 'Conductivity of the air', value: 'exponential', options: [
      { value: 'exponential', label: 'rising exponentially with altitude' },
      { value: 'uniform', label: 'uniform' },
    ] },
    { kind: 'range', key: 's0', label: 'Conductivity at the ground, log₁₀ σ₀ (S/m)', min: -14.5, max: -13, step: 0.05, value: -13.7 },
    { kind: 'range', key: 'h', label: 'Conductivity scale height (km)', min: 1, max: 12, step: 0.1, value: 3.1 },
    { kind: 'range', key: 'top', label: 'Altitude of the ionosphere (km)', min: 30, max: 90, step: 1, value: 55 },
    { kind: 'range', key: 'v', label: 'Potential of the ionosphere (kV)', min: 150, max: 400, step: 5, value: 270 },
    { kind: 'range', key: 'probe', label: 'Probe altitude (km)', min: 0.5, max: 30, step: 0.1, value: 7.3 },
    paletteParam('ember'),
  ],
  pace: { kind: 'still', why: 'a steady current: in fair weather the field and the leak do not change, so the column is solved once when the controls change and drawn as it stands' },
  create(p, ctx) {
    const params = ctx.params;
    let sig = '';
    let s: ReturnType<typeof columnOf>;
    return {
      setup() {},
      draw() {
        const now = [str(params, 'profile'), ...['s0', 'h', 'top', 'v', 'probe'].map((k) => num(params, k))].join('|');
        if (now !== sig) {
          sig = now;
          s = columnOf(str(params, 'profile'), num(params, 's0'), num(params, 'h'), num(params, 'top'), num(params, 'v'), num(params, 'probe'));
        }
        const { col, top, v } = s;
        const W = ctx.width; const H = ctx.height;
        const pal = ctx.palette();
        const fg = ctx.fg;
        p.background(ctx.bg[0], ctx.bg[1], ctx.bg[2]);
        p.textSize(Math.max(11, Math.min(15, W * 0.018)));
        // three profiles against altitude, ground at the bottom: conductivity (log), potential,
        // field (log); each panel's horizontal axis is its own
        const y0 = H * 0.86; const y1 = H * 0.14;
        const py = (z: number) => y0 - (z / top) * (y0 - y1);
        const n = col.z.length;
        const sigma = (z: number) => (s.uniform ? s.sigma0 : s.sigma0 * Math.exp(z / s.h));
        const fieldAt = (i: number) => (col.phi[i + 1] - col.phi[i]) / (col.z[i + 1] - col.z[i]);
        const panels: { x0: number; x1: number; title: string; at: (i: number) => number; lo: number; hi: number; c: number }[] = [];
        const lsLo = Math.log10(sigma(0)); const lsHi = Math.log10(sigma(top));
        panels.push({ x0: W * 0.05, x1: W * 0.3, title: 'conductivity, log scale', at: (i) => Math.log10(sigma(col.z[i])), lo: lsLo, hi: lsHi === lsLo ? lsLo + 1 : lsHi, c: 0.25 });
        panels.push({ x0: W * 0.38, x1: W * 0.63, title: 'potential, 0 to V', at: (i) => col.phi[i], lo: 0, hi: v, c: 0.55 });
        const leHi = Math.log10(Math.abs(fieldAt(0)));
        const leLo = Math.log10(Math.abs(fieldAt(n - 2)));
        panels.push({ x0: W * 0.71, x1: W * 0.96, title: 'field, log scale', at: (i) => Math.log10(Math.abs(fieldAt(Math.min(i, n - 2)))), lo: leLo === leHi ? leHi - 1 : leLo, hi: leHi, c: 0.85 });
        const axis = mix(ctx.bg, ctx.fg, 0.3);
        const stride = Math.max(1, Math.floor(n / 600));
        for (const q of panels) {
          p.stroke(axis[0], axis[1], axis[2]); p.strokeWeight(1);
          p.line(q.x0, y0, q.x1, y0); p.line(q.x0, y0, q.x0, y1);
          const c = ramp(pal, q.c);
          p.stroke(c[0], c[1], c[2]); p.strokeWeight(2); p.noFill();
          p.beginShape();
          for (let i = 0; i < n; i += stride) p.vertex(q.x0 + ((q.at(i) - q.lo) / (q.hi - q.lo)) * (q.x1 - q.x0), py(col.z[i]));
          p.vertex(q.x0 + ((q.at(n - 1) - q.lo) / (q.hi - q.lo)) * (q.x1 - q.x0), py(col.z[n - 1]));
          p.endShape();
          p.noStroke(); p.fill(fg[0], fg[1], fg[2], 200); p.textAlign(p.LEFT, p.BOTTOM);
          p.text(q.title, q.x0, y1 - 6);
        }
        // the probe altitude across all three
        const pc = ramp(pal, 0.05);
        p.stroke(pc[0], pc[1], pc[2], 180); p.strokeWeight(1);
        p.line(W * 0.05, py(s.zp), W * 0.96, py(s.zp));
        p.noStroke(); p.fill(fg[0], fg[1], fg[2], 200); p.textAlign(p.LEFT, p.TOP);
        p.text(`ground; the ionosphere at ${(top / 1e3).toFixed(0)} km`, W * 0.05, y0 + 6);

        const rows: Stat[] = [
          { label: 'fair-weather field at the ground, solved', value: `${s.field.toFixed(6)} V/m` },
          { label: 'ground field against the closed form, relative', value: exp(Math.abs(s.field / s.fieldExact - 1)) },
          { label: 'potential at the probe, solved', value: `${(s.probe / 1e3).toFixed(6)} kV` },
          { label: 'probe potential against the closed form, relative', value: exp(Math.abs(s.probe / s.probeExact - 1)) },
          { label: 'fair-weather current density', value: `${(s.field * s.sigma0 * 1e12).toFixed(4)} pA/m²` },
          { label: 'global current, over the Earth\'s area', value: `${col.current.toFixed(2)} A` },
          { label: 'global resistance, solved', value: `${s.rSolved.toFixed(3)} Ω` },
          { label: 'capacitance of the spherical capacitor', value: `${s.c.toFixed(6)} F` },
          { label: 'relaxation time R·C', value: `${s.tau.toFixed(4)} s` },
          { label: 'R·C against ε₀/σ₀, relative', value: exp(Math.abs(s.tau / s.tauLocal - 1)) },
          { label: 'relaxation time ε₀/σ at the ground', value: `${s.tauLocal.toFixed(4)} s` },
          { label: 'grid', value: `${(n - 1).toLocaleString('en')} shells, ${col.probe} below the probe` },
        ];
        ctx.stats(rows);
      },
    };
  },
};

export default atmosphericElectricity;
