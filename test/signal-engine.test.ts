// The signal engine records a kernel's run off the frame path (rule project.viz-component-layer):
// create() does none of the run, a slider drag (parameters changing every frame without a
// remount, as Alpine's x-model does on every input event) starts no re-record until the controls
// settle and costs a bounded frame, and the last finished run stays on screen until the run for
// the new settings is complete.
import { describe, expect, it } from 'vitest';
import { ENTRIES } from '../src/core/catalogue';
import { GROUNDS, palette as lookupPalette } from '../src/core/palette';
import type { Params, PlateContext, Stat } from '../src/core/plate';
import { mulberry32 } from '../src/core/random';
import { layout, Painter } from '../src/engines/signal/draw';
import { engine, SETTLE_FRAMES, STEPS_PER_FRAME } from '../src/engines/signal';
import { Meter, type Run, type SignalKernel } from '../src/engines/signal/trace';
import { installBrowserStubs, p5Stub } from './support/p5-stub';
import { KERNELS, kernelOf } from './support/signal-kernels';
import { textRecorder } from './support/text-recorder';

installBrowserStubs();

const live = ENTRIES.filter((e) => e.engine === 'signal' && e.status === 'live');
const DRAG = 30;

const cpuMs = () => { const u = process.cpuUsage(); return (u.user + u.system) / 1000; };

/** The kernel with its work counted: runs started, steps resumed, and the parameters of the last run. */
function counted(kernel: SignalKernel) {
  const c = { runs: 0, steps: 0, last: {} as Params };
  const k: SignalKernel = {
    ...kernel,
    run(params, seed, meter): Run {
      c.runs++;
      c.last = { ...params };
      const inner = kernel.run(params, seed, meter);
      return (function* steps() { for (const v of inner) { c.steps++; yield v; } })();
    },
  };
  return { c, k };
}

function context(aspect: number, params: Params, rows: { stats: Stat[] }): PlateContext {
  const ground = GROUNDS.dark;
  return {
    width: 400, height: Math.round(400 / aspect), params, seed: 4242, rnd: mulberry32(4242),
    theme: 'dark', bg: ground.bg, fg: ground.fg, thumbnail: false,
    palette: () => lookupPalette(String(params.palette ?? 'ember')),
    stats(s) { rows.stats = s; }, chart() {},
  };
}

const recording = (s: Stat[]) => s.some((r) => r.label === 'Recorded view' && /recording|so far/.test(r.value));

describe('signal engine: recording off the frame path', () => {
  for (const e of live) {
    const kernel = kernelOf(e.id);
    const ranges = (kernel.params ?? []).filter((d) => d.kind === 'range' && !d.rebuild);
    it(`${e.id}: create records nothing; a drag re-records once, after it settles`, () => {
      const { c, k } = counted(kernel);
      const code = engine.plate({ id: e.id, title: e.title, group: '' }, k);
      const params: Params = Object.fromEntries(code.params.map((d) => [d.key, d.value]));
      params.loop = false;
      const rows = { stats: [] as Stat[] };
      const sim = code.create(p5Stub(), context(code.aspect, params, rows));
      sim.setup();
      expect(c.steps, 'no step of the run inside create()').toBe(0);
      // counted work: no frame resumes more than STEPS_PER_FRAME steps of the run
      let most = 0;
      for (let f = 0; f < 5000 && (c.steps === 0 || recording(rows.stats)); f++) {
        const before = c.steps;
        sim.draw();
        most = Math.max(most, c.steps - before);
      }
      expect(most, 'steps resumed in one frame').toBeLessThanOrEqual(STEPS_PER_FRAME);
      expect(recording(rows.stats), 'the first run finishes').toBe(false);
      for (const d of ranges) {
        if (d.kind !== 'range') continue;
        const runs = c.runs;
        let worst = 0;
        // a drag back and forth across the whole range, a new value on every frame
        const steps = Math.round((d.max - d.min) / d.step);
        const stride = Math.max(1, Math.round(steps / (DRAG / 2)));
        let at = 0; let dir = 1;
        for (let f = 0; f < DRAG; f++) {
          if (at + dir * stride < 0 || at + dir * stride > steps) dir = -dir;
          at += dir * stride;
          params[d.key] = d.min + at * d.step;
          const t = cpuMs();
          sim.draw();
          worst = Math.max(worst, cpuMs() - t);
          expect(rows.stats.length, 'a finished run stays on screen').toBeGreaterThan(1);
        }
        expect(c.runs - runs, `${d.key}: no re-record while dragging`).toBe(0);
        // the controls settle: one re-record, spread over frames, the old run shown until it is done
        let frames = 0;
        for (; frames < 5000 && (c.runs === runs || rows.stats.some((r) => r.label === 'New settings')); frames++) {
          const t = cpuMs(); const before = c.steps;
          sim.draw();
          worst = Math.max(worst, cpuMs() - t);
          expect(c.steps - before, 'steps resumed in one frame').toBeLessThanOrEqual(STEPS_PER_FRAME);
          expect(rows.stats.some((r) => r.label === 'Recorded view' && r.value === 'recording'), 'never blank').toBe(false);
        }
        expect(c.runs - runs, `${d.key}: one re-record after the drag`).toBe(1);
        expect(frames, `${d.key}: it waits for the controls to settle`).toBeGreaterThanOrEqual(SETTLE_FRAMES);
        expect(c.last[d.key], `${d.key}: the run on screen is the one for the final setting`).toBe(params[d.key]);
        // the drag's time is the budget gate's to judge (test/budget/, calibrated CPU time);
        // a raw frame budget here failed the deploy of d40a563 at 42.2 ms on a loaded runner
        void worst;
      }
    });
  }
});

/** The alphas of a view too faint to see: the engine reads 0..255, so a share like 0.5 draws nothing. */
const faint = (v: unknown): number[] => (typeof v !== 'object' || v === null || ArrayBuffer.isView(v) || (Array.isArray(v) && typeof v[0] === 'number') ? []
  : Object.entries(v).flatMap(([k, x]) => (k === 'alpha' && typeof x === 'number' && x < 16 ? [x] : faint(x))));

describe('signal engine: every line a plate draws can be seen', () => {
  it('refuses a share of one where an alpha of 0..255 is read', () => {
    expect(faint({ panels: [{ lines: [{ pts: [0, 1], alpha: 0.5 }, { pts: [0, 1], alpha: 128 }] }] })).toEqual([0.5]);
  });
  for (const [id, kernel] of Object.entries(KERNELS)) {
    it(id, () => {
      const params = Object.fromEntries((kernel.params ?? []).map((d) => [d.key, d.value])) as Params;
      let views = 0;
      for (const view of kernel.run(params, 7, new Meter())) {
        if (!view) continue;
        expect(faint(view)).toEqual([]);
        if (++views === 2) break;
      }
      expect(views).toBeGreaterThan(0);
    });
  }
});

describe('signal engine: a panel\'s title on a phone', () => {
  // at 358 px, the canvas of a 390 px phone, a panel in a row of two is 173 px wide and a title of
  // direct-digital-synthesis ran over the panel beside it
  for (const e of live) {
    it(`${e.id}: stays inside its panel, on as many lines as it needs`, () => {
      const kernel = kernelOf(e.id);
      const params: Params = Object.fromEntries((kernel.params ?? []).map((d) => [d.key, d.value]));
      let view = null;
      for (const v of kernel.run(params, 4242, new Meter())) if (v) { view = v; break; }
      expect(view).not.toBeNull();
      const [W, H] = [358, Math.round(358 / (kernel.aspect ?? 16 / 9))];
      const { p, written } = textRecorder();
      const painter = new Painter(p, { width: W, height: H, thumbnail: false, bg: GROUNDS.dark.bg, fg: GROUNDS.dark.fg,
        palette: () => lookupPalette('spectral') } as unknown as PlateContext);
      const boxes = layout(view!.panels.length, W, H, view!.layout);
      view!.panels.forEach((panel, i) => {
        written.length = 0;
        painter.draw(panel, boxes[i]);
        const words = panel.title.split(' ');
        const lines: typeof written = [];
        for (let n = 0; n < words.length; n += lines.at(-1)!.text.split(' ').length) lines.push(written[lines.length]);
        expect(lines.map((l) => l.text).join(' ')).toBe(panel.title);
        for (const l of lines) {
          expect(l.right, `"${l.text}"`).toBeLessThanOrEqual(boxes[i].x + boxes[i].w);
          expect(l.y + l.size).toBeLessThan(boxes[i].y + boxes[i].h / 2);
        }
      });
    });
  }
});

describe('signal engine: the names of a spectrum\'s grid lines', () => {
  // the name of the highest line stands on it, at the top of the plot: at 0 dB of a spectrum that ends
  // at 5 dB or at 0 dB it ran into the title
  const spectra = live.map((e) => ({ e, view: [...kernelOf(e.id).run(Object.fromEntries((kernelOf(e.id).params ?? []).map((d) => [d.key, d.value])), 4242, new Meter())].find((v) => v)! }))
    .filter(({ view }) => view.panels.some((q) => q.kind === 'spectrum'));

  it('there are spectra to check', () => { expect(spectra.length).toBeGreaterThan(5); });

  for (const { e, view } of spectra) {
    it.each([358, 700, 1100])(`${e.id}: stay clear of the title at %i px, and in their order inside the panel`, (W) => {
      const H = Math.round(W / (kernelOf(e.id).aspect ?? 16 / 9));
      const { p, written } = textRecorder();
      const painter = new Painter(p, { width: W, height: H, thumbnail: false, bg: GROUNDS.dark.bg, fg: GROUNDS.dark.fg,
        palette: () => lookupPalette('spectral') } as unknown as PlateContext);
      const boxes = layout(view.panels.length, W, H, view.layout);
      view.panels.forEach((panel, i) => {
        if (panel.kind !== 'spectrum') return;
        written.length = 0;
        painter.draw(panel, boxes[i]);
        const first = written.findIndex((w) => /^-?\d+$/.test(w.text));
        const title = written[first - 1];
        expect(panel.title.endsWith(title.text)).toBe(true);
        const names = written.slice(first).filter((w) => /^-?\d+$/.test(w.text) && w.left === written[first].left);
        // a name is written from its foot up, the title from its head down
        for (const w of names) expect(w.y - w.size, `"${w.text}"`).toBeGreaterThanOrEqual(title.y + title.size);
        for (let k = 1; k < names.length; k++) expect(names[k].y).toBeLessThan(names[k - 1].y);
        expect(names[0].y).toBeLessThan(boxes[i].y + boxes[i].h);
        // the series are named on a line of their own under the axis: it stood on the panel's frame
        if (panel.series.length < 2) return;
        const legend = written.slice(-panel.series.length);
        expect(legend.map((w) => w.text)).toEqual(panel.series.map((q) => q.name).reverse());
        const axis = Math.max(...written.slice(first, -panel.series.length).filter((w) => /^[\d.]+k?$/.test(w.text) && w.left !== written[first].left).map((w) => w.y + w.size));
        for (const w of legend) {
          expect(w.y + w.size / 2, `"${w.text}"`).toBeLessThan(boxes[i].y + boxes[i].h);
          expect(w.y - w.size / 2, `"${w.text}"`).toBeGreaterThanOrEqual(axis - 1);
        }
      });
    });
  }
});
