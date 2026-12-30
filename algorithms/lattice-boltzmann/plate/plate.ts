// Lattice Boltzmann (lbm.ts): D2Q9 populations relaxed by BGK and streamed cell to cell. Three
// flows, each held to a closed form computed from the controls alone (oracles.ts), never from the
// populations: a channel driven by a body force against Poiseuille's parabola, and against the
// lattice's own slip at the walls, on two grids for the order of convergence; a Taylor–Green
// vortex decaying at the rate of the linearised lattice and of the continuum; the wake behind an
// obstacle shedding vortices at a Strouhal number inside the band of the published measurements.
import { Pacer, paceParam } from '../../../src/core/pace';
import { mix, paletteParam, ramp } from '../../../src/core/palette';
import { num, str, type PlateCode, type Stat } from '../../../src/core/plate';
import { Raster } from '../../../src/core/raster';
import { rgba } from '../../../src/plates/_shared/two-slit/draw';
import { Flow } from './lbm';
import { poiseuilleMax, shearDecay, strouhalBand, viscosity } from './oracles';

type Mode = 'wake' | 'poiseuille' | 'taylor-green';
type Shape = 'cylinder' | 'square' | 'plate';

/**
 * Cell updates a frame may make: the cap that bounds a frame's work at any size and pace. At 400 000
 * the physics budget gate measured a worst frame of 12.45 ms (about 25 ns a cell update, at a load
 * of 5); 300 000 keeps the heaviest corner under half of the gate's local budget of 24 ms.
 */
export const WORK_PER_FRAME = 300_000;
/** Samples of a run: the paced unit, each a whole number of steps. */
export const SAMPLES = 600;
/** The wake's channel, in obstacle sizes D: this long and this wide. */
export const LENGTH_D = 20;
export const WIDTH_D = 8;
/** The wake runs this many convective times D/U; the Strouhal number is read after FROM of it. */
export const WAKE_RUN = 100;
export const FROM = 0.4;
/** Poiseuille runs this many diffusion times H²/ν: the slowest transient falls by e^(−2.5π²). */
export const DIFFUSION_TIMES = 2.5;
/** Taylor–Green runs until the continuum's energy has fallen by e^DECAYS; the fit skips the first SKIP. */
export const DECAYS = 2;
export const SKIP = 0.1;
const LUT = 256;
const when = (...values: string[]) => ({ key: 'mode', values });
const fx = (v: number, d = 6) => (Number.isFinite(v) ? v.toFixed(d) : 'none: the run went unstable');
const ex = (v: number, d = 8) => (Number.isFinite(v) ? v.toExponential(d) : 'none: the run went unstable');

/** Solid cells of an obstacle of size D centred at (xc, yc) on an nx × ny lattice. */
export function obstacle(shape: Shape, nx: number, ny: number, D: number, xc: number, yc: number): Uint8Array {
  const s = new Uint8Array(nx * ny);
  const r = D / 2;
  for (let y = 0; y < ny; y++) {
    for (let x = 0; x < nx; x++) {
      const dx = x + 0.5 - xc;
      const dy = y + 0.5 - yc;
      const inside = shape === 'cylinder' ? dx * dx + dy * dy <= r * r
        : shape === 'square' ? Math.abs(dx) <= r && Math.abs(dy) <= r
          : Math.abs(dx) <= 1 && Math.abs(dy) <= r;
      if (inside) s[y * nx + x] = 1;
    }
  }
  return s;
}

/** The vertex of the least-squares fit a·y(H − y) + c to a channel's profile, cells at y = j + ½. */
export function vertex(u: Float64Array, H: number): number {
  let sb = 0;
  let sbb = 0;
  let su = 0;
  let sbu = 0;
  for (let j = 0; j < H; j++) {
    const y = j + 0.5;
    const b = y * (H - y);
    sb += b;
    sbb += b * b;
    su += u[j];
    sbu += b * u[j];
  }
  const a = (H * sbu - sb * su) / (H * sbb - sb * sb);
  const c = (su - a * sb) / H;
  return (a * H * H) / 4 + c;
}

export const latticeBoltzmann: PlateCode = {
  id: 'lattice-boltzmann',
  mode: '2d',
  aspect: 16 / 10,
  params: [
    {
      kind: 'select', key: 'mode', label: 'Flow', value: 'wake', rebuild: true,
      options: [
        { value: 'wake', label: 'A channel past an obstacle: the wake' },
        { value: 'poiseuille', label: 'A channel driven by a body force: Poiseuille' },
        { value: 'taylor-green', label: 'A periodic box of vortices: Taylor–Green' },
      ],
    },
    // τ > ½ keeps the viscosity (τ − ½)/3 positive; at 0.51 (ν = 1/300) BGK still runs the wake at
    // every size here, at Re up to 480. Past 2 the walls' slip, (48ν² − 1)/H² of the centreline
    // speed, passes 17% on the narrowest channel, and a run only diffuses faster.
    { kind: 'range', key: 'tau', label: 'Relaxation time τ (viscosity ν = (τ − ½)/3)', min: 0.51, max: 2, step: 0.005, value: 0.53, rebuild: true,
      hint: 'The populations relax towards equilibrium in τ steps; the viscosity is (τ − ½)/3 in lattice units. τ must stay above ½.' },
    // the speed is a Mach number in disguise: U/c_s = U√3. At 0.1 it is 0.17 and the lattice's
    // compressibility error, of order Ma², about 3%; faster flows leave the incompressible limit.
    { kind: 'range', key: 'speed', label: 'Flow speed U (cells per step)', min: 0.01, max: 0.1, step: 0.005, value: 0.1, rebuild: true, when: when('wake', 'poiseuille'),
      hint: 'The inflow speed of the wake, the centreline speed the force is set to drive in the channel. The Mach number is U√3; at 0.1 it is 0.17, and faster flows stop being incompressible.' },
    { kind: 'select', key: 'shape', label: 'Obstacle', value: 'cylinder', rebuild: true, when: when('wake'),
      options: [
        { value: 'cylinder', label: 'a circular cylinder' },
        { value: 'square', label: 'a square' },
        { value: 'plate', label: 'a flat plate across the flow' },
      ] },
    // 6 cells is the coarsest staircase that still sheds as a cylinder; at 16 the 320-cell channel
    // is drawn at about a cell to a pixel on a phone. A frame's work is capped at any size.
    { kind: 'range', key: 'diameter', label: 'Obstacle size D (cells; the channel is 20D × 8D)', min: 6, max: 16, step: 1, value: 10, rebuild: true, when: when('wake') },
    { kind: 'range', key: 'at', label: 'Obstacle’s distance from the inlet (D)', min: 3, max: 10, step: 0.5, value: 5, rebuild: true, when: when('wake'),
      hint: 'Three diameters leave the inlet room to turn the flow; at ten, ten diameters of wake are left before the outlet.' },
    { kind: 'range', key: 'offset', label: 'Obstacle off the centreline (D)', min: -2, max: 2, step: 0.05, value: 0.05, rebuild: true, when: when('wake'),
      hint: 'At ±2 the obstacle is 1.5 D from a wall. A small offset, like the default, breaks the symmetry the way a real cylinder never sits exactly centred.' },
    // 8 cells is the narrowest channel whose order of convergence the halved grid (4 cells) still
    // shows; at 64 the run lasts 2.5·64²/ν steps, sixty-four times the narrowest one's.
    { kind: 'range', key: 'width', label: 'Channel width H (cells; a second run at H/2)', min: 8, max: 64, step: 2, value: 32, rebuild: true, when: when('poiseuille') },
    // 16 cells is the smallest box whose vortex the lattice still turns smoothly; at 128 a run is
    // 2·128²/(8π²ν) steps. A frame's work is capped at any size.
    { kind: 'range', key: 'box', label: 'Box size N (cells; one vortex pair across)', min: 16, max: 128, step: 8, value: 32, rebuild: true, when: when('taylor-green') },
    { kind: 'range', key: 'amplitude', label: 'Vortex speed U₀ (cells per step)', min: 0.005, max: 0.1, step: 0.005, value: 0.01, rebuild: true, when: when('taylor-green'),
      hint: 'The linearised lattice decays at the same rate whatever the speed; the full lattice departs from it by a part of order U₀² of the rate (a quarter of a percent at 0.1), its error at second order in the Mach number.' },
    { kind: 'select', key: 'show', label: 'Colour the flow by', value: 'vorticity', cosmetic: true,
      options: [
        { value: 'vorticity', label: 'vorticity ∂v/∂x − ∂u/∂y' },
        { value: 'speed', label: 'speed |u|' },
      ] },
    paceParam(),
    paletteParam('spectral'),
  ],
  pace: { kind: 'replay', unit: 'samples' },
  create(p, ctx) {
    const params = ctx.params;
    let pacer = new Pacer('replay', 'samples', 1);
    let mode: Mode = 'wake';
    let flow = new Flow({ nx: 1, ny: 1, tau: 1, x: 'periodic', y: 'periodic' });
    let half: Flow | null = null;
    let raster: Raster | null = null;
    let rho = new Float64Array(0);
    let ux = new Float64Array(0);
    let uy = new Float64Array(0);
    let curl = new Float64Array(0);
    const lut = new Uint8Array(3 * LUT);
    let total = 1;
    let shown = 0;
    let perUnit = 1;
    let runSteps = 1;
    let nu = 0;
    let U = 0;
    let fixed: Stat[] = [];
    let input = '';
    let unstable = false;
    // the wake
    let D = 10;
    let shape: Shape = 'cylinder';
    let probe = 0;
    let prev = 0;
    let zeros: number[] = [];
    let trace = new Float64Array(SAMPLES + 1);
    let band: [number, number] | null = null;
    let re = 0;
    // the channel
    let H = 32;
    let F = 0;
    let F2 = 0;
    let dye = new Float64Array(0);
    // the box
    let k0 = 0;
    let E0 = 1;
    let logE = new Float64Array(SAMPLES + 1);
    let times = new Float64Array(SAMPLES + 1);

    function setup() {
      mode = str(params, 'mode') as Mode;
      nu = viscosity(num(params, 'tau'));
      shown = 0;
      unstable = false;
      half = null;
      zeros = [];
      if (mode === 'wake') setWake();
      else if (mode === 'poiseuille') setChannel();
      else setBox();
      const other = half as Flow | null;
      const cells = flow.n + (other ? other.n : 0);
      perUnit = Math.max(1, Math.min(Math.ceil(runSteps / SAMPLES), Math.floor(WORK_PER_FRAME / cells)));
      total = Math.ceil(runSteps / perUnit);
      trace = new Float64Array(total + 1);
      logE = new Float64Array(total + 1);
      times = new Float64Array(total + 1);
      if (mode === 'taylor-green') { logE[0] = 0; times[0] = 0; }
      pacer = new Pacer('replay', 'samples', Math.max(1, Math.floor(WORK_PER_FRAME / (perUnit * cells))));
      pacer.start(total);
      const n = flow.n;
      rho = new Float64Array(n);
      ux = new Float64Array(n);
      uy = new Float64Array(n);
      curl = new Float64Array(n);
      raster = new Raster(mode === 'poiseuille' ? 3 * H : flow.nx, flow.ny);
    }

    function setWake() {
      D = num(params, 'diameter');
      U = num(params, 'speed');
      shape = str(params, 'shape') as Shape;
      const nx = LENGTH_D * D;
      const ny = WIDTH_D * D;
      const xc = num(params, 'at') * D;
      const yc = ny / 2 + num(params, 'offset') * D;
      const solid = obstacle(shape, nx, ny, D, xc, yc);
      flow = new Flow({ nx, ny, tau: num(params, 'tau'), x: 'channel', y: 'slip', inflow: U, solid });
      const n = nx * ny;
      const r0 = new Float64Array(n).fill(1);
      const u0 = new Float64Array(n);
      const v0 = new Float64Array(n);
      // a uniform stream, and a small blob of cross-flow behind the obstacle that starts the shedding
      for (let y = 0; y < ny; y++) {
        for (let x = 0; x < nx; x++) {
          const i = y * nx + x;
          if (solid[i]) continue;
          u0[i] = U;
          v0[i] = 0.2 * U * Math.exp(-((x + 0.5 - xc - D) ** 2 + (y + 0.5 - yc) ** 2) / (D * D));
        }
      }
      flow.equilibrate(r0, u0, v0);
      const px = Math.min(nx - 2, Math.round(xc + 2 * D));
      const py = Math.max(0, Math.min(ny - 1, Math.floor(yc)));
      probe = py * nx + px;
      prev = 0;
      runSteps = Math.round((WAKE_RUN * D) / U);
      re = (U * D) / nu;
      band = shape === 'cylinder' ? strouhalBand(re, D / ny) : null;
      input = `a ${nx} × ${ny} channel, free-slip walls, inflow U = ${U} at the left, a ${shape === 'cylinder' ? 'cylinder' : shape === 'square' ? 'square' : 'plate'} of D = ${D} cells`;
      fixed = [
        { label: 'ν = (τ − ½)/3 (lattice units)', value: fx(nu, 8) },
        { label: 'Reynolds number U·D/ν of the controls', value: fx(re, 4) },
        { label: 'Mach number U·√3 of the inflow', value: fx(U * Math.sqrt(3), 4) },
        { label: 'blockage D/H', value: fx(D / ny, 4) },
        { label: 'Strouhal band of the published fits at this Re, the upper edge referred to the gap’s speed U·H/(H − D)',
          value: shape !== 'cylinder' ? 'none: the fits are for a circular cylinder'
            : band ? `${band[0].toFixed(5)} to ${band[1].toFixed(5)}` : `none: no published fit covers Re = ${re.toFixed(1)}` },
      ];
    }

    function setChannel() {
      H = num(params, 'width');
      U = num(params, 'speed');
      // the force that drives a centreline speed U across H: F = 8ρνU/H², and at H/2 the same U
      F = (8 * nu * U) / (H * H);
      const h2 = H / 2;
      F2 = (8 * nu * U) / (h2 * h2);
      const tau = num(params, 'tau');
      flow = new Flow({ nx: 1, ny: H, tau, x: 'periodic', y: 'noslip', force: F });
      half = new Flow({ nx: 1, ny: h2, tau, x: 'periodic', y: 'noslip', force: F2 });
      for (const f of [flow, half]) f.equilibrate(new Float64Array(f.n).fill(1), new Float64Array(f.n), new Float64Array(f.n));
      runSteps = Math.ceil((DIFFUSION_TIMES * H * H) / nu);
      dye = new Float64Array(H);
      input = `a periodic channel of width ${H} (and of ${h2}) between no-slip walls, at rest, driven by a uniform force`;
      const um = poiseuilleMax(F, H, nu);
      fixed = [
        { label: 'ν = (τ − ½)/3 (lattice units)', value: fx(nu, 8) },
        { label: 'force density F = 8ρνU/H² set from the controls', value: ex(F) },
        { label: 'u_max = F H²/(8ρν) of the closed form', value: fx(um, 12) },
        { label: 'u_max of the lattice’s closed form: the walls’ slip, (48ν² − 1)/H² of it, added', value: fx(um * (1 + (48 * nu * nu - 1) / (H * H)), 12) },
      ];
    }

    function setBox() {
      const N = num(params, 'box');
      U = num(params, 'amplitude');
      k0 = (2 * Math.PI) / N;
      flow = new Flow({ nx: N, ny: N, tau: num(params, 'tau'), x: 'periodic', y: 'periodic' });
      const n = N * N;
      const r0 = new Float64Array(n);
      const u0 = new Float64Array(n);
      const v0 = new Float64Array(n);
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const i = y * N + x;
          u0[i] = -U * Math.cos(k0 * x) * Math.sin(k0 * y);
          v0[i] = U * Math.sin(k0 * x) * Math.cos(k0 * y);
          // the vortex's own pressure, p = −ρU²(cos 2kx + cos 2ky)/4, as a density 1 + 3p
          r0[i] = 1 - 0.75 * U * U * (Math.cos(2 * k0 * x) + Math.cos(2 * k0 * y));
        }
      }
      flow.equilibrate(r0, u0, v0);
      const cont = 4 * nu * k0 * k0;
      runSteps = Math.max(10, Math.ceil(DECAYS / cont));
      input = `a periodic ${N} × ${N} box, one Taylor–Green vortex pair of speed U₀ = ${U}`;
      fixed = [
        { label: 'ν = (τ − ½)/3 (lattice units)', value: fx(nu, 8) },
        { label: 'energy decay rate of the continuum, 2ν|k|² = 4νk₀² (per step)', value: ex(cont) },
        { label: 'energy decay rate of the linearised lattice, −2 ln|λ| of its shear mode (per step)', value: ex(-2 * Math.log(shearDecay(nu, k0))) },
      ];
      E0 = energy();
    }

    function energy(): number {
      flow.moments(rho.length === flow.n ? rho : (rho = new Float64Array(flow.n)), ux.length === flow.n ? ux : (ux = new Float64Array(flow.n)),
        uy.length === flow.n ? uy : (uy = new Float64Array(flow.n)));
      let e = 0;
      for (let i = 0; i < flow.n; i++) e += 0.5 * rho[i] * (ux[i] * ux[i] + uy[i] * uy[i]);
      return e;
    }

    function advance() {
      if (unstable) return;
      const s = shown + 1;
      const steps = Math.min(perUnit, runSteps - flow.steps);
      for (let i = 0; i < steps; i++) {
        flow.step();
        if (half) half.step();
        if (mode === 'wake') {
          const v = flow.velocity(probe)[1];
          if (flow.steps > FROM * runSteps && (prev > 0) !== (v > 0)) zeros.push(flow.steps - 1 + prev / (prev - v));
          prev = v;
        }
      }
      if (mode === 'wake') {
        trace[s] = prev / U;
        if (!Number.isFinite(prev)) unstable = true;
      } else if (mode === 'taylor-green') {
        const e = energy();
        logE[s] = Math.log(e / E0);
        times[s] = flow.steps;
        if (!Number.isFinite(e)) unstable = true;
      } else {
        const [u] = flow.velocity(Math.floor(H / 2));
        if (!Number.isFinite(u)) unstable = true;
        for (let j = 0; j < H; j++) dye[j] += steps * flow.velocity(j)[0];
      }
    }

    function stats(): Stat[] {
      const done = shown >= total;
      const late = (v: string) => (unstable ? 'none: the run went unstable' : done ? v : 'after the run');
      const rows: Stat[] = [pacer.row(params), { label: 'Input', value: input },
        { label: 'steps', value: `${flow.steps} of ${runSteps}` }, ...fixed];
      if (mode === 'wake') {
        const nz = zeros.length;
        const f = nz > 2 ? (nz - 1) / (2 * (zeros[nz - 1] - zeros[0])) : NaN;
        const st = (f * D) / U;
        rows.push(
          { label: 'Strouhal number f·D/U, measured from the cross-flow 2D behind the obstacle', value: late(nz > 2 ? fx(st, 5) : 'none: the wake did not shed') },
          { label: 'half-periods measured, after the first 40% of the run', value: late(String(Math.max(0, nz - 1))) },
        );
        if (shape === 'cylinder') {
          rows.push({ label: 'Strouhal number, measured, as a position in the band (0 its lower edge, 1 its upper)',
            value: late(!band ? 'none: no band at this Re' : nz > 2 ? fx((st - band[0]) / (band[1] - band[0]), 4) : 'none: the wake did not shed') });
        }
        return rows;
      }
      if (mode === 'poiseuille' && half) {
        const prof = (fl: Flow) => {
          const u = new Float64Array(fl.ny);
          for (let j = 0; j < fl.ny; j++) u[j] = fl.velocity(j)[0];
          return u;
        };
        const m1 = vertex(prof(flow), H);
        const m2 = vertex(prof(half), H / 2);
        const e1 = Math.abs(m1 - poiseuilleMax(F, H, nu)) / poiseuilleMax(F, H, nu);
        const e2 = Math.abs(m2 - poiseuilleMax(F2, H / 2, nu)) / poiseuilleMax(F2, H / 2, nu);
        const p2 = Math.log2(e2 / e1);
        rows.push(
          { label: 'u_max, measured: the vertex of the least-squares parabola through the profile', value: late(fx(m1, 12)) },
          { label: 'relative error of u_max against F H²/(8ρν), at H and at H/2', value: late(`${ex(e1, 4)} at H, ${ex(e2, 4)} at H/2`) },
          { label: 'order of convergence log₂(e(H/2)/e(H)), measured', value: late(e1 < 1e-9 && e2 < 1e-9
            ? 'none: the error is at round-off (the walls’ slip vanishes at ν² = 1/48)' : fx(p2, 4)) },
        );
        return rows;
      }
      // Taylor–Green: the slope of ln E against steps, least squares over the run after its first tenth
      let sx = 0;
      let sy = 0;
      let sxx = 0;
      let sxy = 0;
      let m = 0;
      for (let i = 1; i <= shown; i++) {
        if (times[i] < SKIP * runSteps) continue;
        sx += times[i];
        sy += logE[i];
        sxx += times[i] * times[i];
        sxy += times[i] * logE[i];
        m++;
      }
      const slope = (m * sxy - sx * sy) / (m * sxx - sx * sx);
      rows.push(
        { label: 'energy decay rate, measured: the slope of ln E over the run after its first tenth (per step)', value: late(m > 2 ? ex(-slope) : 'none: too few samples') },
        { label: 'kinetic energy left, E/E₀', value: late(fx(Math.exp(logE[shown]), 6)) },
      );
      return rows;
    }

    /** The colour table of the palette: LUT entries, built once a frame. */
    function table() {
      const pal = ctx.palette();
      for (let i = 0; i < LUT; i++) {
        const c = ramp(pal, i / (LUT - 1));
        lut[3 * i] = c[0];
        lut[3 * i + 1] = c[1];
        lut[3 * i + 2] = c[2];
      }
    }

    /** The field into the raster: vorticity or speed per cell, solids in the foreground's grey. */
    function shade() {
      if (!raster) return;
      const nx = flow.nx;
      const ny = flow.ny;
      flow.moments(rho, ux, uy);
      const data = raster.data;
      const solid = flow.solid;
      const byCurl = str(params, 'show') === 'vorticity';
      const grey = mix(ctx.bg, ctx.fg, 0.55);
      const g0 = grey[0];
      const g1 = grey[1];
      const g2 = grey[2];
      let scale = 1e-30;
      if (byCurl) {
        for (let y = 0; y < ny; y++) {
          const yu = y === ny - 1 ? (flow.yEnds === 'periodic' ? 0 : y) : y + 1;
          const yd = y === 0 ? (flow.yEnds === 'periodic' ? ny - 1 : 0) : y - 1;
          for (let x = 0; x < nx; x++) {
            const xr = x === nx - 1 ? (flow.xEnds === 'periodic' ? 0 : x) : x + 1;
            const xl = x === 0 ? (flow.xEnds === 'periodic' ? nx - 1 : 0) : x - 1;
            const w = 0.5 * (uy[y * nx + xr] - uy[y * nx + xl]) - 0.5 * (ux[yu * nx + x] - ux[yd * nx + x]);
            curl[y * nx + x] = w;
            if (!solid[y * nx + x] && Math.abs(w) > scale) scale = Math.abs(w);
          }
        }
        // the wake's colours hold still: a fixed scale of U/D, so a vortex fades as it spreads
        if (mode === 'wake') scale = (1.2 * U) / D;
      } else {
        for (let i = 0; i < flow.n; i++) {
          const s = Math.sqrt(ux[i] * ux[i] + uy[i] * uy[i]);
          curl[i] = s;
          if (s > scale) scale = s;
        }
        if (mode !== 'taylor-green') scale = 1.5 * U;
      }
      const W = raster.w;
      // the channel is the same along its length: its one column drawn across the raster
      const reps = mode === 'poiseuille' ? W : 1;
      for (let y = 0; y < ny; y++) {
        const row = (ny - 1 - y) * W;
        for (let x = 0; x < nx; x++) {
          const i = y * nx + x;
          let r = g0;
          let gg = g1;
          let b = g2;
          if (!solid[i]) {
            const t = byCurl ? 0.5 + 0.5 * curl[i] / scale : curl[i] / scale;
            const k = Math.max(0, Math.min(LUT - 1, Math.round(t * (LUT - 1)))) * 3;
            r = lut[k];
            gg = lut[k + 1];
            b = lut[k + 2];
          }
          for (let c = 0; c < reps; c++) {
            const o = 4 * (row + x + c);
            data[o] = r;
            data[o + 1] = gg;
            data[o + 2] = b;
            data[o + 3] = 255;
          }
        }
      }
    }

    return {
      setup,
      pace: () => pacer.report(shown >= total, params),
      draw() {
        const take = ctx.thumbnail ? pacer.maxPerFrame : pacer.take(params);
        for (let i = 0; i < take && shown < total; i++) {
          advance();
          shown++;
        }
        const W = ctx.width;
        const Hc = ctx.height;
        const g = p.drawingContext as CanvasRenderingContext2D;
        const fg = ctx.fg;
        p.background(...ctx.bg);
        table();
        shade();
        const side = W * 0.34;
        const fieldW = W - side - W * 0.06;
        const fieldH = Hc * 0.78;
        const aspect = raster ? raster.w / raster.h : 1;
        const fw = Math.min(fieldW, fieldH * aspect);
        const fh = fw / aspect;
        const ox = W * 0.03;
        const oy = Hc * 0.13;
        if (raster) raster.blit(p, false, ox, oy, fw, fh);
        g.save();
        g.font = '11px monospace';
        g.fillStyle = rgba(fg, 0.75);
        const pal = ctx.palette();
        if (mode === 'wake') {
          g.fillText(`the wake behind a ${shape === 'cylinder' ? 'cylinder' : shape === 'square' ? 'square' : 'plate'}, Re = ${re.toFixed(0)}; coloured by ${str(params, 'show') === 'speed' ? 'speed' : 'vorticity'}`, W * 0.03, Hc * 0.07);
          // the probe that times the shedding
          const sx = fw / flow.nx;
          g.strokeStyle = rgba(fg, 0.9);
          g.strokeRect(ox + ((probe % flow.nx) + 0.5) * sx - 3, oy + fh - (Math.floor(probe / flow.nx) + 0.5) * sx - 3, 6, 6);
        } else if (mode === 'poiseuille') {
          g.fillText('a channel driven along its length: coloured by speed; the dye line was straight at the start', W * 0.03, Hc * 0.07);
          // a line of dye, carried by the flow and wrapped round the drawn length
          const sx = fw / (3 * H);
          g.strokeStyle = rgba(fg, 0.9);
          g.beginPath();
          for (let j = 0; j < H; j++) {
            const x = ox + ((((H / 2 + dye[j]) % (3 * H)) + 3 * H) % (3 * H)) * sx;
            const y = oy + fh - (j + 0.5) * sx;
            if (j === 0) g.moveTo(x, y); else g.lineTo(x, y);
          }
          g.stroke();
        } else {
          g.fillText('a Taylor–Green vortex pair on a periodic box, coloured by vorticity', W * 0.03, Hc * 0.07);
        }
        // the side panel: the probe's trace, the two profiles, or ln E against the two rates
        const x0 = W - side + W * 0.01;
        const w = side - W * 0.04;
        const y0 = Hc * 0.14;
        const hh = Hc * 0.72;
        g.strokeStyle = rgba(mix(ctx.bg, fg, 0.3), 1);
        g.strokeRect(x0, y0, w, hh);
        g.lineWidth = 1.5;
        if (mode === 'wake') {
          g.strokeStyle = rgba(ramp(pal, 0.85), 1);
          g.beginPath();
          for (let i = 0; i <= shown; i++) {
            const X = x0 + (i / total) * w;
            const Y = y0 + hh / 2 - Math.max(-1, Math.min(1, trace[i] * 2)) * hh * 0.45;
            if (i === 0) g.moveTo(X, Y); else g.lineTo(X, Y);
          }
          g.stroke();
          g.setLineDash([4, 4]);
          g.strokeStyle = rgba(fg, 0.5);
          g.beginPath();
          g.moveTo(x0 + FROM * w, y0);
          g.lineTo(x0 + FROM * w, y0 + hh);
          g.stroke();
          g.setLineDash([]);
          g.fillStyle = rgba(fg, 0.75);
          g.fillText('cross-flow at the probe, v/U; timed right of the dashes', x0, y0 - 6);
        } else if (mode === 'poiseuille' && half) {
          // u/U against y/H for both grids, and the parabola 4(y/H)(1 − y/H)
          const X = (v: number) => x0 + Math.max(0, Math.min(1.1, v)) / 1.1 * w;
          const Y = (s: number) => y0 + hh - s * hh;
          g.setLineDash([4, 4]);
          g.strokeStyle = rgba(fg, 0.5);
          g.beginPath();
          for (let i = 0; i <= 40; i++) {
            const s = i / 40;
            if (i === 0) g.moveTo(X(4 * s * (1 - s)), Y(s)); else g.lineTo(X(4 * s * (1 - s)), Y(s));
          }
          g.stroke();
          g.setLineDash([]);
          [flow, half].forEach((fl, c) => {
            g.fillStyle = rgba(ramp(pal, 0.2 + 0.6 * c), 1);
            for (let j = 0; j < fl.ny; j++) {
              const v = fl.velocity(j)[0] / U;
              g.fillRect(X(v) - 2, Y((j + 0.5) / fl.ny) - 2, 4, 4);
            }
          });
          g.fillStyle = rgba(fg, 0.75);
          g.fillText('u/U across the channel, H and H/2; dashed: the parabola', x0, y0 - 6);
        } else {
          // ln(E/E₀) against steps, with the continuum's line
          const cont = 4 * nu * k0 * k0;
          const X = (t: number) => x0 + (t / runSteps) * w;
          const Y = (l: number) => y0 - (l / (DECAYS * 1.1)) * hh;
          g.setLineDash([4, 4]);
          g.strokeStyle = rgba(fg, 0.5);
          g.beginPath();
          g.moveTo(X(0), Y(0));
          g.lineTo(X(runSteps), Y(-cont * runSteps));
          g.stroke();
          g.setLineDash([]);
          g.strokeStyle = rgba(ramp(pal, 0.85), 1);
          g.beginPath();
          for (let i = 0; i <= shown; i++) {
            if (i === 0) g.moveTo(X(times[i]), Y(logE[i])); else g.lineTo(X(times[i]), Y(logE[i]));
          }
          g.stroke();
          g.fillStyle = rgba(fg, 0.75);
          g.fillText('ln(E/E₀) against steps; dashed: −2ν|k|²t', x0, y0 - 6);
        }
        g.restore();
        ctx.stats(stats());
      },
    };
  },
};

export default latticeBoltzmann;
