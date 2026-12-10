// Sphere tracing (Hart 1996): a surface given only by a signed distance bound f, |f(p)| at most
// the distance from p to the surface, is found by stepping along the ray by f itself, which can
// never step through it. A ray hits when f falls below ε and misses when it passes tmax; the step
// limit cuts a ray that creeps along a surface without reaching it. The normal is the gradient of
// f by four evaluations on a tetrahedron, soft shadows march towards the sun keeping the nearest
// miss (k·f/t), and ambient occlusion compares f with the distance along the normal. Every
// evaluation of f is counted, weighted by its inner iterations for the fractals.
import { paletteParam, palette as lookup, ramp } from '../../../src/core/palette';
import { bool, num, str, type PlateCode } from '../../../src/core/plate';
import { Raster } from '../../../src/core/raster';
import { OrbitCamera, OrbitDrag, orbitParams, poseKey } from '../../../src/plates/_shared/raytrace/camera';
import { Film, heatTable, subpixel, Sweep } from '../../../src/plates/_shared/raytrace/film';
import { linear } from '../../../src/plates/_shared/raytrace/scene';

/** Work units (distance evaluations, weighted by their inner loop) a frame may spend. */
export const BUDGET = 350_000;
const TMAX = 20;
const SUN = (() => { const l = Math.hypot(0.5, 0.75, 0.42); return [0.5 / l, 0.75 / l, 0.42 / l]; })();
const SHADOW_STEPS = 48;
const AO_SAMPLES = 5;
/** Steps of a soft shadow, the sharpness of its penumbra. */
const PENUMBRA = 10;

interface Setup {
  target: [number, number, number];
  distance: number;
  fov: number;
  floor: number;
  colour: [number, number, number];
}

export const SETUPS: Record<string, Setup> = {
  sphere: { target: [0, 0, 0], distance: 4, fov: 40, floor: -Infinity, colour: linear(220, 120, 80) },
  blobs: { target: [0, 0.6, 0], distance: 4.4, fov: 40, floor: 0, colour: linear(90, 160, 220) },
  menger: { target: [0, 0, 0], distance: 3.6, fov: 45, floor: -1, colour: linear(230, 200, 150) },
  mandelbulb: { target: [0, 0, 0], distance: 3.7, fov: 40, floor: -Infinity, colour: linear(236, 190, 140) },
};

/**
 * Pixels of a w × h film inside the silhouette of a sphere of radius r seen square-on from
 * distance d with a vertical field of view of `fovDeg`: the circle's radius in pixels.
 */
export function silhouetteRadius(r: number, d: number, fovDeg: number, h: number): number {
  return (Math.tan(Math.asin(r / d)) / Math.tan((fovDeg * Math.PI) / 360)) * (h / 2);
}

export const sphereTracing: PlateCode = {
  id: 'sphere-tracing',
  mode: '2d',
  aspect: 16 / 10,
  thumbnailFrames: 30,
  params: [
    {
      kind: 'select', key: 'scene', label: 'Distance field', value: 'blobs', rebuild: true,
      options: [
        { value: 'blobs', label: 'Blobs: spheres merged by a smooth minimum' },
        { value: 'menger', label: 'Menger sponge' },
        { value: 'mandelbulb', label: 'Mandelbulb (power n)' },
        { value: 'sphere', label: 'One sphere, square to the camera' },
      ],
    },
    { kind: 'range', key: 'steps', label: 'Step limit', min: 8, max: 400, step: 1, value: 160,
      hint: 'A ray that has neither hit nor left the scene after this many steps is cut.' },
    { kind: 'range', key: 'eps', label: 'Hit threshold ε', min: 0.00001, max: 0.05, step: 0.00001, value: 0.0005, log: true,
      hint: 'A ray has hit once the distance bound falls below ε.' },
    { kind: 'range', key: 'smooth', label: 'Smooth-minimum radius k', min: 0, max: 1.2, step: 0.01, value: 0.45,
      when: { key: 'scene', values: ['blobs'] } },
    { kind: 'range', key: 'power', label: 'Power n', min: 2, max: 12, step: 0.1, value: 8,
      when: { key: 'scene', values: ['mandelbulb'] } },
    { kind: 'range', key: 'iterations', label: 'Iterations', min: 1, max: 12, step: 1, value: 4,
      hint: 'Menger: levels of holes (up to 6). Mandelbulb: iterations of the map.',
      when: { key: 'scene', values: ['menger', 'mandelbulb'] } },
    { kind: 'toggle', key: 'shadows', label: 'Soft shadows', value: true },
    { kind: 'toggle', key: 'ao', label: 'Ambient occlusion', value: true },
    { kind: 'range', key: 'spp', label: 'Samples per pixel', min: 1, max: 16, step: 1, value: 2 },
    {
      kind: 'select', key: 'view', label: 'Show', value: 'shade', cosmetic: true,
      options: [
        { value: 'shade', label: 'The shaded picture' },
        { value: 'steps', label: 'Steps per primary ray (heat map)' },
      ],
    },
    { kind: 'range', key: 'exposure', label: 'Exposure (stops)', min: -3, max: 3, step: 0.1, value: 0, cosmetic: true },
    { kind: 'range', key: 'res', label: 'Pixel size', min: 1, max: 4, step: 1, value: 2, rebuild: true },
    ...orbitParams(28, 18),
    paletteParam('ember'),
  ],
  pace: { kind: 'still', why: 'renders one picture progressively, a pass of samples at a time, until it has the samples asked for' },
  create(p, ctx) {
    const params = ctx.params;
    const camera = new OrbitCamera();
    const drag = new OrbitDrag();
    const sweep = new Sweep();
    const dir = new Float64Array(3);
    let film: Film;
    let raster: Raster;
    let res = 2;
    let key = '';
    let paintKey = '';
    let heat: Uint8ClampedArray = new Uint8ClampedArray(0);
    let dirty = true;
    let jPass = -1;
    let jx = 0.5;
    let jy = 0.5;
    let setup: Setup = SETUPS.blobs;
    let kind = 0; // 0 sphere, 1 blobs, 2 menger, 3 mandelbulb
    let k = 0.45;
    let power = 8;
    let iters = 4;
    let eps = 5e-4;
    let maxSteps = 160;
    let shadows = true;
    let ao = true;
    const blobs = new Float64Array(5 * 4);
    // counted work
    let evals = 0;
    let work = 0;
    let primary = 0;
    let hits = 0;
    let escaped = 0;
    let exhausted = 0;
    let stepSum = 0;
    let mostSteps = 0;
    let shadowRays = 0;
    // the orbit trap of the last fractal evaluation, for colour
    let trap = 0;

    /** The distance bound of the scene at (x, y, z), counting its work. */
    const sdf = (x: number, y: number, z: number): number => {
      evals++;
      let d: number;
      if (kind === 0) {
        work++;
        d = Math.sqrt(x * x + y * y + z * z) - 1;
      } else if (kind === 1) {
        work += 5;
        d = Infinity;
        for (let i = 0; i < 5; i++) {
          const o = 4 * i;
          const s = Math.sqrt((x - blobs[o]) ** 2 + (y - blobs[o + 1]) ** 2 + (z - blobs[o + 2]) ** 2) - blobs[o + 3];
          if (k <= 0) d = Math.min(d, s);
          else {
            // polynomial smooth minimum: min(a, b) − h²k/4, h = max(k − |a − b|, 0)/k
            const h = Math.max(k - Math.abs(d - s), 0) / k;
            d = Math.min(d, s) - (h * h * k) / 4;
          }
        }
      } else if (kind === 2) {
        // a box with three crossed square holes cut at every level, scaled by 3 (Quilez)
        const qx = Math.abs(x) - 1, qy = Math.abs(y) - 1, qz = Math.abs(z) - 1;
        d = Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0);
        let s = 1;
        trap = 1;
        for (let m = 0; m < iters; m++) {
          work++;
          const ax = (((x * s) % 2) + 2) % 2 - 1;
          const ay = (((y * s) % 2) + 2) % 2 - 1;
          const az = (((z * s) % 2) + 2) % 2 - 1;
          s *= 3;
          const rx = Math.abs(1 - 3 * Math.abs(ax)), ry = Math.abs(1 - 3 * Math.abs(ay)), rz = Math.abs(1 - 3 * Math.abs(az));
          const c = (Math.min(Math.max(rx, ry), Math.max(ry, rz), Math.max(rz, rx)) - 1) / s;
          if (c > d) { d = c; trap = m / Math.max(1, iters); }
        }
        work++;
      } else {
        // the Mandelbulb's distance estimate 0.5 · r · ln r / |dz|, in spherical coordinates
        let zx = x, zy = y, zz = z;
        let dr = 1;
        let r = Math.sqrt(x * x + y * y + z * z);
        trap = r;
        for (let i = 0; i < iters && r <= 2; i++) {
          work += 3;
          const th = Math.acos(Math.max(-1, Math.min(1, zz / (r || 1)))) * power;
          const ph = Math.atan2(zy, zx) * power;
          const rp = r ** (power - 1);
          dr = rp * power * dr + 1;
          const zr = rp * r;
          zx = zr * Math.sin(th) * Math.cos(ph) + x;
          zy = zr * Math.sin(th) * Math.sin(ph) + y;
          zz = zr * Math.cos(th) + z;
          r = Math.sqrt(zx * zx + zy * zy + zz * zz);
          if (r < trap) trap = r;
        }
        d = r > 1e-9 ? (0.5 * Math.log(r) * r) / dr : 0;
      }
      // the floor
      if (y - setup.floor < d) d = y - setup.floor;
      return d;
    };

    const restart = () => {
      film.reset();
      sweep.reset();
      raster.fill(ctx.bg);
      evals = work = primary = hits = escaped = exhausted = stepSum = mostSteps = shadowRays = 0;
      jPass = -1;
      camera.set(setup.target, setup.distance, params, setup.fov, film.w / film.h);
      dirty = true;
    };

    const pixel = (x: number, y: number) => {
      if (jPass !== film.pass) {
        jPass = film.pass;
        [jx, jy] = subpixel(jPass);
      }
      camera.dir(x + jx, y + jy, film.w, film.h, dir);
      const ox = camera.ex, oy = camera.ey, oz = camera.ez;
      const dx = dir[0], dy = dir[1], dz = dir[2];
      primary++;
      let t = 0;
      let steps = 0;
      let state = 2; // 0 hit, 1 escaped, 2 exhausted
      while (steps < maxSteps) {
        const d = sdf(ox + t * dx, oy + t * dy, oz + t * dz);
        steps++;
        if (d < eps) { state = 0; break; }
        t += d;
        if (t > TMAX) { state = 1; break; }
      }
      stepSum += steps;
      if (steps > mostSteps) mostSteps = steps;
      let r = 0, g = 0, b = 0;
      if (state !== 0) {
        if (state === 1) escaped++; else exhausted++;
        const s = Math.max(0, dy);
        r = 0.6 - 0.4 * s; g = 0.66 - 0.36 * s; b = 0.78 - 0.18 * s;
      } else {
        hits++;
        const px = ox + t * dx, py = oy + t * dy, pz = oz + t * dz;
        const tr = trap;
        // the gradient on a tetrahedron of offsets ±h
        const h = Math.max(eps, 1e-4);
        const a = sdf(px + h, py - h, pz - h), bb = sdf(px - h, py - h, pz + h);
        const c = sdf(px - h, py + h, pz - h), e = sdf(px + h, py + h, pz + h);
        let nx = a - bb - c + e, ny = -a - bb + c + e, nz = -a + bb - c + e;
        const nl = Math.hypot(nx, ny, nz) || 1;
        nx /= nl; ny /= nl; nz /= nl;
        const onFloor = py - setup.floor < 2 * eps + 1e-6;
        let cr: number, cg: number, cb: number;
        if (onFloor) {
          const chk = (Math.floor(px) + Math.floor(pz)) & 1;
          cr = chk ? 0.55 : 0.75; cg = chk ? 0.55 : 0.75; cb = chk ? 0.52 : 0.72;
        } else {
          const base = setup.colour;
          // the fractals are tinted by their orbit trap: deeper (smaller) traps turn bluer
          const tint = kind === 3 ? 1 - Math.min(1, tr) : kind === 2 ? tr : 0;
          cr = base[0] * (1 - 0.55 * tint);
          cg = base[1] * (1 - 0.25 * tint);
          cb = base[2] * (1 - 0.1 * tint) + 0.25 * tint;
        }
        const ndl = nx * SUN[0] + ny * SUN[1] + nz * SUN[2];
        let sun = ndl > 0 ? ndl : 0;
        if (shadows && sun > 0) {
          // soft shadow: the nearest miss of a march towards the sun, k·f/t
          shadowRays++;
          let st = 0.02;
          let lit = 1;
          for (let i = 0; i < SHADOW_STEPS && st < TMAX; i++) {
            const d = sdf(px + nx * 1e-3 + SUN[0] * st, py + ny * 1e-3 + SUN[1] * st, pz + nz * 1e-3 + SUN[2] * st);
            if (d < eps) { lit = 0; break; }
            lit = Math.min(lit, (PENUMBRA * d) / st);
            st += Math.max(d, 0.01);
          }
          sun *= Math.max(0, lit);
        }
        let occ = 1;
        if (ao) {
          let o = 0;
          let wgt = 1;
          for (let i = 1; i <= AO_SAMPLES; i++) {
            const step = 0.04 * i;
            o += wgt * (step - sdf(px + nx * step, py + ny * step, pz + nz * step));
            wgt *= 0.5;
          }
          occ = Math.max(0, Math.min(1, 1 - 3.5 * o));
        }
        const amb = (0.18 + 0.12 * Math.max(0, ny)) * occ;
        const lv = amb + 1.4 * sun;
        // a Phong highlight towards the eye
        const rl = 2 * ndl;
        const rv = -((rl * nx - SUN[0]) * dx + (rl * ny - SUN[1]) * dy + (rl * nz - SUN[2]) * dz);
        const spec = sun > 0 && rv > 0 ? 0.25 * rv ** 40 : 0;
        r = cr * lv + spec; g = cg * lv + spec; b = cb * lv + spec;
      }
      film.add(y * film.w + x, r, g, b, steps);
    };

    return {
      setup() {
        res = num(params, 'res');
        if (ctx.thumbnail) res = Math.max(res, 2);
        film = new Film(ctx.width / res, ctx.height / res);
        raster = new Raster(film.w, film.h);
        const name = str(params, 'scene');
        setup = SETUPS[name] ?? SETUPS.blobs;
        kind = name === 'sphere' ? 0 : name === 'menger' ? 2 : name === 'mandelbulb' ? 3 : 1;
        // five blobs placed by the seed, resting near the floor
        for (let i = 0; i < 5; i++) {
          const rad = 0.35 + 0.3 * ctx.rnd();
          const ang = (2 * Math.PI * i) / 5 + 0.6 * ctx.rnd();
          const dist = 0.3 + 0.9 * ctx.rnd();
          blobs[4 * i] = dist * Math.cos(ang);
          blobs[4 * i + 1] = rad + 0.9 * ctx.rnd();
          blobs[4 * i + 2] = dist * Math.sin(ang);
          blobs[4 * i + 3] = rad;
        }
        key = '';
        paintKey = '';
        film.reset();
        raster.fill(ctx.bg);
      },
      pressed(x, y) { drag.pressed(x, y, params); },
      dragged(x, y) { drag.dragged(x, y, params, ctx.width); },
      draw() {
        const kk = `${poseKey(params)}|${num(params, 'steps')}|${num(params, 'eps')}|${num(params, 'smooth')}|`
          + `${num(params, 'power')}|${num(params, 'iterations')}|${bool(params, 'shadows')}|${bool(params, 'ao')}`;
        if (kk !== key) {
          key = kk;
          maxSteps = num(params, 'steps');
          eps = num(params, 'eps');
          k = num(params, 'smooth');
          power = num(params, 'power');
          iters = kind === 2 ? Math.min(6, num(params, 'iterations')) : num(params, 'iterations');
          shadows = bool(params, 'shadows');
          ao = bool(params, 'ao');
          restart();
        }
        const view = str(params, 'view');
        const exposure = num(params, 'exposure');
        const pk = `${view}|${ctx.palette().id}|${exposure}`;
        if (pk !== paintKey) {
          paintKey = pk;
          heat = heatTable((t) => ramp(lookup(ctx.palette().id), t));
          film.paintAll(raster, exposure, view === 'steps' ? heat : null, maxSteps);
          dirty = true;
        }
        const heatNow = view === 'steps' ? heat : null;
        const spp = num(params, 'spp');
        const budget = ctx.thumbnail ? 2 * BUDGET : BUDGET;
        if (sweep.run(film, spp, budget, () => work, pixel,
          (y, span) => film.paint(raster, y, span, exposure, heatNow, maxSteps),
          () => { if (film.pass === 1) film.paintAll(raster, exposure, heatNow, maxSteps); })) dirty = true;
        if (dirty) {
          raster.blit(p, res === 1);
          dirty = false;
        }
        const pct = (a: number) => (primary ? `${((100 * a) / primary).toFixed(2)} %` : '—');
        ctx.stats([
          { label: 'samples per pixel', value: `${Math.min(film.pass, spp)} of ${spp}${film.pass < spp ? ` (row ${film.rowsThisPass} of ${film.h})` : ''}` },
          { label: 'primary rays', value: primary.toLocaleString('en') },
          { label: 'primary rays that hit', value: pct(hits) },
          { label: 'primary rays that escaped', value: pct(escaped) },
          { label: 'primary rays cut at the step limit', value: pct(exhausted) },
          { label: 'mean steps a primary ray', value: primary ? (stepSum / primary).toFixed(2) : '—' },
          { label: 'most steps a primary ray', value: `${mostSteps} of ${maxSteps}` },
          { label: 'shadow marches', value: shadowRays.toLocaleString('en') },
          { label: 'distance evaluations', value: evals.toLocaleString('en') },
          { label: 'evaluations a pixel sample', value: primary ? (evals / primary).toFixed(1) : '—' },
        ]);
      },
    };
  },
};

export default sphereTracing;
