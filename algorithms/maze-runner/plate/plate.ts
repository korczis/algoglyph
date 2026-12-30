// Maze Runner: the mazes of github.com/korczis/maze-rs, carved by the Rust kernel and raced
// through in three dimensions by one, two or three players on one screen. game.ts is the race,
// input.ts the players' hands, scene.ts the garden; this file joins them and draws the labels.
import type p5 from 'p5';
import { num, str, bool, type PlateCode, type PlateContext, type Sim, type Stat } from '../../../src/core/plate';
import { paletteParam, ramp, type RGB } from '../../../src/core/palette';
import { ThreeView } from '../../../src/core/three-view';
import type { Algorithm } from './engine';
import { DT, Game, layout, opens, wayOut, type Rect, type Rival } from './game';
import { HINT_IN, HINT_R, Input, KEY_TEXT } from './input';
import { MazeScene, playerColour, type Camera } from './scene';

/** Cells down for cells across. */
export const rows = (width: number): number => Math.max(4, Math.round(width * 0.75));
/**
 * Milliseconds after a win before a press opens the next maze: hands are still on the keys.
 * Real time, not the game's: a slow machine steps the game slower than the clock.
 */
export const AFTER_WIN_MS = 800;
/** The most real time one frame advances the race. */
export const MAX_FRAME_MS = 250;
const css = (c: RGB, a = 1) => `rgba(${c.map(Math.round).join(',')},${a})`;

/** The race on screen, kept over a remount (theme, width, full screen) of the same maze. */
let kept: { key: string; game: Game } | null = null;

function create(p: p5, ctx: PlateContext): Sim {
  const size = num(ctx.params, 'size');
  const options = {
    players: Number(str(ctx.params, 'players')), width: size, height: rows(size),
    algorithm: str(ctx.params, 'algorithm') as Algorithm, rival: str(ctx.params, 'rival') as Rival, seed: ctx.seed,
  };
  const key = JSON.stringify(options);
  // the plate's own page plays; a thumbnail or a card of a running wall only shows the maze
  const playable = !ctx.thumbnail && ctx.interactive !== false;
  const game = playable && kept?.key === key ? kept.game : new Game(options);
  if (playable) kept = { key, game };
  const night = ctx.theme === 'dark';
  const places = layout(options.players, ctx.width, ctx.height);
  const live = typeof requestAnimationFrame === 'function' && !ctx.thumbnail;
  /** Listening to the page's keys and the canvas's pointer: only where the reader plays. */
  const listens = live && playable;
  let view: ThreeView | null = null;
  let scene: MazeScene | null = null;
  let look = '';
  let last = 0;
  let owed = 0;
  /** Steps asked for one at a time (Step once) and not drawn yet. */
  let single = 0;
  /** A frame was due while the last one was unfinished. */
  let waiting = false;
  let seconds = 0;
  /** When the race was won (performance.now), or null while it is not. */
  let wonAt: number | null = null;
  const settled = () => wonAt !== null && performance.now() - wonAt >= AFTER_WIN_MS;
  let canvas: HTMLCanvasElement | null = null;
  /** Unmounted, possibly before p5's setup ran: nothing may open or step after that. */
  let disposed = false;

  const camera = () => (view ? str(ctx.params, 'camera') as Camera : 'above');
  /** In a race every player has a view; before one the whole maze is shown. */
  const racing = () => game.phase !== 'ready';

  const input = new Input(options.players, {
    begin(enter) {
      if (game.phase === 'ready') {
        scene?.finishCarving();
        game.start();
      } else if (game.phase === 'won' && enter && settled()) {
        game.next();
        scene?.build(game.maze, false);
      }
      hold();
    },
    hint: (i) => game.hint(i),
    playing: () => game.phase === 'play',
    views: () => places.views,
  });

  /**
   * A finger scrolls the page until the race takes it. Set every frame: p5 sets every canvas of
   * the page to 'none' after a setup, a gallery thumbnail's included.
   */
  function hold(): void {
    const want = game.phase === 'play' ? 'none' : 'pan-y';
    if (canvas && canvas.style.touchAction !== want) canvas.style.touchAction = want;
  }

  /** The scene in the palette chosen now. */
  function dress(): void {
    const pal = ctx.palette();
    if (!view || look === pal.id) return;
    const carved = ctx.thumbnail || racing() || (scene?.carved ?? false);
    scene?.dispose();
    scene = new MazeScene(options.players, pal, ctx.theme, ctx.bg, ctx.fg, view.software);
    scene.build(game.maze, carved);
    look = pal.id;
  }

  /** Steps of the game this frame owes: real time in the browser, one a frame elsewhere. */
  function due(): number {
    if (!live || single) {
      const n = Math.max(1, single);
      single = 0;
      return n;
    }
    const now = performance.now();
    const ms = now - last;
    last = now;
    // paused: the picture owed since before is drawn, and the race does not move
    if (!p.isLooping()) return 0;
    // a slow machine keeps real time up to a quarter of a second a frame (15 steps, each one
    // small enough for the walls); a longer gap is a pause, and the race goes on from where it stood
    owed += Math.min(ms, MAX_FRAME_MS) / 1000;
    const n = Math.floor(owed / DT);
    owed -= n * DT;
    return n;
  }

  function text(g: CanvasRenderingContext2D, s: string, x: number, y: number, px: number, colour: string, align: CanvasTextAlign = 'left'): void {
    g.font = `600 ${px}px ui-sans-serif, system-ui, sans-serif`;
    g.textAlign = align;
    g.textBaseline = 'middle';
    g.fillStyle = colour;
    g.fillText(s, x, y);
  }

  function panel(g: CanvasRenderingContext2D, r: Rect, round = 8): void {
    g.fillStyle = css(ctx.bg, 0.74);
    g.beginPath();
    g.roundRect(r.x, r.y, r.w, r.h, round);
    g.fill();
  }

  /** The maze from above: what has been walked and what can be seen from there, or all of it. */
  function map(g: CanvasRenderingContext2D, r: Rect, all: boolean): void {
    const m = game.maze;
    const k = Math.min(r.w / m.width, r.h / m.height);
    const x0 = r.x + (r.w - k * m.width) / 2;
    const y0 = r.y + (r.h - k * m.height) / 2;
    const gap = k * 0.14;
    const fill = (colour: string, has: (c: number) => boolean) => {
      g.fillStyle = colour;
      g.beginPath();
      for (let c = 0; c < m.width * m.height; c++) {
        if (!has(c)) continue;
        const x = x0 + (c % m.width) * k;
        const y = y0 + Math.floor(c / m.width) * k;
        // a cell reaches over the gap where a passage leads on
        g.rect(x + gap, y + gap, k - (opens(m, c, 0) ? 0 : 2 * gap), k - 2 * gap);
        if (opens(m, c, 1)) g.rect(x + gap, y + gap, k - 2 * gap, k);
      }
      g.fill();
    };
    const near = (c: number) => game.trail[c] > 0 || (opens(m, c, 0) && game.trail[c + 1] > 0) || (opens(m, c, 1) && game.trail[c + m.width] > 0)
      || (opens(m, c, 2) && game.trail[c - 1] > 0) || (opens(m, c, 3) && game.trail[c - m.width] > 0);
    fill(css(ctx.fg, 0.3), all ? () => true : near);
    game.players.forEach((_, i) => fill(css(playerColour(i), 0.6), (c) => game.trail[c] === i + 1));
    const dot = (x: number, y: number, size: number, colour: string) => {
      g.fillStyle = colour;
      g.beginPath();
      g.arc(x0 + x * k, y0 + y * k, size, 0, 2 * Math.PI);
      g.fill();
    };
    const at = Math.max(2.5, k * 0.34);
    dot(m.width - 0.5, m.height - 0.5, at * 1.15, css(ramp(ctx.palette(), 0.8)));
    const rival = game.rivalPlace();
    if (rival) dot(rival.x, rival.y, at * 0.85, css(ctx.fg, 0.75));
    game.players.forEach((q, i) => {
      dot(q.x, q.y, at + 1.5, css(ctx.bg));
      dot(q.x, q.y, at, css(playerColour(i)));
    });
  }

  /** A player's labels over their own view. */
  function hud(g: CanvasRenderingContext2D, r: Rect, i: number): void {
    const q = game.players[i];
    const c = playerColour(i);
    const said = `${options.players > 1 ? `P${i + 1}  ` : ''}${game.time.toFixed(1)} s  ${q.steps} step${q.steps === 1 ? '' : 's'}`;
    panel(g, { x: r.x + 10, y: r.y + 10, w: 34 + said.length * 7.2, h: 28 }, 14);
    g.fillStyle = css(c);
    g.beginPath();
    g.arc(r.x + 25, r.y + 24, 6, 0, 2 * Math.PI);
    g.fill();
    text(g, said, r.x + 38, r.y + 25, 13, css(ctx.fg));
    const x = r.x + r.w - HINT_IN;
    const y = r.y + r.h - HINT_IN;
    panel(g, { x: x - HINT_R, y: y - HINT_R, w: 2 * HINT_R, h: 2 * HINT_R }, HINT_R);
    text(g, '?', x, y + 1, 17, css(q.hint > 0 ? c : ctx.fg), 'center');
  }

  function message(g: CanvasRenderingContext2D, lines: string[], y: number): void {
    const px = ctx.width < 480 ? 13 : 16;
    const w = Math.min(ctx.width - 20, Math.max(...lines.map((s) => s.length)) * px * 0.56 + 40);
    const h = lines.length * px * 1.6 + 20;
    panel(g, { x: (ctx.width - w) / 2, y: y - h / 2, w, h }, 12);
    lines.forEach((s, i) => text(g, s, ctx.width / 2, y - h / 2 + 10 + (i + 0.5) * px * 1.6, i ? px - 2 : px, css(ctx.fg, i ? 0.8 : 1), 'center'));
  }

  function verdict(): string[] {
    const q = game.players[game.winner];
    const who = options.players > 1 ? `Player ${game.winner + 1} is out` : 'You are out';
    const rival = !game.rivalWay.length ? [] : [game.rivalHome() ? 'The rival was there first.' : 'The rival is still inside.'];
    return [`${who} in ${game.time.toFixed(1)} s`, `${q.steps} steps; the shortest route has ${game.maze.solution}.`, ...rival,
      'Enter or tap for the next maze'];
  }

  function picture(frames: number): void {
    const g = p.drawingContext as CanvasRenderingContext2D;
    p.background(...ctx.bg);
    const density = p.pixelDensity();
    const whole = { x: 0, y: 0, w: ctx.width, h: ctx.height };
    if (view && scene) {
      scene.update(game, frames, bool(ctx.params, 'distance'), seconds);
      if (racing()) {
        places.views.forEach((r, i) => {
          view!.render(scene!.scene, scene!.follow(game, i, camera(), frames), g, r, density);
          scene!.showAll();
        });
      } else {
        view.render(scene.scene, scene.orbit(seconds, ctx.width / ctx.height), g, whole, density);
      }
      if (live) view.sent();
    } else {
      map(g, { x: 12, y: 46, w: ctx.width - 24, h: ctx.height - 92 }, true);
    }
    // a thumbnail or a card shows the maze alone: nobody there can press a key
    if (!playable) return;
    if (racing()) {
      const shown = str(ctx.params, 'map');
      if (view && shown !== 'none') {
        const side = Math.min(170, ctx.width * 0.27);
        const tall = side * game.maze.height / game.maze.width;
        // three players leave a quarter for the map; one has it in a corner, two between them
        const stacked = options.players === 2 && ctx.width < ctx.height;
        // alone in the top corner; between two views side by side; at the edge of two stacked
        const r = places.map ?? { x: options.players === 1 ? ctx.width - side - 18 : stacked ? 18 : (ctx.width - side) / 2,
          y: stacked ? (ctx.height - tall) / 2 : 18, w: side, h: tall };
        if (!places.map) panel(g, { x: r.x - 8, y: r.y - 8, w: r.w + 16, h: r.h + 16 });
        map(g, places.map ? { x: r.x + 14, y: r.y + 14, w: r.w - 28, h: r.h - 28 } : r, shown === 'full');
      }
      g.fillStyle = css(ctx.bg);
      if (view && places.views.length > 1) {
        const wide = places.views[1].x > 0;
        if (wide) g.fillRect(ctx.width / 2 - 1.5, 0, 3, places.map ? ctx.height : places.views[0].h);
        if (!wide || places.map) g.fillRect(0, ctx.height / 2 - 1.5, ctx.width, 3);
      }
      places.views.forEach((r, i) => hud(g, r, i));
    }
    if (game.phase === 'won') message(g, verdict(), ctx.height / 2);
    else if (game.phase === 'ready') {
      const keys = options.players === 1 ? ['W A S D or the arrows, hint Q; or drag a finger']
        : KEY_TEXT.slice(0, options.players).map((k, i) => `P${i + 1}: ${k}`);
      message(g, ['Press a movement key or tap to start', ...keys], ctx.height - 34 - 12 * keys.length);
    }
  }

  /**
   * The state a browser test reads off the canvas (scripts/audit-ui.mjs plays the game): the
   * phase, the round, how it is drawn and whether a first frame of it is finished, whether a press
   * opens the next maze yet, and player 1's cell with the way out from it, which is what a hint shows.
   */
  function tell(): void {
    if (!canvas) return;
    const d = canvas.dataset;
    const m = game.maze;
    const cell = String(game.players[0].cell);
    if (d.cell !== cell || d.round !== String(game.round)) {
      const way = wayOut(m, game.players[0].cell);
      d.way = way.slice(1).map((c, k) => ({ 1: 'R', [-1]: 'L', [m.width]: 'D', [-m.width]: 'U' })[c - way[k]]).join('');
    }
    Object.assign(d, { phase: game.phase, round: String(game.round), cell, renderer: view ? 'three' : 'map', drawn: view?.drawn ? 'yes' : 'no', next: settled() ? 'ready' : 'wait' });
  }

  function readouts(): Stat[] {
    const m = game.maze;
    const cells = m.width * m.height;
    const rows: Stat[] = [
      { label: 'cells', value: String(cells) },
      { label: 'passages', value: String(m.passages) },
      { label: 'dead ends', value: String(m.deadEnds) },
      { label: 'dead-end share', value: `${(100 * m.deadEnds / cells).toFixed(1)} %` },
      { label: 'shortest route', value: String(m.solution) },
      { label: 'generator steps', value: String(m.walkSteps) },
    ];
    if (game.rivalWay.length) rows.push({ label: 'rival route', value: String(game.rivalWay.length - 1) });
    if (racing()) rows.push({ label: 'race', value: `${game.time.toFixed(1)} s` });
    game.players.forEach((q, i) => {
      if (racing()) rows.push({ label: `P${i + 1} steps`, value: `${q.steps}, ${q.hints} hints` });
      if (game.round || game.phase === 'won') rows.push({ label: `P${i + 1} wins`, value: String(q.wins) });
    });
    return rows;
  }

  return {
    setup() {
      if (disposed) return;
      view = ThreeView.open(night ? { strength: 0.55, radius: 0.6, threshold: 1 } : { strength: 0.16, radius: 0.4, threshold: 1 }, () => {
        // a paused plate has no next frame to show what changed meanwhile
        if (waiting && !p.isLooping()) p.redraw();
      }, ctx.thumbnail);
      if (!live) return;
      last = performance.now();
      canvas = (p.drawingContext as CanvasRenderingContext2D).canvas;
      if (!listens) return;
      input.attach(canvas);
      hold();
    },
    draw() {
      if (disposed) return;
      // the last frame is unfinished: the race and the picture wait for it, and the next one catches up
      // (cleared first: asking may finish it, and a paused plate would be drawn twice)
      waiting = false;
      waiting = view?.busy ?? false;
      if (waiting) return;
      hold();
      const n = due();
      seconds += n * DT;
      const drives = input.drives(live ? navigator.getGamepads?.() : []);
      const before = game.phase;
      for (let k = 0; k < n; k++) game.step(drives, camera() === 'above', num(ctx.params, 'rivalSpeed'));
      if (game.phase !== 'won') wonAt = null;
      else wonAt ??= performance.now();
      if (before !== game.phase) hold();
      dress();
      picture(n);
      tell();
      ctx.stats(readouts());
    },
    step() { single++; },
    reset() {
      game.restart();
      scene?.build(game.maze, true);
      hold();
    },
    dispose() {
      disposed = true;
      input.detach();
      scene?.dispose();
      view?.dispose();
    },
  };
}

const plate: PlateCode = {
  id: 'maze-runner',
  mode: 'three',
  aspect: 16 / 9,
  aspectAt: (width) => (width < 640 ? 0.8 : 16 / 9),
  thumbnailFrames: 1,
  pace: { kind: 'stream', emergent: 'a game: it runs in real time at the pace of its players' },
  params: [
    { kind: 'select', key: 'players', label: 'Players', value: '1', rebuild: true, hint: 'On one screen and one keyboard; a gamepad each works too',
      options: [{ value: '1', label: '1 player' }, { value: '2', label: '2 players' }, { value: '3', label: '3 players' }] },
    { kind: 'select', key: 'algorithm', label: 'Generator', value: 'wilson', rebuild: true,
      options: [{ value: 'wilson', label: 'Wilson' }, { value: 'aldous-broder', label: 'Aldous-Broder' }, { value: 'sidewinder', label: 'Sidewinder' }, { value: 'binary', label: 'Binary tree' }] },
    { kind: 'range', key: 'size', label: 'Cells across', min: 5, max: 40, step: 1, value: 14, rebuild: true },
    { kind: 'select', key: 'camera', label: 'Camera', value: 'chase',
      options: [{ value: 'chase', label: 'Behind the player' }, { value: 'eyes', label: 'First person' }, { value: 'above', label: 'From above' }] },
    { kind: 'select', key: 'rival', label: 'Rival', value: 'follower', rebuild: true,
      options: [{ value: 'follower', label: 'Right hand on the wall' }, { value: 'solver', label: 'Knows the shortest route' }, { value: 'none', label: 'None' }] },
    { kind: 'range', key: 'rivalSpeed', label: 'Rival cells per second', min: 0.5, max: 4, step: 0.1, value: 1.6, when: { key: 'rival', values: ['follower', 'solver'] } },
    { kind: 'select', key: 'map', label: 'Map', value: 'explored',
      options: [{ value: 'explored', label: 'What was explored' }, { value: 'full', label: 'Whole maze' }, { value: 'none', label: 'None' }] },
    { kind: 'toggle', key: 'distance', label: 'Colour the floor by distance to the exit', value: false },
    paletteParam('ember'),
  ],
  create,
};

export default plate;
