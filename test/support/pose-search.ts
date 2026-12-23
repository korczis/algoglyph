// Exact range search over a gallery of labelled landmarks, five ways, for the study in
// .ai/repo/knowledge/curated/pose-retrieval-evidence.md: two flat scans and three persistent
// indexes. Every one returns the rows whose visible slots all lie within `r` of the query in both
// coordinates (a set of row ids, in no promised order), and null when no slot is visible.
// test/pose-retrieval.test.ts checks the answers; scripts/pose-retrieval-bench.mjs measures the cost.
// Nothing here ships. No imports, and types that Node can strip, so the script loads it as it is.

/** `xy` holds the rows one after another: x and y of slot 0, of slot 1, ... */
export interface Gallery { n: number; slots: number; xy: Int32Array }

export interface Search {
  name: string;
  /** Bytes held besides the gallery itself. */
  bytes: number;
  /** `visible` is tried in its order: name the slots that exclude the most first. */
  query(q: Int32Array, visible: readonly number[], r: number): number[] | null;
  /** Stored points whose coordinates the last query compared with the range (rows, not slots). */
  verified: number;
}

/** Is row `id` within `r` of the query in every visible slot? */
function matches(xy: Int32Array, base: number, q: Int32Array, visible: readonly number[], r: number): boolean {
  for (let k = 0; k < visible.length; k++) {
    const s = 2 * visible[k];
    if (Math.abs(xy[base + s] - q[s]) > r || Math.abs(xy[base + s + 1] - q[s + 1]) > r) return false;
  }
  return true;
}

/** Row by row, leaving a row at its first slot out of range. Holds nothing but the gallery. */
export function flatRows(g: Gallery): Search {
  const { n, slots, xy } = g;
  return {
    name: 'flat, by row', bytes: 0, verified: 0,
    query(q, visible, r) {
      if (!visible.length) return null;
      const out: number[] = [];
      for (let id = 0, base = 0; id < n; id++, base += 2 * slots) {
        if (matches(xy, base, q, visible, r)) out.push(id);
      }
      this.verified = n;
      return out;
    },
  };
}

/** The column of the first slot named in full, then the rows that remain. Holds a copy by column. */
export function flatColumns(g: Gallery): Search {
  const { n, slots, xy } = g;
  const xs = Array.from({ length: slots }, (_, s) => Int32Array.from({ length: n }, (_, i) => xy[2 * (i * slots + s)]));
  const ys = Array.from({ length: slots }, (_, s) => Int32Array.from({ length: n }, (_, i) => xy[2 * (i * slots + s) + 1]));
  return {
    name: 'flat, by column', bytes: xy.byteLength, verified: 0,
    query(q, visible, r) {
      if (!visible.length) return null;
      const s = visible[0];
      const x = xs[s]; const y = ys[s]; const qx = q[2 * s]; const qy = q[2 * s + 1];
      const out: number[] = [];
      for (let id = 0; id < n; id++) {
        if (Math.abs(x[id] - qx) <= r && Math.abs(y[id] - qy) <= r
          && matches(xy, 2 * id * slots, q, visible, r)) out.push(id);
      }
      this.verified = n;
      return out;
    },
  };
}

/** First index of the ascending `a` whose value is at least `v`. */
function lowerBound(a: Int32Array, v: number): number {
  let lo = 0; let hi = a.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (a[mid] < v) lo = mid + 1; else hi = mid;
  }
  return lo;
}

/**
 * Every coordinate of every slot in ascending order. Two binary searches count the rows in one
 * coordinate's interval, so a query verifies only the shortest interval among its visible slots.
 */
export function sortedAxes(g: Gallery): Search {
  const { n, slots, xy } = g;
  const axes = Array.from({ length: 2 * slots }, (_, a) => {
    // value and id in one float64 key: exact below 2^53, and a typed array sorts it natively
    const keys = Float64Array.from({ length: n }, (_, i) => (xy[2 * i * slots + a] + 2 ** 31) * n + i).sort();
    const ids = new Uint32Array(n); const vals = new Int32Array(n);
    for (let k = 0; k < n; k++) {
      ids[k] = keys[k] % n;
      vals[k] = xy[2 * ids[k] * slots + a];
    }
    return { ids, vals };
  });
  return {
    name: 'sorted axes, shortest', bytes: 2 * slots * n * 8, verified: 0,
    query(q, visible, r) {
      if (!visible.length) return null;
      let ids = axes[0].ids; let from = 0; let to = Infinity;
      for (const s of visible) {
        for (let a = 2 * s; a <= 2 * s + 1; a++) {
          const lo = lowerBound(axes[a].vals, q[a] - r);
          const hi = lowerBound(axes[a].vals, q[a] + r + 1);
          if (hi - lo < to - from) { ids = axes[a].ids; from = lo; to = hi; }
        }
      }
      const out: number[] = [];
      for (let k = from; k < to; k++) {
        if (matches(xy, 2 * ids[k] * slots, q, visible, r)) out.push(ids[k]);
      }
      this.verified = to - from;
      return out;
    },
  };
}

const LEAF = 32;

/** One slot's points as an implicit k-d tree: a range's median sits in its middle. */
interface Tree { ids: Uint32Array; pts: Int32Array }

function swap(t: Tree, i: number, j: number): void {
  const { ids, pts } = t;
  const id = ids[i]; ids[i] = ids[j]; ids[j] = id;
  const x = pts[2 * i]; pts[2 * i] = pts[2 * j]; pts[2 * j] = x;
  const y = pts[2 * i + 1]; pts[2 * i + 1] = pts[2 * j + 1]; pts[2 * j + 1] = y;
}

/** Hoare's selection: position k holds its value in order, smaller or equal before, larger or equal after. */
function select(t: Tree, k: number, left: number, right: number, axis: number): void {
  const { pts } = t;
  while (left < right) {
    const pivot = pts[2 * ((left + right) >>> 1) + axis];
    let i = left; let j = right;
    while (i <= j) {
      while (pts[2 * i + axis] < pivot) i++;
      while (pts[2 * j + axis] > pivot) j--;
      if (i <= j) { swap(t, i, j); i++; j--; }
    }
    if (k <= j) right = j; else if (k >= i) left = i; else return;
  }
}

function plant(g: Gallery, slot: number): Tree {
  const { n, slots, xy } = g;
  const t: Tree = { ids: Uint32Array.from({ length: n }, (_, i) => i), pts: new Int32Array(2 * n) };
  for (let i = 0; i < n; i++) {
    t.pts[2 * i] = xy[2 * (i * slots + slot)];
    t.pts[2 * i + 1] = xy[2 * (i * slots + slot) + 1];
  }
  const split = (left: number, right: number, axis: number): void => {
    if (right - left < LEAF) return;
    const mid = (left + right) >>> 1;
    select(t, mid, left, right, axis);
    split(left, mid - 1, 1 - axis);
    split(mid + 1, right, 1 - axis);
  };
  split(0, n - 1, 0);
  return t;
}

/** Appends to `out` the ids in the closed square; returns how many points it compared. */
function range(t: Tree, x: number, y: number, r: number, out: number[]): number {
  const { ids, pts } = t;
  let seen = 0;
  const test = (i: number): void => {
    seen++;
    if (Math.abs(pts[2 * i] - x) <= r && Math.abs(pts[2 * i + 1] - y) <= r) out.push(ids[i]);
  };
  const visit = (left: number, right: number, axis: number): void => {
    if (right - left < LEAF) {
      for (let i = left; i <= right; i++) test(i);
      return;
    }
    const mid = (left + right) >>> 1;
    test(mid);
    const v = pts[2 * mid + axis]; const c = axis ? y : x;
    // both tests admit equality: ties of the median may lie on either side
    if (c - r <= v) visit(left, mid - 1, 1 - axis);
    if (c + r >= v) visit(mid + 1, right, 1 - axis);
  };
  visit(0, ids.length - 1, 0);
  return seen;
}

/** One k-d tree per slot. */
export function plantAll(g: Gallery): Tree[] {
  return Array.from({ length: g.slots }, (_, s) => plant(g, s));
}

const treeBytes = (g: Gallery) => g.slots * g.n * 12;

/** The note's R(i) taken literally: every visible slot's tree, intersected by row id. */
export function treesIntersected(g: Gallery, trees: Tree[] = plantAll(g)): Search {
  const agreed = new Uint8Array(g.n);
  return {
    name: 'k-d trees, intersected', bytes: treeBytes(g) + g.n, verified: 0,
    query(q, visible, r) {
      if (!visible.length) return null;
      let seen = 0;
      const first: number[] = [];
      for (let k = 0; k < visible.length; k++) {
        const s = visible[k];
        const hits: number[] = k ? [] : first;
        seen += range(trees[s], q[2 * s], q[2 * s + 1], r, hits);
        for (const id of hits) if (agreed[id] === k) agreed[id]++;
      }
      const out = first.filter((id) => agreed[id] === visible.length);
      // a row outside the first answer never leaves 0, so clearing the first answer clears all
      for (const id of first) agreed[id] = 0;
      this.verified = seen;
      return out;
    },
  };
}

/** One tree only, that of the visible slot that spreads widest over the gallery; then the rows. */
export function treeThenRows(g: Gallery, trees: Tree[] = plantAll(g)): Search {
  const { n, slots, xy } = g;
  const spread = Array.from({ length: slots }, (_, s) => {
    const deviation = (axis: number) => {
      let sum = 0; let squares = 0;
      for (let i = 0; i < n; i++) { const v = xy[2 * (i * slots + s) + axis]; sum += v; squares += v * v; }
      return Math.sqrt(Math.max(0, squares / n - (sum / n) ** 2));
    };
    return deviation(0) * deviation(1);
  });
  return {
    name: 'k-d tree of one slot', bytes: treeBytes(g), verified: 0,
    query(q, visible, r) {
      if (!visible.length) return null;
      const s = visible.reduce((a, b) => (spread[b] > spread[a] ? b : a));
      const near: number[] = [];
      this.verified = range(trees[s], q[2 * s], q[2 * s + 1], r, near);
      return near.filter((id) => matches(xy, 2 * id * slots, q, visible, r));
    },
  };
}

// --- a synthetic gallery -------------------------------------------------------------------------

/** Limb landmarks: shoulder, elbow, wrist, hip, knee, ankle, the left side and then the right. */
export const LIMBS = { leftArm: [0, 1, 2], leftLeg: [3, 4, 5], rightArm: [6, 7, 8], rightLeg: [9, 10, 11] };
export const SLOTS = 12;
/** Every slot, the ends of the limbs first: they move the most, so they exclude the most. */
export const OUTWARD_FIRST = [2, 5, 8, 11, 1, 4, 7, 10, 0, 3, 6, 9];

/**
 * `n` rows drawn from `u`, a uniform source in [0, 1): a stick figure in a hip-centred plane, a torso being 256 units long: clips of 300
 * frames, each limb a two-segment pendulum with its own amplitude, rate and phase. The rows are
 * correlated in time and between slots, as poses are, and that is all the likeness there is: no
 * recording, no detector noise, no subject. It is a load for a stopwatch, not evidence of quality.
 */
export function stickFigures(n: number, u: () => number): Gallery {
  const xy = new Int32Array(2 * SLOTS * n);
  let clip: { rest: number; swing: number; rate: number; phase: number; bend: number }[] = [];
  let lean = 0;
  for (let i = 0; i < n; i++) {
    if (i % 300 === 0) {
      lean = 0.8 * (u() - 0.5);
      clip = Array.from({ length: 4 }, (_, limb) => ({
        rest: (limb % 2 ? 0.8 : 3) * (u() - 0.5), swing: 1.2 * u(), rate: 0.02 + 0.2 * u(), phase: 2 * Math.PI * u(), bend: 1.5 * u(),
      }));
    }
    clip.forEach((c, limb) => {
      const side = limb < 2 ? -1 : 1; const leg = limb % 2 === 1;
      const wave = Math.sin(c.rate * (i % 300) + c.phase);
      const a = c.rest + c.swing * wave; const b = a + c.bend * (1 + wave) / 2;
      const length = leg ? 220 : 150;
      const x0 = side * (leg ? 45 : 90) + (leg ? 0 : 256 * Math.sin(lean)); const y0 = leg ? 0 : -256 * Math.cos(lean);
      const x1 = x0 + length * Math.sin(a); const y1 = y0 + length * Math.cos(a);
      const at = 2 * (i * SLOTS + 3 * limb);
      [x0, y0, x1, y1, x1 + length * Math.sin(b), y1 + length * Math.cos(b)]
        .forEach((v, k) => { xy[at + k] = Math.round(v); });
    });
  }
  return { n, slots: SLOTS, xy };
}
