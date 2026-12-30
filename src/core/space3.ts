// Points in space on a flat page, for plates and contract views: a fixed parallel projection of
// a scene, and the view straight along a line. Drawing only: no decision is taken from these numbers.
export type V3 = readonly [number, number, number];

export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 =>
  [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: V3): V3 => { const l = Math.sqrt(dot(a, a)); return [a[0] / l, a[1] / l, a[2] / l]; };

/** Two unit vectors e1, e2 square to `toViewer`, with e1 × e2 along it: what turns
 * counterclockwise in (e1, e2) turns so for an eye the vector points at. */
export function screen(toViewer: V3): [V3, V3] {
  const n = unit(toViewer);
  const [x, y, z] = n.map(Math.abs);
  // the axis least along n keeps the cross product away from zero; z is up when it can be
  const up: V3 = z <= 0.9 ? [0, 0, 1] : y <= x ? [0, 1, 0] : [1, 0, 0];
  const e1 = unit(cross(up, n));
  return [e1, cross(n, e1)];
}

/** From the scene to the fixed eye that `project` draws for. */
export const EYE: V3 = [4, -7, 3.5];
const [RIGHT, UP] = screen(EYE);

/** The scene from a fixed place, in front, to the right and a little above; z is up. */
export const project = (p: V3): [number, number] => [dot(p, RIGHT), dot(p, UP)];

/** The largest coordinate `alongOnGrid` takes: differences reach 2^26, their products 2^52 and the
 * difference of two products 2^53, so its test for parallel lines is exact. */
export const GRID = 2 ** 25;

/** What an eye sees that the first line points at: the first line is the origin; the second is
 * the point nearest to it (`foot`) and a unit direction, or no direction when it is parallel.
 * Integer coordinates of at most GRID in size only; between others no test here could tell
 * parallel from nearly parallel, so they are refused. */
export function alongOnGrid(first: readonly number[], second: readonly number[]): { foot: [number, number]; dir: [number, number] | null } {
  if (![...first, ...second].every((v) => Number.isInteger(v) && Math.abs(v) <= GRID)) throw new RangeError(`a line on the grid has integer coordinates of at most ${GRID} in size`);
  const at = (l: readonly number[], k: number): V3 => [l[k], l[k + 1], l[k + 2]];
  const a = at(first, 0), u = sub(at(first, 3), a), v = sub(at(second, 3), at(second, 0));
  const [e1, e2] = screen(u);
  const w = sub(at(second, 0), a);
  const c = [dot(w, e1), dot(w, e2)];
  const n = cross(u, v);
  if (n.every((t) => t === 0)) return { foot: [c[0], c[1]], dir: null };
  const d = [dot(v, e1), dot(v, e2)], l = Math.sqrt(d[0] * d[0] + d[1] * d[1]);
  const [dx, dy] = [d[0] / l, d[1] / l], t = c[0] * dx + c[1] * dy;
  return { foot: [c[0] - t * dx, c[1] - t * dy], dir: [dx, dy] };
}
