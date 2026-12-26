import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../src/core/random';
import { FRAME_TIME, SETTLE_KE, WORK_PER_FRAME, softBody } from '../algorithms/soft-body-3d/plate/plate';
import {
  BEND, EnergyBaseline, SHEAR, STRUCTURAL, angularMomentum, energy, forces, framePlan, icosphere,
  lattice, momentum, preset, rates, rayleigh, stableStep, step, stepCost, totalMass, volume,
  type SoftBody, type World,
} from '../algorithms/soft-body-3d/plate/softbody';
import { GROUNDS, palette as lookupPalette } from '../src/core/palette';
import type { Params, PlateContext, Stat } from '../src/core/plate';
import { p5Stub } from './support/p5-stub';

const FREE: World = {
  gravity: 0, ground: false, restitution: 0, friction: 0, stiffness: 100, damping: 0, pressure: 0,
};
const FLOOR: World = { ...FREE, gravity: 9.8, ground: true, restitution: 0.3, friction: 0.6,
  damping: 0.1 };

function kick(b: SoftBody, seed: number, speed: number): void {
  const rnd = mulberry32(seed);
  for (let i = 0; i < b.n * 3; i++) b.v[i] += (rnd() - 0.5) * speed;
}

function lowest(b: SoftBody): number {
  let low = Infinity;
  for (let i = 0; i < b.n; i++) low = Math.min(low, b.x[i * 3 + 1]);
  return low;
}

describe('soft body: one spring', () => {
  it('two masses on a spring oscillate at ω = √(2k/m), from zero crossings, within 1 %', () => {
    // a 2 × 1 × 1 lattice is two masses joined by one structural spring
    const h = 0.5;
    const mass = 0.8;
    const b = lattice(2, 1, 1, h, mass);
    expect(b.springs).toBe(1);
    const w: World = { ...FREE, stiffness: 37 };
    const k = w.stiffness * h;
    const m = mass / 2;
    const omega = Math.sqrt((2 * k) / m);
    b.x[3] += 0.1 * h;
    forces(b, w);
    const dt = (2 * Math.PI) / omega / 2000;
    const crossings: number[] = [];
    let prev = Math.abs(b.x[3] - b.x[0]) - h;
    for (let s = 1; s <= 20000 && crossings.length < 9; s++) {
      step(b, w, dt);
      const u = Math.abs(b.x[3] - b.x[0]) - h;
      if (Math.sign(u) !== Math.sign(prev)) crossings.push((s - 1 + prev / (prev - u)) * dt);
      prev = u;
    }
    expect(crossings.length).toBe(9);
    // consecutive zero crossings are half a period apart
    const period = (2 * (crossings[8] - crossings[0])) / 8;
    expect(Math.abs(period - (2 * Math.PI) / omega) / ((2 * Math.PI) / omega)).toBeLessThan(0.01);
  });
});

describe('soft body: invariants', () => {
  // Measured with these seeds at the largest step the plate uses (stableStep): 3.54 % for the
  // cube and 7.21 % for the ball over 10 000 steps of a violently shaken body. The bounds are
  // those plus a 10 % margin; halving the step divides the drift by about 4 (second order).
  const cases: [string, () => SoftBody, World, number][] = [
    ['cube lattice', () => preset('cube', 6, mulberry32(7)), FREE, 0.039],
    ['pressure ball', () => preset('ball', 6, mulberry32(7)), { ...FREE, pressure: 20 }, 0.08],
  ];
  for (const [name, build, w, bound] of cases) {
    it(`${name}: without damping, gravity or ground, energy drift stays below ${bound * 100} % `
      + 'over 10 000 steps, and is second order in the step', () => {
      const drift = (dt: number) => {
        const b = build();
        kick(b, 99, 0.6);
        forces(b, w);
        const e0 = energy(b, w).total;
        let worst = 0;
        for (let s = 0; s < 10000; s++) {
          step(b, w, dt);
          worst = Math.max(worst, Math.abs(energy(b, w).total - e0) / e0);
        }
        return worst;
      };
      const b = build();
      const dt = stableStep(b, w);
      const full = drift(dt);
      expect(full).toBeLessThan(bound);
      expect(full / drift(dt / 2)).toBeGreaterThan(3);
    });
  }

  it('conserves momentum without external forces, with damping and gas pressure', () => {
    for (const [name, w] of [['cube', { ...FREE, damping: 0.4 }],
      ['ball', { ...FREE, damping: 0.4, pressure: 30 }]] as const) {
      const b = preset(name, 6, mulberry32(3));
      kick(b, 5, 1);
      forces(b, w);
      const p0 = momentum(b);
      const dt = stableStep(b, w);
      for (let s = 0; s < 2000; s++) step(b, w, dt);
      const p1 = momentum(b);
      for (let d = 0; d < 3; d++) expect(Math.abs(p1[d] - p0[d])).toBeLessThan(1e-12);
    }
  });

  // Measured: 4e-9 J after 5 s (from a sag worth about 1e-3 J at 1 s); the bound is 1e-6 J.
  it('a cube resting on the ground settles and never sinks below it', () => {
    const b = lattice(6, 6, 6, 0.14, 1);
    forces(b, FLOOR);
    const dt = stableStep(b, FLOOR);
    let kinetic = Infinity;
    for (let s = 0; s * dt < 5; s++) {
      step(b, FLOOR, dt);
      expect(lowest(b)).toBeGreaterThanOrEqual(0);
      kinetic = energy(b, FLOOR).kinetic;
    }
    expect(kinetic).toBeLessThan(1e-6);
  });
  for (const name of ['cube', 'ball'] as const) {
    it(`the dropped ${name} never penetrates the floor and settles as the plate counts it`, () => {
      const w: World = { ...FLOOR, pressure: name === 'ball' ? 20 : 0 };
      const b = preset(name, 6, mulberry32(11));
      forces(b, w);
      const dt = stableStep(b, w);
      let touched = 0;
      for (let s = 0; s * dt < 15; s++) {
        touched = Math.max(touched, step(b, w, dt));
        expect(lowest(b)).toBeGreaterThanOrEqual(0);
      }
      expect(touched).toBeGreaterThan(0);
      expect(energy(b, w).kinetic).toBeLessThan(SETTLE_KE);
    });
  }

  it('the undamped column at the default stiffness keeps its energy to 1e-5 (plate note)', () => {
    const w: World = { ...FLOOR, damping: 0 };
    for (const seed of [1, 2, 3, 4, 5]) {
      const b = preset('column', 7, mulberry32(seed));
      forces(b, w);
      const e0 = energy(b, w).total;
      const steps = Math.max(8, Math.ceil(FRAME_TIME / stableStep(b, w)));
      let contacts = 0;
      let worst = 0;
      for (let f = 0; f < 900; f++) {
        for (let s = 0; s < steps; s++) contacts += step(b, w, FRAME_TIME / steps);
        worst = Math.max(worst, Math.abs(energy(b, w).total - e0) / e0);
      }
      expect(contacts).toBe(0);
      expect(worst).toBeLessThan(1e-5);
    }
  });
  it('stays finite at the extremes of the plate\'s controls at the plate\'s step', () => {
    for (const name of ['cube', 'ball', 'column'] as const) {
      for (const [stiffness, damping, pressure] of [[400, 0.5, 40], [40, 0, 0], [40, 0.5, 40]]) {
        const w: World = { ...FLOOR, gravity: 20, restitution: 1, stiffness, damping, pressure:
          name === 'ball' ? pressure : 0 };
        const b = preset(name, 10, mulberry32(2));
        forces(b, w);
        const dt = FRAME_TIME / Math.max(2, Math.ceil(FRAME_TIME / stableStep(b, w)));
        for (let s = 0; s * dt < 1; s++) step(b, w, dt);
        const e = energy(b, w);
        expect(Number.isFinite(e.total), `${name} ${stiffness} ${damping}`).toBe(true);
        expect(e.kinetic, `${name} ${stiffness} ${damping}`).toBeLessThan(100);
      }
    }
  });
});

describe('soft body: builders', () => {
  it('a lattice has the springs a brute-force count of node offsets predicts', () => {
    const [nx, ny, nz] = [4, 5, 3];
    const b = lattice(nx, ny, nz, 0.1, 1);
    // classify every pair of lattice nodes by its integer offset, independently of the builder
    const expected = [0, 0, 0];
    const nodes: number[][] = [];
    for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      nodes.push([i, j, k]);
    }
    for (let a = 0; a < nodes.length; a++) {
      for (let c = a + 1; c < nodes.length; c++) {
        const d = nodes[a].map((v, e) => Math.abs(v - nodes[c][e]));
        const sq = d[0] * d[0] + d[1] * d[1] + d[2] * d[2];
        const max = Math.max(...d);
        if (sq === 1) expected[STRUCTURAL]++;
        else if (max === 1) expected[SHEAR]++;
        else if (sq === 4 && max === 2) expected[BEND]++;
      }
    }
    const counted = [0, 0, 0];
    for (let s = 0; s < b.springs; s++) counted[b.kind[s]]++;
    expect(counted).toEqual(expected);
    // and the closed forms
    const [ex, ey, ez] = [nx - 1, ny - 1, nz - 1];
    expect(expected[STRUCTURAL]).toBe(ex * ny * nz + nx * ey * nz + nx * ny * ez);
    expect(expected[SHEAR])
      .toBe(2 * (ex * ey * nz + ex * ny * ez + nx * ey * ez) + 4 * ex * ey * ez);
    expect(expected[BEND]).toBe((nx - 2) * ny * nz + nx * (ny - 2) * nz + nx * ny * (nz - 2));
  });

  it('a lattice surface is closed, outward and encloses the box volume', () => {
    const b = lattice(4, 5, 3, 0.1, 1);
    expect(b.faces.length / 3).toBe(4 * (3 * 4 + 3 * 2 + 4 * 2));
    expect(volume(b)).toBeCloseTo(3 * 4 * 2 * 0.001, 12);
  });

  it('a geodesic sphere has Euler\'s counts and nearly a sphere\'s volume', () => {
    for (const s of [0, 1, 2, 3]) {
      const b = icosphere(s, 1, 1);
      const f = 20 * 4 ** s;
      const e = 30 * 4 ** s;
      expect(b.n).toBe(10 * 4 ** s + 2);
      expect(b.faces.length / 3).toBe(f);
      expect(b.n - e + f).toBe(2);
      let edges = 0;
      let bends = 0;
      for (let k = 0; k < b.springs; k++) {
        if (b.kind[k] === STRUCTURAL) edges++;
        if (b.kind[k] === BEND) bends++;
      }
      expect(edges).toBe(e);
      expect(bends).toBe(e);
      // an inscribed polyhedron: below the sphere, and closer to it with every subdivision
      expect(volume(b)).toBeLessThan((4 / 3) * Math.PI);
      if (s === 3) expect(volume(b)).toBeGreaterThan(0.98 * (4 / 3) * Math.PI);
    }
  });

  it('fixed seeds reproduce the experiment and other seeds differ', () => {
    const run = (seed: number) => {
      const b = preset('cube', 5, mulberry32(seed));
      forces(b, FLOOR);
      for (let s = 0; s < 400; s++) step(b, FLOOR, 1e-3);
      return Array.from(b.x);
    };
    expect(run(42)).toEqual(run(42));
    expect(run(42)).not.toEqual(run(43));
  });
});

describe('soft body: energy baseline', () => {
  it('measures the change from the last control change, not from a release before it', () => {
    const b = preset('cube', 5, mulberry32(4));
    kick(b, 8, 0.3);
    let w: World = { ...FREE };
    forces(b, w);
    const baseline = new EnergyBaseline();
    baseline.reset(w, energy(b, w).total, 0);
    const dt = stableStep(b, w) / 2;
    const run = (steps: number) => {
      for (let s = 0; s < steps; s++) step(b, w, dt);
    };
    run(500);
    expect(Math.abs(baseline.drift(energy(b, w).total))).toBeLessThan(0.01);
    // a stiffer world gives the same state a different spring energy
    const before = energy(b, w).total;
    w = { ...w, stiffness: 300 };
    expect(baseline.track(w, () => energy(b, w).total, 1)).toBe(true);
    expect(baseline.since).toBe(1);
    expect(Math.abs(energy(b, w).total - before) / before).toBeGreaterThan(0.05);
    expect(baseline.drift(energy(b, w).total)).toBe(0);
    forces(b, w);
    run(500);
    expect(Math.abs(baseline.drift(energy(b, w).total))).toBeLessThan(0.01);
    // the same world again is not a change
    expect(baseline.track({ ...w }, () => 0, 2)).toBe(false);
  });
});

// References written here from the definitions, not taken from the module: the potential of
// Hookean springs, uniform gravity and an isothermal gas, the enclosed volume as a sum of signed
// tetrahedra, and the linearised stiffness matrix of the spring network.
function tetraVolume(b: SoftBody): number {
  const p = (i: number) => [b.x[i * 3], b.x[i * 3 + 1], b.x[i * 3 + 2]];
  let v = 0;
  for (let t = 0; t < b.faces.length; t += 3) {
    const [a, c, d] = [p(b.faces[t]), p(b.faces[t + 1]), p(b.faces[t + 2])];
    v += a[0] * (c[1] * d[2] - c[2] * d[1]) - a[1] * (c[0] * d[2] - c[2] * d[0])
      + a[2] * (c[0] * d[1] - c[1] * d[0]);
  }
  return v / 6;
}

function potential(b: SoftBody, w: World): number {
  let u = 0;
  for (let s = 0; s < b.springs; s++) {
    const [i, j] = [b.sa[s] * 3, b.sb[s] * 3];
    const d = Math.hypot(b.x[j] - b.x[i], b.x[j + 1] - b.x[i + 1], b.x[j + 2] - b.x[i + 2]);
    u += 0.5 * w.stiffness * b.kw[s] * (d - b.rest[s]) ** 2;
  }
  for (let i = 0; i < b.n; i++) u += b.m[i] * w.gravity * b.x[i * 3 + 1];
  if (w.pressure > 0) u -= w.pressure * b.restVolume * Math.log(tetraVolume(b));
  return u;
}

/** Largest |F_code + ∂U/∂x| over all coordinates, by central differences of U. */
function forceError(b: SoftBody, w: World): { err: number; scale: number } {
  b.v.fill(0);
  forces(b, w);
  const f = Float64Array.from(b.f);
  const h = 1e-6;
  let err = 0;
  let scale = 0;
  for (let k = 0; k < b.n * 3; k++) {
    const x = b.x[k];
    b.x[k] = x + h;
    const up = potential(b, w);
    b.x[k] = x - h;
    const down = potential(b, w);
    b.x[k] = x;
    const numeric = -(up - down) / (2 * h);
    err = Math.max(err, Math.abs(f[k] - numeric));
    scale = Math.max(scale, Math.abs(numeric));
  }
  return { err, scale };
}

function deform(b: SoftBody, seed: number, by: number): void {
  const rnd = mulberry32(seed);
  for (let k = 0; k < b.n * 3; k++) b.x[k] += (rnd() - 0.5) * by;
}

describe('soft body: forces against independent references', () => {
  it('spring and gravity forces are minus the gradient of the potential', () => {
    const b = preset('cube', 4, mulberry32(21));
    deform(b, 22, 0.05);
    const { err, scale } = forceError(b, { ...FREE, gravity: 9.8 });
    expect(scale).toBeGreaterThan(1);
    expect(err / scale).toBeLessThan(1e-6);
  });

  it('the gas force is the numerical gradient of −nRT·ln V alone', () => {
    const b = icosphere(2, 0.5, 1);
    deform(b, 23, 0.04);
    // no springs and no gravity: what is left is the pressure force
    const { err, scale } = forceError(b, { ...FREE, stiffness: 0, pressure: 25 });
    expect(scale).toBeGreaterThan(0.01);
    expect(err / scale).toBeLessThan(1e-6);
    expect(volume(b)).toBeCloseTo(tetraVolume(b), 12);
  });

  it('a falling mass rebounds to e² of its drop height (restitution)', () => {
    for (const e of [0.3, 0.6, 0.9]) {
      const b = lattice(1, 1, 1, 1, 1);
      const drop = 1;
      b.x[1] = drop;
      const w: World = { ...FREE, gravity: 9.8, ground: true, restitution: e };
      forces(b, w);
      const dt = 1e-5;
      let bounced = false;
      let apex = 0;
      for (let s = 0; s < 400000; s++) {
        if (step(b, w, dt)) bounced = true;
        if (bounced) apex = Math.max(apex, b.x[1]);
        if (bounced && b.v[1] < 0) break;
      }
      expect(Math.abs(apex - e * e * drop) / (e * e * drop)).toBeLessThan(0.005);
    }
  });

  it('a mass sliding on the floor stops after u² / (2μg) in u / (μg) (Coulomb friction)', () => {
    for (const mu of [0.2, 0.6]) {
      const b = lattice(1, 1, 1, 1, 1);
      const u = 2;
      const g = 9.8;
      b.v[0] = u;
      const w: World = { ...FREE, gravity: g, ground: true, friction: mu };
      forces(b, w);
      const dt = 1e-4;
      let s = 0;
      while (b.v[0] > 0 && s < 1e6) {
        step(b, w, dt);
        s++;
      }
      expect(Math.abs(b.x[0] - (u * u) / (2 * mu * g)) / ((u * u) / (2 * mu * g)))
        .toBeLessThan(0.002);
      expect(Math.abs(s * dt - u / (mu * g)) / (u / (mu * g))).toBeLessThan(0.002);
    }
  });

  it('the Gershgorin bound is at least the true highest frequency (power iteration)', () => {
    for (const b of [lattice(5, 5, 5, 0.15, 1), icosphere(2, 0.5, 1)]) {
      const w = { ...FREE };
      // K·u at the rest state, assembled spring by spring: k·(û·(u_b − u_a))·û
      const apply = (u: Float64Array) => {
        const out = new Float64Array(u.length);
        for (let s = 0; s < b.springs; s++) {
          const [i, j] = [b.sa[s] * 3, b.sb[s] * 3];
          const d = [0, 1, 2].map((c) => b.x[j + c] - b.x[i + c]);
          const l = Math.hypot(d[0], d[1], d[2]);
          const n = d.map((c) => c / l);
          const k = w.stiffness * b.kw[s];
          const stretch = n.reduce((acc, c, q) => acc + c * (u[j + q] - u[i + q]), 0);
          for (let q = 0; q < 3; q++) {
            out[i + q] += k * stretch * n[q];
            out[j + q] -= k * stretch * n[q];
          }
        }
        // M^(-1/2) K M^(-1/2) keeps the iteration symmetric; masses here are equal
        for (let q = 0; q < out.length; q++) out[q] /= b.m[Math.floor(q / 3)];
        return out;
      };
      const rnd = mulberry32(31);
      let u = Float64Array.from({ length: b.n * 3 }, () => rnd() - 0.5);
      let lambda = 0;
      for (let it = 0; it < 3000; it++) {
        const next = apply(u);
        const norm = Math.hypot(...next);
        lambda = norm / Math.hypot(...u);
        u = next.map((c) => c / norm);
      }
      const omega = Math.sqrt(lambda);
      const bound = rates(b, w).omega;
      expect(bound).toBeGreaterThanOrEqual(omega);
      expect(bound).toBeLessThan(3 * omega);
      // the step the plate uses keeps velocity Verlet inside its stability limit ω·dt < 2
      expect(stableStep(b, w) * omega).toBeLessThan(2);
    }
  });
});

describe('soft body: no subnormal floats', () => {
  const MIN_NORMAL = 2.2250738585072014e-308;
  const normalOrZero = (a: Float64Array) => a.every((x) => x === 0 || Math.abs(x) >= MIN_NORMAL);

  it('a damped body decaying to rest keeps its velocities and forces 0 or normal', () => {
    for (const [name, build] of [['spring', () => {
      const b = lattice(2, 1, 1, 0.5, 1);
      b.x[3] += 0.05;
      return b;
    }], ['cube', () => {
      // deformed at rest: no momentum and no angular momentum, so it can come fully to rest
      const b = lattice(3, 3, 3, 0.2, 1);
      deform(b, 41, 0.05);
      return b;
    }]] as const) {
      const b = build();
      const w: World = { ...FREE, damping: 0.5 };
      forces(b, w);
      const dt = stableStep(b, w);
      let smallest = Infinity;
      for (let s = 0; s < 40000; s++) {
        step(b, w, dt);
        for (const x of b.v) if (x !== 0) smallest = Math.min(smallest, Math.abs(x));
      }
      expect(normalOrZero(b.v), name).toBe(true);
      expect(normalOrZero(b.f), name).toBe(true);
      expect(energy(b, w).kinetic, name).toBeLessThan(1e-20);
      expect(smallest, name).toBeGreaterThanOrEqual(MIN_NORMAL);
    }
  });
});

describe('soft body: work per frame', () => {
  const DEFAULTS: World = { gravity: 9.8, ground: true, restitution: 0.3, friction: 0.6,
    stiffness: 100, damping: 0.1, pressure: 0 };

  it('runs every default experiment at full speed at every resolution', () => {
    for (const name of ['cube', 'ball', 'column'] as const) {
      for (let res = 3; res <= 10; res++) {
        const w = { ...DEFAULTS, pressure: name === 'ball' ? 20 : 0 };
        const b = preset(name, res, mulberry32(1));
        const plan = framePlan(b, w, FRAME_TIME, 8, WORK_PER_FRAME);
        expect(plan.steps, `${name} ${res}`).toBe(plan.need);
        expect(plan.simulated).toBeCloseTo(FRAME_TIME, 12);
      }
    }
  });

  it('over the budget takes fewer steps of the stable size: slow motion, not a longer step', () => {
    const w: World = { ...DEFAULTS, stiffness: 400, damping: 0.5, gravity: 20 };
    const b = preset('cube', 10, mulberry32(1));
    const plan = framePlan(b, w, FRAME_TIME, 40, WORK_PER_FRAME);
    expect(plan.steps).toBeLessThan(plan.need);
    expect(plan.steps * stepCost(b, w)).toBeLessThanOrEqual(WORK_PER_FRAME);
    expect(plan.dt).toBeLessThanOrEqual(stableStep(b, w));
    expect(plan.simulated).toBeLessThan(FRAME_TIME);
    expect(plan.simulated).toBeCloseTo(plan.steps * plan.dt, 12);
    // and the slowed run stays stable
    forces(b, w);
    for (let f = 0; f < 90; f++) for (let s = 0; s < plan.steps; s++) step(b, w, plan.dt);
    expect(Number.isFinite(energy(b, w).total)).toBe(true);
  });
});

// ---------------------------------------------------------------------------------------------
// The second pass: free-flight invariants, Verlet's energy bound, the stop control.
// ---------------------------------------------------------------------------------------------

/** Angular momentum about the origin of the mass centre, computed here term by term. */
function spinOf(b: SoftBody): number[] {
  const M = totalMass(b);
  const X = [0, 1, 2].map((d) => Array.from(b.m).reduce((a, m, i) => a + m * b.x[i * 3 + d], 0) / M);
  const V = [0, 1, 2].map((d) => Array.from(b.m).reduce((a, m, i) => a + m * b.v[i * 3 + d], 0) / M);
  const L = [0, 0, 0];
  for (let i = 0; i < b.n; i++) {
    const r = [0, 1, 2].map((d) => b.x[i * 3 + d] - X[d]);
    const u = [0, 1, 2].map((d) => b.v[i * 3 + d] - V[d]);
    L[0] += b.m[i] * (r[1] * u[2] - r[2] * u[1]);
    L[1] += b.m[i] * (r[2] * u[0] - r[0] * u[2]);
    L[2] += b.m[i] * (r[0] * u[1] - r[1] * u[0]);
  }
  return L;
}

describe('soft body: free flight and the Verlet energy bound', () => {
  it('angularMomentum is Σ m (x − X) × (v − V)', () => {
    const b = preset('cube', 5, mulberry32(9));
    kick(b, 4, 0.7);
    const a = angularMomentum(b);
    const want = spinOf(b);
    for (let d = 0; d < 3; d++) expect(Math.abs(a[d] - want[d])).toBeLessThan(1e-14);
  });

  for (const [name, w] of [
    ['cube', { ...FLOOR, ground: false, damping: 0.3 }],
    ['ball', { ...FLOOR, ground: false, damping: 0.3, pressure: 30 }],
  ] as const) {
    it(`${name}: in flight under gravity, damped, the spin about the mass centre is kept to round-off`, () => {
      const b = preset(name, 6, mulberry32(21));
      kick(b, 8, 0.8);
      forces(b, w);
      const l0 = spinOf(b);
      const dt = stableStep(b, w);
      for (let s = 0; s < 2000; s++) step(b, w, dt);
      const l1 = spinOf(b);
      const drift = Math.hypot(l1[0] - l0[0], l1[1] - l0[1], l1[2] - l0[2]) / Math.hypot(...l0);
      expect(drift).toBeLessThan(1e-11);
    });
  }

  it('a non-central force breaks it: the test can see a moment', () => {
    // a sideways push on one mass and the opposite on another: no net force, a net moment
    const w = { ...FLOOR, ground: false };
    const b = preset('cube', 4, mulberry32(2));
    forces(b, w);
    const l0 = spinOf(b);
    b.f[0 * 3 + 2] += 1;
    b.f[(b.n - 1) * 3 + 2] -= 1;
    step(b, w, 1e-3);
    const l1 = spinOf(b);
    expect(Math.hypot(l1[0] - l0[0], l1[1] - l0[1], l1[2] - l0[2]) / Math.hypot(...l0)).toBeGreaterThan(1e-6);
  });

  it('the Rayleigh quotient of one spring stretched by its masses is ω² = 2k/m', () => {
    const b = lattice(2, 1, 1, 1, 2);
    const w = { ...FREE, stiffness: 50 };
    b.v[0] = -0.3;
    b.v[3] = 0.3;
    // one structural spring, kw = h = 1, masses 1 each
    expect(rayleigh(b, w)).toBeCloseTo((2 * 50) / 1, 10);
    // a rigid translation stretches nothing
    b.v[0] = 0.3;
    expect(rayleigh(b, w)).toBe(0);
  });

  it('the undamped column in zero gravity: energy never below its release, never above the bound, and the bound falls as dt²', () => {
    const w: World = { ...FLOOR, gravity: 0, damping: 0 };
    const run = (substeps: number) => {
      const b = preset('column', 7, mulberry32(4242));
      forces(b, w);
      const plan = framePlan(b, w, FRAME_TIME, substeps, WORK_PER_FRAME, stableStep(b, w));
      const bound = (plan.dt * plan.dt * rayleigh(b, w)) / 4;
      const e0 = energy(b, w).total;
      let lo = Infinity;
      let hi = -Infinity;
      for (let s = 0; s < Math.round(10 / plan.dt); s++) {
        step(b, w, plan.dt);
        const d = (energy(b, w).total - e0) / e0;
        lo = Math.min(lo, d);
        hi = Math.max(hi, d);
      }
      return { bound, lo, hi };
    };
    const coarse = run(8);
    const fine = run(40);
    for (const r of [coarse, fine]) {
      expect(r.hi).toBeLessThan(r.bound);
      expect(r.hi).toBeGreaterThan(0.5 * r.bound);
      expect(r.lo).toBeGreaterThan(-1e-3 * r.bound);
    }
    expect(coarse.bound / fine.bound).toBeCloseTo(25, 6);
  });
});

describe('soft body: the plate stops after k simulated seconds', () => {
  const run = (over: Params, frames: number): Stat[] => {
    let rows: Stat[] = [];
    const params: Params = {
      ...Object.fromEntries(softBody.params.map((d) => [d.key, d.value])), ...over,
    };
    const ground = GROUNDS.dark;
    const ctx: PlateContext = {
      width: 400, height: 250, params, seed: 4242, rnd: mulberry32(4242), theme: 'dark',
      bg: ground.bg, fg: ground.fg, thumbnail: false, palette: () => lookupPalette('ember'),
      stats(r) { rows = r; }, chart() {},
    };
    const sim = softBody.create(p5Stub(), ctx);
    sim.setup();
    for (let f = 0; f < frames; f++) sim.draw();
    return rows;
  };
  const value = (rows: Stat[], label: string) => rows.find((r) => r.label === label)?.value;

  it('at k it stops on the k-th second and holds still; at 0 it runs on', () => {
    const a = run({ runs: 1 }, 100);
    const b = run({ runs: 1 }, 140);
    expect(value(a, 'completed runs')).toBe('1 of 1, stopped');
    expect(value(a, 'simulated time')).toBe('1.00 s (drop 1)');
    expect(a).toEqual(b);
    expect(value(run({}, 100), 'completed runs')).toBe('1');
  });

  it('reads the free flight only while it lasts, and the bound only where it applies', () => {
    const cube = run({ runs: 1 }, 100);
    expect(value(cube, 'angular momentum about the mass centre, change in free flight')).toMatch(/until it landed/);
    expect(value(cube, 'Verlet bound at release (dt²/4)·vᵀKv/vᵀMv')).toMatch(/^–/);
    const column = run({ preset: 'column', damping: 0, gravity: 0, runs: 1 }, 100);
    expect(value(column, 'angular momentum about the mass centre, change in free flight')).toMatch(/pinned/);
    expect(value(column, 'Verlet bound at release (dt²/4)·vᵀKv/vᵀMv')).toMatch(/^\d/);
  });
});
