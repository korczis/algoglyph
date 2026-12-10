// Superconductivity: London's penetration of a magnetic field into a superconducting slab. The
// London equation B'' = B/λ² is solved across the slab on a grid, with a different applied field
// at each face, and read against its closed form, the sinh profile (the cosh one when the faces
// agree), the field at the middle, the flux let in and the decay length at the face. A still.
import { mix, paletteParam, ramp } from '../../../src/core/palette';
import { num, type PlateCode, type Stat } from '../../../src/core/plate';
import { depthAt, exact, londonDepth, MU0, solve } from './london';

/** Grid nodes per London depth. */
const PER_DEPTH = 16;
/** Fewest nodes across the slab, so a thin slab is still resolved. */
const MIN_NODES = 33;

const exp = (x: number) => x.toExponential(2);

/** Everything a setting fixes, computed once per change of the controls; `refine` divides the grid's
 * spacing (the tests halve it). */
export function slabOf(log10ns: number, t: number, d: number, bl: number, br: number, refine = 1) {
  const lambda0 = londonDepth(10 ** log10ns);
  const lambda = depthAt(lambda0, t);
  // an odd count puts a node at the middle of the slab
  const half = Math.max((MIN_NODES - 1) / 2, Math.ceil((d / lambda) * PER_DEPTH / 2)) * refine;
  const nodes = 2 * half + 1;
  const s = solve(lambda, d, bl, br, nodes);
  const scale = Math.max(Math.abs(bl), Math.abs(br)) || 1;
  let worst = 0;
  for (let i = 0; i < nodes; i++) {
    const e = Math.abs(s.b[i] - exact(s.x[i], lambda, d, bl, br)) / scale;
    if (e > worst) worst = e;
  }
  // the flux let in per metre of the slab's width, by the trapezoid rule over the solved field
  let flux = 0;
  for (let i = 1; i < nodes; i++) flux += 0.5 * (s.b[i - 1] + s.b[i]) * s.h;
  const fluxExact = lambda * (bl + br) * Math.tanh(d / (2 * lambda));
  const mid = s.b[half];
  const midExact = (bl + br) / (2 * Math.cosh(d / (2 * lambda)));
  // the decay length the grid shows at the left face, from its first step: h / ln(B₀/B₁)
  const decay = s.b[0] > 0 && s.b[1] > 0 ? s.h / Math.log(s.b[0] / s.b[1]) : NaN;
  return { lambda0, lambda, nodes, s, worst, flux, fluxExact, mid, midExact, decay };
}

export const superconductivity: PlateCode = {
  id: 'superconductivity',
  mode: '2d',
  aspect: 16 / 10,
  params: [
    { kind: 'range', key: 'ns', label: 'Superelectrons at zero temperature, log₁₀ n_s (m⁻³)', min: 27.5, max: 29.5, step: 0.05, value: 28.6 },
    { kind: 'range', key: 't', label: 'Temperature, a share of T_c', min: 0, max: 0.97, step: 0.01, value: 0.62 },
    { kind: 'range', key: 'd', label: 'Slab thickness (nm)', min: 10, max: 2000, step: 5, value: 340 },
    { kind: 'range', key: 'bl', label: 'Applied field at the left face (mT)', min: 0, max: 100, step: 1, value: 40 },
    { kind: 'range', key: 'br', label: 'Applied field at the right face (mT)', min: 0, max: 100, step: 1, value: 15 },
    paletteParam('abyss'),
  ],
  pace: { kind: 'still', why: 'a steady field in a steady supercurrent: the London equation has no time in it, so the slab is solved once when the controls change and drawn as it stands' },
  create(p, ctx) {
    const params = ctx.params;
    let sig = '';
    let s: ReturnType<typeof slabOf>;
    return {
      setup() {},
      draw() {
        const keys = ['ns', 't', 'd', 'bl', 'br'].map((k) => num(params, k));
        const now = keys.join('|');
        if (now !== sig) {
          sig = now;
          s = slabOf(keys[0], keys[1], keys[2], keys[3], keys[4]);
        }
        const { lambda, s: slab } = s;
        const d = keys[2]; const bl = keys[3]; const br = keys[4];
        const W = ctx.width; const H = ctx.height;
        const pal = ctx.palette();
        const fg = ctx.fg;
        p.background(ctx.bg[0], ctx.bg[1], ctx.bg[2]);
        p.textSize(Math.max(11, Math.min(15, W * 0.018)));
        // the slab in the middle 60 % of the width, vacuum on either side
        const left = W * 0.2; const right = W * 0.8;
        const px = (x: number) => left + ((x + d / 2) / d) * (right - left);
        const top = H * 0.12; const bot = H * 0.62;
        const bmax = Math.max(bl, br, 1);
        const py = (b: number) => bot - (b / bmax) * (bot - top);
        const slabFill = mix(ctx.bg, ramp(pal, 0.5), 0.18);
        p.noStroke(); p.fill(slabFill[0], slabFill[1], slabFill[2]);
        p.rect(left, top - 8, right - left, bot - top + 16);
        // the applied fields outside, flat in vacuum
        const c0 = ramp(pal, 0.8);
        p.stroke(c0[0], c0[1], c0[2]); p.strokeWeight(2);
        p.line(W * 0.06, py(bl), left, py(bl));
        p.line(right, py(br), W * 0.94, py(br));
        // the solved field inside, and the closed form every few nodes as rings
        p.noFill();
        p.beginShape();
        const n = slab.x.length;
        const stride = Math.max(1, Math.floor(n / 800));
        for (let i = 0; i < n; i += stride) p.vertex(px(slab.x[i]), py(slab.b[i]));
        p.vertex(px(slab.x[n - 1]), py(slab.b[n - 1]));
        p.endShape();
        const c1 = ramp(pal, 0.3);
        p.stroke(c1[0], c1[1], c1[2]); p.strokeWeight(1.5);
        for (let k = 0; k <= 24; k++) {
          const x = -d / 2 + (d * k) / 24;
          p.circle(px(x), py(exact(x, lambda, d, bl, br)), 7);
        }
        // the supercurrent density J = −B'/μ₀, by central differences, below
        const cy = H * 0.84; const ch = H * 0.1;
        const jOf = (i: number) => -(slab.b[i + 1] - slab.b[i - 1]) / (2 * slab.h);
        let jmax = 1e-300;
        for (let i = 1; i < n - 1; i++) jmax = Math.max(jmax, Math.abs(jOf(i)));
        p.stroke(fg[0], fg[1], fg[2], 60); p.strokeWeight(1);
        p.line(left, cy, right, cy);
        const c2 = ramp(pal, 0.55);
        p.stroke(c2[0], c2[1], c2[2]); p.strokeWeight(2);
        p.beginShape();
        for (let i = 1; i < n - 1; i += stride) p.vertex(px(slab.x[i]), cy - (jOf(i) / jmax) * ch);
        p.endShape();
        p.noStroke(); p.fill(fg[0], fg[1], fg[2], 200);
        p.textAlign(p.LEFT, p.BOTTOM);
        p.text('B inside the slab, solved (line) and closed form (rings); applied fields outside', W * 0.06, top - 12);
        p.text('supercurrent density J = −(1/μ₀) dB/dx, a share of its largest', left, cy - ch - 4);
        p.textAlign(p.CENTER, p.TOP);
        p.text(`slab ${d} nm, λ = ${lambda.toFixed(2)} nm`, (left + right) / 2, bot + 12);

        // A/m² from mT/nm: 1 mT/nm = 1e6 T/m
        const jFace = (Math.abs(slab.b[1] - slab.b[0]) / slab.h) * 1e6 / MU0;
        const rel = (a: number, b: number) => (b !== 0 && Number.isFinite(a) ? exp(Math.abs(a / b - 1)) : 'no field to compare');
        const rows: Stat[] = [
          { label: 'London depth at zero temperature', value: `${s.lambda0.toFixed(4)} nm` },
          { label: 'London depth at this temperature', value: `${lambda.toFixed(4)} nm` },
          { label: 'field, solved against the closed form, largest share', value: exp(s.worst) },
          { label: 'field at the middle, solved', value: `${s.mid.toExponential(6)} mT` },
          { label: 'field at the middle against (B₁ + B₂)/2cosh(d/2λ), relative', value: rel(s.mid, s.midExact) },
          { label: 'flux let in, solved', value: `${(s.flux * 1e-12).toExponential(6)} Wb per metre of width` },
          { label: 'flux let in against λ(B₁ + B₂)·tanh(d/2λ), relative', value: rel(s.flux, s.fluxExact) },
          { label: 'decay length at the left face, solved', value: Number.isFinite(s.decay) ? `${s.decay.toFixed(4)} nm` : 'no field at the left face' },
          { label: 'decay length at the left face against λ, relative', value: rel(s.decay, lambda) },
          { label: 'supercurrent density at the left face', value: `${jFace.toExponential(3)} A/m²` },
          { label: 'grid', value: `${n.toLocaleString('en')} nodes, ${slab.h.toFixed(3)} nm apart` },
        ];
        ctx.stats(rows);
      },
    };
  },
};

export default superconductivity;
