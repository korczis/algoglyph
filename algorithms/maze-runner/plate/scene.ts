// The maze as a garden at dusk (dark theme) or in the morning (light theme): stone walls on a
// tiled floor, cypresses around it, a lantern for every player and a beam of light at the exit.
// three.js only; the game is game.ts, and nothing here decides anything.
import {
  AdditiveBlending, BackSide, BoxGeometry, BufferAttribute, BufferGeometry, CircleGeometry, Color, ConeGeometry,
  CylinderGeometry, DataTexture, DirectionalLight, DoubleSide, FogExp2, Group, HemisphereLight, InstancedMesh,
  LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial,
  MeshStandardMaterial, PerspectiveCamera,
  PointLight, Points, PointsMaterial, RepeatWrapping, RGBAFormat, Scene, SphereGeometry, SRGBColorSpace, TorusGeometry,
  Vector3, type BufferGeometry as Geometry, type Material, type MeshStandardMaterialParameters,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mix, palette as lookup, ramp, type Palette, type RGB } from '../../../src/core/palette';
import type { Theme } from '../../../src/core/plate';
import { mulberry32 } from '../../../src/core/random';
import { POST, WALL, wayOut, type Game } from './game';
import type { Maze } from './engine';

export type Camera = 'chase' | 'eyes' | 'above';

const WALL_H = 0.62;
/** Frames a carved wall takes to sink. */
const SINK = 26;
const HINT_DOTS = 14;

/** Each player's colour, pink, yellow and blue: apart from one another for every kind of sight. */
export function playerColour(i: number): RGB {
  const s = lookup('riso').stops;
  return mix([s[0], s[2], s[4]][i], [255, 255, 255], i === 2 ? 0.25 : 0.05);
}

const colour = (c: RGB): Color => new Color().setRGB(c[0] / 255, c[1] / 255, c[2] / 255, SRGBColorSpace);

/** A small tiling texture of seeded grain: the roughness of the stone. */
function grain(seed: number): DataTexture {
  const n = 128;
  const rnd = mulberry32(seed);
  const data = new Uint8Array(n * n * 4);
  const coarse = Array.from({ length: 256 }, () => rnd());
  const at = (x: number, y: number) => coarse[(y & 15) * 16 + (x & 15)];
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const gx = x / 8; const gy = y / 8;
      const ix = Math.floor(gx); const iy = Math.floor(gy);
      const fx = gx - ix; const fy = gy - iy;
      const soft = (at(ix, iy) * (1 - fx) + at(ix + 1, iy) * fx) * (1 - fy) + (at(ix, iy + 1) * (1 - fx) + at(ix + 1, iy + 1) * fx) * fy;
      const v = 178 + 50 * soft + 27 * rnd();
      data.set([v, v, v, 255], 4 * (y * n + x));
    }
  }
  const t = new DataTexture(data, n, n, RGBAFormat);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

export class MazeScene {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(50, 1, 0.05, 400);
  /** Frames since the maze began to be carved. */
  private age = 0;
  private readonly owned: { dispose(): void }[] = [];
  private maze!: Maze;
  private garden: Group | null = null;
  private gardenOwned: { dispose(): void }[] = [];
  private walls!: InstancedMesh;
  private tiles!: InstancedMesh;
  private painted = new Uint8Array(0);
  private floorKey = '';
  /** Per passage, in carving order, the wall instance that sinks. */
  private sinking: number[] = [];
  private wallAt: Matrix4[] = [];
  private readonly sun: DirectionalLight;
  private readonly people: Group[] = [];
  private readonly ghost: Group;
  private readonly dots: InstancedMesh[] = [];
  private gate!: Group;
  private readonly looks: { eye: Vector3; at: Vector3; set: boolean }[] = [];
  private readonly stone: RGB;
  private readonly grainMap = grain(77);

  constructor(players: number, private readonly pal: Palette, private readonly theme: Theme, bg: RGB, fg: RGB,
    private readonly simple = false) {
    const night = theme === 'dark';
    this.stone = mix(mix([214, 200, 178], ramp(pal, 0.75), 0.16), fg, night ? 0.1 : 0);
    const low = night ? mix(bg, ramp(pal, 0.42), 0.5) : mix(bg, ramp(pal, 0.75), 0.35);
    const high = night ? mix(bg, ramp(pal, 0.05), 0.34) : mix([126, 170, 214], bg, 0.25);
    this.scene.fog = new FogExp2(colour(mix(low, high, 0.45)), 0.012);
    this.sky(low, high, night);
    this.scene.add(new HemisphereLight(colour(mix(high, [255, 255, 255], 0.5)), colour(mix(this.stone, [0, 0, 0], 0.5)), night ? 1 : 1.5));
    this.sun = new DirectionalLight(colour(night ? [172, 190, 255] : [255, 232, 200]), night ? 1.3 : 3);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.02;
    this.scene.add(this.sun, this.sun.target);
    for (let i = 0; i < players; i++) {
      const c = playerColour(i);
      this.people.push(this.lantern(c, night ? 1.1 : 0.5, 1));
      this.looks.push({ eye: new Vector3(), at: new Vector3(), set: false });
      const dots = new InstancedMesh(this.own(new SphereGeometry(0.045, 10, 8)),
        this.own(new MeshBasicMaterial({ color: colour(c).multiplyScalar(night ? 2.2 : 1.1) })), HINT_DOTS);
      dots.count = 0;
      dots.frustumCulled = false;
      this.dots.push(dots);
      this.scene.add(dots);
    }
    // the rival carries no light: it passes through the players, and a light inside a body blinds
    this.ghost = this.lantern(mix(fg, [255, 255, 255], night ? 0.4 : 0), 0, 0.55);
  }

  private own<T extends { dispose(): void }>(x: T): T {
    this.owned.push(x);
    return x;
  }

  private sky(low: RGB, high: RGB, night: boolean): void {
    const g = this.own(new SphereGeometry(180, 32, 20));
    const pos = g.getAttribute('position');
    const rgb = new Float32Array(pos.count * 3);
    const a = colour(low);
    const b = colour(high);
    for (let i = 0; i < pos.count; i++) {
      const t = Math.min(1, Math.max(0, pos.getY(i) / 180) * 2.2);
      new Color().lerpColors(a, b, Math.sqrt(t)).toArray(rgb, 3 * i);
    }
    g.setAttribute('color', new BufferAttribute(rgb, 3));
    this.scene.add(new Mesh(g, this.own(new MeshBasicMaterial({ vertexColors: true, side: BackSide, fog: false, depthWrite: false }))));
    if (!night) return;
    const rnd = mulberry32(5);
    const at = new Float32Array(3 * 700);
    for (let i = 0; i < 700; i++) {
      const y = 0.08 + 0.92 * rnd();
      const r = Math.sqrt(1 - y * y);
      const turn = rnd() * 2 * Math.PI;
      at.set([170 * r * Math.cos(turn), 170 * y, 170 * r * Math.sin(turn)], 3 * i);
    }
    const stars = this.own(new BufferGeometry());
    stars.setAttribute('position', new BufferAttribute(at, 3));
    this.scene.add(new Points(stars, this.own(new PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.8 }))));
  }

  /** A walker: a round body, a lit head and the light it carries, if any. */
  private lantern(c: RGB, light: number, opacity: number): Group {
    const g = new Group();
    const see = { transparent: opacity < 1, opacity };
    const body = new Mesh(this.own(new SphereGeometry(0.13, 24, 18)), this.own(this.surface({ color: colour(c), roughness: 0.35, ...see })));
    body.scale.y = 1.25;
    body.position.y = 0.18;
    const head = new Mesh(this.own(new SphereGeometry(0.062, 18, 14)),
      this.own(new MeshBasicMaterial({ color: colour(mix(c, [255, 255, 255], 0.35)).multiplyScalar(this.theme === 'dark' ? 1.6 : 1), ...see })));
    head.position.y = 0.41;
    // two eyes tell which way it faces
    const eye = this.own(new SphereGeometry(0.022, 10, 8));
    const dark = this.own(this.surface({ color: 0x14151a, roughness: 0.2, ...see }));
    for (const side of [-1, 1]) {
      const e = new Mesh(eye, dark);
      e.position.set(0.115, 0.235, 0.045 * side);
      g.add(e);
    }
    g.add(body, head);
    if (light > 0) {
      const lamp = new PointLight(colour(c), light, 3.2, 1.6);
      lamp.position.y = 0.75;
      g.add(lamp);
    }
    this.scene.add(g);
    return g;
  }

  /** Lay out a maze with every wall still standing; they sink in the order the kernel carved. */
  build(m: Maze, carved: boolean): void {
    this.clearGarden();
    this.maze = m;
    this.age = carved ? Infinity : 0;
    this.floorKey = '';
    const g = new Group();
    this.garden = g;
    const own = <T extends { dispose(): void }>(x: T): T => { this.gardenOwned.push(x); return x; };
    const { width: w, height: h } = m;
    const night = this.theme === 'dark';
    const stone = own(this.surface({ color: colour(this.stone), roughness: 0.92, map: this.grainMap, bumpMap: this.grainMap, bumpScale: 1.2 }));
    const solid = (geo: Geometry, mat: Material, n: number): InstancedMesh => {
      const x = own(new InstancedMesh(own(geo), mat, n));
      x.castShadow = x.receiveShadow = true;
      x.frustumCulled = false;
      g.add(x);
      return x;
    };
    // the walls: per cell the one on its right and the one below it, then the top and left border
    const place = (x: number, y: number, upright: boolean) =>
      new Matrix4().makeRotationY(upright ? Math.PI / 2 : 0).setPosition(x, WALL_H / 2, y);
    this.wallAt = [];
    for (let c = 0; c < w * h; c++) {
      const x = c % w;
      const y = Math.floor(c / w);
      this.wallAt.push(place(x + 1, y + 0.5, true), place(x + 0.5, y + 1, false));
    }
    for (let x = 0; x < w; x++) this.wallAt.push(place(x + 0.5, 0, false));
    for (let y = 0; y < h; y++) this.wallAt.push(place(0, y + 0.5, true));
    this.sinking = m.carved.map(([a, b]) => 2 * Math.min(a, b) + (Math.abs(a - b) === w ? 1 : 0));
    this.walls = solid(new RoundedBoxGeometry(1 - POST, WALL_H, 2 * WALL, 2, 0.025), stone, this.wallAt.length);
    this.wallAt.forEach((at, i) => this.walls.setMatrixAt(i, at));
    const posts = solid(new RoundedBoxGeometry(2 * POST, WALL_H + 0.09, 2 * POST, 2, 0.03), stone, (w + 1) * (h + 1));
    for (let i = 0; i < (w + 1) * (h + 1); i++) {
      posts.setMatrixAt(i, new Matrix4().makeTranslation(i % (w + 1), (WALL_H + 0.09) / 2, Math.floor(i / (w + 1))));
    }
    this.tiles = solid(new RoundedBoxGeometry(0.97, 0.1, 0.97, 2, 0.02), own(this.surface({ roughness: 0.62, map: this.grainMap })), w * h);
    this.tiles.castShadow = false;
    for (let c = 0; c < w * h; c++) this.tiles.setMatrixAt(c, new Matrix4().makeTranslation((c % w) + 0.5, -0.05, Math.floor(c / w) + 0.5));
    this.painted = new Uint8Array(w * h);

    const lawn = new Mesh(own(new CircleGeometry(170, 48)), own(this.surface({ color: colour(night ? [40, 58, 50] : [128, 150, 96]), roughness: 1 })));
    lawn.rotation.x = -Math.PI / 2;
    lawn.position.set(w / 2, -0.07, h / 2);
    lawn.receiveShadow = true;
    const terrace = new Mesh(own(new BoxGeometry(w + 1, 0.1, h + 1)), stone);
    terrace.position.set(w / 2, -0.09, h / 2);
    terrace.receiveShadow = true;
    g.add(lawn, terrace);
    this.cypresses(solid, own, w, h, night);
    this.gate = this.portal(own, night);
    this.gate.position.set(w - 0.5, 0, h - 0.5);
    g.add(this.gate);

    const reach = Math.hypot(w, h) / 2 + 2;
    this.sun.position.set(w / 2 - reach * 0.8, reach * 1.3, h / 2 - reach * 0.45);
    this.sun.target.position.set(w / 2, 0, h / 2);
    Object.assign(this.sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 0.1, far: reach * 4 });
    this.sun.shadow.camera.updateProjectionMatrix();
    this.looks.forEach((l) => { l.set = false; });
    this.scene.add(g);
    if (carved) this.sink();
  }

  private cypresses(solid: (g: Geometry, m: Material, n: number) => InstancedMesh, own: <T extends { dispose(): void }>(x: T) => T, w: number, h: number, night: boolean): void {
    const rnd = mulberry32(31);
    const n = 90;
    const trees = solid(new ConeGeometry(0.5, 1, 9), own(this.surface({ color: colour(night ? [52, 92, 74] : [70, 112, 70]), roughness: 0.9, flatShading: true })), n);
    for (let i = 0; i < n; i++) {
      // in a ring outside the terrace, more of them near it
      const turn = rnd() * 2 * Math.PI;
      const far = 1.4 + 12 * rnd() * rnd();
      const k = Math.min((w / 2 + far) / Math.abs(Math.cos(turn)), (h / 2 + far) / Math.abs(Math.sin(turn)));
      const tall = 1 + 1.4 * rnd();
      const wide = 0.3 + 0.25 * rnd();
      trees.setMatrixAt(i, new Matrix4().makeScale(wide, tall, wide)
        .setPosition(w / 2 + k * Math.cos(turn), tall / 2 - 0.1, h / 2 + k * Math.sin(turn)));
    }
  }

  private portal(own: <T extends { dispose(): void }>(x: T) => T, night: boolean): Group {
    const g = new Group();
    const glow = colour(ramp(this.pal, 0.8));
    const ring = new Mesh(own(new TorusGeometry(0.3, 0.028, 12, 48)), own(new MeshBasicMaterial({ color: glow.clone().multiplyScalar(night ? 2.6 : 1.4) })));
    ring.position.y = 0.42;
    // a beam seen over the walls, fading upwards
    const beam = own(new CylinderGeometry(0.2, 0.2, 4.5, 28, 1, true));
    const pos = beam.getAttribute('position');
    const rgb = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) glow.clone().multiplyScalar(pos.getY(i) > 0 ? 0 : night ? 0.3 : 0.2).toArray(rgb, 3 * i);
    beam.setAttribute('color', new BufferAttribute(rgb, 3));
    const light = new Mesh(beam, own(new MeshBasicMaterial({ vertexColors: true, transparent: true, blending: AdditiveBlending, side: DoubleSide, depthWrite: false, fog: false })));
    light.position.y = 2.25;
    const lamp = new PointLight(glow, night ? 4 : 1.5, 5, 1.6);
    lamp.position.y = 0.6;
    g.add(ring, light, lamp);
    return g;
  }

  /** The walls carved so far, lowered into the ground. */
  private sink(): void {
    const n = this.sinking.length;
    const m = new Matrix4();
    const every = this.carveFrames() / Math.max(1, n);
    this.sinking.forEach((wall, i) => {
      const t = Math.min(1, Math.max(0, (this.age - i * every) / SINK));
      m.copy(this.wallAt[wall]);
      m.elements[13] -= t * t * (3 - 2 * t) * (WALL_H + 0.12);
      this.walls.setMatrixAt(wall, m);
    });
    this.walls.instanceMatrix.needsUpdate = true;
  }

  /** Frames over which the walls begin to sink: three seconds, whatever the maze's size. */
  private carveFrames(): number { return 180; }

  /** True once every passage is open. */
  get carved(): boolean { return this.age >= this.carveFrames() + SINK; }

  finishCarving(): void {
    if (this.carved) return;
    this.age = Infinity;
    this.sink();
  }

  /** The floor: plain tiles, or coloured by the distance to the exit; trodden ones take the player's colour. */
  private floor(game: Game, distance: boolean): void {
    const key = String(distance);
    const fresh = key !== this.floorKey;
    if (fresh) this.floorKey = key;
    const far = Math.max(...(fresh && distance ? this.maze.distance : [1]));
    let touched = false;
    for (let c = 0; c < game.trail.length; c++) {
      if (!fresh && this.painted[c] === game.trail[c]) continue;
      this.painted[c] = game.trail[c];
      touched = true;
      if (distance && !fresh) continue;
      const plain = mix(this.stone, (c % this.maze.width + Math.floor(c / this.maze.width)) % 2 ? [255, 255, 255] : [60, 64, 84], 0.2);
      const base = distance ? ramp(this.pal, 1 - this.maze.distance[c] / far) : plain;
      this.tiles.setColorAt(c, colour(!distance && game.trail[c] ? mix(base, playerColour(game.trail[c] - 1), 0.55) : base));
    }
    if (touched || fresh) this.tiles.instanceColor!.needsUpdate = true;
  }

  /** Bring the scene to the game's state; `frames` since the last update. */
  update(game: Game, frames: number, distance: boolean, seconds: number): void {
    if (!this.carved) {
      this.age += frames;
      this.sink();
    }
    this.floor(game, distance);
    game.players.forEach((p, i) => {
      const g = this.people[i];
      g.position.set(p.x, 0.02 + 0.02 * Math.sin(seconds * 5 + i * 2), p.y);
      g.rotation.y = -p.heading;
      const dots = this.dots[i];
      dots.count = 0;
      if (p.hint > 0) {
        const way = wayOut(this.maze, p.cell).slice(1, HINT_DOTS + 1);
        way.forEach((c, k) => dots.setMatrixAt(k, new Matrix4().makeTranslation(
          (c % this.maze.width) + 0.5, 0.12 + 0.04 * Math.sin(seconds * 6 - k * 0.7), Math.floor(c / this.maze.width) + 0.5)));
        dots.count = way.length;
        dots.instanceMatrix.needsUpdate = true;
      }
    });
    const r = game.rivalPlace();
    this.ghost.visible = r !== null;
    if (r) {
      this.ghost.position.set(r.x, 0.06 + 0.03 * Math.sin(seconds * 3), r.y);
      this.ghost.rotation.y = -r.heading;
    }
    this.gate.children[0].rotation.y = seconds * 0.9;
  }

  /**
   * What something solid is made of. The physical material's shaders are what a renderer without a
   * graphics card compiles for seconds, holding a reader who leaves (issue #217): `simple` does
   * without them, and without the roughness and the grain's relief that they are for.
   */
  private surface({ roughness, bumpMap, bumpScale, ...of }: MeshStandardMaterialParameters): Material {
    return this.simple ? new MeshLambertMaterial(of) : new MeshStandardMaterial({ roughness, ...(bumpMap ? { bumpMap, bumpScale } : {}), ...of });
  }

  /** Circle the whole maze, as while it is carved and after a race. */
  orbit(seconds: number, aspect: number): PerspectiveCamera {
    const { width: w, height: h } = this.maze;
    const turn = 0.9 + seconds * 0.07;
    // far enough for the maze's diagonal in the narrower field of view
    const reach = (Math.hypot(w, h) / 2 + 0.6) / Math.tan((25 * Math.PI) / 180) / Math.min(1, aspect) * 0.86;
    this.camera.fov = 50;
    this.camera.position.set(w / 2 + reach * 0.62 * Math.cos(turn), reach * 0.74, h / 2 + reach * 0.62 * Math.sin(turn));
    this.camera.lookAt(w / 2, 0, h / 2);
    return this.camera;
  }

  /** A player's own camera, following smoothly except on the first frame of a race. */
  follow(game: Game, i: number, kind: Camera, frames: number): PerspectiveCamera {
    const p = game.players[i];
    const l = this.looks[i];
    const cos = Math.cos(p.heading);
    const sin = Math.sin(p.heading);
    const eye = kind === 'eyes' ? new Vector3(p.x + 0.1 * cos, 0.4, p.y + 0.1 * sin)
      : kind === 'above' ? new Vector3(p.x, 6.5, p.y + 1.6)
        : new Vector3(p.x - 1.25 * cos, 1.65, p.y - 1.25 * sin);
    const at = kind === 'eyes' ? new Vector3(p.x + 2 * cos, 0.32, p.y + 2 * sin)
      : kind === 'above' ? new Vector3(p.x, 0, p.y)
        : new Vector3(p.x + 0.85 * cos, 0.1, p.y + 0.85 * sin);
    const k = kind === 'eyes' || !l.set ? 1 : 1 - 0.86 ** frames;
    l.eye.lerp(eye, k);
    l.at.lerp(at, k);
    l.set = true;
    this.people[i].visible = kind !== 'eyes';
    this.camera.fov = kind === 'eyes' ? 72 : 58;
    this.camera.position.copy(l.eye);
    this.camera.lookAt(l.at);
    return this.camera;
  }

  /** Show every walker again after a first-person view hid its own. */
  showAll(): void { this.people.forEach((g) => { g.visible = true; }); }

  private clearGarden(): void {
    if (this.garden) this.scene.remove(this.garden);
    this.gardenOwned.forEach((x) => x.dispose());
    this.gardenOwned = [];
  }

  dispose(): void {
    this.clearGarden();
    this.owned.forEach((x) => x.dispose());
    this.dots.forEach((d) => d.dispose());
    this.sun.dispose();
    this.grainMap.dispose();
  }
}
