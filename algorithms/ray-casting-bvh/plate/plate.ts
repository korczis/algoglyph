// Ray casting a triangle mesh, with and without a bounding volume hierarchy. One ray per pixel
// sample from the eye finds the nearest triangle, and one shadow ray from the hit towards the sun
// asks whether anything is in the way (Appel 1968). The hierarchy (src/plates/_shared/raytrace/
// bvh.ts) is built at setup by the surface area heuristic or at the object median, or not at all;
// the heat map shows the box and triangle tests each primary ray cost, on one log scale whose top
// is the brute-force cost N, so the three builds can be compared by eye as well as by readout.
import { paletteParam, palette as lookup, ramp } from '../../../src/core/palette';
import { bool, num, str, type PlateCode } from '../../../src/core/plate';
import { Raster } from '../../../src/core/raster';
import { Mesh, newHit, type Split } from '../../../src/plates/_shared/raytrace/bvh';
import { OrbitCamera, OrbitDrag, orbitParams, poseKey } from '../../../src/plates/_shared/raytrace/camera';
import { Film, heatTable, subpixel, Sweep } from '../../../src/plates/_shared/raytrace/film';
import { soup, terrain, torusKnot } from '../../../src/plates/_shared/raytrace/meshes';
import { linear, Scene } from '../../../src/plates/_shared/raytrace/scene';

/** Ray tests (box, triangle, plane) a frame may spend before it yields to the browser. */
export const BUDGET = 400_000;
/** The sun's direction (towards it), unit. */
const SUN = (() => { const l = Math.hypot(0.45, 0.8, 0.35); return [0.45 / l, 0.8 / l, 0.35 / l]; })();

/** Triangles of each model at `detail` d. */
export function triangleCount(model: string, d: number): number {
  if (model === 'terrain') return 2 * (12 * d) ** 2;
  if (model === 'soup') return 400 * d;
  return 2 * (48 * d) * (8 + 2 * d);
}

const MATERIALS: Record<string, [number, number, number][]> = {
  knot: [linear(214, 140, 84)],
  terrain: [linear(52, 96, 150), linear(92, 140, 64), linear(128, 112, 96), linear(236, 238, 242)],
  soup: [linear(220, 96, 80), linear(236, 186, 72), linear(80, 168, 140), linear(96, 128, 220)],
};

export const rayCastingBvh: PlateCode = {
  id: 'ray-casting-bvh',
  mode: '2d',
  aspect: 16 / 10,
  thumbnailFrames: 30,
  params: [
    {
      kind: 'select', key: 'model', label: 'Model', value: 'knot', rebuild: true,
      options: [
        { value: 'knot', label: 'Torus knot (a smooth tube)' },
        { value: 'terrain', label: 'Terrain (a value-noise heightfield)' },
        { value: 'soup', label: 'Triangle soup (random, overlapping)' },
      ],
    },
    { kind: 'range', key: 'detail', label: 'Detail', min: 1, max: 8, step: 1, value: 4, rebuild: true,
      hint: 'More triangles: 960 to 18,432 for the knot, 288 to 18,432 for the terrain, 400 to 3,200 in the soup.' },
    {
      kind: 'select', key: 'split', label: 'Acceleration', value: 'sah', rebuild: true,
      options: [
        { value: 'sah', label: 'BVH, surface area heuristic' },
        { value: 'median', label: 'BVH, object median' },
        { value: 'none', label: 'None: every ray tests every triangle' },
      ],
    },
    { kind: 'range', key: 'leaf', label: 'Triangles per leaf (at most)', min: 1, max: 16, step: 1, value: 4,
      rebuild: true, hint: 'The median build splits until a leaf holds at most this many; the heuristic may stop earlier.' },
    { kind: 'toggle', key: 'shadows', label: 'Shadow rays', value: true },
    { kind: 'range', key: 'spp', label: 'Samples per pixel', min: 1, max: 16, step: 1, value: 4,
      hint: 'Passes over the picture, each at another point inside every pixel: anti-aliasing.' },
    {
      kind: 'select', key: 'view', label: 'Show', value: 'shade', cosmetic: true,
      options: [
        { value: 'shade', label: 'The shaded picture' },
        { value: 'cost', label: 'Tests per primary ray (heat map)' },
      ],
    },
    { kind: 'range', key: 'res', label: 'Pixel size', min: 1, max: 4, step: 1, value: 2, rebuild: true },
    ...orbitParams(30, 22),
    paletteParam('ember'),
  ],
  pace: { kind: 'still', why: 'renders one picture progressively, a pass of samples at a time, until it has the samples asked for' },
  create(p, ctx) {
    const params = ctx.params;
    const camera = new OrbitCamera();
    const drag = new OrbitDrag();
    const hit = newHit();
    const probe = newHit();
    const dir = new Float64Array(3);
    let scene: Scene;
    let mesh: Mesh;
    let film: Film;
    let raster: Raster;
    let res = 2;
    let model = 'knot';
    let target: [number, number, number] = [0, 0, 0];
    let distance = 3.4;
    let key = '';
    let paintKey = '';
    let heat: Uint8ClampedArray = new Uint8ClampedArray(0);
    let dirty = true;
    // what the readouts count, since the last restart
    let primary = 0;
    let shadow = 0;
    let primaryTri = 0;
    let primaryBox = 0;
    let shadowTri = 0;
    let shadowBox = 0;
    let hits = 0;
    let shadowed = 0;
    const albedo = new Float64Array(3);

    const sweep = new Sweep();
    let jPass = -1;
    let jx = 0.5;
    let jy = 0.5;
    let shadows = true;

    const restart = () => {
      film.reset();
      sweep.reset();
      scene.resetCounts();
      jPass = -1;
      raster.fill(ctx.bg);
      primary = shadow = primaryTri = primaryBox = shadowTri = shadowBox = hits = shadowed = 0;
      camera.set(target, distance, params, 40, film.w / film.h);
      dirty = true;
    };

    let terrainModel = false;
    const T = MATERIALS.terrain;
    const smooth = (a: number, b: number, x: number) => {
      const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
      return t * t * (3 - 2 * t);
    };
    /** Terrain colour by height (water, grass, rock, snow) and slope (rock where steep). */
    const shadeTerrain = (h: number, ny: number, out: Float64Array) => {
      const water = 1 - smooth(-0.15, -0.11, h);
      const snow = smooth(0.17, 0.23, h) * smooth(0.55, 0.8, ny);
      const rock = Math.max(smooth(0.04, 0.12, h), 1 - smooth(0.62, 0.8, ny));
      for (let c = 0; c < 3; c++) {
        let v = T[1][c] + (T[2][c] - T[1][c]) * rock;
        v += (T[3][c] - v) * snow;
        out[c] = v + (T[0][c] - v) * water;
      }
    };

    const sky = (dy: number, out: Float64Array) => {
      const t = Math.max(0, dy);
      out[0] = 0.55 - 0.35 * t; out[1] = 0.62 - 0.3 * t; out[2] = 0.78 - 0.12 * t;
    };

    const pixel = (x: number, y: number) => {
      if (jPass !== film.pass) {
        jPass = film.pass;
        [jx, jy] = subpixel(jPass);
      }
      const w = film.w;
      {
        camera.dir(x + jx, y + jy, w, film.h, dir);
        const dx = dir[0], dy = dir[1], dz = dir[2];
        const tri0 = mesh.triTests, box0 = mesh.boxTests;
        hit.t = Infinity;
        const found = scene.intersect(camera.ex, camera.ey, camera.ez, dx, dy, dz, Infinity, hit);
        primary++;
        const cost = mesh.triTests - tri0 + mesh.boxTests - box0;
        primaryTri += mesh.triTests - tri0;
        primaryBox += mesh.boxTests - box0;
        let r: number, g: number, b: number;
        if (!found) {
          sky(dy, albedo);
          r = albedo[0]; g = albedo[1]; b = albedo[2];
        } else {
          if (hit.kind === 3) hits++;
          const px = camera.ex + hit.t * dx, py = camera.ey + hit.t * dy, pz = camera.ez + hit.t * dz;
          if (terrainModel && hit.kind === 3) shadeTerrain(py, hit.ny, albedo);
          else scene.albedo(hit.mat, px, py, pz, albedo);
          const ndl = hit.nx * SUN[0] + hit.ny * SUN[1] + hit.nz * SUN[2];
          let lit = ndl > 0 ? ndl : 0;
          if (shadows && lit > 0) {
            const t1 = mesh.triTests, b1 = mesh.boxTests;
            const off = 1e-4;
            const blocked = scene.intersect(px + off * hit.nx, py + off * hit.ny, pz + off * hit.nz,
              SUN[0], SUN[1], SUN[2], Infinity, probe, true);
            shadow++;
            shadowTri += mesh.triTests - t1;
            shadowBox += mesh.boxTests - b1;
            if (blocked) { lit = 0; shadowed++; }
          }
          // sky light from above, the sun's direct light
          const amb = 0.22 + 0.12 * (hit.ny > 0 ? hit.ny : 0);
          const k = amb + 1.5 * lit;
          r = albedo[0] * k; g = albedo[1] * k; b = albedo[2] * k;
        }
        film.add(y * w + x, r, g, b, cost);
      }
    };

    const repaint = () => {
      const view = str(params, 'view');
      const top = Math.max(1, mesh.n);
      film.paintAll(raster, 0, view === 'cost' ? heat : null, top);
      dirty = true;
    };

    return {
      setup() {
        res = num(params, 'res');
        if (ctx.thumbnail) res = Math.max(res, 2);
        film = new Film(ctx.width / res, ctx.height / res);
        raster = new Raster(film.w, film.h);
        model = str(params, 'model');
        terrainModel = model === 'terrain';
        const d = num(params, 'detail');
        const input = model === 'terrain' ? terrain(12 * d, ctx.rnd)
          : model === 'soup' ? soup(400 * d, ctx.rnd) : torusKnot(48 * d, 8 + 2 * d);
        mesh = new Mesh(input, str(params, 'split') as Split, num(params, 'leaf'));
        scene = new Scene();
        for (const c of MATERIALS[model] ?? MATERIALS.knot) scene.material({ kd: c });
        if (model === 'knot') {
          const floor = scene.material({ kd: linear(200, 200, 196), kd2: linear(150, 150, 146), checker: 0.5 });
          scene.plane(0, 1, 0, -0.62, floor);
        }
        scene.mesh = mesh;
        target = model === 'terrain' ? [0, -0.2, 0] : [0, 0, 0];
        distance = model === 'knot' ? 3.3 : 3.9;
        key = `${poseKey(params)}|${bool(params, 'shadows')}`;
        paintKey = '';
        restart();
      },
      pressed(x, y) { drag.pressed(x, y, params); },
      dragged(x, y) { drag.dragged(x, y, params, ctx.width); },
      draw() {
        // the pose or the shadows changed: start again (a new sample count only continues)
        const k = `${poseKey(params)}|${bool(params, 'shadows')}`;
        if (k !== key) {
          key = k;
          restart();
        }
        const pk = `${str(params, 'view')}|${ctx.palette().id}`;
        if (pk !== paintKey) {
          paintKey = pk;
          const pal = lookup(ctx.palette().id);
          heat = heatTable((t) => ramp(pal, t));
          repaint();
        }
        const spp = num(params, 'spp');
        const view = str(params, 'view');
        const top = Math.max(1, mesh.n);
        const heatNow = view === 'cost' ? heat : null;
        shadows = bool(params, 'shadows');
        const budget = ctx.thumbnail ? 2 * BUDGET : BUDGET;
        // a ray costs its tests, and one more unit, so a frame of rays that test nothing still ends
        if (sweep.run(film, spp, budget, () => scene.work + primary + shadow, pixel,
          (y, span) => film.paint(raster, y, span, 0, heatNow, top), () => {})) dirty = true;
        if (dirty) {
          raster.blit(p, res === 1);
          dirty = false;
        }
        const rays = primary + shadow;
        const n = mesh.n;
        const per = (a: number, b: number) => (b ? (a / b).toFixed(2) : '—');
        const allTests = primaryTri + primaryBox + shadowTri + shadowBox;
        ctx.stats([
          { label: 'triangles', value: n.toLocaleString('en') },
          {
            label: 'BVH nodes',
            value: mesh.brute ? 'none (brute force)'
              : `${mesh.nodes.toLocaleString('en')} (${mesh.leaves.toLocaleString('en')} leaves, depth ${mesh.depth})`,
          },
          { label: 'BVH leaves', value: mesh.brute ? '—' : mesh.leaves.toLocaleString('en') },
          { label: 'primary rays', value: primary.toLocaleString('en') },
          { label: 'shadow rays', value: shadow.toLocaleString('en') },
          { label: 'triangle tests / primary ray', value: per(primaryTri, primary) },
          { label: 'box tests / primary ray', value: per(primaryBox, primary) },
          { label: 'triangle tests / shadow ray', value: per(shadowTri, shadow) },
          {
            label: 'tests against brute force',
            value: rays && allTests ? `${((100 * allTests) / (n * rays)).toPrecision(3)} % of N per ray` : '—',
          },
          { label: 'primary rays that hit the model', value: primary ? `${((100 * hits) / primary).toFixed(1)} %` : '—' },
          { label: 'shadow rays blocked', value: shadow ? `${((100 * shadowed) / shadow).toFixed(1)} %` : '—' },
          { label: 'samples per pixel', value: `${Math.min(film.pass, spp)} of ${spp}${film.pass < spp ? ` (row ${film.rowsThisPass} of ${film.h})` : ''}` },
        ]);
      },
    };
  },
};

export default rayCastingBvh;
