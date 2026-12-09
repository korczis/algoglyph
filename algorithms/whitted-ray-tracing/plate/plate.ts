// Whitted's recursive ray tracing. A primary ray finds the nearest surface; there a shadow ray
// goes to each point light, a mirror spawns a reflected ray, and glass a reflected and a
// refracted one, split by Schlick's approximation of the Fresnel equations, or a reflected one
// alone past the critical angle (total internal reflection). Each spawned ray is traced the same
// way, one level deeper, until the depth limit cuts the tree. Every ray of each kind is counted;
// the heat map shows the rays each pixel's tree spent.
import { paletteParam, palette as lookup, ramp } from '../../../src/core/palette';
import { num, str, type PlateCode } from '../../../src/core/plate';
import { Raster } from '../../../src/core/raster';
import { newHit, type Hit } from '../../../src/plates/_shared/raytrace/bvh';
import { OrbitCamera, OrbitDrag, orbitParams, poseKey } from '../../../src/plates/_shared/raytrace/camera';
import { Film, heatTable, subpixel, Sweep } from '../../../src/plates/_shared/raytrace/film';
import { linear, Scene } from '../../../src/plates/_shared/raytrace/scene';

/** Ray-primitive tests a frame may spend before it yields to the browser. */
export const BUDGET = 400_000;
/** The shading of one ray (its Fresnel, its lights, its recursion), in ray-object tests. */
export const RAY_COST = 8;
/** Offset along the normal that keeps a spawned ray off the surface it leaves. */
const OFFSET = 1e-6;
/** Light from where no surface is hit: a sky between these two colours, by height. */
const HORIZON = [0.62, 0.68, 0.78];
const ZENITH = [0.16, 0.3, 0.62];

interface Light { x: number; y: number; z: number; i: number }
interface Setup {
  scene: Scene;
  lights: Light[];
  target: [number, number, number];
  distance: number;
}

/** The scenes, built for an index of refraction; materials are fixed per scene. */
export function buildScene(name: string, ior: number): Setup {
  const s = new Scene();
  const floor = s.material({ kd: linear(232, 226, 210), kd2: linear(60, 70, 96), checker: 1, ks: 0.1, shininess: 20 });
  const glass = s.material({ kd: [0, 0, 0], kt: 1, ior, ks: 0.8, shininess: 200 });
  const mirror = s.material({ kd: [0.03, 0.03, 0.03], kr: 0.88, ks: 0.6, shininess: 120 });
  const red = s.material({ kd: linear(200, 60, 52), ks: 0.35, shininess: 40 });
  const gold = s.material({ kd: linear(220, 170, 70), kr: 0.25, ks: 0.6, shininess: 80 });
  const blue = s.material({ kd: linear(70, 110, 210), ks: 0.3, shininess: 30 });
  s.plane(0, 1, 0, 0, floor);
  if (name === 'mirrors') {
    // two facing mirrors at x = ±2: a ray square to them bounces until the depth limit cuts it
    const wall = s.material({ kd: [0.02, 0.025, 0.02], kr: 0.9 });
    s.parallelogram([-2, 0, 6], [0, 0, -12], [0, 4, 0], wall);
    s.parallelogram([2, 0, -6], [0, 0, 12], [0, 4, 0], wall);
    s.sphere(0, 0.7, -1.2, 0.7, red);
    s.sphere(-0.9, 0.45, 0.8, 0.45, glass);
    s.sphere(0.9, 0.5, 1.6, 0.5, gold);
    return { scene: s, lights: [{ x: 0, y: 3.6, z: 0, i: 1 }], target: [0, 1, 0], distance: 1.6 };
  }
  if (name === 'lens') {
    s.sphere(0, 1.1, 0, 1, glass);
    s.sphere(-1.6, 0.4, -2.2, 0.4, red);
    s.sphere(1.7, 0.5, -1.8, 0.5, blue);
    return { scene: s, lights: [{ x: -3, y: 8, z: 4, i: 0.9 }, { x: 4, y: 6, z: -3, i: 0.5 }], target: [0, 0.7, 0], distance: 5 };
  }
  s.sphere(0.6, 1, 1, 1, glass);
  s.sphere(-1.6, 1.15, -1.3, 1.15, mirror);
  s.sphere(2.1, 0.6, -1.4, 0.6, red);
  s.sphere(-2.7, 0.35, 1.3, 0.35, blue);
  s.sphere(1.6, 0.4, 2.6, 0.4, gold);
  // a glass cube: inside it a ray can meet a face beyond the critical angle, which a sphere never allows
  s.cube([-0.9, 0.36, 2.3], 0.72, 35, glass);
  return {
    scene: s, lights: [{ x: -4, y: 7, z: 5, i: 0.85 }, { x: 5, y: 6, z: -2, i: 0.55 }],
    target: [0, 0.9, 0], distance: 7.5,
  };
}

export const whittedRayTracing: PlateCode = {
  id: 'whitted-ray-tracing',
  mode: '2d',
  aspect: 16 / 10,
  thumbnailFrames: 30,
  params: [
    {
      kind: 'select', key: 'scene', label: 'Scene', value: 'classic', rebuild: true,
      options: [
        { value: 'classic', label: 'Glass, mirror and a glass cube on a checkerboard' },
        { value: 'mirrors', label: 'Hall of mirrors (two facing mirrors)' },
        { value: 'lens', label: 'A glass ball as a lens' },
      ],
    },
    { kind: 'range', key: 'depth', label: 'Depth limit (bounces)', min: 0, max: 10, step: 1, value: 5,
      hint: 'How many times a ray may be reflected or refracted; 0 is ray casting with shadows.' },
    { kind: 'range', key: 'ior', label: 'Index of refraction of the glass', min: 1, max: 2.5, step: 0.01,
      value: 1.5, rebuild: true, hint: 'Water 1.33, window glass about 1.5, diamond 2.42.' },
    { kind: 'range', key: 'spp', label: 'Samples per pixel', min: 1, max: 16, step: 1, value: 4,
      hint: 'Passes over the picture, each at another point inside every pixel: anti-aliasing.' },
    {
      kind: 'select', key: 'view', label: 'Show', value: 'shade', cosmetic: true,
      options: [
        { value: 'shade', label: 'The rendered picture' },
        { value: 'cost', label: 'Rays per pixel (heat map)' },
      ],
    },
    { kind: 'range', key: 'exposure', label: 'Exposure (stops)', min: -3, max: 3, step: 0.1, value: 0, cosmetic: true },
    { kind: 'range', key: 'res', label: 'Pixel size', min: 1, max: 4, step: 1, value: 2, rebuild: true },
    ...orbitParams(20, 14),
    paletteParam('ember'),
  ],
  pace: { kind: 'still', why: 'renders one picture progressively, a pass of samples at a time, until it has the samples asked for' },
  create(p, ctx) {
    const params = ctx.params;
    const camera = new OrbitCamera();
    const drag = new OrbitDrag();
    const dir = new Float64Array(3);
    const col = new Float64Array(3);
    let setup: Setup;
    let scene: Scene;
    let film: Film;
    let raster: Raster;
    let res = 2;
    let key = '';
    let paintKey = '';
    let heat: Uint8ClampedArray = new Uint8ClampedArray(0);
    let dirty = true;
    let maxDepth = 5;
    // what the readouts count, since the last restart
    let primary = 0;
    let shadowRays = 0;
    let reflected = 0;
    let refracted = 0;
    let tir = 0;
    let cut = 0;
    let deepest = 0;
    let pixelRays = 0;
    // one hit record per level of the tree, so a recursion never overwrites its caller's
    const hits: Hit[] = [];
    const probe = newHit();
    const albedo = new Float64Array(3);

    const sweep = new Sweep();
    let jPass = -1;
    let jx = 0.5;
    let jy = 0.5;

    const restart = () => {
      film.reset();
      sweep.reset();
      scene.resetCounts();
      jPass = -1;
      raster.fill(ctx.bg);
      primary = shadowRays = reflected = refracted = tir = cut = deepest = 0;
      camera.set(setup.target, setup.distance, params, 45, film.w / film.h);
      dirty = true;
    };

    /** Radiance along o + t·d, `depth` bounces deep, added into out scaled by `w`. */
    const trace = (ox: number, oy: number, oz: number, dx: number, dy: number, dz: number,
      depth: number, w: number, out: Float64Array): void => {
      pixelRays++;
      if (depth > deepest) deepest = depth;
      const hit = hits[depth];
      hit.t = Infinity;
      if (!scene.intersect(ox, oy, oz, dx, dy, dz, Infinity, hit)) {
        const t = Math.max(0, dy);
        out[0] += w * (HORIZON[0] + (ZENITH[0] - HORIZON[0]) * t);
        out[1] += w * (HORIZON[1] + (ZENITH[1] - HORIZON[1]) * t);
        out[2] += w * (HORIZON[2] + (ZENITH[2] - HORIZON[2]) * t);
        return;
      }
      const m = scene.mats[hit.mat];
      const px = ox + hit.t * dx, py = oy + hit.t * dy, pz = oz + hit.t * dz;
      const nx = hit.nx, ny = hit.ny, nz = hit.nz;
      const back = hit.back;
      scene.albedo(hit.mat, px, py, pz, albedo);
      const kd0 = albedo[0], kd1 = albedo[1], kd2 = albedo[2];
      // ambient, then each light that a shadow ray finds unblocked: Lambert and a Phong highlight
      out[0] += w * 0.08 * kd0;
      out[1] += w * 0.08 * kd1;
      out[2] += w * 0.08 * kd2;
      const ks = m.ks ?? 0;
      const shin = m.shininess ?? 1;
      const sx = px + OFFSET * nx, sy = py + OFFSET * ny, sz = pz + OFFSET * nz;
      for (const L of setup.lights) {
        let lx = L.x - px, ly = L.y - py, lz = L.z - pz;
        const dist = Math.sqrt(lx * lx + ly * ly + lz * lz);
        lx /= dist; ly /= dist; lz /= dist;
        const ndl = nx * lx + ny * ly + nz * lz;
        if (ndl <= 0) continue;
        shadowRays++;
        pixelRays++;
        if (scene.intersect(sx, sy, sz, lx, ly, lz, dist, probe, true)) continue;
        // reflect the light about the normal, compare with the direction to the eye
        const rl = 2 * ndl;
        const rx = rl * nx - lx, ry = rl * ny - ly, rz = rl * nz - lz;
        const rv = -(rx * dx + ry * dy + rz * dz);
        const spec = ks > 0 && rv > 0 ? ks * rv ** shin : 0;
        out[0] += w * L.i * (kd0 * ndl + spec);
        out[1] += w * L.i * (kd1 * ndl + spec);
        out[2] += w * L.i * (kd2 * ndl + spec);
      }
      let kr = m.kr ?? 0;
      let kt = m.kt ?? 0;
      if (kr <= 0 && kt <= 0) return;
      // the refracted direction, if any, and the Fresnel split by Schlick's approximation
      const cosi = -(dx * nx + dy * ny + dz * nz);
      let tx = 0, ty = 0, tz = 0;
      if (kt > 0) {
        const ior = m.ior ?? 1.5;
        const eta = back ? ior : 1 / ior;
        const k = 1 - eta * eta * (1 - cosi * cosi);
        if (k < 0) {
          // total internal reflection: everything is reflected
          tir++;
          kr += kt;
          kt = 0;
        } else {
          const cost = Math.sqrt(k);
          const c = eta > 1 ? cost : cosi;
          const r0 = ((ior - 1) / (ior + 1)) ** 2;
          const fr = r0 + (1 - r0) * (1 - c) ** 5;
          tx = eta * dx + (eta * cosi - cost) * nx;
          ty = eta * dy + (eta * cosi - cost) * ny;
          tz = eta * dz + (eta * cosi - cost) * nz;
          kr += kt * fr;
          kt *= 1 - fr;
        }
      }
      if (depth >= maxDepth) {
        cut++;
        return;
      }
      if (kr > 0) {
        reflected++;
        const rx = dx + 2 * cosi * nx, ry = dy + 2 * cosi * ny, rz = dz + 2 * cosi * nz;
        trace(sx, sy, sz, rx, ry, rz, depth + 1, w * kr, out);
      }
      if (kt > 0) {
        refracted++;
        trace(px - OFFSET * nx, py - OFFSET * ny, pz - OFFSET * nz, tx, ty, tz, depth + 1, w * kt, out);
      }
    };

    const pixel = (x: number, y: number) => {
      if (jPass !== film.pass) {
        jPass = film.pass;
        [jx, jy] = subpixel(jPass);
      }
      camera.dir(x + jx, y + jy, film.w, film.h, dir);
      col[0] = col[1] = col[2] = 0;
      pixelRays = 0;
      primary++;
      trace(camera.ex, camera.ey, camera.ez, dir[0], dir[1], dir[2], 0, 1, col);
      film.add(y * film.w + x, col[0], col[1], col[2], pixelRays);
    };

    const heatTop = () => 2 ** Math.min(10, maxDepth + 1) * (1 + setup.lights.length);

    return {
      setup() {
        res = num(params, 'res');
        if (ctx.thumbnail) res = Math.max(res, 2);
        film = new Film(ctx.width / res, ctx.height / res);
        raster = new Raster(film.w, film.h);
        setup = buildScene(str(params, 'scene'), num(params, 'ior'));
        scene = setup.scene;
        hits.length = 0;
        for (let d = 0; d <= 11; d++) hits.push(newHit());
        maxDepth = num(params, 'depth');
        key = `${poseKey(params)}|${maxDepth}`;
        paintKey = '';
        restart();
      },
      pressed(x, y) { drag.pressed(x, y, params); },
      dragged(x, y) { drag.dragged(x, y, params, ctx.width); },
      draw() {
        const k = `${poseKey(params)}|${num(params, 'depth')}`;
        if (k !== key) {
          key = k;
          maxDepth = num(params, 'depth');
          restart();
        }
        const view = str(params, 'view');
        const exposure = num(params, 'exposure');
        const pk = `${view}|${ctx.palette().id}|${exposure}`;
        if (pk !== paintKey) {
          paintKey = pk;
          heat = heatTable((t) => ramp(lookup(ctx.palette().id), t));
          film.paintAll(raster, exposure, view === 'cost' ? heat : null, heatTop());
          dirty = true;
        }
        const heatNow = view === 'cost' ? heat : null;
        const spp = num(params, 'spp');
        const budget = ctx.thumbnail ? 2 * BUDGET : BUDGET;
        const top = heatTop();
        // a ray costs its tests and its shading, counted as RAY_COST tests
        const spent = () => scene.work + RAY_COST * (primary + shadowRays + reflected + refracted);
        if (sweep.run(film, spp, budget, spent, pixel,
          (y, span) => film.paint(raster, y, span, exposure, heatNow, top), () => {})) dirty = true;
        if (dirty) {
          raster.blit(p, res === 1);
          dirty = false;
        }
        const rays = primary + shadowRays + reflected + refracted;
        ctx.stats([
          { label: 'primary rays', value: primary.toLocaleString('en') },
          { label: 'shadow rays', value: shadowRays.toLocaleString('en') },
          { label: 'reflection rays', value: reflected.toLocaleString('en') },
          { label: 'refraction rays', value: refracted.toLocaleString('en') },
          { label: 'total internal reflections', value: tir.toLocaleString('en') },
          { label: 'rays cut at the depth limit', value: cut.toLocaleString('en') },
          { label: 'deepest bounce reached', value: `${deepest} of ${maxDepth}` },
          { label: 'rays per pixel sample', value: primary ? (rays / primary).toFixed(2) : '—' },
          { label: 'ray-object tests / ray', value: rays ? (scene.work / rays).toFixed(2) : '—' },
          { label: 'samples per pixel', value: `${Math.min(film.pass, spp)} of ${spp}${film.pass < spp ? ` (row ${film.rowsThisPass} of ${film.h})` : ''}` },
        ]);
      },
    };
  },
};

export default whittedRayTracing;
