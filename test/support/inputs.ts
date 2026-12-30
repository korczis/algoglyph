// What a plate takes from its reader, derived by running its code (korczis/algoglyph#69). A plate
// is mounted headless on a p5 that records every call, twice from the same seed: once left alone,
// once given an input. An input the plate takes makes the two runs differ (what it draws, its
// readouts or its parameters); an input it ignores leaves them equal, whatever handlers it has.
//   controls    every parameter that is not cosmetic, each proven to change the run
//   press, drag the stage's handlers (Sim.pressed, Sim.dragged) and a plate's own listeners alike
//   move        a pointer that only passes over the picture
//   orbit       p5's orbitControl: a drag turns the view, a wheel zooms it
//   keys        the keys a plate keeps from the page (preventDefault), by their KeyboardEvent.code
//   microphone  the browser is asked for sound; camera: the plate reads a camera frame; arm: it reads the live camera (ADR 0037)
// An input that only some settings take carries the first such setting in `at`.
// The clock is a counter, so a run sliced by time is the same run every time.
import { INPUT_KINDS, type InputKind, type Inputs } from '../../src/core/inputs';
import { palette as lookupPalette, GROUNDS } from '../../src/core/palette';
import { defaults, type ParamDef, type Params, type PlateCode, type PlateContext, type Sim, type Stat } from '../../src/core/plate';
import { mulberry32 } from '../../src/core/random';
import { installBrowserStubs } from './p5-stub';

type Listener = (e: unknown) => void;
type Listeners = Map<string, Listener[]>;

const WIDTH = 320;
const SEED = 4242;
/** Frames drawn before an input and after it. */
const BEFORE = 2;
const AFTER = 4;
/** Frames drawn first when an input takes effect only once the run has gone on. */
const LATER = 400;
/** Where the picture is pressed, as shares of its size: a grid, and off it, so no layout is missed. */
export const GRID: [number, number][] = [0.12, 0.31, 0.5, 0.69, 0.88]
  .flatMap((y) => [0.08, 0.2, 0.32, 0.44, 0.56, 0.68, 0.8, 0.92].map((x): [number, number] => [x, y]));
/** A few of those points, tried first: a picture answers most of them. */
const FEW = GRID.filter((_, i) => i % 7 === 3);
/** Points close enough to find a small handle (a charge, a corner), for a handler nothing answered. */
const FINE: [number, number][] = Array.from({ length: 24 * 32 }, (_, i) => [(i % 32 + 0.5) / 32, (Math.floor(i / 32) + 0.5) / 24]);
/** How far a drag goes, as a share of the picture. */
const PULL: [number, number][] = [[0.04, -0.05], [0.09, -0.11]];
/** Every key a reader may press that is not a modifier, by code, with the `key` it types. */
export const KEYS: [string, string][] = [
  ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((c): [string, string] => [`Key${c}`, c.toLowerCase()]),
  ...'0123456789'.split('').map((c): [string, string] => [`Digit${c}`, c]),
  ...['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter', 'Escape', 'Backspace', 'Delete', 'Home', 'End', 'PageUp', 'PageDown', 'Tab']
    .map((k): [string, string] => [k, k]),
  ['Space', ' '], ['Slash', '/'], ['Period', '.'], ['Comma', ','], ['Minus', '-'], ['Equal', '='],
];

/** A running hash of everything a run does. */
class Trace {
  h = 0x811c9dc5;
  add(s: string): void {
    let h = this.h;
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
    this.h = h >>> 0;
  }
  value(v: unknown): void {
    if (typeof v === 'number' || typeof v === 'string' || typeof v === 'boolean') this.add(`${v};`);
    else if (ArrayBuffer.isView(v)) {
      const a = v as unknown as ArrayLike<number>;
      for (let i = 0; i < (a.length ?? 0); i += 7) this.add(`${a[i]},`);
    } else if (Array.isArray(v)) for (const x of v) this.value(x);
    else if (v && typeof v === 'object' && 'data' in v) this.value(v.data);
  }
}

let clock = 0;
/** What the run now mounted records: calls, listeners, media asked for. */
let now: { trace: Trace; canvas: Listeners; page: Listeners; orbit: boolean; media: Media; charts: boolean } | null = null;

const listen = (to: () => Listeners | undefined) => (type: string, f: Listener) => {
  const map = to();
  if (map) map.set(type, [...(map.get(type) ?? []), f]);
};

interface Media { audio: boolean; pads: boolean }

class FakeElement extends EventTarget {
  style: Record<string, string> = {};
  dataset: Record<string, string> = {};
  tabIndex = -1;
  constructor(readonly record: Listeners | null) { super(); }
  addEventListener(type: string, f: never): void { if (this.record) listen(() => this.record!)(type, f); }
  getAttribute() { return null; }
  setAttribute() {}
  removeAttribute() {}
  closest() { return null; }
  focus() {}
  blur() {}
  setPointerCapture() {}
  getBoundingClientRect() { return { left: 0, top: 0, width: WIDTH, height: WIDTH }; }
}

/** The browser surfaces a plate reads, installed for one probe and taken away after it. */
function install(): () => void {
  installBrowserStubs();
  const g = globalThis as Record<string, unknown>;
  const kept = new Map<string, PropertyDescriptor | undefined>();
  const put = (name: string, value: unknown) => {
    kept.set(name, Object.getOwnPropertyDescriptor(g, name));
    Object.defineProperty(g, name, { value, configurable: true, writable: true });
  };
  put('window', { addEventListener: listen(() => now?.page), removeEventListener() {}, devicePixelRatio: 1 });
  // a canvas off the page (src/core/raster.ts): what a plate paints there is part of its picture
  put('document', { createElement: () => {
    const c = { width: 0, height: 0, getContext: () => recordingContext(() => now?.trace, c) };
    return c;
  } });
  put('Element', FakeElement);
  put('HTMLElement', FakeElement);
  const ask = async (c: { audio?: unknown }) => {
    if (now) now.media.audio ||= Boolean(c.audio);
    throw new Error('no device');
  };
  put('navigator', { mediaDevices: { getUserMedia: ask }, getGamepads: () => { if (now) now.media.pads = true; return []; }, userAgent: 'node' });
  put('AudioContext', class {});
  put('requestAnimationFrame', () => 0);
  const real = performance.now;
  performance.now = () => { clock += 0.001; return clock; };
  return () => {
    performance.now = real;
    for (const [name, d] of kept) if (d) Object.defineProperty(g, name, d); else delete g[name];
  };
}

/** A 2D context whose every call and property write is hashed; `canvas` is the one it draws on. */
function recordingContext(to: () => Trace | undefined, canvas: unknown): unknown {
  return new Proxy({}, {
    get: (_t, key) => {
      if (key === 'canvas') return canvas;
      if (key === 'createImageData') return (w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(Math.max(1, w * h * 4)) });
      if (key === 'measureText') return (s: string) => ({ width: String(s).length * 6 });
      if (typeof key === 'symbol') return undefined;
      return (...args: unknown[]) => { to()?.add(key); for (const a of args) to()?.value(a); return { addColorStop() {} }; };
    },
    set: (_t, key, v) => { to()?.add(String(key)); to()?.value(v); return true; },
  });
}

/** A p5 whose every call and property write is hashed; it draws nothing. */
function recorder(trace: Trace, canvas: FakeElement, seen: () => void): never {
  const context = recordingContext(() => trace, canvas);
  let name = '';
  const p: unknown = new Proxy(function noop() {}, {
    get(_t, key) {
      if (key === Symbol.toPrimitive) return () => NaN;
      if (key === 'then') return undefined;
      if (key === 'drawingContext') return context;
      if (key === 'pixels') return new Uint8ClampedArray(4);
      name = String(key);
      return p;
    },
    apply(_t, _this, args) {
      if (name === 'orbitControl') seen();
      trace.add(name);
      for (const a of args) trace.value(a);
      return p;
    },
    set(_t, key, v) { trace.add(String(key)); trace.value(v); return true; },
  });
  return p as never;
}

export interface Mounted {
  sim: Sim;
  canvas: Listeners;
  page: Listeners;
  orbit: () => boolean;
  /** Whether it has published a chart. */
  charts: () => boolean;
  media: Media;
  /** The parameters its code has read. */
  read: Set<string>;
  frames: (n: number) => void;
  /** Everything the run drew until now, as one number. */
  drawn: () => number;
  /** Everything the run did, with its readouts and its parameters; read once, at the end. */
  mark: () => number;
  close: () => void;
}

/** The plate mounted at its defaults with `over` applied, on the recording p5. */
function mountRecorded(plate: PlateCode, over: Params): Mounted {
  const read = new Set<string>();
  const values: Params = { ...defaults(plate as never), ...over };
  const params = new Proxy(values, { get(t, key) { read.add(String(key)); return t[key as string]; } });
  const trace = new Trace();
  const canvas: Listeners = new Map();
  const page: Listeners = new Map();
  const media: Media = { audio: false, pads: false };
  const rec = { trace, canvas, page, orbit: false, media, charts: false };
  now = rec;
  clock = 0;
  const ground = GROUNDS.dark;
  let rows: Stat[] = [];
  const ctx: PlateContext = {
    width: WIDTH, height: Math.round(WIDTH / (plate.aspectAt?.(WIDTH) ?? plate.aspect)), params, seed: SEED,
    rnd: mulberry32(SEED), theme: 'dark', bg: ground.bg, fg: ground.fg, thumbnail: false,
    palette: () => lookupPalette(String(params.palette ?? plate.params.find((d) => d.key === 'palette')?.value ?? 'ember')),
    stats(r) { rows = r; }, chart() { rec.charts = true; }, data: () => null, offer() {}, outcome() {},
  };
  // a plate may keep its last run by its seed (a race the reader left, a trace): a run of another
  // seed takes that place, so every probe starts from nothing
  plate.create(recorder(new Trace(), new FakeElement(null), () => {}), { ...ctx, seed: SEED + 1, params: { ...values }, rnd: mulberry32(SEED + 1) }).dispose?.();
  const sim = plate.create(recorder(trace, new FakeElement(canvas), () => { rec.orbit = true; }), ctx);
  sim.setup();
  return {
    sim, read, canvas, page, media, orbit: () => rec.orbit, charts: () => rec.charts,
    frames(n) { for (let i = 0; i < n; i++) { clock = Math.ceil(clock) + 16; sim.draw(); } },
    drawn: () => trace.h,
    mark() { trace.add(JSON.stringify([values, rows.map((r) => [r.label, r.value])])); return trace.h; },
    close() { sim.dispose?.(); now = null; },
  };
}

/** An event of a pointer or a key, as much of it as a plate reads. */
function event(over: Record<string, unknown>) {
  const e = {
    pointerId: 1, button: 0, buttons: 1, isPrimary: true, pointerType: 'mouse', target: null, repeat: false,
    metaKey: false, ctrlKey: false, altKey: false, shiftKey: false, taken: false,
    preventDefault() { e.taken = true; }, stopPropagation() {}, ...over,
  };
  return e;
}
const send = (from: Listeners, type: string, over: Record<string, unknown>): boolean => {
  const e = event(over);
  for (const f of from.get(type) ?? []) f(e);
  return e.taken;
};

type Gesture = (m: Mounted, x: number, y: number, w: number, h: number) => void;
const down: Gesture = (m, x, y) => { m.sim.pressed?.(x, y); send(m.canvas, 'pointerdown', { clientX: x, clientY: y }); };
const up: Gesture = (m, x, y) => { send(m.canvas, 'pointerup', { clientX: x, clientY: y }); };
const GESTURES: Record<'press' | 'drag' | 'move', Gesture> = {
  press(m, x, y, w, h) { down(m, x, y, w, h); m.frames(1); up(m, x, y, w, h); },
  drag(m, x, y, w, h) {
    down(m, x, y, w, h);
    let at: [number, number] = [x, y];
    for (const [dx, dy] of PULL) {
      at = [x + dx * w, y + dy * h];
      m.sim.dragged?.(at[0], at[1]);
      send(m.canvas, 'pointermove', { clientX: at[0], clientY: at[1] });
    }
    m.frames(1);
    up(m, at[0], at[1], w, h);
  },
  move(m, x, y) { send(m.canvas, 'pointermove', { clientX: x, clientY: y, buttons: 0 }); m.frames(1); },
};

type Gestured = keyof typeof GESTURES;

/** A run given a gesture: what it had drawn after each point, and its mark; or the point where it left `against`. */
interface Run { drawn: number[]; mark: number; left?: number }

/**
 * The run with `gesture` at every point of the grid; without one, over the same frames. Two traces that
 * differ once differ to the end, so a run held `against` another ends at the first point that tells them apart.
 */
function gestured(plate: PlateCode, over: Params, gesture: Gesture | null, before = BEFORE, points = GRID, against?: Run): Run {
  const m = mountRecorded(plate, over);
  try {
    m.frames(before);
    const h = Math.round(WIDTH / (plate.aspectAt?.(WIDTH) ?? plate.aspect));
    const drawn: number[] = [];
    for (const [i, [fx, fy]] of points.entries()) {
      if (gesture) gesture(m, fx * WIDTH, fy * h, WIDTH, h); else m.frames(1);
      drawn.push(m.drawn());
      if (against && drawn[i] !== against.drawn[i]) return { drawn, mark: NaN, left: i };
    }
    m.frames(AFTER);
    return { drawn, mark: m.mark() };
  } finally { m.close(); }
}

/** One of the fine points where `kind` acts and only a readout tells: the half that holds one, halved until it is one point. */
function caught(plate: PlateCode, over: Params, kind: Gestured, before: number): [number, number] {
  let points = FINE;
  while (points.length > 1) {
    const half = points.slice(0, points.length >> 1);
    const without = gestured(plate, over, kind === 'drag' ? GESTURES.press : null, before, half);
    points = gestured(plate, over, GESTURES[kind], before, half, without).mark !== without.mark ? half : points.slice(half.length);
  }
  return points[0];
}

/** The settings a probe visits: the defaults, then each select's other options one at a time. */
export function settings(defs: ParamDef[]): Params[] {
  const out: Params[] = [{}];
  for (const d of defs) {
    if (d.kind === 'select' && !d.cosmetic) for (const o of d.options) if (o.value !== d.value) out.push({ [d.key]: o.value });
  }
  return out;
}

/** Every two selects set together, for an input that needs both (a mode and its own option). */
function pairs(defs: ParamDef[]): Params[] {
  const one = settings(defs).slice(1);
  return one.flatMap((a, i) => one.slice(i + 1).filter((b) => Object.keys(b)[0] !== Object.keys(a)[0]).map((b) => ({ ...a, ...b })));
}

/** A setting in the words of the controls it sets: "Input: Your pointer, live". */
const says = (defs: ParamDef[], over: Params): string => Object.entries(over).map(([key, v]) => {
  const d = defs.find((x) => x.key === key);
  return `${d?.label ?? key}: ${(d?.kind === 'select' && d.options.find((o) => o.value === v)?.label) || v}`;
}).join(', ');

/**
 * What `plate` takes, by running it. `unanswered` collects the gestures the plate has a handler for
 * and that changed nothing anywhere: a dead handler, or one this probe cannot reach. Either way
 * "takes no input" would be a guess, so the caller refuses it.
 */
export function deriveInputs(plate: PlateCode, unanswered: Set<string> = new Set()): Inputs {
  const restore = install();
  try {
    const at: NonNullable<Inputs['at']> = {};
    const taken = new Set<InputKind>();
    const keys = new Set<string>();
    const later: InputKind[] = [];
    const handle: NonNullable<Inputs['handle']> = {};
    const take = (kind: InputKind, over: Params) => {
      if (taken.has(kind)) return;
      taken.add(kind);
      if (Object.keys(over).length) at[kind] = { set: over, says: says(plate.params, over) };
    };
    /** The gestures a mounted plate has a handler for and that nothing has answered yet. */
    const open = new Set<Gestured>();
    const prove = (over: Params, kinds: Gestured[], before = BEFORE, points = FEW) => {
      if (!kinds.length) return;
      const none = gestured(plate, over, null, before, points);
      if (points === FEW && none.mark !== gestured(plate, over, null, before, points).mark) throw new Error(`${plate.id}: two runs of seed ${SEED} differ, so no input can be judged`);
      const drags = kinds.includes('drag');
      const press = drags || kinds.includes('press') ? gestured(plate, over, GESTURES.press, before, points, drags ? undefined : none) : none;
      for (const k of kinds) {
        // a drag begins with a press, so it counts only for what it adds to one
        const base = k === 'drag' ? press : none;
        const ran = k === 'press' ? press : gestured(plate, over, GESTURES[k], before, points, base);
        if (ran.mark === base.mark) { open.add(k); continue; }
        open.delete(k);
        take(k, over);
        if (before !== BEFORE) later.push(k);
        if (points === FINE) handle[k] = ran.left === undefined ? caught(plate, over, k, before) : FINE[ran.left];
      }
    };
    for (const over of settings(plate.params)) {
      const m = mountRecorded(plate, over);
      m.frames(BEFORE);
      if (m.media.audio) take('microphone', over);
      if (m.media.pads) take('gamepad', over);
      if (m.orbit()) take('orbit', over);
      for (const [code, key] of KEYS) {
        if (![m.canvas, m.page].some((l) => send(l, 'keydown', { code, key }))) continue;
        take('keys', over);
        keys.add(code);
      }
      const has = (type: string) => m.canvas.has(type);
      const may = { press: Boolean(m.sim.pressed) || has('pointerdown'), drag: Boolean(m.sim.dragged) || has('pointermove'), move: has('pointermove') };
      m.close();
      prove(over, (Object.keys(may) as Gestured[]).filter((k) => may[k] && !taken.has(k)));
      // at the defaults a miss is looked at again all over the picture, before another setting is
      if (!Object.keys(over).length) prove(over, [...open], BEFORE, GRID);
    }
    // a press that nothing on the picture answered is, on a plate that takes a drag, how the drag begins,
    // and its pointermove listener is the drag's: neither is looked for any closer.
    // The price: a plate that takes a drag and has a very small press target too could be recorded without
    // its press. Such a plate declares it (PlateCode.press), and its word wins over the search.
    const left = () => [...open].filter((k) => k === 'drag' || !taken.has('drag'));
    // a handler nothing has answered yet: later in the run, then two selects at once
    prove({}, left(), LATER, GRID);
    for (const over of left().length ? pairs(plate.params) : []) prove(over, left());
    // then a small handle, in each setting in turn
    for (const over of settings(plate.params)) prove(over, left(), BEFORE, FINE);
    // one pointermove listener serves a drag and a passing pointer: answered by either, it is alive
    const pointer = taken.has('drag') || taken.has('move');
    for (const k of open) if (k === 'press' ? !taken.has('drag') : !pointer) unanswered.add(k);
    if (plate.press) taken.add('press');
    if (plate.camera) taken.add('camera');
    if (plate.arm) taken.add('arm');
    return {
      controls: plate.params.map(({ key, label, kind }) => ({ key, label, kind })),
      takes: INPUT_KINDS.filter((k) => taken.has(k)),
      ...(keys.size ? { keys: KEYS.map(([code]) => code).filter((c) => keys.has(c)) } : {}),
      ...(plate.camera ? { camera: plate.camera.data } : {}),
      ...(Object.keys(at).length ? { at } : {}),
      ...(later.length ? { later } : {}),
      ...(Object.keys(handle).length ? { handle } : {}),
    };
  } finally { restore(); }
}

/** Frames a run is given to reach the code that reads a control (its end reads `loop`). */
const READS_WITHIN = [AFTER, LATER, 3000];

/** The settings that end a run soonest: every pace and rate up, every size down. */
const fastest = (defs: ParamDef[]): Params => Object.fromEntries(defs.filter((d) => d.kind === 'range')
  .map((d) => [d.key, d.key === 'pace' || d.key === 'speed' ? (d as { max: number }).max : (d as { min: number }).min]));

/**
 * The controls whose value no code of the plate reads, in any setting visited, pressed and
 * dragged, up to the end of a run: declared, and ignored. A copy of all of them at once
 * (`{ ...params }`) reads each, so this refuses a dead control, never proves one matters.
 */
export function unreadControls(plate: PlateCode): string[] {
  const restore = install();
  try {
    let left = plate.params.map((d) => d.key);
    for (const frames of READS_WITHIN) {
      for (const over of frames === AFTER ? settings(plate.params) : [fastest(plate.params)]) {
        if (!left.length) return [];
        const m = mountRecorded(plate, over);
        try {
          for (const g of [GESTURES.press, GESTURES.drag]) g(m, WIDTH / 2, WIDTH / 3, WIDTH, WIDTH / 2);
          for (let f = 0; f < frames && left.length; f += AFTER) { m.frames(AFTER); left = left.filter((k) => !m.read.has(k)); }
        } finally { m.close(); }
      }
    }
    return left;
  } finally { restore(); }
}
/** Frames within which a plate that charts has drawn its first chart: the latest comes at frame 70. */
const CHARTS_WITHIN = 100;

/** Whether a run of the plate publishes a chart: at once in some setting, or within a while at the defaults. */
export function publishesChart(plate: PlateCode): boolean {
  const restore = install();
  const within = (over: Params, frames: number) => {
    const m = mountRecorded(plate, over);
    try {
      for (let f = 0; f < frames && !m.charts(); f++) m.frames(1);
      return m.charts();
    } finally { m.close(); }
  };
  try {
    return settings(plate.params).some((over) => within(over, BEFORE)) || within({}, CHARTS_WITHIN);
  } finally { restore(); }
}
