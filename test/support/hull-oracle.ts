// An oracle for the convex hull packages (gift-wrapping, graham-scan): Andrew's monotone chain,
// an algorithm neither package nor kernel uses (it sorts by x, not by angle, and walks from both
// ends), keeping only strict corners, then turned to start at the lowest point (the leftmost of
// the lowest), counter-clockwise. Also the plate's point inputs on integers.
import { makeInput } from '../../src/engines/geometry/input';

export type P = [number, number];

const cross = (o: P, a: P, b: P) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);

/** The hull's corners, counter-clockwise from the lowest point. */
export function monotoneChain(points: readonly P[]): P[] {
  const pts = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (list: P[]) => {
    const out: P[] = [];
    for (const p of list) {
      while (out.length >= 2 && cross(out[out.length - 2], out[out.length - 1], p) <= 0) out.pop();
      out.push(p);
    }
    out.pop();
    return out;
  };
  const hull = [...half(pts), ...half([...pts].reverse())];
  let start = 0;
  hull.forEach((p, i) => {
    if (p[1] < hull[start][1] || (p[1] === hull[start][1] && p[0] < hull[start][0])) start = i;
  });
  return [...hull.slice(start), ...hull.slice(0, start)];
}

/** The engine's point inputs on integers (the circle's 1/1024 grid scaled by 1024). */
export function* hullInputs(sizes = [3, 4, 30, 160]): Generator<P[]> {
  for (const shape of ['uniform', 'clustered', 'circle', 'disk', 'lattice']) {
    const unit = shape === 'circle' ? 1024 : 1;
    for (const n of sizes) {
      for (const seed of [4242, 7]) {
        yield makeInput('points', shape, n, seed).points.map((p) => [p.x * unit, p.y * unit]);
      }
    }
  }
}

/** The reference request both hull packages share: a pentagon with points along its edges. */
export const HULL_REFERENCE: P[] = [
  [3, 1], [0, 0], [4, 0], [8, 0], [10, 4], [8, 4], [8, 8], [4, 8], [0, 8], [0, 4], [4, 4], [2, 6], [6, 2],
];
/** Its hull, read off the drawing: (4, 0) and (0, 4) lie inside edges, the rest inside. */
export const HULL_REFERENCE_CORNERS: P[] = [[0, 0], [8, 0], [10, 4], [8, 8], [0, 8]];
