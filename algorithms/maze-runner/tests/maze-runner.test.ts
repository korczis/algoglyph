// maze-runner: the capability algoglyph.maze.generate as the browser runs it (the Rust kernel in
// wasm), the race (game.ts), the players' hands (input.ts), the garden (scene.ts, three.js without
// a GPU) and the plate headless. References come from outside the code under test: the native
// build's committed outputs (crates/algoglyph-kernels/fixtures/maze) and a breadth-first search
// written here. The WebGL path and real keys are played in a browser by scripts/audit-ui.mjs.
import { readFileSync } from 'node:fs';
import { Mesh, type Material } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { GROUNDS, palette as lookupPalette } from '../../../src/core/palette';
import type { Params, PlateContext, Stat } from '../../../src/core/plate';
import { LOOK_MS, LOST_MS, OwedFrame, type Fences } from '../../../src/core/owed-frame';
import { LEVELS, Quality, type Level } from '../../../src/core/quality';
import { drawnBySoftware, ThreeView } from '../../../src/core/three-view';
import { mulberry32 } from '../../../src/core/random';
import { carve, CONTRACT_VERSION, respond, type Algorithm, type Maze } from '../plate/engine';
import { BODY, collide, DT, Game, HINT_S, layout, opens, POST, rightHand, wayOut, WALL, type Options } from '../plate/game';
import { HINT_IN, Input, KEYS, type Hooks } from '../plate/input';
import plate, { rows } from '../plate/plate';
import { MazeScene, playerColour } from '../plate/scene';
import { installBrowserStubs, p5Stub } from '../../../test/support/p5-stub';

installBrowserStubs();

const FIX = 'crates/algoglyph-kernels/fixtures/maze';
const REFERENCE = readFileSync(`${FIX}/reference.json`, 'utf8');
const ALGORITHMS: Algorithm[] = ['aldous-broder', 'binary', 'sidewinder', 'wilson'];

/** Steps from every cell to the last one, by breadth-first search over the open passages. */
function bfs(m: Maze): number[] {
  const n = m.width * m.height;
  const d = new Array<number>(n).fill(-1);
  d[n - 1] = 0;
  const q = [n - 1];
  for (let k = 0; k < q.length; k++) {
    const c = q[k];
    for (const [dir, to] of [[0, c + 1], [1, c + m.width], [2, c - 1], [3, c - m.width]]) {
      if (opens(m, c, dir) && d[to] < 0) { d[to] = d[c] + 1; q.push(to); }
    }
  }
  return d;
}

const options = (o: Partial<Options> = {}): Options =>
  ({ algorithm: 'wilson', players: 1, width: 6, height: 5, rival: 'none', seed: 7, ...o });

/** Walk player `i` down the kernel's distances until the race is won or `limit` steps pass. */
function solve(g: Game, i: number, limit = 20_000): number {
  let n = 0;
  while (g.phase === 'play' && n++ < limit) {
    const p = g.players[i];
    const way = wayOut(g.maze, p.cell);
    const next = way[1] ?? way[0];
    const tx = (next % g.maze.width) + 0.5;
    const ty = Math.floor(next / g.maze.width) + 0.5;
    const drives = g.players.map(() => ({ go: 0, turn: 0 }));
    // compass driving: up is -y, right is +x
    drives[i] = { go: Math.max(-1, Math.min(1, (p.y - ty) * 4)), turn: Math.max(-1, Math.min(1, (tx - p.x) * 4)) };
    g.step(drives, true, 1);
  }
  return n;
}

describe('maze-runner: the kernel in wasm', () => {
  it('answers the reference request in every format byte for byte as the native build', () => {
    expect(CONTRACT_VERSION).toBe(1);
    for (const format of ['ascii', 'cells', 'links', 'png']) {
      const text = REFERENCE.replace('"format": "ascii"', `"format": "${format}"`);
      expect(respond(text) + '\n', format).toBe(readFileSync(`${FIX}/reference.${format}.json`, 'utf8'));
    }
  });

  it('refuses what the native build refuses, with the same code, reason and field', () => {
    const ask = (r: object) => JSON.parse(respond(JSON.stringify({ contract_version: 1, width: 4, height: 4, ...r })));
    const cases: [object, string, string, string | null][] = [
      [{ width: 0 }, 'invalid_input', 'empty_maze', 'width'],
      [{ width: 1000, height: 1000 }, 'limit_exceeded', 'maze_too_large', 'width'],
      [{ seed: 2 ** 53 }, 'invalid_input', 'invalid_seed', 'seed'],
      [{ start: [4, 0] }, 'invalid_input', 'cell_outside', 'start'],
      [{ format: 'png', cell_size: 0 }, 'invalid_input', 'invalid_size', 'cell_size'],
      [{ format: 'png', color_wall: 'no such colour' }, 'invalid_input', 'invalid_color', 'color_wall'],
      [{ contract_version: 9 }, 'unsupported_version', 'unsupported_version', 'contract_version'],
    ];
    for (const [r, code, reason, field] of cases) {
      const env = ask(r);
      expect(env.ok, JSON.stringify(r)).toBe(false);
      expect({ code: env.error.code, reason: env.error.reason, field: env.error.field }, JSON.stringify(r)).toEqual({ code, reason, field });
    }
    expect(JSON.parse(respond('{')).error.reason).toBe('malformed_request');
    const cap = JSON.parse(readFileSync('public/capabilities.json', 'utf8')).capabilities
      .find((c: { id: string }) => c.id === 'algoglyph.maze.generate').limits.max_request_bytes as number;
    expect(JSON.parse(respond(' '.repeat(cap + 1))).error).toMatchObject({ code: 'limit_exceeded', reason: 'request_too_large' });
    expect(() => carve(0, 4, 'wilson', 1)).toThrow(/algoglyph.maze.generate/);
  });

  it('carves a spanning tree with every generator, its distances those of a breadth-first search', () => {
    for (const algorithm of ALGORITHMS) {
      for (const [w, h] of [[1, 1], [2, 3], [9, 4], [14, 11]]) {
        const m = carve(w, h, algorithm, 11);
        expect(m.passages, `${algorithm} ${w}x${h}`).toBe(w * h - 1);
        expect(m.carved).toHaveLength(w * h - 1);
        expect(m.distance).toEqual(bfs(m));
        expect(m.solution).toBe(m.distance[0]);
      }
    }
    // the binary tree's route between opposite corners only goes one way on each axis
    expect(carve(14, 11, 'binary', 3).solution).toBe(23);
  });
});

describe('maze-runner: the race', () => {
  it('finds the way out downhill and along the right-hand wall', () => {
    const m = carve(12, 9, 'wilson', 5);
    const way = wayOut(m, 0);
    expect(way).toHaveLength(m.solution + 1);
    expect(way.at(-1)).toBe(m.width * m.height - 1);
    const hand = rightHand(m);
    expect(hand[0]).toBe(0);
    expect(hand.at(-1)).toBe(m.width * m.height - 1);
    // a wall-follower visits each passage at most twice
    expect(hand.length - 1).toBeLessThanOrEqual(2 * m.passages);
    expect(hand.length - 1).toBeGreaterThanOrEqual(m.solution);
  });

  it('keeps a body out of the walls and the corner posts', () => {
    const m = carve(5, 5, 'binary', 1);
    for (let c = 0; c < 25; c++) {
      const cx = c % 5;
      const cy = Math.floor(c / 5);
      for (const [dx, dy] of [[0, 0.5], [1, 0.5], [0.5, 0], [0.5, 1], [0, 0], [1, 1]]) {
        const p = { x: cx + dx, y: cy + dy };
        collide(m, p, c);
        if (!opens(m, c, 0)) expect(p.x).toBeLessThanOrEqual(cx + 1 - BODY - WALL + 1e-9);
        if (!opens(m, c, 2)) expect(p.x).toBeGreaterThanOrEqual(cx + BODY + WALL - 1e-9);
        for (const [px, py] of [[cx, cy], [cx + 1, cy], [cx, cy + 1], [cx + 1, cy + 1]]) {
          expect(Math.hypot(p.x - px, p.y - py)).toBeGreaterThanOrEqual(BODY + POST - 1e-9);
        }
      }
    }
  });

  it('starts on a press, is won at the exit, and opens the next maze with the wins kept', () => {
    const g = new Game(options({ players: 2 }));
    expect(g.phase).toBe('ready');
    g.step([{ go: 1, turn: 0 }], false, 1);
    expect(g.time).toBe(0);
    g.hint(0);
    expect(g.players[0].hints).toBe(0);
    g.start();
    g.hint(0);
    g.hint(0);
    expect(g.players[0]).toMatchObject({ hints: 1, hint: HINT_S });
    g.hint(5);
    const steps = solve(g, 1);
    expect(steps).toBeLessThan(20_000);
    expect(g).toMatchObject({ phase: 'won', winner: 1 });
    expect(g.players[1].wins).toBe(1);
    expect(g.players[1].steps).toBeGreaterThanOrEqual(g.maze.solution);
    expect(g.trail.some((t) => t === 2)).toBe(true);
    g.step([], true, 1);
    const open = g.maze.open.join();
    g.next();
    expect(g.round).toBe(1);
    expect(g.maze.open.join()).not.toBe(open);
    expect(g.players[1].wins).toBe(1);
    expect(g.phase).toBe('ready');
  });

  it('turns and walks, slower backwards, in the chase view', () => {
    const g = new Game(options());
    g.start();
    const p = g.players[0];
    const h0 = p.heading;
    g.step([{ go: 0, turn: 1 }], false, 1);
    expect(p.heading).toBeCloseTo(h0 + 3 * DT);
    const x = p.x;
    const y = p.y;
    g.step([{ go: -1, turn: 0 }], false, 1);
    expect(Math.hypot(p.x - x, p.y - y)).toBeLessThanOrEqual(0.6 * 2.6 * DT + 1e-9);
    g.step([], false, 1);
  });

  it('sends a rival along its route and reports when it is home', () => {
    for (const rival of ['follower', 'solver'] as const) {
      const g = new Game(options({ rival }));
      expect(g.rivalPlace()).toMatchObject({ x: 0.5, y: 0.5 });
      g.start();
      for (let k = 0; k < 60 * 60 && !g.rivalHome(); k++) g.step([], true, 4);
      expect(g.rivalHome()).toBe(true);
      expect(g.rivalPlace()).toMatchObject({ x: 5.5, y: 4.5 });
      if (rival === 'solver') expect(g.rivalWay).toHaveLength(g.maze.solution + 1);
    }
    const none = new Game(options());
    expect(none.rivalPlace()).toBeNull();
    expect(none.rivalHome()).toBe(false);
  });

  it('places players side by side facing the first open passage, and restarts there', () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const g = new Game(options({ players: 3, seed, algorithm: 'sidewinder' }));
      const right = opens(g.maze, 0, 0);
      for (const p of g.players) expect(p.heading).toBe(right ? 0 : Math.PI / 2);
      g.start();
      g.step([{ go: 1, turn: 0 }], false, 1);
      g.restart();
      expect(g.players.every((p) => p.steps === 0 && p.cell === 0)).toBe(true);
    }
  });

  it('lays out one, two and three views, with the map in the fourth quarter', () => {
    expect(layout(1, 800, 450)).toEqual({ views: [{ x: 0, y: 0, w: 800, h: 450 }], map: null });
    expect(layout(2, 800, 450).views[1]).toEqual({ x: 400, y: 0, w: 400, h: 450 });
    expect(layout(2, 390, 488).views[1]).toEqual({ x: 0, y: 244, w: 390, h: 244 });
    expect(layout(3, 800, 450)).toEqual({ views: [{ x: 0, y: 0, w: 400, h: 225 }, { x: 400, y: 0, w: 400, h: 225 },
      { x: 0, y: 225, w: 400, h: 225 }], map: { x: 400, y: 225, w: 400, h: 225 } });
  });
});

describe('maze-runner: the hands', () => {
  const hooks = (): Hooks & { log: string[] } => {
    const log: string[] = [];
    return { log, begin: (e) => log.push(`begin ${e}`), hint: (i) => log.push(`hint ${i}`), playing: () => true,
      views: () => layout(2, 800, 450).views };
  };

  it('gives each player their keys, and a lone player the arrows too', () => {
    const solo = new Input(1, hooks());
    expect(solo.action('ArrowUp')).toEqual({ player: 0, action: 'up' });
    expect(solo.action('KeyI')).toBeNull();
    const three = new Input(3, hooks());
    expect(three.action('KeyL')).toEqual({ player: 2, action: 'right' });
    expect(three.action('Slash')).toEqual({ player: 1, action: 'hint' });
    expect(three.action('KeyZ')).toBeNull();
  });

  it('drives from held keys, begins on a move and hints on the hint key', () => {
    const h = hooks();
    const input = new Input(2, h);
    expect(input.down('KeyX')).toBe(false);
    expect(input.down(KEYS[0].up)).toBe(true);
    input.down(KEYS[0].right);
    input.down(KEYS[1].down);
    input.down(KEYS[1].left);
    input.down(KEYS[1].up, true);
    input.down(KEYS[0].hint);
    expect(input.drives()).toEqual([{ go: 1, turn: 1 }, { go: 0, turn: -1 }]);
    input.up(KEYS[1].up);
    expect(input.drives()[1]).toEqual({ go: -1, turn: -1 });
    expect(h.log).toEqual(['begin false', 'begin false', 'begin false', 'begin false', 'hint 0']);
    input.release();
    expect(input.drives()).toEqual([{ go: 0, turn: 0 }, { go: 0, turn: 0 }]);
  });

  it('drives a finger dragged on its own view, and hints on the corner button', () => {
    const h = hooks();
    const input = new Input(2, h);
    input.pointerDown(1, 500, 200);
    input.pointerMove(1, 548, 152);
    input.pointerMove(9, 0, 0);
    expect(input.drives()[1]).toEqual({ go: 1, turn: 1 });
    input.pointerMove(1, 503, 198);
    expect(input.drives()[1]).toEqual({ go: 0, turn: 0 });
    input.pointerUp(1);
    input.pointerDown(2, 400 - HINT_IN, 450 - HINT_IN);
    expect(h.log).toEqual(['begin true', 'hint 0']);
    input.pointerDown(3, 2000, 2000);
    expect(h.log.at(-1)).toBe('begin true');
  });

  it('reads a gamepad: the pad, the stick and a press of the first button', () => {
    const h = hooks();
    const input = new Input(2, h);
    const pad = (pressed: number[], axes: number[]) =>
      ({ buttons: Array.from({ length: 16 }, (_, b) => ({ pressed: pressed.includes(b) })), axes }) as unknown as Gamepad;
    expect(input.drives([pad([12, 15], [0, 0]), null])[0]).toEqual({ go: 1, turn: 1 });
    expect(input.drives([pad([], [0.5, 0.9])])[0]).toEqual({ go: -0.9, turn: 0.5 });
    input.drives([pad([0], [0.1, 0])]);
    input.drives([pad([0], [0, 0])]);
    expect(h.log.filter((s) => s === 'hint 0')).toHaveLength(1);
    expect(input.drives([{ buttons: [], axes: [] } as unknown as Gamepad])[0]).toEqual({ go: 0, turn: 0 });
  });
});

describe('maze-runner: the garden', () => {
  it('builds, sinks the carved walls, follows every camera and lets go of it all', () => {
    for (const theme of ['dark', 'light'] as const) {
      const g = new Game(options({ players: 3, rival: 'solver' }));
      const s = new MazeScene(3, lookupPalette('ember'), theme, GROUNDS[theme].bg, GROUNDS[theme].fg);
      s.build(g.maze, false);
      expect(s.carved).toBe(false);
      s.update(g, 60, false, 1);
      g.start();
      g.hint(0);
      g.step([{ go: 1, turn: 0 }], true, 1);
      s.update(g, 600, true, 2);
      expect(s.carved).toBe(true);
      s.update(g, 1, false, 3);
      for (const kind of ['chase', 'eyes', 'above'] as const) {
        const cam = s.follow(g, 0, kind, 1);
        expect(cam.position.y).toBeGreaterThan(0);
        s.follow(g, 0, kind, 3);
      }
      s.showAll();
      expect(s.orbit(0, 0.5).position.y).toBeGreaterThan(s.orbit(0, 2).position.y);
      s.build(g.maze, false);
      s.finishCarving();
      s.finishCarving();
      expect(s.carved).toBe(true);
      // a carved build, and a distance floor repainted only where a trail changed
      s.build(g.maze, true);
      expect(s.carved).toBe(true);
      s.update(g, 1, true, 0);
      g.step([{ go: 1, turn: 1 }], true, 1);
      g.trail[g.trail.length - 2] = 2;
      s.update(g, 1, true, 0);
      s.dispose();
    }
    expect(playerColour(0)).not.toEqual(playerColour(1));
  });

  it('is made of physical materials, and of simple ones where no graphics card draws', () => {
    const kinds = (simple: boolean) => {
      const s = new MazeScene(1, lookupPalette('ember'), 'dark', GROUNDS.dark.bg, GROUNDS.dark.fg, simple);
      s.build(new Game(options({})).maze, true);
      const seen = new Set<string>();
      s.scene.traverse((o) => { if (o instanceof Mesh) seen.add((o.material as Material).type); });
      s.dispose();
      return seen;
    };
    expect(kinds(false)).toContain('MeshStandardMaterial');
    expect(kinds(false)).not.toContain('MeshLambertMaterial');
    expect(kinds(true)).toContain('MeshLambertMaterial');
    expect(kinds(true)).not.toContain('MeshStandardMaterial');
  });
});

describe('maze-runner: drawing quality', () => {
  /**
   * A plate on a 60 Hz display with a virtual clock: a frame begins on a tick, never while the last one
   * is unfinished, and takes `cost` milliseconds at that moment and level. What Quality made of it.
   */
  function play(seconds: number, cost: (level: Level, at: number) => number, q = new Quality()) {
    const tick = 1000 / 60;
    const changes: { at: number; level: number }[] = [];
    let level = LEVELS.indexOf(q.level);
    let frames = 0;
    let lastSecond = 0;
    for (let now = 0; now < seconds * 1000;) {
      const took = cost(q.level, now);
      const ticks = Math.max(1, Math.ceil(took / tick - 1e-9));
      const next = now + ticks * tick;
      q.frame(took, ticks > 1 ? next - now : took);
      if (LEVELS.indexOf(q.level) !== level) changes.push({ at: now / 1000, level: level = LEVELS.indexOf(q.level) });
      frames++;
      if (now >= (seconds - 1) * 1000) lastSecond++;
      now = next;
    }
    return { changes: changes.map((c) => c.level), at: changes.map((c) => c.at), level, frames, lastSecond };
  }
  /** Pixels cost, and the bloom a fifth of them. */
  const drawnIn = (ms: number) => (l: Level) => ms * l.scale ** 2 * (l.bloom ? 1 : 0.8);

  it('leaves a card that keeps up with the display alone', () => {
    expect(play(600, drawnIn(8))).toMatchObject({ changes: [], lastSecond: 60 });
  });

  it('lowers the level of a card that misses every second tick, tries once more, and stays', () => {
    for (const ms of [17, 20, 24, 30]) {
      const seen = play(600, drawnIn(ms));
      expect(seen, `${ms} ms`).toMatchObject({ changes: [1, 0, 1], lastSecond: 60 });
    }
  });

  it('is not moved by one stall, whenever it comes', () => {
    for (const from of [0, 50, 100, 1000, 5000, 5050, 5100, 5390]) {
      let stalled = false;
      const cost = (l: Level, at: number) => (at >= from && !stalled ? (stalled = true, 2500) : drawnIn(8)(l));
      expect(play(60, cost).changes, `a stall at ${from} ms`).toEqual([]);
    }
  });

  it('comes back once what else held the card is over', () => {
    const seen = play(300, (l, at) => drawnIn(8)(l) * (at > 20000 && at < 60000 ? 6 : 1));
    expect(Math.max(...seen.changes)).toBeGreaterThan(0);
    expect(seen.level).toBe(0);
    expect(seen.at.filter((s) => s > 100)).toEqual([]);
  });

  it('draws finely where coarser is no faster: the processor sets the pace', () => {
    // asked again now and then, each time after twice as long, for one window
    const { changes, at } = play(600, () => 40);
    expect(changes.slice(0, 2)).toEqual([1, 0]);
    expect(changes).toEqual(changes.map((_, i) => (i + 1) % 2));
    const fine = at.flatMap((s, i) => (i > 1 && !(i % 2) ? [s - at[i - 1]] : []));
    expect(fine.length).toBeGreaterThan(2);
    for (let i = 1; i < fine.length; i++) expect(fine[i]).toBeGreaterThan(1.8 * fine[i - 1]);
    for (let i = 1; i < at.length; i += 2) expect(at[i] - at[i - 1]).toBeLessThan(2);
  });

  it('is not left slow by a load that rises just after it was lowered', () => {
    let rose = false;
    const seen = play(600, (l) => {
      rose ||= l.scale < 1;
      return drawnIn(20)(l) * (rose ? 3 : 1);
    });
    // the coarser level looks no faster under the new load: fine again, and slow for a while only
    expect(seen.changes.slice(0, 3)).toEqual([1, 0, 1]);
    expect(seen.lastSecond).toBe(60);
  });

  it('waits twice as long after every finer level that failed, however late it did', () => {
    // a card that slows down once it has drawn finely for 15 s, which is more windows than PATIENCE
    let cool = 0;
    const { changes, at } = play(900, (l, now) => {
      if (l.scale < 1) cool = now;
      return drawnIn(now - cool > 15000 ? 20 : 8)(l);
    });
    expect(changes).toEqual(changes.map((_, i) => (i + 1) % 2));
    const coarse = at.flatMap((s, i) => (i % 2 ? [s - at[i - 1]] : []));
    expect(coarse.length).toBeGreaterThan(3);
    for (let i = 1; i < coarse.length; i++) expect(coarse[i]).toBeGreaterThan(1.8 * coarse[i - 1]);
  });

  it('lowers a slow renderer nobody named within seconds, and never leaves the last level where told', () => {
    const seen = play(120, drawnIn(700));
    expect(seen.level).toBe(LEVELS.length - 1);
    expect(seen.at[0]).toBeLessThan(8);
    expect(seen.at[3]).toBeLessThan(20);
    const told: boolean[] = [];
    const q = new Quality((l) => told.push(l.bloom), true);
    expect(told).toEqual([false]);
    expect(play(120, drawnIn(20), q)).toMatchObject({ changes: [], level: LEVELS.length - 1 });
  });

  it('has no view without WebGL 2, as in node, nor where the renderer cannot start', () => {
    expect(ThreeView.open({ strength: 1, radius: 1, threshold: 1 }, () => {}, false)).toBeNull();
    const g = globalThis as Record<string, unknown>;
    g.WebGL2RenderingContext = class {};
    try {
      expect(ThreeView.open({ strength: 1, radius: 1, threshold: 1 }, () => {}, false)).toBeNull();
    } finally {
      delete g.WebGL2RenderingContext;
    }
  });

  it('owes a frame until its fence is signalled, and times it only while the page is seen', () => {
    vi.useFakeTimers();
    try {
      let signalled = false;
      let hidden = false;
      const made: object[] = [];
      let lost = false;
      const gl = { SYNC_GPU_COMMANDS_COMPLETE: 1, SYNC_STATUS: 2, UNSIGNALED: 3, flush() {},
        fenceSync: () => { if (lost) return null; made.push({}); return made.at(-1); },
        getSyncParameter: () => (signalled ? 4 : 3), deleteSync: () => { made.pop(); } } as unknown as Fences;
      const took: (number | null)[] = [];
      const given: boolean[] = [];
      const owed = new OwedFrame(gl, (ms, up) => { took.push(ms); given.push(up); }, () => hidden);
      expect(owed.busy).toBe(false);
      owed.sent(performance.now());
      vi.advanceTimersByTime(20 * LOOK_MS);
      expect(owed.busy).toBe(true);
      expect(took).toEqual([]);
      signalled = true;
      vi.advanceTimersByTime(LOOK_MS);
      expect(owed.busy).toBe(false);
      expect(took).toEqual([21 * LOOK_MS]);
      hidden = true;
      owed.sent(performance.now());
      hidden = false;
      vi.advanceTimersByTime(LOOK_MS);
      expect(took.at(-1)).toBeNull();
      // let go of: nothing is heard later; a lost context owes nothing
      owed.sent(performance.now());
      owed.drop();
      vi.advanceTimersByTime(10 * LOOK_MS);
      lost = true;
      owed.sent(performance.now());
      expect(owed.busy).toBe(false);
      expect(took).toHaveLength(2);
      lost = false;
      // asked before the timer looks: the answer is the fence's, not the timer's
      signalled = true;
      owed.sent(performance.now());
      expect(owed.busy).toBe(false);
      expect(took).toEqual([21 * LOOK_MS, null, 0]);
      // a fence that never signals is given up, and says nothing of the time
      signalled = false;
      owed.sent(performance.now());
      vi.advanceTimersByTime(LOST_MS);
      expect(owed.busy).toBe(true);
      vi.advanceTimersByTime(2 * LOOK_MS);
      expect(owed.busy).toBe(false);
      expect(took.at(-1)).toBeNull();
      // and only that one was not finished: the hidden page's was
      expect(given).toEqual([false, false, false, true]);
      expect(made).toHaveLength(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it('knows a renderer without a graphics card by its name', () => {
    for (const n of ['ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver)',
      'llvmpipe (LLVM 15.0.7, 256 bits)', 'ANGLE (Microsoft, Microsoft Basic Render Driver Direct3D11 vs_5_0 ps_5_0)', 'Apple Software Renderer']) expect(drawnBySoftware(n)).toBe(true);
    for (const n of ['ANGLE (Apple, ANGLE Metal Renderer: Apple M3 Max, Unspecified Version)', 'Mali-G715', 'WebKit WebGL',
      'ANGLE (Intel, Intel(R) UHD Graphics 620 Direct3D11 vs_5_0 ps_5_0)']) expect(drawnBySoftware(n)).toBe(false);
  });
});

describe('maze-runner: the plate headless', () => {
  function mount(params: Params = {}, thumbnail = false, width = 800, interactive?: boolean) {
    let rows: Stat[] = [];
    const all: Params = { ...Object.fromEntries(plate.params.map((d) => [d.key, d.value])), ...params };
    const ctx: PlateContext = {
      width, height: Math.round(width / plate.aspectAt!(width)), params: all, seed: 42, rnd: mulberry32(42), theme: 'dark',
      bg: GROUNDS.dark.bg, fg: GROUNDS.dark.fg, palette: () => lookupPalette(String(all.palette)), thumbnail,
      stats: (r) => { rows = r; }, chart: () => {}, ...(interactive === false ? { interactive } : {}),
    };
    const sim = plate.create(p5Stub(), ctx);
    sim.setup();
    return { sim, read: (label: string) => rows.find((r) => r.label === label)?.value };
  }

  it('carves the maze its controls ask for and reads it out', () => {
    const { sim, read } = mount({ algorithm: 'binary' });
    sim.draw();
    expect(read('cells')).toBe(String(14 * rows(14)));
    expect(read('passages')).toBe(String(14 * rows(14) - 1));
    expect(read('shortest route')).toBe(String(14 + rows(14) - 2));
    expect(read('rival route')).toBeDefined();
    expect(Number.parseFloat(read('dead-end share')!)).toBeGreaterThan(0);
    sim.step!();
    sim.draw();
    sim.reset!();
    sim.dispose!();
  });

  it('keeps the race over a remount of the same maze, and starts afresh for another', () => {
    const a = mount({ players: '2', rival: 'none' });
    a.sim.draw();
    a.sim.dispose!();
    const b = mount({ players: '2', rival: 'none' }, false, 390);
    b.sim.draw();
    expect(b.read('rival route')).toBeUndefined();
    expect(b.read('P1 steps')).toBeUndefined();
    b.sim.dispose!();
  });

  it('does nothing once disposed, even when p5 runs its setup after the unmount', () => {
    const { sim, read } = mount();
    sim.dispose!();
    sim.setup();
    sim.draw();
    expect(read('cells')).toBeUndefined();
  });

  it('on a card that takes no input shows the maze and keeps no race of the page', () => {
    const page = mount({ size: 9 });
    page.sim.draw();
    const card = mount({ size: 9 }, false, 320, false);
    card.sim.draw();
    expect(card.read('cells')).toBe(String(9 * rows(9)));
    card.sim.dispose!();
    page.sim.dispose!();
  });

  it('draws a thumbnail from one frame', () => {
    expect(plate.thumbnailFrames).toBe(1);
    const t = mount({}, true);
    t.sim.draw();
    t.sim.dispose!();
    expect(plate.aspectAt!(390)).toBeLessThan(1);
  });
});
