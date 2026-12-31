// The stage: the one place that turns a Plate into a running p5 instance. It owns canvas size,
// pixel density, the ground colours, pausing (by hand, off screen, reduced motion), stepping,
// export and the gallery thumbnails.
import p5 from './p5';
import { GROUNDS, palette as lookupPalette } from './palette';
import type { DataTable } from './data';
import type { ArmView } from './pose/arm';
import { chartFrames } from './chart-panels';
import type { Chart, Outcome, Params, Plate, PlateContext, Sim, Stat, Theme } from './plate';
import { RESET_BURST_FRAMES, shouldRun } from './loop';
import { mulberry32 } from './random';
import { keyedThrottle } from './throttle';
import { inFullScreen } from './full-screen';
import { keepTouch, touchFor } from './touch';

export interface MountOptions {
  params: Params;
  seed: number;
  theme: Theme;
  paused: boolean;
  onStats: (rows: Stat[]) => void;
  onChart?: (c: Chart) => void;
  /** The panels the present run has charts for; any other is a run's before. */
  onPanels?: (panels: ReadonlySet<string>) => void;
  onLoopChange: (running: boolean) => void;
  /** What a finished run answers to the plate's `predict` questions (null: withdrawn). */
  onOutcome?: (o: Outcome | null) => void;
  /** A reader's own data by declared id (ADR 0010); never passed to thumbnails. */
  data?: (id: string) => DataTable | null;
  /** An input the reader made on the canvas, as its declared text (PlateContext.offer). */
  onOffer?: (id: string, text: string | null) => void;
  /** The arm the page's camera reads (PlateContext.arm). */
  arm?: () => ArmView;
  /** Fill the host as it is sized (a card of the running wall) instead of the plate's aspect. */
  fit?: boolean;
  /** Pixel density; the device's, at most 2, by default. */
  density?: number;
  /** False: the canvas takes no pointer input, so a card's click opens its plate. */
  interactive?: boolean;
}

const MAX_HEIGHT_FRACTION = 0.72;
const FULLSCREEN_HEIGHT_FRACTION = 0.92;
/** In full screen a portrait screen's picture is at least this high for its width: its own aspect would leave it as small as it was. */
const FULLSCREEN_PORTRAIT = 1.25;
const STATS_EVERY_MS = 200;
const CHART_EVERY_MS = 600;

function context(plate: Plate, width: number, height: number, params: Params, seed: number,
  theme: Theme, thumbnail: boolean, onStats: (rows: Stat[]) => void,
  charts?: ReturnType<typeof chartFrames>, data?: (id: string) => DataTable | null,
  onOutcome?: (o: Outcome | null) => void,
  onOffer?: (id: string, text: string | null) => void): PlateContext {
  const ground = GROUNDS[theme];
  const fallback = String(plate.params.find((d) => d.key === 'palette')?.value ?? 'ember');
  let last = 0;
  return {
    width,
    height,
    params,
    seed,
    rnd: mulberry32(seed),
    theme,
    bg: ground.bg,
    fg: ground.fg,
    thumbnail,
    ...(data && !thumbnail ? { data } : {}),
    ...(onOutcome && !thumbnail ? { outcome: onOutcome } : {}),
    ...(onOffer && !thumbnail ? { offer: onOffer } : {}),
    ...(charts ? { noChart: charts.none } : {}),
    palette: () => lookupPalette(String(params.palette ?? fallback)),
    stats(rows: Stat[]) {
      if (thumbnail) return;
      const now = performance.now();
      if (now - last < STATS_EVERY_MS) return;
      last = now;
      onStats(rows);
    },
    chart(c: Chart) { charts?.chart(c); },
  };
}

function renderer(p: p5, plate: Plate) {
  return plate.mode === 'webgl' ? p.WEBGL : p.P2D;
}

export class Stage {
  private instance: p5 | null = null;
  private sim: Sim | null = null;
  private userPaused = false;
  private burst = 0;
  private visible = true;
  private readonly observer: IntersectionObserver;
  private readonly resizer: ResizeObserver;
  private mountedWidth = 0;

  /** `onWidthChange` fires when the host's width moves away from the mounted canvas width. */
  constructor(private readonly host: HTMLElement, onWidthChange: () => void) {
    this.observer = new IntersectionObserver((entries) => {
      this.visible = entries.some((e) => e.isIntersecting);
      this.sync();
    });
    this.observer.observe(host);
    let timer = 0;
    // one remount for a burst of changes, whichever of them asked for it
    const later = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(onWidthChange, 200);
    };
    this.resizer = new ResizeObserver(() => {
      const w = Math.floor(this.host.clientWidth);
      if (!this.instance || !w || Math.abs(w - this.mountedWidth) < 24) return;
      later();
    });
    this.resizer.observe(host);
    // the height cap is larger in full screen, where the width may not change at all: remount
    // only when the canvas would really be another size, never for the change alone
    this.onFullscreen = () => {
      if (!this.instance || !this.mountedPlate || !this.host.clientWidth) return;
      const s = this.size(this.mountedPlate);
      if (Math.abs(s.width - this.mountedWidth) >= 24 || Math.abs(s.height - this.mountedHeight) >= 2) later();
    };
    document.addEventListener('fullscreenchange', this.onFullscreen);
  }

  private mountedPlate: Plate | null = null;
  private mountedHeight = 0;

  private readonly onFullscreen: () => void;

  /** False while the host is hidden (zero width): mounting then would size the canvas wrong. */
  ready(): boolean {
    return this.host.clientWidth > 0;
  }

  size(plate: Plate): { width: number; height: number } {
    const width = Math.max(240, Math.floor(this.host.clientWidth));
    let height = Math.round(width / (plate.aspectAt?.(width) ?? plate.aspect));
    const full = inFullScreen(this.host);
    const cap = Math.round(window.innerHeight * (full ? FULLSCREEN_HEIGHT_FRACTION : MAX_HEIGHT_FRACTION));
    if (full && window.innerHeight > window.innerWidth) height = Math.max(height, Math.round(width * FULLSCREEN_PORTRAIT));
    if (height > cap) height = cap;
    return { width, height };
  }

  mount(plate: Plate, opts: MountOptions): void {
    this.unmount();
    this.userPaused = opts.paused;
    const { width, height } = opts.fit
      ? { width: Math.max(1, Math.floor(this.host.clientWidth)), height: Math.max(1, Math.floor(this.host.clientHeight)) }
      : this.size(plate);
    this.mountedWidth = width;
    this.mountedHeight = height;
    // a card sized by its host (fit) follows its host alone, never the full-screen cap
    this.mountedPlate = opts.fit ? null : plate;
    if (!opts.fit) this.host.style.height = `${height}px`;
    this.onLoopChange = opts.onLoopChange;
    // each chart is throttled on its own panel, so a plate's second chart is never dropped
    const charts = chartFrames({
      ready: keyedThrottle(CHART_EVERY_MS),
      draw: (c) => opts.onChart?.(c),
      keep: (panels) => opts.onPanels?.(panels),
    });
    this.instance = new p5((p: p5) => {
      const ctx: PlateContext = {
        ...context(plate, width, height, opts.params, opts.seed, opts.theme, false,
          opts.onStats, charts, opts.data, opts.onOutcome,
          opts.interactive === false ? undefined : opts.onOffer),
        ...(opts.interactive === false ? { interactive: false } : {}),
        ...(opts.arm ? { arm: opts.arm } : {}),
      };
      const sim = plate.create(p, ctx);
      this.sim = sim;
      const inside = () => p.mouseX >= 0 && p.mouseY >= 0 && p.mouseX < p.width
        && p.mouseY < p.height;
      p.setup = () => {
        const c = p.createCanvas(width, height, renderer(p, plate));
        c.elt.setAttribute('role', 'img');
        c.elt.setAttribute('aria-label', `${plate.title}: ${plate.summary}`);
        p.pixelDensity(opts.density ?? Math.min(2, window.devicePixelRatio || 1));
        c.elt.style.touchAction = touchFor(plate, sim, opts.interactive !== false);
        sim.setup();
        this.sync();
        keepTouch(p);
      };
      p.draw = () => {
        sim.draw();
        charts.end();
        if (this.burst > 0 && --this.burst === 0) this.sync();
      };
      if (opts.interactive === false) return;
      p.mousePressed = () => {
        if (sim.pressed && inside()) sim.pressed(p.mouseX, p.mouseY);
      };
      p.mouseDragged = () => {
        if (sim.dragged && inside()) sim.dragged(p.mouseX, p.mouseY);
      };
    }, this.host);
  }

  private onLoopChange: (running: boolean) => void = () => {};

  private sync(): void {
    const p = this.instance;
    if (!p) return;
    const run = shouldRun({ userPaused: this.userPaused, visible: this.visible, burst: this.burst });
    if (run && !p.isLooping()) p.loop();
    if (!run && p.isLooping()) p.noLoop();
    this.onLoopChange(run);
  }

  setPaused(paused: boolean): void {
    this.userPaused = paused;
    this.burst = 0;
    this.sync();
  }

  step(): void {
    if (!this.instance || !this.sim) return;
    this.userPaused = true;
    this.burst = 0;
    this.sync();
    this.sim.step?.();
    this.instance.redraw();
  }

  finish(): void {
    if (!this.instance || !this.sim?.finish) return;
    this.sim.finish();
    this.instance.redraw();
  }

  canReset(): boolean {
    return typeof this.sim?.reset === 'function';
  }

  reset(): void {
    if (!this.sim?.reset) return;
    this.sim.reset();
    // a paused plate runs a short burst so a progressive render can finish, then pauses again
    if (this.instance && !this.instance.isLooping()) {
      this.burst = RESET_BURST_FRAMES;
      this.sync();
    }
  }

  save(name: string): void {
    this.instance?.saveCanvas(name, 'png');
  }

  unmount(): void {
    this.burst = 0;
    this.sim?.dispose?.();
    this.instance?.remove();
    this.instance = null;
    this.sim = null;
    this.host.replaceChildren();
  }

  destroy(): void {
    this.unmount();
    this.observer.disconnect();
    this.resizer.disconnect();
    document.removeEventListener('fullscreenchange', this.onFullscreen);
  }
}

/**
 * Render one plate off screen for the gallery and resolve with a data URL. Thumbnails run one
 * at a time, so at most one extra WebGL context exists besides the live stage.
 */
export function thumbnail(plate: Plate, params: Params, seed: number, theme: Theme,
  width = 400, height = 250, signal?: AbortSignal): Promise<string> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) { reject(new DOMException('thumbnail cut', 'AbortError')); return; }
    const host = document.createElement('div');
    host.setAttribute('aria-hidden', 'true');
    host.style.cssText = 'position:fixed;left:-10000px;top:0;pointer-events:none;';
    document.body.append(host);
    const frames = plate.thumbnailFrames ?? 90;
    const chunk = 15;
    let done = 0;
    let instance: p5 | null = null;
    let sim: Sim | null = null;
    const finish = (fn: () => void) => {
      queueMicrotask(() => {
        sim?.dispose?.();
        instance?.remove();
        host.remove();
        fn();
      });
    };
    instance = new p5((p: p5) => {
      const ctx: PlateContext = {
        ...context(plate, width, height, params, seed, theme, true, () => {}),
        unseen: () => done < frames - 1,
      };
      const made = plate.create(p, ctx);
      sim = made;
      p.setup = () => {
        p.createCanvas(width, height, renderer(p, plate));
        p.pixelDensity(1);
        made.setup();
        keepTouch(p);
      };
      p.draw = () => {
        // cut between chunks: a render left running would take the frames of the page shown now
        if (signal?.aborted) {
          p.noLoop();
          finish(() => reject(new DOMException('thumbnail cut', 'AbortError')));
          return;
        }
        try {
          for (let k = 0; k < chunk && done < frames; k++, done++) {
            p.push();
            made.draw();
            p.pop();
          }
          if (done >= frames) {
            p.noLoop();
            const canvas = (p.drawingContext as CanvasRenderingContext2D).canvas;
            const url = canvas.toDataURL('image/webp', 0.86);
            finish(() => resolve(url));
          }
        } catch (err) {
          p.noLoop();
          finish(() => reject(err));
        }
      };
    }, host);
  });
}
