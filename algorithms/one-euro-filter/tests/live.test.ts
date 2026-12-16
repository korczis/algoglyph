// one-euro-filter, live: the reader's pointer as the filter's input (korczis/algoglyph#71). The
// window, its readouts, the arrows and the pointer on a canvas that is an EventTarget, then the
// plate driven by pointer events. References come from outside the code under test: a truth
// delayed by a known time, an alternating noise of known RMS, and the first-order low-pass's
// closed forms (time constant 1/(2π f), white noise kept α/√(2 − α)).
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GROUNDS, palette as lookupPalette } from '../../../src/core/palette';
import type { Params, PlateContext, Stat } from '../../../src/core/plate';
import { mulberry32 } from '../../../src/core/random';
import { HISTORY_MS, MAX_SAMPLES, measure, nudge, Pointer, Trace, WARM_MS, type Sample } from '../plate/live';
import plate from '../plate/plate';
import { installBrowserStubs, p5Stub } from '../../../test/support/p5-stub';

installBrowserStubs();

/** A canvas as far as the pointer needs one: events, attributes, a box, focus. */
class FakeCanvas extends EventTarget {
  attrs = new Map<string, string>([['role', 'img']]);
  style = { touchAction: 'auto' };
  focused = 0;
  constructor(private readonly box = { left: 10, top: 20, width: 400, height: 250 }) { super(); }
  getAttribute(n: string) { return this.attrs.get(n) ?? null; }
  setAttribute(n: string, v: string) { this.attrs.set(n, v); }
  removeAttribute(n: string) { this.attrs.delete(n); }
  getBoundingClientRect() { return this.box; }
  focus() { this.focused++; }
}

const event = (type: string, props: Record<string, unknown>) => Object.assign(new Event(type, { cancelable: true }), props);

afterEach(() => { vi.restoreAllMocks(); });

describe('one-euro-filter live: the window', () => {
  it('keeps a reading only when the clock moves, and drops what is older than the window', () => {
    const tr = new Trace();
    expect(tr.add(0, 1, 2, 0.5, -0.5)).toBe(true);
    expect(tr.add(0.5, 9, 9, 0, 0)).toBe(false);
    expect(tr.samples).toEqual([{ t: 0, tx: 1, ty: 2, x: 1.5, y: 1.5 }]);
    for (let t = 16; t <= HISTORY_MS + 500; t += 16) tr.add(t, t, 0, 0, 0);
    const s = tr.samples;
    expect(s[s.length - 1].t - s[0].t).toBeLessThanOrEqual(HISTORY_MS);
    expect(s[0].t).toBeGreaterThan(400);
    const dense = new Trace();
    for (let t = 0; t < 2000; t += 2) dense.add(t, 0, 0, 0, 0);
    expect(dense.samples).toHaveLength(MAX_SAMPLES);
    expect(dense.samples[MAX_SAMPLES - 1].t).toBe(1998);
  });

  it('asks the kernel for x and y as two channels, its time from the window start', () => {
    const tr = new Trace();
    tr.add(1000, 1, 2, 0, 0);
    tr.add(1020, 3, 4, 1, 1);
    expect(tr.request({ min_cutoff: 2, beta: 0.01, d_cutoff: 1 })).toEqual({
      contract_version: 1, min_cutoff: 2, beta: 0.01, d_cutoff: 1, t_ms: [0, 20], channels: [[1, 4], [2, 5]],
    });
    expect(new Trace().request({ min_cutoff: 1, beta: 0, d_cutoff: 1 }).t_ms).toEqual([]);
  });

  it('reads a truth delayed by 40 ms as 40 ms of lag, in any direction', () => {
    for (const [ux, uy] of [[1, 0], [0, -1], [0.6, 0.8]]) {
      const s: Sample[] = [];
      for (let k = 0; k < 180; k++) {
        const t = (k * 1000) / 60;
        s.push({ t, tx: 300 * ux * (t / 1000), ty: 300 * uy * (t / 1000), x: 0, y: 0 });
      }
      const fx = s.map((q) => 300 * ux * ((q.t - 40) / 1000));
      const fy = s.map((q) => 300 * uy * ((q.t - 40) / 1000));
      const m = measure(s, fx, fy);
      expect(m.lag).toBeCloseTo(40, 6);
      expect(m.moving).toBe(true);
      expect(m.rate).toBeCloseTo(60, 6);
      expect(m.rawJitter).toBeNaN();
    }
  });

  it('reads jitter at rest per axis, only once the truth has rested a second past the warm-up', () => {
    const s: Sample[] = [];
    for (let k = 0; k < 240; k++) {
      const a = k % 2 ? 3 : -3;
      s.push({ t: k * 10, tx: 50, ty: 50, x: 50 + a, y: 50 - a });
    }
    const flat = s.map(() => 50);
    const m = measure(s, flat, flat);
    // the change from one sample to the next is 6 px on each axis
    expect(m.rawJitter).toBeCloseTo(6, 9);
    expect(m.outJitter).toBe(0);
    expect(m.moving).toBe(false);
    expect(m.lag).toBeNaN();
    // under the warm-up nothing is measured yet
    const early = measure(s.slice(0, WARM_MS / 10), flat, flat);
    expect(early.rawJitter).toBeNaN();
    expect(measure(s.slice(0, 1), flat, flat)).toEqual({ lag: NaN, rawJitter: NaN, outJitter: NaN, rate: NaN, moving: false });
  });
});

describe('one-euro-filter live: the arrows and the pointer', () => {
  it('nudges min_cutoff and beta by one slider step, within their bounds', () => {
    const params: Params = { min_cutoff: 1, beta: 0.007 };
    expect(nudge(params, plate.params, 'ArrowUp')).toBe(true);
    expect(params.min_cutoff).toBe(1.1);
    nudge(params, plate.params, 'ArrowDown'); nudge(params, plate.params, 'ArrowDown');
    expect(params.min_cutoff).toBe(0.9);
    nudge(params, plate.params, 'ArrowRight');
    expect(params.beta).toBe(0.008);
    nudge(params, plate.params, 'ArrowLeft'); nudge(params, plate.params, 'ArrowLeft');
    expect(params.beta).toBe(0.006);
    const edge: Params = { min_cutoff: 10, beta: 0 };
    nudge(edge, plate.params, 'ArrowUp'); nudge(edge, plate.params, 'ArrowLeft');
    expect(edge).toEqual({ min_cutoff: 10, beta: 0 });
    expect(nudge(edge, plate.params, 'KeyR')).toBe(false);
    expect(nudge(edge, [], 'ArrowUp')).toBe(false);
  });

  it('reads the pointer in the canvas pixels, takes the arrows, and puts everything back', () => {
    const canvas = new FakeCanvas();
    const keys: string[] = [];
    const ptr = new Pointer(() => ({ width: 800, height: 500 }), (k) => { keys.push(k); return k.startsWith('Arrow'); });
    ptr.attach(canvas as unknown as HTMLCanvasElement);
    expect(canvas.attrs.get('tabindex')).toBe('0');
    expect(canvas.attrs.get('aria-keyshortcuts')).toBe('ArrowUp ArrowDown ArrowRight ArrowLeft');
    expect(canvas.style.touchAction).toBe('none');
    expect(ptr.at).toBeNull();
    canvas.dispatchEvent(event('pointermove', { clientX: 210, clientY: 145 }));
    expect(ptr.at).toEqual({ x: 400, y: 250 });
    canvas.dispatchEvent(event('pointerdown', { clientX: 10, clientY: 20 }));
    expect(ptr.at).toEqual({ x: 0, y: 0 });
    expect(canvas.focused).toBe(1);
    const up = event('keydown', { key: 'ArrowUp' });
    const stop = vi.spyOn(up, 'stopPropagation');
    canvas.dispatchEvent(up);
    expect(up.defaultPrevented).toBe(true);
    expect(stop).toHaveBeenCalled();
    const space = event('keydown', { key: ' ' });
    canvas.dispatchEvent(space);
    expect(space.defaultPrevented).toBe(false);
    const ctrl = event('keydown', { key: 'ArrowLeft', ctrlKey: true });
    canvas.dispatchEvent(ctrl);
    expect(ctrl.defaultPrevented).toBe(false);
    expect(keys).toEqual(['ArrowUp', ' ']);
    ptr.detach();
    expect([...canvas.attrs.keys()]).toEqual(['role']);
    expect(canvas.style.touchAction).toBe('auto');
    canvas.dispatchEvent(event('pointermove', { clientX: 410, clientY: 270 }));
    expect(ptr.at).toEqual({ x: 0, y: 0 });
    // attributes the canvas already had are restored, not removed
    const own = new FakeCanvas();
    own.attrs.set('tabindex', '-1');
    own.attrs.set('aria-keyshortcuts', 'F');
    const again = new Pointer(() => ({ width: 1, height: 1 }), () => false);
    again.attach(own as unknown as HTMLCanvasElement);
    again.detach();
    expect(own.attrs.get('tabindex')).toBe('-1');
    expect(own.attrs.get('aria-keyshortcuts')).toBe('F');
  });
});

describe('one-euro-filter live: the plate on pointer events', () => {
  let clock = 0;
  function mount(params: Params, opts: { thumbnail?: boolean; interactive?: boolean } = {}) {
    let rows: Stat[] = [];
    const canvas = new FakeCanvas({ left: 0, top: 0, width: 800, height: 500 });
    const base = p5Stub() as unknown as Record<string | symbol, unknown>;
    const p = new Proxy(base, { get: (t, k) => (k === 'drawingContext' ? { canvas } : t[k]) });
    const ctx: PlateContext = {
      width: 800, height: 500, params: { ...Object.fromEntries(plate.params.map((d) => [d.key, d.value])), input: 'pointer', ...params },
      seed: 4242, rnd: mulberry32(4242), theme: 'dark', ...GROUNDS.dark, thumbnail: opts.thumbnail ?? false,
      ...(opts.interactive === false ? { interactive: false } : {}),
      palette: () => lookupPalette('ember'), stats: (r) => { rows = r; }, chart() {},
    };
    vi.spyOn(performance, 'now').mockImplementation(() => clock);
    const sim = plate.create(p as never, ctx);
    sim.setup();
    const read = (label: string) => rows.find((r) => r.label === label)?.value;
    const at = (x: number, y: number) => canvas.dispatchEvent(event('pointermove', { clientX: x, clientY: y }));
    /** One frame at 60 Hz with the pointer at (x, y). */
    const frame = (x: number, y: number) => { at(x, y); clock += 1000 / 60; sim.draw(); };
    return { sim, ctx, canvas, read, frame };
  }

  it('waits for the pointer, then trails a steady move by one time constant with beta = 0', () => {
    clock = 0;
    const h = mount({ beta: 0, noise: 0, min_cutoff: 1 });
    h.sim.draw();
    expect(h.read('Input')).toBe('waiting for the pointer');
    // 3 s at 200 px/s, the first second the window's warm-up
    for (let k = 0; k <= 180; k++) h.frame(100 + (200 * k) / 60, 250);
    expect(h.read('Input')).toBe('your pointer, live');
    expect(Number.parseFloat(h.read('Lag on moves')!)).toBeCloseTo(1000 / (2 * Math.PI), -0.5);
    expect(h.read('Sample rate')).toBe('60 Hz');
    expect(h.read('Samples')).toBe('181');
    expect(h.read('Jitter kept')).toBe('—');
    h.sim.dispose!();
    expect(h.canvas.attrs.has('tabindex')).toBe(false);
  });

  it('keeps α/√(2 − α) of the noise at rest, and Up filters the same window again at the new cutoff', () => {
    clock = 0;
    const h = mount({ beta: 0, noise: 8, min_cutoff: 1 });
    for (let k = 0; k < 330; k++) h.frame(300, 200);
    const alpha = 1 / (1 + 60 / (2 * Math.PI));
    const kept = Number.parseFloat(h.read('Jitter kept')!);
    expect(Math.abs(kept - (100 * alpha) / Math.sqrt(2 - alpha))).toBeLessThan(1.5);
    expect(Number.parseFloat(h.read('Jitter at rest, raw')!)).toBeGreaterThan(8);
    expect(h.read('Lag on moves')).toBe('—');
    // ten presses: 1 Hz to 2 Hz, the next frame filters the whole window again at 2 Hz
    for (let i = 0; i < 10; i++) h.canvas.dispatchEvent(event('keydown', { key: 'ArrowUp' }));
    expect(h.ctx.params.min_cutoff).toBe(2);
    h.frame(300, 200);
    const alpha2 = 1 / (1 + 60 / (4 * Math.PI));
    expect(Math.abs(Number.parseFloat(h.read('Jitter kept')!) - (100 * alpha2) / Math.sqrt(2 - alpha2))).toBeLessThan(2.5);
  });

  it('says why the kernel refuses, and replays the recording where nobody points', () => {
    clock = 0;
    const bad = mount({ min_cutoff: 0 });
    bad.frame(10, 10);
    expect(bad.read('Refused')).toMatch(/^invalid_input: /);
    for (const opts of [{ thumbnail: true }, { interactive: false }]) {
      const h = mount({}, opts);
      h.sim.draw();
      expect(h.sim.pace!().kind).toBe('replay');
      expect(h.canvas.attrs.has('tabindex')).toBe(false);
    }
  });

  it('listens to nothing where the canvas is not an event target (a node run)', () => {
    clock = 0;
    const sim = plate.create(p5Stub(), {
      width: 800, height: 500, params: { ...Object.fromEntries(plate.params.map((d) => [d.key, d.value])), input: 'pointer' },
      seed: 1, rnd: mulberry32(1), theme: 'light', ...GROUNDS.light, thumbnail: false,
      palette: () => lookupPalette('ember'), stats() {}, chart() {},
    });
    sim.setup();
    sim.draw();
    sim.dispose!();
    expect(plate.params.find((d) => d.key === 'speed')!.when).toEqual({ key: 'input', values: ['recording'] });
  });
});
