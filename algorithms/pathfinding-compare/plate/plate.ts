// Dijkstra against A* on one grid: predict, run both, change the map and run again. The searches
// are the Rust kernel's (capability algoglyph.pathfinding.compare, through ./engine); this plate
// builds the request from its parameters, asks for the trace once, and replays both traces under
// one pace, a shared step moving each unfinished search by at most one processed cell.
import { mix, ramp, type RGB } from '../../../src/core/palette';
import { num, str, type PlateCode, type Stat } from '../../../src/core/plate';
import { Pacer, paceParam } from '../../../src/core/pace';
import { compare, type CompareResult } from './engine';
import { outcome, QUESTIONS } from './explain';
import { FRONTIER, PROCESSED, Replay } from './replay';
import { GOAL_X, HEIGHT, MAPS, request, START, WIDTH, type Heuristic, type MapKind } from './scenario';

/**
 * The factor a panel's title and counter are drawn at so that both, with a gap of half a title
 * height between them, fit `width`: 1 when they already fit, never below 0.5.
 */
export function headerScale(titleWidth: number, counterWidth: number, titleH: number, width: number): number {
  const need = titleWidth + counterWidth + titleH * 0.5;
  return need <= width ? 1 : Math.max(0.5, width / need);
}

/** WCAG relative luminance of an sRGB colour. */
const luminance = (c: RGB) => {
  const [r, g, b] = c.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** The WCAG contrast ratio of two colours, 1 to 21. */
export function contrast(a: RGB, b: RGB): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * `colour` moved towards `fg` until it stands at least 3:1 off `bg` (WCAG 1.4.11): the palette's
 * bright end, which marks the queue, vanished on the light theme's paper.
 */
export function legible(colour: RGB, bg: RGB, fg: RGB): RGB {
  for (let t = 0; t < 1; t += 0.1) {
    const c = mix(colour, fg, t);
    if (contrast(c, bg) >= 3) return c;
  }
  return fg;
}

/** Canvases narrower than this stack the two grids; wider ones put them side by side. */
export const STACK_BELOW = 640;
const WIDE = 2.3;
// tall enough that a phone's grids take the canvas's whole width
const TALL = 0.64;
// the widest counter a run can show: the header's size is fixed by it, so it never changes mid-run
const WIDEST_COUNTER = `processed ${WIDTH * HEIGHT} · queue 99`;

const ESTIMATE: Record<Heuristic, string> = { manhattan: 'Manhattan distance', zero: 'h = 0' };
const SHORT: Record<Heuristic, string> = { manhattan: 'Manhattan', zero: 'h = 0' };

const costText = (r: Replay) => !r.done ? 'searching…'
  : r.run.status === 'found' ? `${r.run.cost} moves` : 'no path';

export const pathfindingCompare: PlateCode = {
  id: 'pathfinding-compare',
  mode: '2d',
  aspect: WIDE,
  aspectAt: (width) => (width < STACK_BELOW ? TALL : WIDE),
  thumbnailFrames: 140,
  predict: QUESTIONS,
  params: [
    { kind: 'select', key: 'map', label: 'Map', value: 'wall', rebuild: true, options: MAPS },
    // every row of the wall can be the passage: row 6 is the straight line between start and goal
    { kind: 'range', key: 'gap', label: 'Passage row', min: 0, max: HEIGHT - 1, step: 1, value: 2,
      rebuild: true, when: { key: 'map', values: ['wall'] },
      hint: `Row ${START[1]} is the straight line from the start to the goal.` },
    { kind: 'range', key: 'goal', label: 'Goal row', min: 0, max: HEIGHT - 1, step: 1, value: 6,
      rebuild: true },
    { kind: 'select', key: 'heuristic', label: 'A* estimate (h)', value: 'manhattan', rebuild: true,
      options: [{ value: 'manhattan', label: ESTIMATE.manhattan }, { value: 'zero', label: ESTIMATE.zero }],
      hint: 'With h = 0, A* orders its queue by the cost so far alone, exactly as Dijkstra does.' },
    paceParam(),
  ],
  pace: { kind: 'replay', unit: 'shared steps' },
  create(p, ctx) {
    const params = ctx.params;
    const heuristic = (str(params, 'heuristic') === 'zero' ? 'zero' : 'manhattan') as Heuristic;
    const kind = (MAPS.some((m) => m.value === str(params, 'map')) ? str(params, 'map') : 'wall') as MapKind;
    const req = request(kind, num(params, 'gap'), num(params, 'goal'), heuristic, 'trace');
    const env = compare(req);
    const result: CompareResult | null = env.ok ? env.result : null;
    const refusal = env.ok ? '' : `${env.error.code}: ${env.error.message}`;
    const walls = new Uint8Array(WIDTH * HEIGHT);
    for (const [x, y] of req.grid.walls) walls[y * WIDTH + x] = 1;
    const replays = result ? [new Replay(result.dijkstra, WIDTH, HEIGHT), new Replay(result.astar, WIDTH, HEIGHT)] : [];
    const titles = ['Dijkstra', `A* (${SHORT[heuristic]})`];
    const pacer = new Pacer('replay', 'shared steps', 1);
    pacer.start(result ? Math.max(Replay.length(result.dijkstra, WIDTH, HEIGHT), Replay.length(result.astar, WIDTH, HEIGHT)) : 0);
    // draws that show the state without advancing it. The first frame shows the start: p5 draws
    // once after setup even when the stage is paused, and a run that moved before Run both would
    // answer the guess unasked. A step holds two: the stage's redraw and the frame p5 had already
    // scheduled, which still draws after noLoop() (p5 2 skips its frame timing when not looping),
    // so Step pressed during play moves each search by one processed cell, not two
    let manual = 1;
    let told = false;

    const done = () => replays.every((r) => r.done);
    const advance = () => { for (const r of replays) r.step(); };

    const panel = (r: Replay, title: string, x0: number, y0: number, w: number, h: number) => {
      const titleH = Math.max(14, Math.min(22, h * 0.1));
      const cell = Math.max(2, Math.min(w / WIDTH, (h - titleH * 2.2) / HEIGHT));
      const gw = cell * WIDTH;
      const gh = cell * HEIGHT;
      const ox = x0 + (w - gw) / 2;
      const oy = y0 + titleH * 1.2;
      const pal = ctx.palette();
      const free: RGB = mix(ctx.bg, ctx.fg, 0.07);
      const wall: RGB = mix(ctx.bg, ctx.fg, 0.72);
      const seen: RGB = mix(ctx.bg, ramp(pal, 0.55), 0.75);
      const ring = legible(ramp(pal, 0.95), free, ctx.fg);
      p.noStroke();
      p.fill(...ctx.fg);
      // the title and the counter share one line: both shrink together until they fit the grid's
      // width, by one factor for the two panels, so their headers match
      const counter = `processed ${r.processed} · queue ${r.frontier}`;
      p.textSize(titleH * 0.8);
      const tw = Math.max(...titles.map((t) => p.textWidth(t)));
      p.textSize(titleH * 0.62);
      const k = headerScale(tw, p.textWidth(WIDEST_COUNTER), titleH, gw);
      p.textAlign(p.LEFT, p.TOP);
      p.textSize(titleH * 0.8 * k);
      p.text(title, ox, y0);
      p.textAlign(p.RIGHT, p.TOP);
      p.textSize(titleH * 0.62 * k);
      p.text(counter, ox + gw, y0 + titleH * 0.15);
      for (let y = 0; y < HEIGHT; y++) {
        for (let x = 0; x < WIDTH; x++) {
          const i = y * WIDTH + x;
          const px = ox + x * cell;
          const py = oy + y * cell;
          if (walls[i]) {
            // a wall is solid and crossed, so it reads without colour
            p.noStroke();
            p.fill(...wall);
            p.rect(px, py, cell, cell);
            p.stroke(...ctx.bg);
            p.strokeWeight(Math.max(1, cell * 0.08));
            p.line(px + cell * 0.2, py + cell * 0.2, px + cell * 0.8, py + cell * 0.8);
            continue;
          }
          p.noStroke();
          p.fill(...(r.state[i] === PROCESSED ? seen : free));
          p.rect(px + 0.5, py + 0.5, cell - 1, cell - 1);
          if (r.state[i] === PROCESSED) {
            // a processed cell carries a dot as well as its tint
            p.fill(...ctx.fg);
            p.circle(px + cell / 2, py + cell / 2, cell * 0.18);
          } else if (r.state[i] === FRONTIER) {
            // a cell waiting in the queue is a ring
            p.noFill();
            p.stroke(...ring);
            p.strokeWeight(Math.max(1.2, cell * 0.12));
            p.rect(px + cell * 0.18, py + cell * 0.18, cell * 0.64, cell * 0.64);
          }
        }
      }
      if (r.done && r.run.status === 'found' && r.run.path.length > 1) {
        p.noFill();
        p.stroke(...ctx.fg);
        p.strokeWeight(Math.max(2, cell * 0.3));
        p.strokeJoin(p.ROUND);
        p.beginShape();
        for (const [x, y] of r.run.path) p.vertex(ox + (x + 0.5) * cell, oy + (y + 0.5) * cell);
        p.endShape();
      }
      const ends: [number, number, string][] = [[START[0], START[1], 'S'], [GOAL_X, num(params, 'goal'), 'G']];
      p.noStroke();
      for (const [x, y, label] of ends) {
        p.fill(...ctx.fg);
        p.circle(ox + (x + 0.5) * cell, oy + (y + 0.5) * cell, cell * 0.92);
        p.fill(...ctx.bg);
        p.textAlign(p.CENTER, p.CENTER);
        p.textSize(cell * 0.6);
        p.text(label, ox + (x + 0.5) * cell, oy + (y + 0.5) * cell + 0.5);
      }
      p.noStroke();
      p.fill(...ctx.fg);
      p.textAlign(p.LEFT, p.TOP);
      p.textSize(titleH * 0.66);
      p.text(r.done ? (r.run.status === 'found' ? `path: ${r.run.cost} moves` : 'no path')
        : r.processed ? 'searching…' : 'not started',
        ox, oy + gh + titleH * 0.25);
    };

    const legend = (y: number, w: number, size: number) => {
      const pal = ctx.palette();
      const items: [string, (x: number, yy: number, s: number) => void][] = [
        ['wall', (x, yy, s) => { p.noStroke(); p.fill(...mix(ctx.bg, ctx.fg, 0.72)); p.rect(x, yy, s, s); }],
        ['processed', (x, yy, s) => { p.noStroke(); p.fill(...mix(ctx.bg, ramp(pal, 0.55), 0.75)); p.rect(x, yy, s, s); p.fill(...ctx.fg); p.circle(x + s / 2, yy + s / 2, s * 0.2); }],
        ['in the queue', (x, yy, s) => { p.noFill(); p.stroke(...legible(ramp(pal, 0.95), ctx.bg, ctx.fg)); p.strokeWeight(1.5); p.rect(x + s * 0.15, yy + s * 0.15, s * 0.7, s * 0.7); }],
        ['path', (x, yy, s) => { p.stroke(...ctx.fg); p.strokeWeight(Math.max(2, s * 0.3)); p.line(x, yy + s / 2, x + s, yy + s / 2); }],
        ['S start · G goal', () => {}],
      ];
      p.textSize(size * 0.92);
      let x = 12;
      let yy = y;
      for (const [label, mark] of items) {
        const lw = (label.startsWith('S ') ? 0 : size + 6) + p.textWidth(label) + 16;
        if (x + lw > w - 8) { x = 12; yy += size + 6; }
        if (!label.startsWith('S ')) mark(x, yy, size);
        p.noStroke();
        p.fill(...ctx.fg);
        p.textAlign(p.LEFT, p.CENTER);
        p.text(label, x + (label.startsWith('S ') ? 0 : size + 6), yy + size / 2);
        x += lw;
      }
    };

    const stats = (): Stat[] => {
      if (!result) return [{ label: 'Refused', value: refusal }];
      const [d, a] = replays;
      return [
        { label: 'Dijkstra: path cost', value: costText(d) },
        { label: 'Dijkstra: processed cells', value: String(d.processed) },
        { label: 'A*: path cost', value: costText(a) },
        { label: 'A*: processed cells', value: String(a.processed) },
        { label: 'A* estimate', value: ESTIMATE[heuristic] },
        { label: 'Stale queue entries skipped', value: `Dijkstra ${d.skipped} · A* ${a.skipped}` },
        pacer.row(params),
      ];
    };

    return {
      pace: () => pacer.report(done(), params),
      setup() {},
      step() {
        advance();
        manual = 2;
      },
      finish() {
        while (replays.length && !done()) advance();
        manual = 2;
      },
      draw() {
        if (manual > 0) manual--;
        else {
          const k = ctx.thumbnail ? 1 : done() ? 0 : pacer.take(params);
          for (let s = 0; s < k; s++) advance();
        }
        p.background(...ctx.bg);
        if (!result) {
          p.fill(...ctx.fg);
          p.textAlign(p.CENTER, p.CENTER);
          p.textSize(14);
          p.text(refusal, ctx.width / 2, ctx.height / 2);
          ctx.stats(stats());
          return;
        }
        const stacked = ctx.width < STACK_BELOW;
        const legendSize = Math.max(13, Math.min(15, ctx.width / 55));
        const legendH = (legendSize + 6) * (stacked ? 2 : 1) + 10;
        const m = 10;
        const h = ctx.height - legendH - m;
        if (stacked) {
          panel(replays[0], titles[0], m, m, ctx.width - 2 * m, h / 2 - m / 2);
          panel(replays[1], titles[1], m, m + h / 2, ctx.width - 2 * m, h / 2 - m / 2);
        } else {
          const w = (ctx.width - 3 * m) / 2;
          panel(replays[0], titles[0], m, m, w, h);
          panel(replays[1], titles[1], 2 * m + w, m, w, h);
        }
        legend(ctx.height - legendH + 2, ctx.width, legendSize);
        ctx.stats(stats());
        if (done() && !told) {
          told = true;
          ctx.outcome?.(outcome(result));
        }
      },
    };
  },
};

export default pathfindingCompare;
