// A scene of analytic surfaces (spheres, infinite planes, parallelograms) and an optional
// triangle mesh with its BVH, with one material table. The ray tracers of the rendering wing ask
// it for the nearest hit and for occlusion; it counts every ray-primitive test it makes in
// `tests` (the mesh counts its own box and triangle tests). Hot loops call nothing imported.
import { Mesh, type Hit } from './bvh';

export interface Material {
  /** Diffuse reflectance, linear RGB in [0, 1]. */
  kd: [number, number, number];
  /** A second reflectance for a checkerboard of squares `checker` wide (0: none). */
  kd2?: [number, number, number];
  checker?: number;
  /** Mirror reflectance, a scalar weight. */
  kr?: number;
  /** Transmittance of a dielectric, a scalar weight, and its index of refraction. */
  kt?: number;
  ior?: number;
  /** Phong highlight of point lights: its weight and exponent. */
  ks?: number;
  shininess?: number;
  /** Emitted radiance, linear RGB. */
  ke?: [number, number, number];
}

const EPS = 1e-7;

export class Scene {
  readonly mats: Material[] = [];
  /** cx, cy, cz, r per sphere. */
  private sph: number[] = [];
  private sphMat: number[] = [];
  /** nx, ny, nz, d per plane: points p with n·p = d. */
  private pln: number[] = [];
  private plnMat: number[] = [];
  /** corner, edge u, edge v, unit normal per parallelogram. */
  private quad: number[] = [];
  private quadMat: number[] = [];
  mesh: Mesh | null = null;
  /** Ray-primitive tests of the analytic surfaces since the last reset. */
  tests = 0;

  material(m: Material): number {
    this.mats.push(m);
    return this.mats.length - 1;
  }

  sphere(cx: number, cy: number, cz: number, r: number, mat: number): number {
    this.sph.push(cx, cy, cz, r);
    this.sphMat.push(mat);
    return this.sphMat.length - 1;
  }

  plane(nx: number, ny: number, nz: number, d: number, mat: number): void {
    const l = Math.hypot(nx, ny, nz);
    this.pln.push(nx / l, ny / l, nz / l, d);
    this.plnMat.push(mat);
  }

  /** The parallelogram corner + a·u + b·v, a, b in [0, 1], facing u × v. */
  parallelogram(corner: [number, number, number], u: [number, number, number], v: [number, number, number],
    mat: number): void {
    let nx = u[1] * v[2] - u[2] * v[1], ny = u[2] * v[0] - u[0] * v[2], nz = u[0] * v[1] - u[1] * v[0];
    const l = Math.hypot(nx, ny, nz);
    nx /= l; ny /= l; nz /= l;
    this.quad.push(...corner, ...u, ...v, nx, ny, nz);
    this.quadMat.push(mat);
  }

  /**
   * A cube of side `size` centred at `c`, turned `angleDeg` about the vertical: six
   * parallelograms whose normals point out, so a ray inside meets their back faces.
   */
  cube(c: [number, number, number], size: number, angleDeg: number, mat: number): void {
    const a = (angleDeg * Math.PI) / 180;
    const h = size / 2;
    const ex: [number, number, number] = [Math.cos(a) * size, 0, -Math.sin(a) * size];
    const ey: [number, number, number] = [0, size, 0];
    const ez: [number, number, number] = [Math.sin(a) * size, 0, Math.cos(a) * size];
    // the corner i·ex + j·ey + k·ez of the cube, from its centre
    const at = (i: number, j: number, k: number): [number, number, number] => [
      c[0] + (i - 0.5) * ex[0] + (k - 0.5) * ez[0],
      c[1] - h + j * size,
      c[2] + (i - 0.5) * ex[2] + (k - 0.5) * ez[2],
    ];
    this.parallelogram(at(0, 0, 0), ex, ez, mat); // bottom, facing down
    this.parallelogram(at(0, 1, 0), ez, ex, mat); // top, facing up
    this.parallelogram(at(0, 0, 1), ex, ey, mat); // +z face
    this.parallelogram(at(0, 0, 0), ey, ex, mat); // −z face
    this.parallelogram(at(1, 0, 0), ey, ez, mat); // +x face
    this.parallelogram(at(0, 0, 0), ez, ey, mat); // −x face
  }

  get spheres(): number { return this.sphMat.length; }
  get primitives(): number { return this.sphMat.length + this.plnMat.length + this.quadMat.length + (this.mesh?.n ?? 0); }
  /** A sphere's centre and radius. */
  sphereAt(i: number): [number, number, number, number] {
    return [this.sph[4 * i], this.sph[4 * i + 1], this.sph[4 * i + 2], this.sph[4 * i + 3]];
  }

  resetCounts(): void {
    this.tests = 0;
    this.mesh?.resetCounts();
  }

  /** All tests made since the last reset: analytic, box and triangle. */
  get work(): number {
    return this.tests + (this.mesh ? this.mesh.boxTests + this.mesh.triTests : 0);
  }

  /**
   * The nearest surface along o + t·d (d a unit vector), EPS < t < tmax, into `hit`: its normal
   * faces the ray and `back` says the ray came from inside. `any` stops at the first hit found.
   * `kind` of the hit: 0 sphere, 1 plane, 2 parallelogram, 3 mesh; `prim` its index.
   */
  intersect(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, tmax: number,
    hit: Hit, any = false): boolean {
    let best = tmax;
    let kind = -1;
    let prim = -1;
    let tests = 0;
    const s = this.sph;
    for (let i = 0, n = this.sphMat.length; i < n; i++) {
      tests++;
      const o = 4 * i;
      const lx = ox - s[o], ly = oy - s[o + 1], lz = oz - s[o + 2];
      const b = lx * dx + ly * dy + lz * dz;
      const c = lx * lx + ly * ly + lz * lz - s[o + 3] * s[o + 3];
      const disc = b * b - c;
      if (disc < 0) continue;
      const q = Math.sqrt(disc);
      let t = -b - q;
      if (t <= EPS) t = -b + q;
      if (t <= EPS || t >= best) continue;
      best = t; kind = 0; prim = i;
      if (any) break;
    }
    const p = this.pln;
    if (!(any && kind >= 0)) {
      for (let i = 0, n = this.plnMat.length; i < n; i++) {
        tests++;
        const o = 4 * i;
        const den = p[o] * dx + p[o + 1] * dy + p[o + 2] * dz;
        if (den > -1e-12 && den < 1e-12) continue;
        const t = (p[o + 3] - (p[o] * ox + p[o + 1] * oy + p[o + 2] * oz)) / den;
        if (t <= EPS || t >= best) continue;
        best = t; kind = 1; prim = i;
        if (any) break;
      }
    }
    const qd = this.quad;
    if (!(any && kind >= 0)) {
      for (let i = 0, n = this.quadMat.length; i < n; i++) {
        tests++;
        const o = 12 * i;
        const nx = qd[o + 9], ny = qd[o + 10], nz = qd[o + 11];
        const den = nx * dx + ny * dy + nz * dz;
        if (den > -1e-12 && den < 1e-12) continue;
        const t = (nx * (qd[o] - ox) + ny * (qd[o + 1] - oy) + nz * (qd[o + 2] - oz)) / den;
        if (t <= EPS || t >= best) continue;
        // the hit point in the (u, v) frame: solve by projecting on the dual basis
        const hx = ox + t * dx - qd[o], hy = oy + t * dy - qd[o + 1], hz = oz + t * dz - qd[o + 2];
        const ux = qd[o + 3], uy = qd[o + 4], uz = qd[o + 5];
        const vx = qd[o + 6], vy = qd[o + 7], vz = qd[o + 8];
        const uu = ux * ux + uy * uy + uz * uz, vv = vx * vx + vy * vy + vz * vz, uv = ux * vx + uy * vy + uz * vz;
        const hu = hx * ux + hy * uy + hz * uz, hv = hx * vx + hy * vy + hz * vz;
        const det = uu * vv - uv * uv;
        const a = (hu * vv - hv * uv) / det;
        const bb = (hv * uu - hu * uv) / det;
        if (a < 0 || a > 1 || bb < 0 || bb > 1) continue;
        best = t; kind = 2; prim = i;
        if (any) break;
      }
    }
    this.tests += tests;
    let meshHit = false;
    if (this.mesh && !(any && kind >= 0)) {
      meshHit = this.mesh.intersect(ox, oy, oz, dx, dy, dz, best, hit, any);
      if (meshHit) { best = hit.t; kind = 3; }
    }
    if (kind < 0) return false;
    if (kind === 3) return true;
    hit.t = best;
    hit.kind = kind;
    hit.prim = prim;
    hit.u = 0;
    hit.v = 0;
    let nx: number, ny: number, nz: number;
    if (kind === 0) {
      const o = 4 * prim;
      const r = s[o + 3];
      nx = (ox + best * dx - s[o]) / r;
      ny = (oy + best * dy - s[o + 1]) / r;
      nz = (oz + best * dz - s[o + 2]) / r;
      hit.mat = this.sphMat[prim];
    } else if (kind === 1) {
      nx = p[4 * prim]; ny = p[4 * prim + 1]; nz = p[4 * prim + 2];
      hit.mat = this.plnMat[prim];
    } else {
      nx = qd[12 * prim + 9]; ny = qd[12 * prim + 10]; nz = qd[12 * prim + 11];
      hit.mat = this.quadMat[prim];
    }
    const back = nx * dx + ny * dy + nz * dz > 0;
    hit.back = back;
    if (back) { nx = -nx; ny = -ny; nz = -nz; }
    hit.nx = nx; hit.ny = ny; hit.nz = nz;
    return true;
  }

  /** The material's diffuse reflectance at (x, z), its checkerboard applied, into `out`. */
  albedo(mat: number, x: number, y: number, z: number, out: Float64Array): void {
    const m = this.mats[mat];
    let c = m.kd;
    if (m.checker && m.kd2) {
      const k = Math.floor(x / m.checker) + Math.floor(y / m.checker + 1e-6) + Math.floor(z / m.checker);
      if (k & 1) c = m.kd2;
    }
    out[0] = c[0]; out[1] = c[1]; out[2] = c[2];
  }
}

/** sRGB colour (0-255 per channel) to linear reflectance, for authoring materials. */
export function linear(r: number, g: number, b: number): [number, number, number] {
  const f = (c: number) => {
    const x = c / 255;
    return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  };
  return [f(r), f(g), f(b)];
}
