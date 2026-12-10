// Monte Carlo path tracing of the rendering equation (Kajiya 1986). Each sample follows one path
// from the eye: at a diffuse surface it continues in a cosine-weighted random direction, at a
// mirror in the mirror direction, at glass reflected or refracted with the Fresnel probability.
// The light a path collects, weighted by the reflectances it passed, is one unbiased estimate of
// the pixel's radiance; the film averages them. Next event estimation adds, at each diffuse hit,
// a shadow ray to a random point of each area light; Russian roulette ends a dim path with a
// probability and divides the survivors by the chance they had, which keeps the mean exact.
//
// Two scenes have answers known in closed form, the checks of a renderer: a sphere of albedo ρ in
// a uniform environment of radiance 1 (the furnace) reflects exactly ρ, and the inside of a closed
// sphere of albedo ρ that emits 1 everywhere has radiance 1 + ρ + … + ρ^B after B bounces.
import { paletteParam, palette as lookup, ramp } from '../../../src/core/palette';
import { bool, num, str, type PlateCode } from '../../../src/core/plate';
import { Raster } from '../../../src/core/raster';
import { newHit } from '../../../src/plates/_shared/raytrace/bvh';
import { OrbitCamera, OrbitDrag, orbitParams, poseKey } from '../../../src/plates/_shared/raytrace/camera';
import { Film, heatTable, Sweep } from '../../../src/plates/_shared/raytrace/film';
import { Scene } from '../../../src/plates/_shared/raytrace/scene';

/** Ray tests a frame may spend (each ray costs one unit more) before it yields to the browser. */
export const BUDGET = 500_000;
/** The sampling of one ray (a direction, a light, a roulette), in ray-object tests. */
export const RAY_COST = 4;
/** Bounces after which Russian roulette may end a path. */
export const ROULETTE_FROM = 3;
/** The smallest chance roulette ends a path: even a bright path stops with this probability. */
const ROULETTE_MIN = 0.05;
const OFFSET = 1e-6;

/** A one-sided area light: a parallelogram emitting `ke` from the side u × v faces. */
interface AreaLight {
  c: [number, number, number];
  u: [number, number, number];
  v: [number, number, number];
  n: [number, number, number];
  area: number;
  ke: [number, number, number];
}

export interface PathScene {
  scene: Scene;
  lights: AreaLight[];
  /** Radiance arriving from where no surface is hit, the same from every direction. */
  env: number;
  target: [number, number, number];
  distance: number;
  fov: number;
}

function cross(a: number[], b: number[]): [number, number, number] {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

/** The scenes; `albedo` is the reflectance of the furnace and inside scenes. */
export function buildPathScene(name: string, albedo: number): PathScene {
  const s = new Scene();
  if (name === 'furnace') {
    const m = s.material({ kd: [albedo, albedo, albedo] });
    s.sphere(0, 0, 0, 1, m);
    return { scene: s, lights: [], env: 1, target: [0, 0, 0], distance: 3.4, fov: 45 };
  }
  if (name === 'inside') {
    const m = s.material({ kd: [albedo, albedo, albedo], ke: [1, 1, 1] });
    s.sphere(0, 0, 0, 2, m);
    return { scene: s, lights: [], env: 0, target: [0, 0, 0], distance: 1, fov: 60 };
  }
  // a box open towards the camera: white floor, ceiling and back, red left, green right
  const white = s.material({ kd: [0.73, 0.73, 0.73] });
  const red = s.material({ kd: [0.63, 0.065, 0.05] });
  const green = s.material({ kd: [0.14, 0.45, 0.091] });
  const mirror = s.material({ kd: [0, 0, 0], kr: 0.95 });
  const glass = s.material({ kd: [0, 0, 0], kt: 1, ior: 1.5 });
  // a lamp of 0.8 × 0.8 on the ceiling: larger and dimmer than a spot of the same power, so
  // paths that find it by chance (through the mirror or the glass) are less rare and less bright
  const ke: [number, number, number] = [6.8, 5.9, 4.4];
  const lamp = s.material({ kd: [0, 0, 0], ke });
  s.parallelogram([-1, 0, 1], [2, 0, 0], [0, 0, -2], white); // floor, facing up
  s.parallelogram([-1, 2, -1], [2, 0, 0], [0, 0, 2], white); // ceiling, facing down
  s.parallelogram([-1, 0, -1], [2, 0, 0], [0, 2, 0], white); // back, facing the camera
  s.parallelogram([-1, 0, 1], [0, 0, -2], [0, 2, 0], red); // left, facing right
  s.parallelogram([1, 0, -1], [0, 0, 2], [0, 2, 0], green); // right, facing left
  const c: [number, number, number] = [-0.4, 1.995, -0.4];
  const u: [number, number, number] = [0.8, 0, 0];
  const v: [number, number, number] = [0, 0, 0.8];
  s.parallelogram(c, u, v, lamp);
  const n = cross(u, v);
  const area = Math.hypot(...n);
  const light: AreaLight = { c, u, v, n: [n[0] / area, n[1] / area, n[2] / area], area, ke };
  s.sphere(-0.42, 0.42, -0.35, 0.42, mirror);
  s.sphere(0.45, 0.34, 0.38, 0.34, glass);
  return { scene: s, lights: [light], env: 0, target: [0, 1, 0], distance: 3.9, fov: 40 };
}

export const pathTracing: PlateCode = {
  id: 'path-tracing',
  mode: '2d',
  aspect: 16 / 10,
  thumbnailFrames: 30,
  params: [
    {
      kind: 'select', key: 'scene', label: 'Scene', value: 'box', rebuild: true,
      options: [
        { value: 'box', label: 'A lit box with a mirror and a glass ball' },
        { value: 'furnace', label: 'Furnace test: a sphere in uniform light' },
        { value: 'inside', label: 'Inside a glowing sphere (closed form)' },
      ],
    },
    { kind: 'range', key: 'spp', label: 'Samples per pixel', min: 1, max: 1024, step: 1, value: 256,
      hint: 'Paths averaged per pixel; the noise falls as one over the square root.' },
    { kind: 'range', key: 'bounces', label: 'Most bounces a path', min: 0, max: 16, step: 1, value: 6 },
    { kind: 'toggle', key: 'nee', label: 'Next event estimation (shadow rays to the light)', value: true },
    { kind: 'toggle', key: 'rr', label: 'Russian roulette', value: true,
      hint: `From bounce ${ROULETTE_FROM} a path survives with a chance set by its weight, and the survivors are weighted up.` },
    { kind: 'range', key: 'albedo', label: 'Albedo ρ', min: 0, max: 1, step: 0.05, value: 0.8, rebuild: true,
      when: { key: 'scene', values: ['furnace', 'inside'] } },
    {
      kind: 'select', key: 'view', label: 'Show', value: 'image', cosmetic: true,
      options: [
        { value: 'image', label: 'The rendered picture' },
        { value: 'bounces', label: 'Path length (heat map)' },
      ],
    },
    { kind: 'range', key: 'exposure', label: 'Exposure (stops)', min: -3, max: 3, step: 0.1, value: 0, cosmetic: true },
    { kind: 'range', key: 'res', label: 'Pixel size', min: 1, max: 4, step: 1, value: 2, rebuild: true },
    ...orbitParams(0, 0),
    paletteParam('ember'),
  ],
  pace: { kind: 'still', why: 'renders one picture progressively, a pass of samples at a time, until it has the samples asked for' },
  create(p, ctx) {
    const params = ctx.params;
    const rnd = ctx.rnd;
    const camera = new OrbitCamera();
    const drag = new OrbitDrag();
    const sweep = new Sweep();
    const hit = newHit();
    const probe = newHit();
    const dir = new Float64Array(3);
    const albedo = new Float64Array(3);
    let ps: PathScene;
    let scene: Scene;
    let film: Film;
    let raster: Raster;
    let res = 2;
    let key = '';
    let paintKey = '';
    let heat: Uint8ClampedArray = new Uint8ClampedArray(0);
    let dirty = true;
    let maxBounces = 6;
    let nee = true;
    let rr = true;
    // counts since the last restart
    let paths = 0;
    let rays = 0;
    let shadowRays = 0;
    let bounceSum = 0;
    let escaped = 0;
    let rouletted = 0;
    let capped = 0;
    let absorbed = 0;
    // the image's statistics, measured at the end of each pass
    let meanRadiance = NaN;
    let meanSe = NaN;
    let relNoise = NaN;

    const restart = () => {
      film.reset();
      sweep.reset();
      scene.resetCounts();
      raster.fill(ctx.bg);
      paths = rays = shadowRays = bounceSum = escaped = rouletted = capped = absorbed = 0;
      meanRadiance = meanSe = relNoise = NaN;
      camera.set(ps.target, ps.distance, params, ps.fov, film.w / film.h);
      dirty = true;
    };

    /** Mean pixel luminance, its standard error, and the RMS relative standard error of the pixels. */
    const measure = () => {
      let sum = 0;
      let varSum = 0;
      let rel2 = 0;
      let relN = 0;
      const n = film.n;
      for (let i = 0; i < n; i++) {
        const c = film.count[i];
        if (!c) continue;
        const m = (0.2126 * film.rgb[3 * i] + 0.7152 * film.rgb[3 * i + 1] + 0.0722 * film.rgb[3 * i + 2]) / c;
        sum += m;
        if (c > 1) {
          // the sample variance of the pixel's luminance, then the variance of its mean
          const v = Math.max(0, (film.lum2[i] - c * m * m) / (c - 1)) / c;
          varSum += v;
          if (m > 1e-9) { rel2 += v / (m * m); relN++; }
        }
      }
      meanRadiance = sum / n;
      meanSe = Math.sqrt(varSum) / n;
      relNoise = relN ? Math.sqrt(rel2 / relN) : NaN;
    };

    /** One path through pixel (x, y): its radiance, and its bounces into the film's aux. */
    const pixel = (x: number, y: number) => {
      camera.dir(x + rnd(), y + rnd(), film.w, film.h, dir);
      let ox = camera.ex, oy = camera.ey, oz = camera.ez;
      let dx = dir[0], dy = dir[1], dz = dir[2];
      let br = 1, bg = 1, bb = 1;
      let lr = 0, lg = 0, lb = 0;
      let specular = true;
      let bounce = 0;
      paths++;
      for (;;) {
        rays++;
        hit.t = Infinity;
        if (!scene.intersect(ox, oy, oz, dx, dy, dz, Infinity, hit)) {
          lr += br * ps.env; lg += bg * ps.env; lb += bb * ps.env;
          escaped++;
          break;
        }
        const m = scene.mats[hit.mat];
        // emitted light: a lamp shines from its front only; with next event estimation a lamp
        // reached after a diffuse bounce was already counted by the shadow ray
        if (m.ke && !(hit.kind === 2 && hit.back) && (specular || !nee || hit.kind !== 2)) {
          lr += br * m.ke[0]; lg += bg * m.ke[1]; lb += bb * m.ke[2];
        }
        if (bounce >= maxBounces) {
          capped++;
          break;
        }
        const px = ox + hit.t * dx, py = oy + hit.t * dy, pz = oz + hit.t * dz;
        const nx = hit.nx, ny = hit.ny, nz = hit.nz;
        const kr = m.kr ?? 0;
        const kt = m.kt ?? 0;
        if (kt > 0) {
          // glass: reflect with the Fresnel probability (Schlick), else refract; the weight stays
          const ior = m.ior ?? 1.5;
          const cosi = -(dx * nx + dy * ny + dz * nz);
          const eta = hit.back ? ior : 1 / ior;
          const k = 1 - eta * eta * (1 - cosi * cosi);
          let reflect = k < 0;
          if (!reflect) {
            const cost = Math.sqrt(k);
            const c = eta > 1 ? cost : cosi;
            const r0 = ((ior - 1) / (ior + 1)) ** 2;
            reflect = rnd() < r0 + (1 - r0) * (1 - c) ** 5;
            if (!reflect) {
              ox = px - OFFSET * nx; oy = py - OFFSET * ny; oz = pz - OFFSET * nz;
              dx = eta * dx + (eta * cosi - cost) * nx;
              dy = eta * dy + (eta * cosi - cost) * ny;
              dz = eta * dz + (eta * cosi - cost) * nz;
            }
          }
          if (reflect) {
            ox = px + OFFSET * nx; oy = py + OFFSET * ny; oz = pz + OFFSET * nz;
            dx += 2 * cosi * nx; dy += 2 * cosi * ny; dz += 2 * cosi * nz;
          }
          br *= kt; bg *= kt; bb *= kt;
          specular = true;
        } else if (kr > 0) {
          const cosi = -(dx * nx + dy * ny + dz * nz);
          ox = px + OFFSET * nx; oy = py + OFFSET * ny; oz = pz + OFFSET * nz;
          dx += 2 * cosi * nx; dy += 2 * cosi * ny; dz += 2 * cosi * nz;
          br *= kr; bg *= kr; bb *= kr;
          specular = true;
        } else {
          scene.albedo(hit.mat, px, py, pz, albedo);
          if (albedo[0] + albedo[1] + albedo[2] <= 0) {
            absorbed++;
            break;
          }
          ox = px + OFFSET * nx; oy = py + OFFSET * ny; oz = pz + OFFSET * nz;
          if (nee) {
            // a shadow ray to a uniform point of each light: Le · f · cos θ · cos θ_l / d² · area
            for (const L of ps.lights) {
              const a = rnd(), b = rnd();
              let lx = L.c[0] + a * L.u[0] + b * L.v[0] - ox;
              let ly = L.c[1] + a * L.u[1] + b * L.v[1] - oy;
              let lz = L.c[2] + a * L.u[2] + b * L.v[2] - oz;
              const d2 = lx * lx + ly * ly + lz * lz;
              const d = Math.sqrt(d2);
              lx /= d; ly /= d; lz /= d;
              const cs = nx * lx + ny * ly + nz * lz;
              const cl = -(L.n[0] * lx + L.n[1] * ly + L.n[2] * lz);
              if (cs <= 0 || cl <= 0) continue;
              shadowRays++;
              rays++;
              if (scene.intersect(ox, oy, oz, lx, ly, lz, d * (1 - 1e-6), probe, true)) continue;
              const g = (cs * cl * L.area) / (d2 * Math.PI);
              lr += br * albedo[0] * L.ke[0] * g;
              lg += bg * albedo[1] * L.ke[1] * g;
              lb += bb * albedo[2] * L.ke[2] * g;
            }
          }
          // cosine-weighted direction about the normal: f·cos/pdf = albedo
          const r1 = rnd(), r2 = rnd();
          const phi = 2 * Math.PI * r1;
          const sr = Math.sqrt(r2);
          const lxl = sr * Math.cos(phi), lyl = sr * Math.sin(phi), lzl = Math.sqrt(Math.max(0, 1 - r2));
          // an orthonormal basis (t, s, n) from the normal (Duff et al. 2017)
          const sign = nz >= 0 ? 1 : -1;
          const aa = -1 / (sign + nz);
          const bbb = nx * ny * aa;
          const tx = 1 + sign * nx * nx * aa, ty = sign * bbb, tz = -sign * nx;
          const sx = bbb, sy = sign + ny * ny * aa, sz = -ny;
          dx = lxl * tx + lyl * sx + lzl * nx;
          dy = lxl * ty + lyl * sy + lzl * ny;
          dz = lxl * tz + lyl * sz + lzl * nz;
          br *= albedo[0]; bg *= albedo[1]; bb *= albedo[2];
          specular = false;
        }
        bounce++;
        if (rr && bounce >= ROULETTE_FROM) {
          const q = Math.max(ROULETTE_MIN, 1 - Math.max(br, bg, bb));
          if (rnd() < q) {
            rouletted++;
            break;
          }
          br /= 1 - q; bg /= 1 - q; bb /= 1 - q;
        }
      }
      bounceSum += bounce;
      film.add(y * film.w + x, lr, lg, lb, bounce + 1);
    };

    return {
      setup() {
        res = num(params, 'res');
        if (ctx.thumbnail) res = Math.max(res, 2);
        film = new Film(ctx.width / res, ctx.height / res);
        raster = new Raster(film.w, film.h);
        ps = buildPathScene(str(params, 'scene'), num(params, 'albedo'));
        scene = ps.scene;
        key = '';
        paintKey = '';
        restart();
      },
      pressed(x, y) { drag.pressed(x, y, params); },
      dragged(x, y) { drag.dragged(x, y, params, ctx.width); },
      draw() {
        const k = `${poseKey(params)}|${num(params, 'bounces')}|${bool(params, 'nee')}|${bool(params, 'rr')}`;
        if (k !== key) {
          key = k;
          maxBounces = num(params, 'bounces');
          nee = bool(params, 'nee');
          rr = bool(params, 'rr');
          restart();
        }
        const view = str(params, 'view');
        const exposure = num(params, 'exposure');
        const top = maxBounces + 1;
        const pk = `${view}|${ctx.palette().id}|${exposure}`;
        if (pk !== paintKey) {
          paintKey = pk;
          heat = heatTable((t) => ramp(lookup(ctx.palette().id), t));
          film.paintAll(raster, exposure, view === 'bounces' ? heat : null, top);
          dirty = true;
        }
        const heatNow = view === 'bounces' ? heat : null;
        const spp = num(params, 'spp');
        const budget = ctx.thumbnail ? 2 * BUDGET : BUDGET;
        // a ray costs its tests and its sampling (a direction, a light, a roulette), as RAY_COST tests
        if (sweep.run(film, spp, budget, () => scene.work + RAY_COST * rays, pixel,
          (y, span) => film.paint(raster, y, span, exposure, heatNow, top), measure)) dirty = true;
        if (dirty) {
          raster.blit(p, res === 1);
          dirty = false;
        }
        const pct = (a: number) => (paths ? `${((100 * a) / paths).toFixed(1)} %` : '—');
        ctx.stats([
          { label: 'samples per pixel', value: `${Math.min(film.pass, spp)} of ${spp}${film.pass < spp ? ` (row ${film.rowsThisPass} of ${film.h})` : ''}` },
          { label: 'paths', value: paths.toLocaleString('en') },
          { label: 'rays (with shadow rays)', value: `${rays.toLocaleString('en')} (${shadowRays.toLocaleString('en')})` },
          { label: 'mean bounces a path', value: paths ? (bounceSum / paths).toFixed(3) : '—' },
          { label: 'paths that escaped', value: pct(escaped) },
          { label: 'paths ended by roulette', value: pct(rouletted) },
          { label: 'paths cut at the bounce limit', value: pct(capped) },
          { label: 'paths absorbed (black surface)', value: pct(absorbed) },
          {
            label: 'mean radiance (luminance)',
            value: Number.isFinite(meanRadiance) ? `${meanRadiance.toFixed(5)} ± ${Number.isFinite(meanSe) ? meanSe.toPrecision(2) : '—'} (standard error)` : '—',
          },
          { label: 'pixel noise (relative standard error)', value: Number.isFinite(relNoise) ? `${(100 * relNoise).toFixed(2)} %` : '—' },
        ]);
      },
    };
  },
};

export default pathTracing;
