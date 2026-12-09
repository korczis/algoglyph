// The shapes of shape-moments as polygons, their closed forms, and the measurements the plate
// makes: the centroid and second moments integrated over the polygon (./polygon.ts), each against
// the shape's own formula from the declared controls, and the moment about a pivot integrated
// directly against the parallel-axis theorem.
import { moments, type Moments } from './polygon';

export type ShapeId = 'rectangle' | 'triangle' | 'disc' | 'annulus';

export interface Setting {
  shape: ShapeId;
  width: number;
  height: number;
  /** Where the triangle's apex stands over its base, as a fraction of the base from its start. */
  apex: number;
  radius: number;
  /** The annulus's inner radius as a fraction of the outer. */
  inner: number;
  sides: number;
  /** The shape's rotation about the origin, in degrees. */
  rotation: number;
  /** The pivot's distance from the centroid and its bearing, in degrees. */
  pivot: number;
  bearing: number;
}

export interface Rings { xs: Float64Array[]; ys: Float64Array[] }

const deg = Math.PI / 180;

/** Where the rectangle and the triangle start, in their own frame: off the origin, so that no
 * vertex sits on it and every edge's cross product counts. */
export const CORNER: [number, number] = [1, 0.5];

/** The shape's rings in its own frame: the rectangle and triangle from CORNER along +x, the
 * round shapes centred at (R, R); the annulus's hole wound clockwise so its area subtracts. */
function local(s: Setting, sides = s.sides): [number, number][][] {
  const [a, b] = CORNER;
  if (s.shape === 'rectangle') return [[[a, b], [a + s.width, b], [a + s.width, b + s.height], [a, b + s.height]]];
  if (s.shape === 'triangle') return [[[a, b], [a + s.width, b], [a + s.apex * s.width, b + s.height]]];
  const ring = (r: number, dir: number): [number, number][] => Array.from({ length: sides }, (_, k) => {
    const t = (dir * 2 * Math.PI * k) / sides;
    return [s.radius + r * Math.cos(t), s.radius + r * Math.sin(t)] as [number, number];
  });
  const out = [ring(s.radius, 1)];
  if (s.shape === 'annulus') out.push(ring(s.inner * s.radius, -1));
  return out;
}

/** The shape's rings rotated by `rotation` about the origin and moved by (−dx, −dy). */
export function rings(s: Setting, dx = 0, dy = 0, sides = s.sides): Rings {
  const c = Math.cos(s.rotation * deg); const sn = Math.sin(s.rotation * deg);
  const xs: Float64Array[] = []; const ys: Float64Array[] = [];
  for (const ring of local(s, sides)) {
    xs.push(Float64Array.from(ring, ([x, y]) => c * x - sn * y - dx));
    ys.push(Float64Array.from(ring, ([x, y]) => sn * x + c * y - dy));
  }
  return { xs, ys };
}

export interface Closed {
  area: number;
  cx: number;
  cy: number;
  /** Polar moment about the centroid, ∫r² dA. */
  jc: number;
  /** Moment about the centroidal axis along the base (the rotated +x), ∫(distance)² dA. */
  axis: number;
  /** For the round shapes: the polar moment of the disc or annulus the polygon approaches. */
  round?: number;
}

/** The closed forms, from the controls alone. The round shapes are regular n-gons, whose area
 * (n/2)R²·sin(2π/n) and polar moment (n R⁴/12)·sin(2π/n)·(2 + cos(2π/n)) are exact. */
export function closedForm(s: Setting): Closed {
  const c = Math.cos(s.rotation * deg); const sn = Math.sin(s.rotation * deg);
  const turn = (x: number, y: number) => [c * x - sn * y, sn * x + c * y];
  if (s.shape === 'rectangle') {
    const area = s.width * s.height;
    const [cx, cy] = turn(CORNER[0] + s.width / 2, CORNER[1] + s.height / 2);
    return { area, cx, cy, jc: (area * (s.width ** 2 + s.height ** 2)) / 12, axis: (s.width * s.height ** 3) / 12 };
  }
  if (s.shape === 'triangle') {
    const b = s.width; const h = s.height; const ax = s.apex * b;
    const area = (b * h) / 2;
    const [cx, cy] = turn(CORNER[0] + (b + ax) / 3, CORNER[1] + h / 3);
    // about the centroid, a triangle's polar moment is A·(a² + b² + c²)/36 over its sides
    const sides2 = b * b + (ax * ax + h * h) + ((b - ax) ** 2 + h * h);
    return { area, cx, cy, jc: (area * sides2) / 36, axis: (b * h ** 3) / 36 };
  }
  const n = s.sides; const R = s.radius; const r = s.shape === 'annulus' ? s.inner * R : 0;
  const t = (2 * Math.PI) / n;
  const area = (n / 2) * Math.sin(t) * (R * R - r * r);
  const jc = (n / 12) * Math.sin(t) * (2 + Math.cos(t)) * (R ** 4 - r ** 4);
  const [cx, cy] = turn(R, R);
  // a regular polygon's second moment is the same about every centroidal axis: half the polar
  return { area, cx, cy, jc, axis: jc / 2, round: (Math.PI / 2) * (R ** 4 - r ** 4) };
}

export interface Measured {
  /** About the origin. */
  origin: Moments;
  area: number;
  cx: number;
  cy: number;
  /** About the centroid, integrated over the polygon moved there. */
  centred: Moments;
  jc: number;
  axis: number;
  /** The principal moments about the centroid (larger first) and the first one's direction. */
  principal: [number, number];
  angle: number;
  /** The pivot, and the polar moment about it integrated over the polygon moved there. */
  px: number;
  py: number;
  jp: number;
}

/** Integrate the shape about the origin, about its centroid and about the pivot. */
export function measure(s: Setting, sides = s.sides): Measured {
  const origin = moments(...ringsOf(rings(s, 0, 0, sides)));
  const area = origin.area;
  const cx = origin.sx / area; const cy = origin.sy / area;
  const centred = moments(...ringsOf(rings(s, cx, cy, sides)));
  const jc = centred.xx + centred.yy;
  const c = Math.cos(s.rotation * deg); const sn = Math.sin(s.rotation * deg);
  // ∫(−x sin θ + y cos θ)² dA: the squared distance from the axis through the centroid along θ
  const axis = centred.xx * sn * sn + centred.yy * c * c - 2 * centred.xy * sn * c;
  // the inertia tensor about the centroid [[∫y², −∫xy], [−∫xy, ∫x²]] and its eigenvalues
  const mean = jc / 2;
  const half = Math.hypot((centred.yy - centred.xx) / 2, centred.xy);
  const angle = 0.5 * Math.atan2(-2 * centred.xy, centred.yy - centred.xx);
  const px = cx + s.pivot * Math.cos(s.bearing * deg);
  const py = cy + s.pivot * Math.sin(s.bearing * deg);
  const about = moments(...ringsOf(rings(s, px, py, sides)));
  return { origin, area, cx, cy, centred, jc, axis, principal: [mean + half, mean - half], angle, px, py, jp: about.xx + about.yy };
}

function ringsOf(r: Rings): [Float64Array[], Float64Array[]] { return [r.xs, r.ys]; }
