// A triangle mesh with a bounding volume hierarchy, the acceleration structure the ray-traced
// plates share. The hierarchy is a binary tree of axis-aligned boxes built top-down over the
// triangles' centroids, split either by the surface area heuristic (binned, MacDonald and Booth's
// cost model as used by Wald 2007) or at the object median of the longest axis; `none` keeps one
// leaf, so every ray tests every triangle (brute force). A ray walks it nearer child first and
// skips any box that it misses, or that begins no nearer than the hit it has when the box is tested.
//
// Every ray-box slab test and every ray-triangle test (Möller and Trumbore 1997) is counted in
// `boxTests` and `triTests`: the plates' readouts and their per-frame budgets are those counts.
// The hot loops live in this file and call nothing imported (scripts/check-hot-loops.mjs).

export type Split = 'sah' | 'median' | 'none';

/** What a ray found: distance, unit normal facing the ray, triangle, its material, barycentrics. */
export interface Hit {
  t: number;
  nx: number;
  ny: number;
  nz: number;
  prim: number;
  mat: number;
  u: number;
  v: number;
  /** What was hit: 0 sphere, 1 plane, 2 parallelogram, 3 mesh triangle. */
  kind: number;
  /** The ray met the side the geometric normal points away from (inside a closed surface). */
  back: boolean;
}

export const newHit = (): Hit => ({ t: Infinity, nx: 0, ny: 1, nz: 0, prim: -1, mat: 0, u: 0, v: 0, kind: -1, back: false });

/** Bins of the binned surface area heuristic, per axis. */
const BINS = 12;
/** A traversal step costs this many triangle tests in the heuristic's model. */
const TRAVERSAL_COST = 1;
/** Deepest tree the traversal stack holds; a build never goes deeper (a leaf is forced). */
const MAX_DEPTH = 60;
const EPS = 1e-9;

export interface MeshInput {
  /** 9 numbers per triangle: three vertices. */
  verts: Float64Array;
  /** Optional 9 numbers per triangle: unit vertex normals, for smooth shading. */
  normals?: Float64Array;
  /** Optional material index per triangle (0 by default). */
  mats?: Uint8Array;
}

/**
 * Where a ray enters the box at `b` when it runs along one of the planes of its faces: there 0 · ∞ is
 * NaN, every comparison with it is false, so that side bounds nothing and the face belongs to the
 * box. Infinity when the ray misses the box or leaves it behind.
 */
function entry(box: Float64Array, b: number, ox: number, oy: number, oz: number, ix: number, iy: number, iz: number): number {
  const o = [ox, oy, oz];
  const inv = [ix, iy, iz];
  let tn = -Infinity;
  let tf = Infinity;
  for (let a = 0; a < 3; a++) {
    const back = inv[a] < 0 ? 3 : 0;
    const near = (box[b + a + back] - o[a]) * inv[a];
    const far = (box[b + a + 3 - back] - o[a]) * inv[a];
    if (near > tn) tn = near;
    if (far < tf) tf = far;
  }
  return tn <= tf && tf > EPS ? tn : Infinity;
}

export class Mesh {
  readonly n: number;
  /** Triangles in leaf order. */
  readonly v: Float64Array;
  readonly vn: Float64Array | null;
  readonly mat: Uint8Array;
  /** Per node: min x, y, z, max x, y, z. */
  readonly box: Float64Array;
  /** Interior: index of the left child (the right one follows it). Leaf: first triangle. */
  readonly first: Int32Array;
  /** Interior: 0. Leaf: its triangle count. */
  readonly count: Int32Array;
  readonly axis: Uint8Array;
  /** No hierarchy: every ray tests every triangle, without even the bounding box. */
  readonly brute: boolean;
  nodes = 0;
  leaves = 0;
  /** Edges from the root to the deepest leaf. */
  depth = 0;
  /** Ray-box slab tests and ray-triangle tests since the last reset. */
  boxTests = 0;
  triTests = 0;
  private readonly stack = new Int32Array(2 * MAX_DEPTH + 4);

  constructor(input: MeshInput, split: Split, leafSize: number) {
    const n = Math.floor(input.verts.length / 9);
    this.n = n;
    this.brute = split === 'none';
    const cap = Math.max(1, 2 * n - 1);
    this.box = new Float64Array(6 * cap);
    this.first = new Int32Array(cap);
    this.count = new Int32Array(cap);
    this.axis = new Uint8Array(cap);
    const index = new Int32Array(n);
    for (let i = 0; i < n; i++) index[i] = i;
    // three times each centroid: undivided, whole-number corners are cut without rounding
    const cen = new Float64Array(3 * n);
    const tb = new Float64Array(6 * n);
    const src = input.verts;
    for (let i = 0; i < n; i++) {
      for (let a = 0; a < 3; a++) {
        const p = src[9 * i + a];
        const q = src[9 * i + 3 + a];
        const r = src[9 * i + 6 + a];
        tb[6 * i + a] = Math.min(p, q, r);
        tb[6 * i + 3 + a] = Math.max(p, q, r);
        cen[3 * i + a] = p + q + r;
      }
    }
    this.build(index, cen, tb, split, Math.max(1, Math.floor(leafSize)));
    // reorder the triangles into leaf order, so a leaf is a contiguous run
    this.v = new Float64Array(9 * n);
    this.vn = input.normals ? new Float64Array(9 * n) : null;
    this.mat = new Uint8Array(n);
    for (let k = 0; k < n; k++) {
      const i = index[k];
      for (let j = 0; j < 9; j++) this.v[9 * k + j] = src[9 * i + j];
      if (this.vn && input.normals) for (let j = 0; j < 9; j++) this.vn[9 * k + j] = input.normals[9 * i + j];
      this.mat[k] = input.mats ? input.mats[i] : 0;
    }
  }

  private build(index: Int32Array, cen: Float64Array, tb: Float64Array, split: Split, leafSize: number) {
    const n = this.n;
    this.nodes = 1;
    if (n === 0) {
      this.leaves = 1;
      this.count[0] = 0;
      this.first[0] = 0;
      return;
    }
    // explicit work list: node, range [lo, hi), depth
    const work: number[] = [0, 0, n, 0];
    const binCount = new Int32Array(BINS);
    const binBox = new Float64Array(6 * BINS);
    const rightArea = new Float64Array(BINS);
    const rightCount = new Int32Array(BINS);
    while (work.length) {
      const d = work.pop()!;
      const hi = work.pop()!;
      const lo = work.pop()!;
      const node = work.pop()!;
      if (d > this.depth) this.depth = d;
      // the node's box and its centroids' box
      let b0 = Infinity, b1 = Infinity, b2 = Infinity, b3 = -Infinity, b4 = -Infinity, b5 = -Infinity;
      let c0 = Infinity, c1 = Infinity, c2 = Infinity, c3 = -Infinity, c4 = -Infinity, c5 = -Infinity;
      for (let k = lo; k < hi; k++) {
        const i = index[k];
        const o = 6 * i;
        if (tb[o] < b0) b0 = tb[o];
        if (tb[o + 1] < b1) b1 = tb[o + 1];
        if (tb[o + 2] < b2) b2 = tb[o + 2];
        if (tb[o + 3] > b3) b3 = tb[o + 3];
        if (tb[o + 4] > b4) b4 = tb[o + 4];
        if (tb[o + 5] > b5) b5 = tb[o + 5];
        const x = cen[3 * i], y = cen[3 * i + 1], z = cen[3 * i + 2];
        if (x < c0) c0 = x;
        if (y < c1) c1 = y;
        if (z < c2) c2 = z;
        if (x > c3) c3 = x;
        if (y > c4) c4 = y;
        if (z > c5) c5 = z;
      }
      const bo = 6 * node;
      this.box[bo] = b0; this.box[bo + 1] = b1; this.box[bo + 2] = b2;
      this.box[bo + 3] = b3; this.box[bo + 4] = b4; this.box[bo + 5] = b5;
      const cnt = hi - lo;
      const ext = [c3 - c0, c4 - c1, c5 - c2];
      const cmin = [c0, c1, c2];
      let ax = ext[0] >= ext[1] && ext[0] >= ext[2] ? 0 : ext[1] >= ext[2] ? 1 : 2;
      const makeLeaf = () => {
        this.first[node] = lo;
        this.count[node] = cnt;
        this.leaves++;
      };
      if (split === 'none' || cnt <= leafSize || ext[ax] <= EPS || d >= MAX_DEPTH) {
        makeLeaf();
        continue;
      }
      let mid = -1;
      if (split === 'median') {
        // object median along the longest axis of the centroids
        const sub = Array.from(index.subarray(lo, hi));
        sub.sort((p, q) => cen[3 * p + ax] - cen[3 * q + ax] || p - q);
        for (let k = 0; k < cnt; k++) index[lo + k] = sub[k];
        mid = lo + (cnt >> 1);
      } else {
        // binned SAH: cost(split) = T_trav + (A_L·N_L + A_R·N_R) / A_node, against N for a leaf
        const area = 2 * ((b3 - b0) * (b4 - b1) + (b4 - b1) * (b5 - b2) + (b5 - b2) * (b3 - b0));
        let best = Infinity;
        let bestAxis = -1;
        let bestBin = -1;
        for (let a = 0; a < 3; a++) {
          if (ext[a] <= EPS) continue;
          binCount.fill(0);
          for (let j = 0; j < BINS; j++) {
            binBox[6 * j] = Infinity; binBox[6 * j + 1] = Infinity; binBox[6 * j + 2] = Infinity;
            binBox[6 * j + 3] = -Infinity; binBox[6 * j + 4] = -Infinity; binBox[6 * j + 5] = -Infinity;
          }
          for (let k = lo; k < hi; k++) {
            const i = index[k];
            const j = Math.min(BINS - 1, Math.floor((BINS * (cen[3 * i + a] - cmin[a])) / ext[a]));
            binCount[j]++;
            const o = 6 * i;
            const q = 6 * j;
            for (let s = 0; s < 3; s++) {
              if (tb[o + s] < binBox[q + s]) binBox[q + s] = tb[o + s];
              if (tb[o + 3 + s] > binBox[q + 3 + s]) binBox[q + 3 + s] = tb[o + 3 + s];
            }
          }
          // sweep from the right: area and count of bins j..BINS-1
          let r0 = Infinity, r1 = Infinity, r2 = Infinity, r3 = -Infinity, r4 = -Infinity, r5 = -Infinity;
          let rc = 0;
          for (let j = BINS - 1; j > 0; j--) {
            const q = 6 * j;
            if (binCount[j]) {
              r0 = Math.min(r0, binBox[q]); r1 = Math.min(r1, binBox[q + 1]); r2 = Math.min(r2, binBox[q + 2]);
              r3 = Math.max(r3, binBox[q + 3]); r4 = Math.max(r4, binBox[q + 4]); r5 = Math.max(r5, binBox[q + 5]);
            }
            rc += binCount[j];
            rightCount[j] = rc;
            rightArea[j] = rc ? 2 * ((r3 - r0) * (r4 - r1) + (r4 - r1) * (r5 - r2) + (r5 - r2) * (r3 - r0)) : 0;
          }
          let l0 = Infinity, l1 = Infinity, l2 = Infinity, l3 = -Infinity, l4 = -Infinity, l5 = -Infinity;
          let lc = 0;
          for (let j = 0; j < BINS - 1; j++) {
            const q = 6 * j;
            if (binCount[j]) {
              l0 = Math.min(l0, binBox[q]); l1 = Math.min(l1, binBox[q + 1]); l2 = Math.min(l2, binBox[q + 2]);
              l3 = Math.max(l3, binBox[q + 3]); l4 = Math.max(l4, binBox[q + 4]); l5 = Math.max(l5, binBox[q + 5]);
            }
            lc += binCount[j];
            if (!lc || !rightCount[j + 1]) continue;
            const la = 2 * ((l3 - l0) * (l4 - l1) + (l4 - l1) * (l5 - l2) + (l5 - l2) * (l3 - l0));
            const cost = TRAVERSAL_COST + (la * lc + rightArea[j + 1] * rightCount[j + 1]) / Math.max(area, EPS);
            if (cost < best) {
              best = cost;
              bestAxis = a;
              bestBin = j;
            }
          }
        }
        if (bestAxis < 0 || best >= cnt) {
          makeLeaf();
          continue;
        }
        ax = bestAxis;
        // partition: centroids in bins 0..bestBin go left
        let i0 = lo;
        let i1 = hi - 1;
        while (i0 <= i1) {
          const i = index[i0];
          const j = Math.min(BINS - 1, Math.floor((BINS * (cen[3 * i + ax] - cmin[ax])) / ext[ax]));
          if (j <= bestBin) i0++;
          else {
            index[i0] = index[i1];
            index[i1] = i;
            i1--;
          }
        }
        mid = i0;
      }
      if (mid <= lo || mid >= hi) {
        makeLeaf();
        continue;
      }
      const left = this.nodes;
      this.nodes += 2;
      this.first[node] = left;
      this.count[node] = 0;
      this.axis[node] = ax;
      work.push(left + 1, mid, hi, d + 1, left, lo, mid, d + 1);
    }
  }

  resetCounts(): void {
    this.boxTests = 0;
    this.triTests = 0;
  }

  /**
   * The nearest triangle along o + t·d with EPS < t < tmax, into `hit` (which keeps its old
   * contents when nothing nearer is found). With `any`, the first hit found ends the walk.
   */
  intersect(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number,
    tmax: number, hit: Hit, any = false): boolean {
    if (this.n === 0) return false;
    const ix = 1 / dx, iy = 1 / dy, iz = 1 / dz;
    // a slab's near and far side follow the sign of the direction
    const nx = ix < 0 ? 3 : 0, ny = iy < 0 ? 4 : 1, nz = iz < 0 ? 5 : 2;
    const fx = 3 - nx, fy = 5 - ny, fz = 7 - nz;
    const box = this.box;
    const v = this.v;
    const stack = this.stack;
    let best = tmax;
    let found = false;
    let boxTests = 0;
    let triTests = 0;
    let sp = 0;
    // the root's own box, unless brute force is asked for
    if (!this.brute) {
      boxTests++;
      let tn = Math.max((box[nx] - ox) * ix, (box[ny] - oy) * iy, (box[nz] - oz) * iz);
      let tf = Math.min((box[fx] - ox) * ix, (box[fy] - oy) * iy, (box[fz] - oz) * iz);
      if (tn !== tn || tf !== tf) { tn = entry(box, 0, ox, oy, oz, ix, iy, iz); tf = Infinity; }
      if (!(tn <= tf && tf > EPS && tn < best)) {
        this.boxTests += boxTests;
        return false;
      }
    }
    let node = 0;
    for (;;) {
      const c = this.count[node];
      if (c > 0) {
        const f = this.first[node];
        for (let k = f; k < f + c; k++) {
          triTests++;
          const o = 9 * k;
          const ax = v[o], ay = v[o + 1], az = v[o + 2];
          const e1x = v[o + 3] - ax, e1y = v[o + 4] - ay, e1z = v[o + 5] - az;
          const e2x = v[o + 6] - ax, e2y = v[o + 7] - ay, e2z = v[o + 8] - az;
          const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x;
          const det = e1x * px + e1y * py + e1z * pz;
          if (det > -1e-12 && det < 1e-12) continue;
          const inv = 1 / det;
          const tx = ox - ax, ty = oy - ay, tz = oz - az;
          const u = (tx * px + ty * py + tz * pz) * inv;
          if (u < 0 || u > 1) continue;
          const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x;
          const w = (dx * qx + dy * qy + dz * qz) * inv;
          if (w < 0 || u + w > 1) continue;
          const t = (e2x * qx + e2y * qy + e2z * qz) * inv;
          if (t <= EPS || t >= best) continue;
          best = t;
          found = true;
          hit.t = t;
          hit.prim = k;
          hit.u = u;
          hit.v = w;
          // geometric normal e1 × e2, unit
          let nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x;
          const nl = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
          nx /= nl; ny /= nl; nz /= nl;
          hit.back = nx * dx + ny * dy + nz * dz > 0;
          hit.nx = nx; hit.ny = ny; hit.nz = nz;
          if (any) break;
        }
        if (any && found) break;
      } else {
        // test both children; walk the nearer, keep the farther
        const l = this.first[node];
        let nearL = Infinity;
        let nearR = Infinity;
        for (let s = 0; s < 2; s++) {
          const b = 6 * (l + s);
          boxTests++;
          let tn = Math.max((box[b + nx] - ox) * ix, (box[b + ny] - oy) * iy, (box[b + nz] - oz) * iz);
          let tf = Math.min((box[b + fx] - ox) * ix, (box[b + fy] - oy) * iy, (box[b + fz] - oz) * iz);
          if (tn !== tn || tf !== tf) { tn = entry(box, b, ox, oy, oz, ix, iy, iz); tf = Infinity; }
          if (tn <= tf && tf > EPS && tn < best) {
            if (s === 0) nearL = tn; else nearR = tn;
          }
        }
        if (nearL < Infinity || nearR < Infinity) {
          if (nearL <= nearR) {
            if (nearR < Infinity) stack[sp++] = l + 1;
            node = l;
          } else {
            if (nearL < Infinity) stack[sp++] = l;
            node = l + 1;
          }
          continue;
        }
      }
      if (sp === 0) break;
      node = stack[--sp];
    }
    this.boxTests += boxTests;
    this.triTests += triTests;
    if (found) {
      hit.kind = 3;
      hit.mat = this.mat[hit.prim];
      if (hit.back) {
        hit.nx = -hit.nx; hit.ny = -hit.ny; hit.nz = -hit.nz;
      }
      if (this.vn) {
        // smooth normal, interpolated by the barycentrics, on the side of the facing geometric one
        const o = 9 * hit.prim;
        const n = this.vn;
        const a = 1 - hit.u - hit.v;
        let nx = a * n[o] + hit.u * n[o + 3] + hit.v * n[o + 6];
        let ny = a * n[o + 1] + hit.u * n[o + 4] + hit.v * n[o + 7];
        let nz = a * n[o + 2] + hit.u * n[o + 5] + hit.v * n[o + 8];
        const nl = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
        const side = nx * hit.nx + ny * hit.ny + nz * hit.nz < 0 ? -nl : nl;
        hit.nx = nx / side; hit.ny = ny / side; hit.nz = nz / side;
      }
    }
    return found;
  }
}
