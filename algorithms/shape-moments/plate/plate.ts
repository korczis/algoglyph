// Shape moments: the area, centroid and second moments of a plane shape, integrated exactly over
// the polygon that draws it, edge by edge by Green's theorem. Each is read against the shape's
// own closed form from the controls, the polar moment about a pivot against the parallel-axis
// theorem, and the regular polygons' approach to the disc and the annulus against its order. A
// still diagram of the controls.
import { mix, paletteParam, ramp } from '../../../src/core/palette';
import { num, str, type Params, type PlateCode, type Stat } from '../../../src/core/plate';
import { closedForm, measure, rings, type Setting, type ShapeId } from './shapes';

export const R_AREA = 'area against the closed form, relative';
export const R_CENTROID = 'centroid against the closed form, distance over √area';
export const R_J = 'polar moment about the centroid against the closed form, relative';
export const R_AXIS = 'moment about the centroidal axis along the base against the closed form, relative';
export const R_PARALLEL = 'polar moment about the pivot, direct against J_c + A·d², relative';
export const R_ROUND = 'polar moment against the round shape\'s, relative';
export const R_ORDER = 'approach to the round shape, order measured from n and 2n sides';

const ROUND = ['disc', 'annulus'];
const FLAT = ['rectangle', 'triangle'];
const exp = (x: number) => x.toExponential(3);

export function settingOf(p: Params): Setting {
  return {
    shape: str(p, 'shape') as ShapeId,
    width: num(p, 'width'), height: num(p, 'height'), apex: num(p, 'apex'),
    radius: num(p, 'radius'), inner: num(p, 'inner'), sides: num(p, 'sides'),
    rotation: num(p, 'rotation'), pivot: num(p, 'pivot'), bearing: num(p, 'bearing'),
  };
}

/** Everything a setting fixes, computed once per change of the controls. */
export function momentsOf(s: Setting) {
  const m = measure(s);
  const c = closedForm(s);
  const rel = (a: number, b: number) => Math.abs(a / b - 1);
  const out = {
    m, c,
    area: rel(m.area, c.area),
    centroid: Math.hypot(m.cx - c.cx, m.cy - c.cy) / Math.sqrt(Math.abs(c.area)),
    jc: rel(m.jc, c.jc),
    axis: rel(m.axis, c.axis),
    parallel: rel(m.jp, m.jc + m.area * s.pivot * s.pivot),
    round: undefined as number | undefined,
    order: undefined as number | undefined,
  };
  if (c.round !== undefined) {
    const fine = measure(s, 2 * s.sides);
    out.round = rel(m.jc, c.round);
    out.order = Math.log2(out.round / rel(fine.jc, c.round));
  }
  return out;
}

export const shapeMoments: PlateCode = {
  id: 'shape-moments',
  mode: '2d',
  aspect: 16 / 10,
  params: [
    {
      kind: 'select', key: 'shape', label: 'Shape', value: 'rectangle', options: [
        { value: 'rectangle', label: 'Rectangle' },
        { value: 'triangle', label: 'Triangle' },
        { value: 'disc', label: 'Disc, as a regular polygon' },
        { value: 'annulus', label: 'Annulus, as two regular polygons' },
      ],
    },
    { kind: 'range', key: 'width', label: 'Width, or the triangle\'s base (m)', min: 0.5, max: 4, step: 0.05, value: 3, when: { key: 'shape', values: FLAT } },
    { kind: 'range', key: 'height', label: 'Height (m)', min: 0.5, max: 4, step: 0.05, value: 1.5, when: { key: 'shape', values: FLAT } },
    { kind: 'range', key: 'apex', label: 'Apex over the base, a fraction of it', min: -0.5, max: 1.5, step: 0.05, value: 0.3, when: { key: 'shape', values: ['triangle'] } },
    { kind: 'range', key: 'radius', label: 'Radius (m)', min: 0.5, max: 2, step: 0.05, value: 1.5, when: { key: 'shape', values: ROUND } },
    { kind: 'range', key: 'inner', label: 'Inner radius, a fraction of the outer', min: 0.1, max: 0.9, step: 0.05, value: 0.6, when: { key: 'shape', values: ['annulus'] } },
    { kind: 'range', key: 'sides', label: 'Sides of the polygon n', min: 3, max: 1024, step: 1, value: 64, when: { key: 'shape', values: ROUND } },
    { kind: 'range', key: 'rotation', label: 'Rotation about the origin (°)', min: 0, max: 360, step: 1, value: 30 },
    { kind: 'range', key: 'pivot', label: 'Pivot distance d from the centroid (m)', min: 0, max: 5, step: 0.05, value: 2 },
    { kind: 'range', key: 'bearing', label: 'Pivot bearing (°)', min: 0, max: 360, step: 1, value: 200 },
    paletteParam('riso'),
  ],
  pace: { kind: 'still', why: 'a diagram of the controls: the shape\'s integrals are computed once when a control changes, and nothing in it moves' },
  create(p, ctx) {
    const params = ctx.params;
    let sig = '';
    let k: ReturnType<typeof momentsOf>;
    let s: Setting;
    return {
      setup() {},
      draw() {
        s = settingOf(params);
        const now = JSON.stringify(s);
        if (now !== sig) { sig = now; k = momentsOf(s); }
        const { m } = k;
        const W = ctx.width; const H = ctx.height;
        const pal = ctx.palette();
        const fg = ctx.fg;
        p.background(ctx.bg[0], ctx.bg[1], ctx.bg[2]);
        p.textSize(Math.max(11, Math.min(14, W * 0.017)));
        const r = rings(s);
        // the view: the origin, the shape and the pivot, with a margin
        let x0 = Math.min(0, m.px); let x1 = Math.max(0, m.px); let y0 = Math.min(0, m.py); let y1 = Math.max(0, m.py);
        for (let i = 0; i < r.xs.length; i++) {
          for (let j = 0; j < r.xs[i].length; j++) {
            x0 = Math.min(x0, r.xs[i][j]); x1 = Math.max(x1, r.xs[i][j]);
            y0 = Math.min(y0, r.ys[i][j]); y1 = Math.max(y1, r.ys[i][j]);
          }
        }
        const span = Math.max(x1 - x0, y1 - y0) * 1.15 || 1;
        const k0 = Math.min(W, H) * 0.86 / span;
        const ox = W / 2 - ((x0 + x1) / 2) * k0; const oy = H / 2 + ((y0 + y1) / 2) * k0;
        const sx = (x: number) => ox + x * k0; const sy = (y: number) => oy - y * k0;
        // the axes through the origin
        p.stroke(...mix(ctx.bg, fg, 0.2)); p.strokeWeight(1);
        p.line(0, sy(0), W, sy(0)); p.line(sx(0), 0, sx(0), H);
        // the shape: the outer ring filled, the hole cut in the background colour
        const fill = ramp(pal, 0.15);
        for (let i = 0; i < r.xs.length; i++) {
          if (i === 0) { p.fill(fill[0], fill[1], fill[2], 150); p.stroke(...fill); } else { p.fill(ctx.bg[0], ctx.bg[1], ctx.bg[2]); p.stroke(...fill); }
          p.strokeWeight(1.5);
          p.beginShape();
          for (let j = 0; j < r.xs[i].length; j++) p.vertex(sx(r.xs[i][j]), sy(r.ys[i][j]));
          p.endShape(p.CLOSE);
        }
        // the principal axes through the centroid, their lengths as the radii of gyration
        const g1 = Math.sqrt(Math.abs(m.principal[0] / m.area)); const g2 = Math.sqrt(Math.abs(m.principal[1] / m.area));
        const ca = Math.cos(m.angle); const sa = Math.sin(m.angle);
        p.stroke(...ramp(pal, 0.55)); p.strokeWeight(2);
        p.line(sx(m.cx - ca * g1), sy(m.cy - sa * g1), sx(m.cx + ca * g1), sy(m.cy + sa * g1));
        p.line(sx(m.cx + sa * g2), sy(m.cy - ca * g2), sx(m.cx - sa * g2), sy(m.cy + ca * g2));
        // the pivot, joined to the centroid by d
        p.stroke(...ramp(pal, 0.85)); p.strokeWeight(1.5);
        p.line(sx(m.cx), sy(m.cy), sx(m.px), sy(m.py));
        p.noStroke(); p.fill(fg[0], fg[1], fg[2]);
        p.circle(sx(m.cx), sy(m.cy), 7);
        p.fill(...ramp(pal, 0.85)); p.circle(sx(m.px), sy(m.py), 9);
        p.fill(fg[0], fg[1], fg[2], 210); p.textAlign(p.LEFT, p.TOP);
        p.text('the centroid, its principal axes as long as the radii of gyration, and the pivot d away', 12, 10);
        p.textAlign(p.LEFT, p.BOTTOM);
        p.text('origin', sx(0) + 4, sy(0) - 4);

        const rows: Stat[] = [
          { label: 'area', value: `${m.area.toFixed(9)} m²` },
          { label: 'centroid', value: `(${m.cx.toFixed(9)}, ${m.cy.toFixed(9)}) m` },
          { label: 'polar moment about the centroid J_c', value: `${m.jc.toFixed(9)} m⁴` },
          { label: 'principal moments about the centroid', value: `${m.principal[0].toFixed(6)} and ${m.principal[1].toFixed(6)} m⁴` },
          { label: 'polar moment about the pivot', value: `${m.jp.toFixed(9)} m⁴` },
          { label: R_AREA, value: exp(k.area) },
          { label: R_CENTROID, value: exp(k.centroid) },
          { label: R_J, value: exp(k.jc) },
          { label: R_AXIS, value: exp(k.axis) },
          { label: R_PARALLEL, value: exp(k.parallel) },
          { label: R_ROUND, value: k.round === undefined ? 'only for the disc and the annulus' : k.round.toExponential(8) },
          { label: R_ORDER, value: k.order === undefined ? 'only for the disc and the annulus' : k.order.toFixed(6) },
        ];
        ctx.stats(rows);
      },
    };
  },
};

export default shapeMoments;
