// Every vertex of a graph plate or graph lab, with every ring around it, is drawn inside the canvas
// (#153: at 390 px the outer vertices of hamilton-path were half outside it). The engine fitted
// the vertices' centres to a box 8 px from a phone canvas's edge, where a vertex and its ring take
// up to 17. Read here on the calls the plates make, at the canvas sizes the page gives them at 390
// and 1440 px, and on the pure placement; the placement without its inset must be refused.
import { describe, expect, it } from 'vitest';
import { CATALOGUE, ENTRIES } from '../src/core/catalogue';
import { GROUNDS, palette } from '../src/core/palette';
import { defaults, type Plate, type PlateContext } from '../src/core/plate';
import { mulberry32 } from '../src/core/random';
import { GLYPH, nameAt, place, radius, reach } from '../src/engines/graph/place';
import { loadLab, loadPlate } from '../src/registry';
import { installBrowserStubs } from './support/p5-stub';

installBrowserStubs();

/** The canvas's width in the page at a 390 px and a 1440 px viewport. */
const CANVAS = { 390: 358, 1440: 720 } as const;
const VIEWPORTS = [390, 1440] as const;
const FRAMES = 240;

const PLATES = ENTRIES.filter((e) => e.engine === 'graph' && e.status === 'live').map((e) => e.id);
const LABS = CATALOGUE.labs.filter((l) => (l as { engine?: string }).engine === 'graph').map((l) => l.id);

/** Drive a plate and return how many circles it drew and the furthest any reached past an edge. */
function furthest(plate: Plate, width: number, onText?: (name: string, x: number, y: number, size: number) => void): { circles: number; over: number } {
  const height = Math.round(width / (plate.aspectAt?.(width) ?? plate.aspect));
  let circles = 0; let over = -Infinity; let weight = 1; let stroked = true; let size = 0;
  const p = new Proxy({}, {
    get(_t, key) {
      if (typeof key !== 'string') return undefined;
      if (/^[A-Z_]+$/.test(key)) return key;
      return (...a: number[]) => {
        if (key === 'strokeWeight') weight = a[0];
        if (key === 'stroke') stroked = true;
        if (key === 'noStroke') stroked = false;
        if (key === 'textSize') size = a[0];
        if (key === 'text') onText?.(String(a[0]), a[1], a[2], size);
        if (key !== 'circle') return;
        circles++;
        const r = a[2] / 2 + (stroked ? weight / 2 : 0);
        over = Math.max(over, r - a[0], r - a[1], a[0] + r - width, a[1] + r - height);
      };
    },
  });
  const params = { ...defaults(plate) };
  const pace = plate.params.find((d) => d.key === 'pace');
  if (pace?.kind === 'range') params.pace = pace.max;
  const ctx: PlateContext = {
    width, height, params, seed: 4242, rnd: mulberry32(4242), theme: 'dark',
    bg: GROUNDS.dark.bg, fg: GROUNDS.dark.fg, thumbnail: false,
    palette: () => palette(String(params.palette ?? 'spectral')), stats() {}, chart() {},
  };
  const sim = plate.create(p as never, ctx);
  sim.setup();
  for (let f = 0; f < FRAMES; f++) sim.draw();
  return { circles, over };
}

/** The names a plate writes, with their places and sizes. */
function namesOf(plate: Plate, width: number) {
  const out: { name: string; x: number; y: number; size: number }[] = [];
  furthest(plate, width, (name, x, y, size) => out.push({ name, x, y, size }));
  return out;
}

describe('a graph is drawn inside its canvas', () => {
  it('finds the graph plates and labs, hamilton-path among them', () => {
    expect(PLATES).toContain('hamilton-path');
    expect(LABS.length).toBeGreaterThan(0);
  });

  for (const vw of VIEWPORTS) {
    it.each(PLATES)(`plate %s keeps every vertex and ring on the canvas at ${vw} px`, async (id) => {
      const { circles, over } = furthest((await loadPlate(id))!, CANVAS[vw]);
      expect(circles).toBeGreaterThan(0);
      expect(over, 'px past the edge').toBeLessThanOrEqual(0);
    });

    it.each(LABS)(`lab %s keeps every vertex and ring on the canvas at ${vw} px`, async (id) => {
      const lab = await loadLab(id);
      if (!lab) return; // fewer live kernels than a lab needs: nothing is drawn
      const { circles, over } = furthest(lab, CANVAS[vw]);
      expect(circles).toBeGreaterThan(0);
      expect(over, 'px past the edge').toBeLessThanOrEqual(0);
    });
  }
});

describe('the placement', () => {
  /** The least distance from an outer vertex's centre to the canvas's edge. */
  const margin = (width: number, n: number, sized: boolean, room?: number) => {
    const height = Math.round((width * 9) / 16);
    const pad = Math.round(height * 0.04);
    const box = { x: pad, y: pad, w: width - 2 * pad, h: height - 2 * pad };
    const { scale, ox, oy } = place(box, room ?? pad, n, sized, 0, 16 / 9, 0, 1);
    return {
      rad: radius(box, n),
      edge: Math.min(ox, oy, width - ox - (16 / 9) * scale, height - oy - scale),
    };
  };

  it('keeps an outer vertex at least its reach from the edge, at every size', () => {
    for (const width of [240, ...Object.values(CANVAS), 1440]) for (const n of [2, 16, 60, 240]) {
      for (const sized of [false, true]) {
        const { rad, edge } = margin(width, n, sized);
        expect(edge, `${width} px, n=${n}`).toBeGreaterThanOrEqual(reach(rad, sized) - 1e-9);
      }
    }
  });

  it('refuses the placement before #153, which put a vertex nearer the edge than its radius', () => {
    // with all the room in the world nothing is moved in: the box's own edge, as it was
    const { rad, edge } = margin(CANVAS[390], 16, false, Infinity);
    expect(edge).toBeLessThan(rad);
  });
});

describe('a name', () => {
  const box = { x: 8, y: 8, w: 342, h: 185 }; // the canvas of a 390 px viewport, 358 by 201
  const at = (x: number, y: number, name = 'bortendra') => nameAt(box, 8, name, 11, x, y, 9);
  const half = (name: string) => (name.length * 11 * GLYPH) / 2;

  it('stays under its vertex where there is room', () => {
    expect(at(180, 100)).toEqual({ x: 180, y: 111 });
  });

  it('moves in from a side edge, and over a vertex at the bottom', () => {
    expect(at(17, 100).x - half('bortendra')).toBeCloseTo(0);
    expect(at(341, 100).x + half('bortendra')).toBeCloseTo(358);
    expect(at(180, 184).y).toBe(184 - 9 - 2 - 11);
    expect(at(180, 177).y + 11).toBeLessThanOrEqual(201);
  });

  it('is centred when it is wider than the canvas', () => {
    expect(at(17, 100, 'x'.repeat(80)).x).toBe(179);
  });

  it('is on the canvas for every vertex of the plate that writes names', async () => {
    const plate = (await loadPlate('union-find-entity-merge'))!;
    for (const vw of VIEWPORTS) {
      const texts = namesOf(plate, CANVAS[vw]);
      expect(texts.length).toBeGreaterThan(0);
      const h = Math.round(CANVAS[vw] / (plate.aspectAt?.(CANVAS[vw]) ?? plate.aspect));
      for (const t of texts) {
        const w = (t.name.length * t.size * GLYPH) / 2;
        expect(t.x - w, `${t.name} at ${vw} px`).toBeGreaterThanOrEqual(-1e-9);
        expect(t.x + w, `${t.name} at ${vw} px`).toBeLessThanOrEqual(CANVAS[vw] + 1e-9);
        expect(t.y + t.size, `${t.name} at ${vw} px`).toBeLessThanOrEqual(h + 1e-9);
      }
    }
  });
});
