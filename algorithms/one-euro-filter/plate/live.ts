// The reader's own pointer, or their wrist by the camera, as the One Euro filter's input
// (korczis/algoglyph#71). The plate reads the pointer once a frame, as a sensor polls, and adds its
// seeded noise; the wrist (src/core/pose/, ADR 0037) brings its own noise, so none is added and
// nobody knows its truth. The kernel (./engine) filters the whole window again every frame, so a
// nudged cutoff redraws the same motion. Nothing here filters, and nothing is kept beyond the
// window or sent anywhere: the samples live in this object and leave with the page.
import { MIN_SCORE, type ArmInput, type ArmReading, type ArmView, type Side } from '../../../src/core/pose/arm';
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

/** Without a wrist for this long (ms) its track ends, and the next reading starts another. */
export const GAP_MS = 1000;

export const CAMERA: ArmInput = {
  param: 'input', value: 'camera',
  note: 'The plate filters the wrist the model reports, jitter and all. Nobody knows where the wrist truly was, so lag is counted behind the reported wrist, not behind the hand.',
};

/** One reading: the pointer as it was (the truth) and as the sensor reports it (raw). A wrist's truth is unknown: both are the reading. */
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

/** The wrist's track on a canvas of `width` × `height`, the camera's picture fitted into it. */
export class Wrist {
  trace = new Trace();
  private side: Side | null = null;

  constructor(private readonly width: number, private readonly height: number) {}

  /** Where a reading's wrist stands on the canvas (px). */
  place(r: ArmReading): { x: number; y: number } {
    const w = Math.min(this.width, this.height * r.aspect);
    const h = w / r.aspect;
    return { x: (this.width - w) / 2 + r.wrist.x * w, y: (this.height - h) / 2 + r.wrist.y * h };
  }

  /** Take the camera's last reading, once; the other arm, or a wrist lost for GAP_MS, starts a new track. */
  take(v: ArmView): void {
    const r = v.reading;
    if (!r || r.wrist.score < MIN_SCORE) return;
    const s = this.trace.samples;
    if (r.side !== this.side || (s.length && r.t - s[s.length - 1].t > GAP_MS)) this.trace = new Trace();
    this.side = r.side;
    const { x, y } = this.place(r);
    this.trace.add(r.t, x, y, 0, 0);
  }
}

/** What the plate says before the first wrist. */
export const waiting = (v: ArmView): string => (v.on ? 'Show your wrist to the camera' : 'Press “Use your camera” on this page');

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
 * The window's first WARM_MS is not measured. A wrist's reading never repeats exactly, so with
 * `noisy` it rests while it is slower than a move.
 */
export function measure(s: Sample[], fx: number[], fy: number[], noisy = false): Readouts {
  const n = s.length;
  const out: Readouts = { lag: NaN, rawJitter: NaN, outJitter: NaN, rate: NaN, moving: false };
  if (n < 2) return out;
  out.rate = ((n - 1) * 1000) / (s[n - 1].t - s[0].t);
  let lagSum = 0; let lagN = 0;
  let raw = 0; let filtered = 0; let restN = 0;
  let j = 0;
  let stillSince = s[0].t;
  for (let k = 1; k < n; k++) {
    while (s[j + 1].t <= s[k].t - SPEED_MS) j++;
    const dt = (s[k].t - s[j].t) / 1000;
    const vx = (s[k].tx - s[j].tx) / dt;
    const vy = (s[k].ty - s[j].ty) / dt;
    const v2 = vx * vx + vy * vy;
    const moving = v2 > MOVING_PX_S * MOVING_PX_S;
    if (noisy ? moving : s[k].tx !== s[k - 1].tx || s[k].ty !== s[k - 1].ty) stillSince = s[k].t;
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

  /** `draws` false: only the keys matter, so a finger on the picture still scrolls the page. */
  constructor(private readonly size: () => { width: number; height: number }, private readonly onKey: (key: string) => boolean, private readonly draws = true) {}

  attach(canvas: HTMLCanvasElement): void {
    const signal = this.off.signal;
    const before = (name: string) => canvas.getAttribute(name);
    const kept = { tabindex: before('tabindex'), keys: before('aria-keyshortcuts'), touch: canvas.style.touchAction };
    canvas.setAttribute('tabindex', '0');
    canvas.setAttribute('aria-keyshortcuts', Object.keys(NUDGE).join(' '));
    // a finger drawing on the picture moves the pointer, never the page
    if (this.draws) canvas.style.touchAction = 'none';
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
