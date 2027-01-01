import { alongOnGrid, project, type V3 } from '../../../src/core/space3';
import { line, type GeometryKernel, type Line3, type Mark } from '../../../src/engines/geometry/trace';

export type Relation = 'counterclockwise' | 'clockwise' | 'meet' | 'parallel' | 'same';
export interface LinePair { i: number; j: number; side: number; relation: Relation }

const NOTE: Record<Relation, string> = {
  counterclockwise: 'counterclockwise', clockwise: 'clockwise', meet: 'they meet', parallel: 'parallel', same: 'one line',
};
// where the two panels stand: the scene left, the view along the first line right
const SCENE = { x: 490, y: 500, r: 440 };
const EYE = { x: 1300, y: 560, r: 290 };

// lines in one plane take the foreground colour: they pass on neither side
const colour = (r: Relation) => (r === 'counterclockwise' ? 0.85 : r === 'clockwise' ? 0.15 : undefined);

/** The direction b − a and the moment a × b, exact on the plate's integers. */
function coordinates([ax, ay, az, bx, by, bz]: Line3): number[] {
  return [bx - ax, by - ay, bz - az, ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
}

/** An arrow head at (x, y) pointing along the unit vector (dx, dy). */
const head = (x: number, y: number, dx: number, dy: number, s: number, c?: number): Mark =>
  ({ t: 'g', pts: [x + s * dx, y + s * dy, x - s * dx - 0.6 * s * dy, y - s * dy + 0.6 * s * dx, x - s * dx + 0.6 * s * dy, y - s * dy - 0.6 * s * dx], fill: true, c });

// Each line is reduced once to six numbers, its direction and its moment. Two lines are then
// compared by one sum of six products whose sign says on which side they pass; only when it is
// zero are the directions, and then the moments, compared for proportion. The right panel looks
// along the first line, which is why it shows as a dot: the second goes round it as the sign says.
export const kernel: GeometryKernel = {
  task: 'line-sides',
  input: 'lines3',
  n: { min: 2, max: 60, value: 8, step: 1, label: 'Lines' },
  counters: [['side', 'Side products'], ['mul', 'Multiplications'], ['passing', 'Passing pairs'], ['coplanar', 'Coplanar pairs']],
  scaling: [4, 8, 16, 32, 60],
  *run(g) {
    const L = g.input.lines;
    const ends = L.flatMap((l): V3[] => [[l[0], l[1], l[2]], [l[3], l[4], l[5]]]);
    const flat = ends.map(project);
    const span = (k: 0 | 1) => [Math.min(...flat.map((p) => p[k])), Math.max(...flat.map((p) => p[k]))];
    const [[x0, x1], [y0, y1]] = [span(0), span(1)];
    const s = (2 * SCENE.r) / Math.max(1, x1 - x0, y1 - y0);
    const at = (n: number) => ({ x: SCENE.x + s * (flat[n][0] - (x0 + x1) / 2), y: SCENE.y + s * (flat[n][1] - (y0 + y1) / 2) });
    const drawn = L.map((_, n) => [at(2 * n), at(2 * n + 1)] as const);
    // the largest distance in the scene: no second line passes the first farther away than that
    const wide = Math.max(...ends.map((p) => Math.max(...ends.map((q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])))));
    const directed = (k: number, c: number | undefined, w: number): Mark[] => {
      const [a, b] = drawn[k];
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      const out: Mark[] = [line(a, b, { c, w })];
      if (len > 1) out.push(head(b.x, b.y, (b.x - a.x) / len, (b.y - a.y) / len, 16, c));
      return out;
    };
    g.view({ x0: 0, y0: 0, x1: 1600, y1: 1000 });
    g.base([...drawn.map(([a, b]) => line(a, b, { a: 90, w: 1 })),
      { t: 'o', x: EYE.x, y: EYE.y, rad: EYE.r, a: 90, w: 1 },
      { t: 'x', x: EYE.x, y: EYE.y + EYE.r + 45, s: 'Along the first line', align: 'c', a: 200 }]);

    const eye = (i: number, j: number, c?: number): Mark[] => {
      const { foot, dir } = alongOnGrid(L[i], L[j]);
      const k = EYE.r / wide;
      const x = EYE.x + k * foot[0]; const y = EYE.y + k * foot[1];
      const out: Mark[] = [];
      if (dir) {
        const h = Math.sqrt(Math.max(0, EYE.r ** 2 - (k * foot[0]) ** 2 - (k * foot[1]) ** 2));
        out.push(line({ x: x - h * dir[0], y: y - h * dir[1] }, { x: x + h * dir[0], y: y + h * dir[1] }, { c, w: 2.5 }),
          head(x + 0.75 * h * dir[0], y + 0.75 * h * dir[1], dir[0], dir[1], 18, c));
      } else out.push({ t: 'o', x, y, rad: 14, c, w: 2 });
      out.push({ t: 'p', x: EYE.x, y: EYE.y, r: 4 });
      return out;
    };

    const P = L.map((l) => { g.count('mul', 6); return coordinates(l); });
    const pairs: LinePair[] = [];
    for (let i = 0; i < L.length; i++) {
      const p = P[i];
      const k = p[0] !== 0 ? 0 : p[1] !== 0 ? 1 : 2;
      for (let j = i + 1; j < L.length; j++) {
        const q = P[j];
        g.count('side');
        g.count('mul', 6);
        const side = p[0] * q[3] + p[1] * q[4] + p[2] * q[5] + q[0] * p[3] + q[1] * p[4] + q[2] * p[5];
        let relation: Relation = side > 0 ? 'counterclockwise' : 'clockwise';
        if (side === 0) {
          g.count('coplanar');
          g.count('mul', 6);
          // all six products are taken, whatever the first ones say
          const proportional = (from: number) => [0, 1, 2].filter((t) => p[from + t] * q[k] !== q[from + t] * p[k]).length === 0;
          relation = 'meet';
          if (proportional(0)) {
            g.count('mul', 6);
            relation = proportional(3) ? 'same' : 'parallel';
          }
        } else g.count('passing');
        pairs.push({ i, j, side: side === 0 ? 0 : side, relation });
        const c = colour(relation);
        g.frame(() => [...directed(i, 0.65, 3.5), ...directed(j, c, 2.5), ...eye(i, j, c),
          { t: 'x', x: EYE.x, y: EYE.y - EYE.r - 50, s: `lines ${i} and ${j}`, align: 'c' },
          { t: 'x', x: EYE.x, y: EYE.y - EYE.r - 110, s: NOTE[relation], align: 'c' }], `${i} and ${j}: ${NOTE[relation]}`);
        yield;
      }
    }
    const tally = (r: Relation) => String(pairs.filter((x) => x.relation === r).length);
    return {
      result: pairs,
      rows: [
        { label: 'Counterclockwise', value: tally('counterclockwise') }, { label: 'Clockwise', value: tally('clockwise') },
        { label: 'Meet, parallel, same', value: `${tally('meet')}, ${tally('parallel')}, ${tally('same')}` },
      ],
    };
  },
};
