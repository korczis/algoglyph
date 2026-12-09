// D2Q9 lattice Boltzmann with the BGK collision (Qian, d'Humières and Lallemand 1992): nine
// populations per cell, relaxed towards their local equilibrium at rate 1/τ and streamed one cell
// along their velocity, in lattice units (a cell and a step are 1, c_s² = 1/3, ν = (τ − ½)/3).
// Walls and obstacles reflect a population back where it came from, half-way between the two
// cells (bounce-back); a body force enters by Guo, Zheng and Shi's (2002) scheme, second order in
// space and time. Where every population goes is worked out once, at build time, in `dest`, so the
// step is one pass over the cells with no case analysis per population and no call per cell.

/** Velocities, in the order rest, east, north, west, south, then the four diagonals. */
export const CX = [0, 1, 0, -1, 0, 1, -1, -1, 1] as const;
export const CY = [0, 0, 1, 0, -1, 1, 1, -1, -1] as const;
/** The weights of D2Q9's equilibrium: 4/9 at rest, 1/9 along the axes, 1/36 along the diagonals. */
export const WEIGHTS = [4 / 9, 1 / 9, 1 / 9, 1 / 9, 1 / 9, 1 / 36, 1 / 36, 1 / 36, 1 / 36] as const;
/** The velocity opposite each one. */
export const OPPOSITE = [0, 3, 4, 1, 2, 7, 8, 5, 6] as const;
/** Each velocity mirrored in a horizontal wall (c_y → −c_y). */
const MIRROR_Y = [0, 1, 4, 3, 2, 8, 7, 6, 5] as const;

/** How the lattice ends along x: wrapped round, or an inlet on the left and an outlet on the right. */
export type XEnds = 'periodic' | 'channel';
/** How it ends along y: wrapped, no-slip walls (bounce-back) or free-slip walls (mirrors). */
export type YEnds = 'periodic' | 'noslip' | 'slip';

export interface FlowSpec {
  nx: number;
  ny: number;
  tau: number;
  x: XEnds;
  y: YEnds;
  /** A uniform body force along x per unit volume (Poiseuille's drive); 0 for none. */
  force?: number;
  /** The inlet's speed along x (channel ends only). */
  inflow?: number;
  /** Solid cells, 1 where the obstacle is (length nx·ny); none when absent. */
  solid?: Uint8Array;
}

/** A D2Q9 lattice: populations f[q·n + cell], cell = y·nx + x. */
export class Flow {
  readonly nx: number;
  readonly ny: number;
  readonly n: number;
  readonly tau: number;
  readonly force: number;
  readonly inflow: number;
  readonly xEnds: XEnds;
  readonly yEnds: YEnds;
  readonly solid: Uint8Array;
  /** The equilibrium's weights, read once per step (a planted slip in a test changes them here). */
  w: number[] = [...WEIGHTS];
  f: Float64Array;
  private g: Float64Array;
  /** Where population q of cell i lands after the step, as an index into f; −1 when it leaves. */
  private readonly dest: Int32Array;
  /** Steps taken. */
  steps = 0;

  constructor(spec: FlowSpec) {
    this.nx = spec.nx;
    this.ny = spec.ny;
    this.n = spec.nx * spec.ny;
    this.tau = spec.tau;
    this.force = spec.force ?? 0;
    this.inflow = spec.inflow ?? 0;
    this.xEnds = spec.x;
    this.yEnds = spec.y;
    this.solid = spec.solid ?? new Uint8Array(this.n);
    this.f = new Float64Array(9 * this.n);
    this.g = new Float64Array(9 * this.n);
    this.dest = new Int32Array(9 * this.n);
    this.route();
  }

  /** Works out `dest`: periodic wraps, half-way bounce-back off walls and solids, mirrors, exits. */
  private route(): void {
    const { nx, ny, n, solid, dest } = this;
    for (let y = 0; y < ny; y++) {
      for (let x = 0; x < nx; x++) {
        const i = y * nx + x;
        for (let q = 0; q < 9; q++) {
          let tx = x + CX[q];
          let ty = y + CY[q];
          let tq: number = q;
          let back = false;
          if (ty < 0 || ty >= ny) {
            if (this.yEnds === 'periodic') ty = (ty + ny) % ny;
            else if (this.yEnds === 'noslip') back = true;
            else { ty = y; tq = MIRROR_Y[q]; }
          }
          if (!back && (tx < 0 || tx >= nx)) {
            if (this.xEnds === 'periodic') tx = (tx + nx) % nx;
            else { dest[q * n + i] = -1; continue; }
          }
          if (!back && solid[ty * nx + tx]) back = true;
          dest[q * n + i] = back ? OPPOSITE[q] * n + i : tq * n + ty * nx + tx;
        }
      }
    }
  }

  /** Every cell at the equilibrium of density rho[i] and velocity (ux[i], uy[i]). */
  equilibrate(rho: Float64Array, ux: Float64Array, uy: Float64Array): void {
    const { n, f, w } = this;
    for (let i = 0; i < n; i++) {
      const r = rho[i];
      const u = ux[i];
      const v = uy[i];
      const uu = 1.5 * (u * u + v * v);
      for (let q = 0; q < 9; q++) {
        const cu = 3 * (CX[q] * u + CY[q] * v);
        f[q * n + i] = w[q] * r * (1 + cu + 0.5 * cu * cu - uu);
      }
    }
  }

  /** One collide-and-stream step over every fluid cell, then the inlet and outlet columns. */
  step(): void {
    const { n, f, g, dest, solid } = this;
    const om = 1 / this.tau;
    const keep = 1 - om;
    const fx = this.force;
    const half = 0.5 * fx;
    const sf = 1 - 0.5 * om;
    const [w0, w1, w2, w3, w4, w5, w6, w7, w8] = this.w;
    for (let i = 0; i < n; i++) {
      if (solid[i]) continue;
      const f0 = f[i];
      const f1 = f[n + i];
      const f2 = f[2 * n + i];
      const f3 = f[3 * n + i];
      const f4 = f[4 * n + i];
      const f5 = f[5 * n + i];
      const f6 = f[6 * n + i];
      const f7 = f[7 * n + i];
      const f8 = f[8 * n + i];
      const rho = f0 + f1 + f2 + f3 + f4 + f5 + f6 + f7 + f8;
      const ir = 1 / rho;
      // the velocity at the half step: the force's impulse over half a step added (Guo)
      const u = (f1 - f3 + f5 - f6 - f7 + f8 + half) * ir;
      const v = (f2 - f4 + f5 + f6 - f7 - f8) * ir;
      const uu = 1.5 * (u * u + v * v);
      const ou = om * rho;
      // e_q = 3 c·u, the equilibrium w ρ (1 + e + e²/2 − 3u²/2)
      const e1 = 3 * u;
      const e2 = 3 * v;
      const e5 = 3 * (u + v);
      const e6 = 3 * (v - u);
      // Guo's source: (1 − ω/2) w [3(c − u) + 9 (c·u) c]·F, with F along x
      const s0 = -3 * u * fx * sf;
      const s1 = (3 * (1 - u) + 9 * u) * fx * sf;
      const s3 = (3 * (-1 - u) + 9 * u) * fx * sf;
      const s5 = (3 * (1 - u) + 9 * (u + v)) * fx * sf;
      const s6 = (3 * (-1 - u) - 9 * (v - u)) * fx * sf;
      const s7 = (3 * (-1 - u) + 9 * (u + v)) * fx * sf;
      const s8 = (3 * (1 - u) + 9 * (u - v)) * fx * sf;
      let d = dest[i];
      if (d >= 0) g[d] = keep * f0 + w0 * (ou * (1 - uu) + s0);
      d = dest[n + i];
      if (d >= 0) g[d] = keep * f1 + w1 * (ou * (1 + e1 + 0.5 * e1 * e1 - uu) + s1);
      d = dest[2 * n + i];
      if (d >= 0) g[d] = keep * f2 + w2 * (ou * (1 + e2 + 0.5 * e2 * e2 - uu) + s0);
      d = dest[3 * n + i];
      if (d >= 0) g[d] = keep * f3 + w3 * (ou * (1 - e1 + 0.5 * e1 * e1 - uu) + s3);
      d = dest[4 * n + i];
      if (d >= 0) g[d] = keep * f4 + w4 * (ou * (1 - e2 + 0.5 * e2 * e2 - uu) + s0);
      d = dest[5 * n + i];
      if (d >= 0) g[d] = keep * f5 + w5 * (ou * (1 + e5 + 0.5 * e5 * e5 - uu) + s5);
      d = dest[6 * n + i];
      if (d >= 0) g[d] = keep * f6 + w6 * (ou * (1 + e6 + 0.5 * e6 * e6 - uu) + s6);
      d = dest[7 * n + i];
      if (d >= 0) g[d] = keep * f7 + w7 * (ou * (1 - e5 + 0.5 * e5 * e5 - uu) + s7);
      d = dest[8 * n + i];
      if (d >= 0) g[d] = keep * f8 + w8 * (ou * (1 - e6 + 0.5 * e6 * e6 - uu) + s8);
    }
    if (this.xEnds === 'channel') this.ends(g);
    this.g = f;
    this.f = g;
    this.steps++;
  }

  /**
   * The inlet column held at the equilibrium of unit density and the inflow speed; the outlet's
   * populations that would arrive from beyond the lattice copied from the column before it (a
   * zero-gradient outflow).
   */
  private ends(g: Float64Array): void {
    const { nx, ny, n, solid } = this;
    const [w0, w1, w2, w3, w4, w5, w6, w7, w8] = this.w;
    const u = this.inflow;
    const uu = 1.5 * u * u;
    const e = 3 * u;
    const a = 1 + e + 0.5 * e * e - uu;
    const b = 1 - e + 0.5 * e * e - uu;
    const c = 1 - uu;
    for (let y = 0; y < ny; y++) {
      const i = y * nx;
      if (!solid[i]) {
        g[i] = w0 * c;
        g[n + i] = w1 * a;
        g[2 * n + i] = w2 * c;
        g[3 * n + i] = w3 * b;
        g[4 * n + i] = w4 * c;
        g[5 * n + i] = w5 * a;
        g[6 * n + i] = w6 * b;
        g[7 * n + i] = w7 * b;
        g[8 * n + i] = w8 * a;
      }
      const o = y * nx + nx - 1;
      if (!solid[o]) {
        g[3 * n + o] = g[3 * n + o - 1];
        g[6 * n + o] = g[6 * n + o - 1];
        g[7 * n + o] = g[7 * n + o - 1];
      }
    }
  }

  /** Density and velocity of every cell (the force's half step included), into the arrays given. */
  moments(rho: Float64Array, ux: Float64Array, uy: Float64Array): void {
    const { n, f, solid } = this;
    const half = 0.5 * this.force;
    for (let i = 0; i < n; i++) {
      if (solid[i]) { rho[i] = 1; ux[i] = 0; uy[i] = 0; continue; }
      const f1 = f[n + i];
      const f2 = f[2 * n + i];
      const f3 = f[3 * n + i];
      const f4 = f[4 * n + i];
      const f5 = f[5 * n + i];
      const f6 = f[6 * n + i];
      const f7 = f[7 * n + i];
      const f8 = f[8 * n + i];
      const r = f[i] + f1 + f2 + f3 + f4 + f5 + f6 + f7 + f8;
      rho[i] = r;
      ux[i] = (f1 - f3 + f5 - f6 - f7 + f8 + half) / r;
      uy[i] = (f2 - f4 + f5 + f6 - f7 - f8) / r;
    }
  }

  /** The velocity of one cell. */
  velocity(i: number): [number, number] {
    const { n, f } = this;
    let r = 0;
    let u = 0;
    let v = 0;
    for (let q = 0; q < 9; q++) {
      const p = f[q * n + i];
      r += p;
      u += CX[q] * p;
      v += CY[q] * p;
    }
    return [(u + 0.5 * this.force) / r, v / r];
  }
}
