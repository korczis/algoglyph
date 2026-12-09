// Symmetry under a mirror: a handed helix of beads moving along it, carrying a current, and its
// image in a plane of your choosing. The image is built by reflecting the beads' positions and
// velocities and nothing else; momentum, angular momentum, the current's field, the bonds' triple
// product and the nearest rotation back onto the helix are then computed on it afresh and read
// against the sign rules (polar M·v, axial −M·v, pseudoscalar −s) and closed forms. A still.
import { mix, paletteParam, ramp } from '../../../src/core/palette';
import { num, type PlateCode, type Stat } from '../../../src/core/plate';
import {
  angularMomentum, biotSavart, bondTriple, centroid, helix, helixTriple, mirrorDistance, mirrorPoint,
  momentum, norm, normalOf, reflectLinear, reflectPoints, reflectVectors, sub, superpose, type V3,
} from './mirror';

/** Where the field is probed, beside the helix's axis, off every symmetry plane of the default. */
export const PROBE: V3 = [0.45, -0.3, 0.2];

const exp = (x: number) => x.toExponential(2);
const neg = (v: V3): V3 => [-v[0], -v[1], -v[2]];
/** |a − b| / |b|, or |a − b| when b vanishes (a flat helix has no momentum to compare with). */
const rel = (a: V3, b: V3) => { const d = norm(sub(a, b)); const s = norm(b); return s > 0 ? d / s : d; };

/** Everything a setting fixes, computed once per change of the controls. */
export function mirrorOf(turns: number, perTurn: number, pitch: number, azimuth: number, elevation: number, offset: number) {
  const h = helix(turns, perTurn, pitch);
  const n = normalOf(azimuth, elevation);
  // the image: positions and velocities reflected, and nothing else carried over
  const beads = reflectPoints(h.beads, n, offset);
  const velocities = reflectVectors(h.velocities, n);
  const wire = reflectPoints(h.wire, n, offset);
  const probe = mirrorPoint(PROBE, n, offset);
  // on the helix, from the controls: P in closed form, L and B summed over the declared shape
  const s = Math.hypot(1, h.c);
  const P: V3 = [0, 0, (turns * perTurn * h.c) / s];
  const L = angularMomentum(h.beads, h.velocities);
  const B = biotSavart(h.wire, PROBE);
  const centre = biotSavart(h.wire, centroid(h.beads));
  const flat = 2 * turns * perTurn * Math.tan(Math.PI / perTurn);
  const triple = helixTriple(h.c, h.delta);
  // on the image, computed afresh
  const Pi = momentum(velocities);
  const Li = angularMomentum(beads, velocities);
  const Bi = biotSavart(wire, probe);
  const ti = bondTriple(beads);
  const fit = superpose(h.beads, beads);
  return {
    h, n, beads, wire, probe, P, L, B, Pi, Li, Bi, ti, triple, fit,
    polar: rel(Pi, reflectLinear(P, n)),
    axial: rel(Li, neg(reflectLinear(L, n))),
    field: rel(Bi, neg(reflectLinear(B, n))),
    centreField: centre[2], flat,
    handed: triple !== 0 ? Math.abs(ti / -triple - 1) : Math.abs(ti),
    oracleDistance: mirrorDistance(h.beads),
  };
}

export const symmetryMirror: PlateCode = {
  id: 'symmetry-mirror',
  mode: '2d',
  aspect: 16 / 10,
  params: [
    { kind: 'range', key: 'pitch', label: 'Rise per turn, in radii (negative: left-handed)', min: -4, max: 4, step: 0.05, value: 0.8 },
    { kind: 'range', key: 'turns', label: 'Turns', min: 1, max: 8, step: 1, value: 3 },
    { kind: 'range', key: 'beads', label: 'Beads per turn', min: 3, max: 48, step: 1, value: 12 },
    { kind: 'range', key: 'azimuth', label: 'Mirror normal, azimuth (°)', min: 0, max: 180, step: 1, value: 35 },
    { kind: 'range', key: 'elevation', label: 'Mirror normal, elevation (°)', min: -90, max: 90, step: 1, value: 25 },
    { kind: 'range', key: 'offset', label: 'Mirror plane, distance from the centre (radii)', min: -3, max: 3, step: 0.05, value: 1.6 },
    { kind: 'range', key: 'view', label: 'Turn the view (°)', min: 0, max: 360, step: 1, value: 300 },
    paletteParam('spectral'),
  ],
  pace: { kind: 'still', why: 'a diagram of the controls: the image is reflected and measured once when they change, and nothing in it moves' },
  create(p, ctx) {
    const params = ctx.params;
    let sig = '';
    let m: ReturnType<typeof mirrorOf>;
    return {
      setup() {},
      draw() {
        const keys = ['turns', 'beads', 'pitch', 'azimuth', 'elevation', 'offset'] as const;
        const vals = keys.map((k) => num(params, k));
        const now = vals.join('|');
        if (now !== sig) { sig = now; m = mirrorOf(Math.round(vals[0]), Math.round(vals[1]), vals[2], vals[3], vals[4], vals[5]); }
        const W = ctx.width; const H = ctx.height;
        const pal = ctx.palette(); const fg = ctx.fg;
        p.background(ctx.bg[0], ctx.bg[1], ctx.bg[2]);
        p.textSize(Math.max(11, Math.min(15, W * 0.018)));

        // an oblique view: turned about z by the view angle, tilted 20° towards the reader
        const yaw = (num(params, 'view') * Math.PI) / 180; const tilt = (20 * Math.PI) / 180;
        const all = [...m.h.wire, ...m.wire];
        let lo = Infinity; let hi = -Infinity;
        const raw = (v: V3) => {
          const x = Math.cos(yaw) * v[0] - Math.sin(yaw) * v[1];
          const y = Math.sin(yaw) * v[0] + Math.cos(yaw) * v[1];
          return [x, Math.cos(tilt) * v[2] - Math.sin(tilt) * y] as const;
        };
        for (const v of all) { const [x, y] = raw(v); lo = Math.min(lo, x, y); hi = Math.max(hi, x, y); }
        const pad = 0.6; const k = Math.min(W * 0.62, H * 0.86) / (hi - lo + 2 * pad);
        const mid = all.reduce((acc, v) => { const [x, y] = raw(v); return [acc[0] + x / all.length, acc[1] + y / all.length]; }, [0, 0]);
        const cx = W * 0.34; const cy = H * 0.5;
        const scr = (v: V3) => { const [x, y] = raw(v); return [cx + (x - mid[0]) * k, cy - (y - mid[1]) * k] as const; };
        const chain = (pts: V3[], c: [number, number, number]) => {
          p.noFill(); p.stroke(c[0], c[1], c[2]); p.strokeWeight(2); p.beginShape();
          for (const v of pts) { const [x, y] = scr(v); p.vertex(x, y); }
          p.endShape();
        };
        const arrow = (from: V3, dir: V3, len: number, c: [number, number, number]) => {
          const s = norm(dir); if (s === 0) return;
          const to: V3 = [from[0] + (dir[0] / s) * len, from[1] + (dir[1] / s) * len, from[2] + (dir[2] / s) * len];
          const [x0, y0] = scr(from); const [x1, y1] = scr(to);
          p.stroke(c[0], c[1], c[2]); p.strokeWeight(2.5); p.line(x0, y0, x1, y1);
          const a = Math.atan2(y1 - y0, x1 - x0);
          p.line(x1, y1, x1 - 9 * Math.cos(a - 0.45), y1 - 9 * Math.sin(a - 0.45));
          p.line(x1, y1, x1 - 9 * Math.cos(a + 0.45), y1 - 9 * Math.sin(a + 0.45));
        };
        // the mirror plane, a square patch about the foot of the perpendicular from the centre
        const n = m.n; const d = num(params, 'offset');
        const u0: V3 = Math.abs(n[2]) < 0.9 ? [n[1], -n[0], 0] : [1, 0, 0];
        const un = norm(u0); const u: V3 = [u0[0] / un, u0[1] / un, u0[2] / un];
        const w: V3 = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
        const span = (hi - lo) * 0.45;
        const corner = (a: number, b: number): V3 => [d * n[0] + span * (a * u[0] + b * w[0]), d * n[1] + span * (a * u[1] + b * w[1]), d * n[2] + span * (a * u[2] + b * w[2])];
        p.noStroke(); p.fill(...mix(ctx.bg, fg, 0.12));
        p.beginShape();
        for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const [x, y] = scr(corner(a, b)); p.vertex(x, y); }
        p.endShape(p.CLOSE);
        chain(m.h.wire, ramp(pal, 0.2));
        chain(m.wire, ramp(pal, 0.8));
        const cA = centroid(m.h.beads); const cB = centroid(m.beads);
        const len = (hi - lo) * 0.22;
        arrow(cA, m.P, len, mix(ctx.bg, fg, 0.85)); arrow(cB, m.Pi, len, mix(ctx.bg, fg, 0.85));
        arrow(cA, m.L, len, ramp(pal, 0.5)); arrow(cB, m.Li, len, ramp(pal, 0.5));
        arrow(PROBE, m.B, len * 0.7, ramp(pal, 0.35)); arrow(m.probe, m.Bi, len * 0.7, ramp(pal, 0.35));
        p.noStroke(); p.fill(fg[0], fg[1], fg[2], 200); p.textAlign(p.LEFT, p.TOP);
        p.text('the helix, its image, momentum P (pale), angular momentum L and the field B at a probe', W * 0.02, H * 0.02);

        const rows: Stat[] = [
          { label: 'momentum of the image against M·P, relative', value: exp(m.polar) },
          { label: 'angular momentum of the image against −M·L, relative', value: exp(m.axial) },
          { label: 'field of the image at the mirrored probe against −M·B, relative', value: exp(m.field) },
          { label: 'bond triple product of the image against minus the helix\'s closed form, relative', value: exp(m.handed) },
          { label: 'bond triple product, helix and image', value: `${m.triple.toExponential(6)}, ${m.ti.toExponential(6)}` },
          { label: 'nearest rotation of the helix onto its image, rms distance', value: `${exp(m.fit.rms)} radii` },
          { label: 'nearest rotation against 2√(λ₃/N), relative', value: exp(m.oracleDistance > 0 ? Math.abs(m.fit.rms / m.oracleDistance - 1) : m.fit.rms) },
          { label: 'axial field at the centre against a flat coil\'s 2Tn·tan(π/n), relative', value: exp(Math.abs(m.centreField / m.flat - 1)) },
          { label: 'helicity P·L, helix and image', value: `${(m.P[0] * m.L[0] + m.P[1] * m.L[1] + m.P[2] * m.L[2]).toFixed(6)}, ${(m.Pi[0] * m.Li[0] + m.Pi[1] * m.Li[1] + m.Pi[2] * m.Li[2]).toFixed(6)}` },
        ];
        ctx.stats(rows);
      },
    };
  },
};

export default symmetryMirror;
