// The stage's three.js path (PlateCode.mode 'three'): the one place that makes a WebGLRenderer.
// The stage gives such a plate a 2D canvas like any other; a ThreeView renders a scene off screen
// and copies it into a rectangle of that canvas, so labels are drawn over it with p5, several
// cameras share one picture, and PNG export and thumbnails work as everywhere else.
import { ACESFilmicToneMapping, HalfFloatType, PCFShadowMap, PerspectiveCamera, Scene, Vector2, WebGLRenderer, WebGLRenderTarget } from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OwedFrame } from './owed-frame';
import { Quality } from './quality';

/**
 * Caps every channel before the bloom. A light that comes very close to a surface (two walkers
 * passing through each other) gives a pixel thousands of times too bright, and the bloom would
 * spread it over the whole view as a white fog.
 */
export const BRIGHTEST = 4;
const CLAMP = {
  uniforms: { tDiffuse: { value: null } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; varying vec2 vUv;
void main() { vec4 c = texture2D(tDiffuse, vUv); gl_FragColor = vec4(min(c.rgb, vec3(${BRIGHTEST.toFixed(1)})), c.a); }`,
};

export interface Place { x: number; y: number; w: number; h: number }
export interface Bloom { strength: number; radius: number; threshold: number }

/**
 * The picture is drawn by the processor, not by a graphics card: known by the renderer's name, for
 * browsers do not refuse such a context as slow. Only the start depends on it (coarse, no shadows).
 */
export const drawnBySoftware = (name: string): boolean => /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);

function rendererName(gl: WebGL2RenderingContext | WebGLRenderingContext): string {
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  return String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
}

export class ThreeView {
  readonly quality: Quality;
  private readonly composer: EffectComposer;
  private readonly pass: RenderPass;
  private size = '';
  private readonly owed: OwedFrame;
  /** When the frame drawn last began, how long it took, and whether a tick of the display went by meanwhile. */
  private began = 0;
  private took: number | null = null;
  private missed = false;
  private open = false;
  /** A first frame is finished; one given up (src/core/owed-frame.ts) is not. */
  drawn = false;

  /** `free` is called whenever a frame that was sent is finished; `still`: one picture, no frames. */
  private constructor(readonly renderer: WebGLRenderer, bloom: Bloom, free: () => void, private readonly still: boolean) {
    const coarse = drawnBySoftware(rendererName(renderer.getContext()));
    renderer.toneMapping = ACESFilmicToneMapping;
    renderer.shadowMap.enabled = !coarse;
    renderer.shadowMap.type = PCFShadowMap;
    // the composer's target is multisampled: the canvas's own antialiasing does not reach it
    this.composer = new EffectComposer(renderer, new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: coarse ? 0 : 4 }));
    this.pass = new RenderPass(new Scene(), new PerspectiveCamera());
    const glow = new UnrealBloomPass(new Vector2(1, 1), bloom.strength, bloom.radius, bloom.threshold);
    this.composer.addPass(this.pass);
    this.composer.addPass(new ShaderPass(CLAMP));
    this.composer.addPass(glow);
    this.composer.addPass(new OutputPass());
    this.quality = new Quality((level) => { glow.enabled = level.bloom; }, coarse);
    this.owed = new OwedFrame(renderer.getContext() as WebGL2RenderingContext, (ms, lost) => {
      this.took = ms;
      this.drawn ||= !lost;
      free();
    });
  }

  /** A view, or null where the browser has no WebGL 2 (and in the node tests). */
  static open(bloom: Bloom, free: () => void, still: boolean): ThreeView | null {
    if (typeof WebGL2RenderingContext === 'undefined') return null;
    try {
      return new ThreeView(new WebGLRenderer({ powerPreference: 'high-performance' }), bloom, free, still);
    } catch {
      return null;
    }
  }

  /** No graphics card draws: the scene is better made of simple materials, whose shaders compile fast. */
  get software(): boolean { return this.quality.coarse; }

  /** The last frame is not finished: the plate sends no other before it is. */
  get busy(): boolean {
    const busy = this.owed.busy;
    this.missed ||= busy;
    return busy;
  }

  /** The views of one frame are all rendered. */
  sent(): void {
    this.open = false;
    this.missed = false;
    this.owed.sent(this.began);
  }

  /** A frame begins: the last one is judged by its own time and by what the reader saw. */
  private begin(): void {
    const now = performance.now();
    if (this.took !== null) this.quality.frame(this.took, this.missed ? now - this.began : this.took);
    this.took = null;
    this.began = now;
    this.open = true;
  }

  /** Render the scene through `camera` into `at` (CSS pixels) of a 2D canvas of this density. */
  render(scene: Scene, camera: PerspectiveCamera, into: CanvasRenderingContext2D, at: Place, density: number): void {
    if (!this.open) this.begin();
    // one picture costs little at its full size, whoever draws it
    const k = density * (this.still ? 1 : this.quality.level.scale);
    const w = Math.max(1, Math.round(at.w * k));
    const h = Math.max(1, Math.round(at.h * k));
    if (this.size !== `${w}x${h}`) {
      this.size = `${w}x${h}`;
      this.renderer.setSize(w, h, false);
      this.composer.setSize(w, h);
    }
    this.pass.scene = scene;
    this.pass.camera = camera;
    camera.aspect = at.w / at.h;
    camera.updateProjectionMatrix();
    this.composer.render();
    into.drawImage(this.renderer.domElement, at.x, at.y, at.w, at.h);
  }

  dispose(): void {
    this.owed.drop();
    this.composer.passes.forEach((p) => p.dispose());
    this.composer.dispose();
    this.renderer.dispose();
    // a browser allows few contexts: give this one back now, not when it is collected
    this.renderer.forceContextLoss();
  }
}
