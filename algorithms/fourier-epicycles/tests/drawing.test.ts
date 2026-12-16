// The reader's own curve (#73): a drawn stroke and a path entered with the keys become the
// declared input `path` (algorithms/fourier-epicycles/README.md, ADR 0010). Pixels map into the
// frame the plate draws in, a stroke is thinned to at most 64 points evenly along its length and
// tidied to three decimals inside the bound, its text passes the page's own parser and fits the
// link, every key does what the canvas's label says, and the plate runs on the table it is given.
import { describe, expect, it } from 'vitest';
import { optionValue, parseData, travels, type DataDecl, type DataTable } from '../../../src/core/data';
import { GROUNDS, palette as lookupPalette } from '../../../src/core/palette';
import type { Params, PlateContext, Stat } from '../../../src/core/plate';
import { mulberry32 } from '../../../src/core/random';
import {
  BIG_STEP, BOUND, drawable, frame, fromTable, keyEdit, MAX_ROWS, MAX_STROKE, pathLength, simplify,
  STEP, tidy, toCsv, toUnits, type Point,
} from '../plate/drawing';
import { fourierEpicycles, DRAW_LABEL } from '../plate/plate';
// @ts-expect-error -- plain ESM shared with the node tooling
import { loadCatalogue } from '../../../scripts/lib/catalogue.mjs';

const { model } = loadCatalogue(process.cwd()) as { model: { entries: { id: string; data?: DataDecl[] }[] } };
const decl = model.entries.find((e) => e.id === 'fourier-epicycles')!.data!.find((d) => d.id === 'path')!;

/** A circle of radius r drawn as a stroke of m pointer samples, closing on itself. */
const circle = (m: number, r = 1): Point[] =>
  Array.from({ length: m + 1 }, (_, i) => [r * Math.cos((2 * Math.PI * i) / m), r * Math.sin((2 * Math.PI * i) / m)]);

describe('fourier-epicycles drawing: pixels to points', () => {
  it('maps a pixel into the frame the plate draws its curves in', () => {
    const f = frame(800, 500);
    expect(f).toEqual({ cx: 400, cy: 250, scale: 180 });
    expect(toUnits(f, 400, 250)).toEqual([0, 0]);
    expect(toUnits(f, 580, 70)).toEqual([1, -1]);
    // beyond the bound a point stops at it: the declaration's min and max
    expect(toUnits(f, 0, 250)).toEqual([-2.222, 0]);
    expect(toUnits(frame(2000, 200), 2000, 200)).toEqual([BOUND, 1.389]);
  });

  it('tidies to three decimals inside the bound and never writes −0', () => {
    expect(tidy(0.12345)).toBe(0.123);
    expect(tidy(-0.0004)).toBe(0);
    expect(Object.is(tidy(-0.0004), 0)).toBe(true);
    expect(tidy(9)).toBe(BOUND);
    expect(tidy(-9)).toBe(-BOUND);
  });
});

describe('fourier-epicycles drawing: a stroke becomes the input', () => {
  it('keeps a short stroke as it is and thins a long one to 64 points along its length', () => {
    const few: Point[] = [[0, 0], [1, 0], [1, 1], [1, 1]];
    expect(simplify(few)).toEqual([[0, 0], [1, 0], [1, 1]]);
    const many = simplify(circle(500))!;
    expect(many.length).toBeLessThanOrEqual(MAX_STROKE);
    expect(many.length).toBeGreaterThan(MAX_STROKE - 3);
    // evenly spaced: every step the same length, to the three decimals kept
    const steps = many.slice(1).map((q, i) => Math.hypot(q[0] - many[i][0], q[1] - many[i][1]));
    const mean = steps.reduce((s, v) => s + v, 0) / steps.length;
    for (const s of steps) expect(Math.abs(s - mean)).toBeLessThan(0.01);
    // its ends are the stroke's ends
    expect(many[0]).toEqual([1, 0]);
    expect(pathLength(many)).toBeCloseTo(2 * Math.PI, 1);
  });

  it('refuses a tap and a stroke of fewer than three distinct points', () => {
    expect(simplify([[0, 0]])).toBeNull();
    expect(simplify([[0, 0], [0.5, 0.5], [0.5, 0.5]])).toBeNull();
    expect(simplify([[0, 0], [0.01, 0], [0.02, 0.01]])).toBeNull();
    expect(simplify([[0, 0], [0.4, 0], [0.4, 0.4]], 2)).toBeNull();
  });

  it('writes text the page parses back to the same points, and a drawn stroke fits the link', () => {
    const pts = simplify(circle(400, 2))!;
    const r = parseData(decl, toCsv(pts), 'csv');
    if (!r.ok) throw new Error(JSON.stringify(r.errors));
    expect(fromTable(r.table)).toEqual(pts);
    expect(r.table.canonical).toBe(toCsv(pts));
    expect(travels(decl, r.table)).toBe(true);
    expect(decl.rows.max).toBe(MAX_ROWS);
    expect(decl.columns.map((c) => [c.min, c.max])).toEqual([[-BOUND, BOUND], [-BOUND, BOUND]]);
  });

  it('calls a set of points drawable only when it has three and some length', () => {
    expect(drawable(null)).toBe(false);
    expect(drawable([[0, 0], [1, 1]])).toBe(false);
    expect(drawable([[1, 1], [1, 1], [1, 1]])).toBe(false);
    expect(drawable([[0, 0], [1, 0], [0, 1]])).toBe(true);
  });
});

describe('fourier-epicycles drawing: the keys (WCAG 2.1.1)', () => {
  const at = (pen: Point, points: Point[], ...keys: [string, boolean?][]) => {
    let r = { pen, points, withdraw: false };
    for (const [k, shift] of keys) r = keyEdit(r.pen, r.points, k, !!shift) ?? r;
    return r;
  };

  it('moves the pen by a step, and by five with Shift; Home centres it', () => {
    expect(keyEdit([0, 0], [], 'ArrowRight', false)!.pen).toEqual([STEP, 0]);
    expect(keyEdit([0, 0], [], 'ArrowLeft', false)!.pen).toEqual([-STEP, 0]);
    expect(keyEdit([0, 0], [], 'ArrowUp', false)!.pen).toEqual([0, -STEP]);
    expect(keyEdit([0, 0], [], 'ArrowDown', true)!.pen).toEqual([0, BIG_STEP]);
    expect(BIG_STEP).toBeCloseTo(5 * STEP, 12);
    expect(keyEdit([1, 1], [], 'Home', false)!.pen).toEqual([0, 0]);
    expect(at([2.4, 0], [], ['ArrowRight', true]).pen).toEqual([BOUND, 0]);
  });

  it('adds the pen with Enter or Space, once per place, and takes the last back with Backspace', () => {
    const r = at([0, 0], [], ['Enter'], ['Enter'], ['ArrowRight', true], [' '], ['ArrowDown', true], ['Enter']);
    expect(r.points).toEqual([[0, 0], [0.25, 0], [0.25, 0.25]]);
    expect(drawable(r.points)).toBe(true);
    expect(at(r.pen, r.points, ['Backspace']).points).toEqual([[0, 0], [0.25, 0]]);
    expect(at([0, 0], [], ['Backspace']).points).toEqual([]);
  });

  it('withdraws the drawing with Delete or Escape', () => {
    for (const k of ['Delete', 'Escape']) {
      expect(keyEdit([0.5, 0.5], [[0, 0], [1, 0], [0, 1]], k, false)).toEqual({ pen: [0.5, 0.5], points: [], withdraw: true });
    }
  });

  it('leaves every other key to the page, and stops adding at the declared row limit', () => {
    for (const k of ['r', 'd', 'Tab', 'f', 'PageDown']) expect(keyEdit([0, 0], [], k, false)).toBeNull();
    const full: Point[] = Array.from({ length: MAX_ROWS }, (_, i) => [0, i / 1000]);
    expect(keyEdit([1, 1], full, 'Enter', false)!.points).toBe(full);
  });

  it('names every key in the canvas label the page reads out', () => {
    for (const word of ['arrows', 'Shift', 'Enter', 'Space', 'Backspace', 'Home', 'Delete', 'Escape', 'pointer']) {
      expect(DRAW_LABEL).toContain(word);
    }
  });
});

describe('fourier-epicycles drawing: the plate runs on the table it is given', () => {
  /** A p5 that records nothing, and a context whose `data` returns the table. */
  function run(params: Params, table: DataTable | null): Stat[] {
    let rows: Stat[] = [];
    const ground = GROUNDS.dark;
    const ctx: PlateContext = {
      width: 800, height: 500, params, seed: 4242, rnd: mulberry32(4242), theme: 'dark', bg: ground.bg, fg: ground.fg,
      thumbnail: false, interactive: false, palette: () => lookupPalette('ember'), stats: (r) => { rows = r; }, chart: () => {},
      data: (id) => (id === 'path' ? table : null),
    };
    const p = new Proxy({}, { get: (_, k) => (k === 'CLOSE' ? 'close' : () => {}) }) as never;
    const sim = fourierEpicycles.create(p, ctx);
    sim.setup();
    sim.draw();
    return rows;
  }
  const params = (shape: string): Params => ({ shape, samples: '64', terms: 64, speed: 1, circles: true, target: true, palette: 'ember' });

  it('reads a triangle from the link and redraws it exactly with every term', () => {
    const r = parseData(decl, 'x,y\n0,-1\n1,1\n-1,1', 'csv');
    if (!r.ok) throw new Error('refused');
    const rows = run(params(optionValue('path')), r.table);
    expect(rows[0]).toEqual({ label: 'Input', value: 'your data, 3 points' });
    expect(rows.find((s) => s.label === 'RMS error / size')!.value).toBe('0.00 %');
  });

  it('runs the chosen curve when the select does not pick the drawing', () => {
    const rows = run(params('heart'), null);
    expect(rows.some((s) => s.label === 'Input')).toBe(false);
  });

  it('reads 0 % for a curve of no size rather than 0 / 0', () => {
    const r = parseData(decl, 'x,y\n0,0\n0,0\n0,0', 'csv');
    if (!r.ok) throw new Error('refused');
    const rows = run(params(optionValue('path')), r.table);
    expect(rows.find((s) => s.label === 'RMS error / size')!.value).toBe('0.00 %');
    expect(rows.find((s) => s.label === 'largest circle')!.value).toMatch(/r = 0\.000$/);
  });
});
