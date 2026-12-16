// The reader's own pointer as the One Euro filter's input (korczis/algoglyph#71). The plate reads
// the pointer once a frame, as a sensor polls, and adds its seeded noise; the kernel (./engine)
// filters the whole window again every frame, so a nudged cutoff redraws the same motion. Nothing
// here filters, and nothing is kept beyond the window or sent anywhere: the samples live in this
// object and leave with the page.
import type { ParamDef, Params, RangeParam } from '../../../src/core/plate';
import { snap } from '../../../src/core/share';
import type { FilterRequest } from './engine';

/** Milliseconds of samples the window keeps, and filters every frame. */
export const HISTORY_MS = 6000;
/** At most this many samples, whatever the display's rate (the kernel takes 4096). */
export const MAX_SAMPLES = 900;
/** Milliseconds of the trail drawn behind the pointer. */
export const TRAIL_MS = 1500;
/** The window's first second is the filter settling on its first sample: never measured. */
export const WARM_MS = 1000;
/** The truth's speed is its displacement over this much time (ms). */
export const SPEED_MS = 50;
/** A sample whose truth moves faster than this (px/s) is a moving one, measured for lag. */
export const MOVING_PX_S = 100;
/** A sample whose truth has stood still this long (ms) is at rest, measured for jitter. */
export const SETTLED_MS = 1000;
/** Samples closer in time than this (ms) are one sample: the clock did not advance. */
export const MIN_STEP_MS = 1;

/** One reading: the pointer as it was (the truth) and as the sensor reports it (raw). */
export interface Sample { t: number; tx: number; ty: number; x: number; y: number }

/** The window of samples, oldest first. */
export class Trace {
  readonly samples: Sample[] = [];

  /** Add a reading at `t` ms; false when the clock has not moved since the last one. */
  add(t: number, tx: number, ty: number, nx: number, ny: number): boolean {
    const last = this.samples[this.samples.length - 1];
    if (last && t - last.t < MIN_STEP_MS) return false;
    this.samples.push({ t, tx, ty, x: tx + nx, y: ty + ny });
    let drop = 0;
    while (drop < this.samples.length && (t - this.samples[drop].t > HISTORY_MS || this.samples.length - drop > MAX_SAMPLES)) drop++;
    if (drop) this.samples.splice(0, drop);
    return true;
  }

  /** The kernel's request for the whole window: x and y are two channels, time from its start. */
  request(params: Params): FilterRequest {
    const t0 = this.samples[0]?.t ?? 0;
    return {
      contract_version: 1,
      min_cutoff: Number(params.min_cutoff), beta: Number(params.beta), d_cutoff: Number(params.d_cutoff),
      t_ms: this.samples.map((s) => s.t - t0),
      channels: [this.samples.map((s) => s.x), this.samples.map((s) => s.y)],
    };
  }
}

export interface Readouts {
  /** How late the filtered point is on moving samples, in ms; NaN before any. */
  lag: number;
  /** RMS change per axis from one sample to the next at rest, raw and filtered (px); NaN before any rest. */
  rawJitter: number;
  outJitter: number;
  /** Samples a second over the window; NaN with fewer than two. */
  rate: number;
  /** Whether the truth moves at the newest sample. */
  moving: boolean;
}

/**
 * The readouts of a window and its filtered channels. Lag generalises the recording's to two
 * dimensions: the filtered point's distance behind the truth along the truth's velocity, over its
 * speed. Jitter is the recording's, per axis, over samples whose truth has rested SETTLED_MS.
 * The window's first WARM_MS is not measured.
 */
export function measure(s: Sample[], fx: number[], fy: number[]): Readouts {
  const n = s.length;
  const out: Readouts = { lag: NaN, rawJitter: NaN, outJitter: NaN, rate: NaN, moving: false };
  if (n < 2) return out;
  out.rate = ((n - 1) * 1000) / (s[n - 1].t - s[0].t);
  let lagSum = 0; let lagN = 0;
  let raw = 0; let filtered = 0; let restN = 0;
  let j = 0;
  let stillSince = s[0].t;
  for (let k = 1; k < n; k++) {
    if (s[k].tx !== s[k - 1].tx || s[k].ty !== s[k - 1].ty) stillSince = s[k].t;
    while (s[j + 1].t <= s[k].t - SPEED_MS) j++;
    const dt = (s[k].t - s[j].t) / 1000;
    const vx = (s[k].tx - s[j].tx) / dt;
    const vy = (s[k].ty - s[j].ty) / dt;
    const v2 = vx * vx + vy * vy;
    const moving = v2 > MOVING_PX_S * MOVING_PX_S;
    if (k === n - 1) out.moving = moving;
    if (s[k].t - s[0].t < WARM_MS) continue;
    if (moving) {
      lagSum += ((s[k].tx - fx[k]) * vx + (s[k].ty - fy[k]) * vy) / v2;
      lagN++;
    } else if (s[k].t - stillSince >= SETTLED_MS) {
      raw += (s[k].x - s[k - 1].x) ** 2 + (s[k].y - s[k - 1].y) ** 2;
      filtered += (fx[k] - fx[k - 1]) ** 2 + (fy[k] - fy[k - 1]) ** 2;
      restN += 2;
    }
  }
  if (lagN) out.lag = (1000 * lagSum) / lagN;
  if (restN) { out.rawJitter = Math.sqrt(raw / restN); out.outJitter = Math.sqrt(filtered / restN); }
  return out;
}

/** The arrows tune the filter while the picture has the keyboard: up and down the cutoff, left and right beta. */
export const NUDGE: Record<string, { key: string; dir: 1 | -1 }> = {
  ArrowUp: { key: 'min_cutoff', dir: 1 },
  ArrowDown: { key: 'min_cutoff', dir: -1 },
  ArrowRight: { key: 'beta', dir: 1 },
  ArrowLeft: { key: 'beta', dir: -1 },
};

/** Move the parameter a key names by one step of its slider, within its bounds; false for any other key. */
export function nudge(params: Params, defs: readonly ParamDef[], key: string): boolean {
  const n = NUDGE[key];
  const d = n && defs.find((p): p is RangeParam => p.key === n.key && p.kind === 'range');
  if (!d) return false;
  params[d.key] = snap(d, Number(params[d.key]) + n.dir * d.step);
  return true;
}

/**
 * The pointer over the canvas, in the canvas's own pixels, and the arrows while the canvas has the
 * keyboard. A press gives the canvas the keyboard; Tab reaches it too. Every attribute it sets is
 * put back when it lets go.
 */
export class Pointer {
  /** Where the pointer was last seen over the canvas; null before it has been. */
  at: { x: number; y: number } | null = null;
  private readonly off = new AbortController();
  private restore = () => {};

  constructor(private readonly size: () => { width: number; height: number }, private readonly onKey: (key: string) => boolean) {}

  attach(canvas: HTMLCanvasElement): void {
    const signal = this.off.signal;
    const before = (name: string) => canvas.getAttribute(name);
    const kept = { tabindex: before('tabindex'), keys: before('aria-keyshortcuts'), touch: canvas.style.touchAction };
    canvas.setAttribute('tabindex', '0');
    canvas.setAttribute('aria-keyshortcuts', Object.keys(NUDGE).join(' '));
    // a finger drawing on the picture moves the pointer, never the page
    canvas.style.touchAction = 'none';
    this.restore = () => {
      for (const [name, v] of [['tabindex', kept.tabindex], ['aria-keyshortcuts', kept.keys]] as const) {
        if (v === null) canvas.removeAttribute(name); else canvas.setAttribute(name, v);
      }
      canvas.style.touchAction = kept.touch;
    };
    const read = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      const { width, height } = this.size();
      this.at = { x: ((e.clientX - r.left) * width) / r.width, y: ((e.clientY - r.top) * height) / r.height };
    };
    canvas.addEventListener('pointermove', read, { signal });
    canvas.addEventListener('pointerdown', (e) => { read(e); canvas.focus({ preventScroll: true }); }, { signal });
    canvas.addEventListener('keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey || !this.onKey(e.key)) return;
      // the shell's arrows (the previous and next plate) and the page's scroll wait outside
      e.preventDefault();
      e.stopPropagation();
    }, { signal });
  }

  detach(): void {
    this.off.abort();
    this.restore();
  }
}
