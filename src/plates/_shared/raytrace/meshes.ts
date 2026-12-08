// Triangle meshes for the ray-traced plates, generated from a formula or the plate's seeded
// random numbers, never loaded: a (p, q) torus knot swept by a tube, a value-noise terrain and a
// soup of random triangles. Each returns its vertices (9 numbers a triangle) and, for the smooth
// surfaces, unit vertex normals for shading.
import type { MeshInput } from './bvh';

/** A (p, q) torus knot of `segments` rings, each a circle of `sides` vertices: 2·segments·sides triangles. */
export function torusKnot(segments: number, sides: number, p = 2, q = 3, scale = 1): MeshInput {
  const R = 1 * scale;
  const tube = 0.13 * scale;
  const ring: number[][] = [];
  const centre = (s: number): [number, number, number] => {
    const phi = (2 * Math.PI * s) / segments;
    const r = R * (0.5 * Math.cos(q * phi) + 1) * 0.7;
    return [r * Math.cos(p * phi), 0.7 * R * 0.5 * Math.sin(q * phi), r * Math.sin(p * phi)];
  };
  const pos: number[][][] = [];
  const nor: number[][][] = [];
  for (let s = 0; s < segments; s++) {
    const c = centre(s);
    const a = centre(s - 0.5);
    const b = centre(s + 0.5);
    // tangent, and a frame from it (the normal towards the knot's axis is stable enough here)
    let tx = b[0] - a[0], ty = b[1] - a[1], tz = b[2] - a[2];
    const tl = Math.hypot(tx, ty, tz) || 1;
    tx /= tl; ty /= tl; tz /= tl;
    // n = up × t, normalised; bn = t × n
    let nx = ty * 0 - tz * 1, ny = tz * 0 - tx * 0, nz = tx * 1 - ty * 0;
    let nl = Math.hypot(nx, ny, nz);
    if (nl < 1e-6) { nx = 1; ny = 0; nz = 0; nl = 1; }
    nx /= nl; ny /= nl; nz /= nl;
    const bx = ty * nz - tz * ny, by = tz * nx - tx * nz, bz = tx * ny - ty * nx;
    const ps: number[][] = [];
    const ns: number[][] = [];
    for (let k = 0; k < sides; k++) {
      const th = (2 * Math.PI * k) / sides;
      const ox = Math.cos(th) * nx + Math.sin(th) * bx;
      const oy = Math.cos(th) * ny + Math.sin(th) * by;
      const oz = Math.cos(th) * nz + Math.sin(th) * bz;
      ps.push([c[0] + tube * ox, c[1] + tube * oy, c[2] + tube * oz]);
      ns.push([ox, oy, oz]);
    }
    pos.push(ps);
    nor.push(ns);
    ring.push(c);
  }
  const verts = new Float64Array(2 * segments * sides * 9);
  const normals = new Float64Array(verts.length);
  let o = 0;
  const put = (s: number, k: number) => {
    const P = pos[s % segments][k % sides];
    const N = nor[s % segments][k % sides];
    verts[o] = P[0]; verts[o + 1] = P[1]; verts[o + 2] = P[2];
    normals[o] = N[0]; normals[o + 1] = N[1]; normals[o + 2] = N[2];
    o += 3;
  };
  for (let s = 0; s < segments; s++) {
    for (let k = 0; k < sides; k++) {
      put(s, k); put(s + 1, k); put(s + 1, k + 1);
      put(s, k); put(s + 1, k + 1); put(s, k + 1);
    }
  }
  return { verts, normals };
}

/** Smooth value noise on a lattice of `cells` × `cells`, from `rnd`, sampled at (x, z) in [0, 1]². */
function valueNoise(cells: number, rnd: () => number): (x: number, z: number) => number {
  const g = new Float64Array((cells + 1) * (cells + 1));
  for (let i = 0; i < g.length; i++) g[i] = rnd();
  const fade = (t: number) => t * t * (3 - 2 * t);
  return (x, z) => {
    const fx = Math.min(cells - 1e-9, Math.max(0, x * cells));
    const fz = Math.min(cells - 1e-9, Math.max(0, z * cells));
    const i = Math.floor(fx), j = Math.floor(fz);
    const u = fade(fx - i), w = fade(fz - j);
    const a = g[j * (cells + 1) + i], b = g[j * (cells + 1) + i + 1];
    const c = g[(j + 1) * (cells + 1) + i], d = g[(j + 1) * (cells + 1) + i + 1];
    return (a + (b - a) * u) * (1 - w) + (c + (d - c) * u) * w;
  };
}

/** A heightfield of `grid` × `grid` quads over [−1.5, 1.5]², three octaves of value noise: 2·grid² triangles. */
export function terrain(grid: number, rnd: () => number): MeshInput {
  const octaves = [valueNoise(4, rnd), valueNoise(9, rnd), valueNoise(21, rnd)];
  const height = (x: number, z: number) =>
    0.55 * octaves[0](x, z) + 0.28 * octaves[1](x, z) + 0.12 * octaves[2](x, z) - 0.45;
  const H = new Float64Array((grid + 1) * (grid + 1));
  for (let j = 0; j <= grid; j++) for (let i = 0; i <= grid; i++) H[j * (grid + 1) + i] = height(i / grid, j / grid);
  const at = (i: number, j: number): [number, number, number] =>
    [-1.5 + (3 * i) / grid, H[Math.min(grid, Math.max(0, j)) * (grid + 1) + Math.min(grid, Math.max(0, i))], -1.5 + (3 * j) / grid];
  const normal = (i: number, j: number): [number, number, number] => {
    const hx = at(i + 1, j)[1] - at(i - 1, j)[1];
    const hz = at(i, j + 1)[1] - at(i, j - 1)[1];
    const step = 6 / grid;
    const nx = -hx / step, nz = -hz / step;
    const l = Math.hypot(nx, 1, nz);
    return [nx / l, 1 / l, nz / l];
  };
  const verts = new Float64Array(2 * grid * grid * 9);
  const normals = new Float64Array(verts.length);
  const mats = new Uint8Array(2 * grid * grid);
  let o = 0;
  let t = 0;
  const put = (i: number, j: number) => {
    const P = at(i, j);
    const N = normal(i, j);
    verts[o] = P[0]; verts[o + 1] = P[1]; verts[o + 2] = P[2];
    normals[o] = N[0]; normals[o + 1] = N[1]; normals[o + 2] = N[2];
    o += 3;
  };
  for (let j = 0; j < grid; j++) {
    for (let i = 0; i < grid; i++) {
      put(i, j); put(i, j + 1); put(i + 1, j + 1);
      put(i, j); put(i + 1, j + 1); put(i + 1, j);
      // material by the quad's mean height: water, grass, rock, snow
      const h = (at(i, j)[1] + at(i + 1, j + 1)[1]) / 2;
      const m = h < -0.12 ? 0 : h < 0.08 ? 1 : h < 0.22 ? 2 : 3;
      mats[t++] = m;
      mats[t++] = m;
    }
  }
  return { verts, normals, mats };
}

/** `n` random triangles with edges up to 0.35 long, scattered through the cube [−1, 1]³. */
export function soup(n: number, rnd: () => number): MeshInput {
  const verts = new Float64Array(9 * n);
  const mats = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const cx = 2 * rnd() - 1, cy = 2 * rnd() - 1, cz = 2 * rnd() - 1;
    for (let k = 0; k < 3; k++) {
      verts[9 * i + 3 * k] = cx + 0.35 * (rnd() - 0.5);
      verts[9 * i + 3 * k + 1] = cy + 0.35 * (rnd() - 0.5);
      verts[9 * i + 3 * k + 2] = cz + 0.35 * (rnd() - 0.5);
    }
    mats[i] = Math.floor(rnd() * 4);
  }
  return { verts, mats };
}
