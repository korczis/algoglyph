// The race through a maze, without a picture: who stands where, what the walls stop, what the
// rival does and who has won. One cell is one unit; x grows right and y down, as in the kernel.
import { carve, type Algorithm, type Maze } from './engine';

/** Seconds of one step of the game. */
export const DT = 1 / 60;
/** A player's radius, and half the width of a wall and of the post at each corner, in cells. */
export const BODY = 0.15;
export const WALL = 0.07;
export const POST = 0.1;
/** Cells a second, and radians a second. */
export const SPEED = 2.6;
export const TURN = 3;
/** Seconds a hint shows the way. */
export const HINT_S = 4;

/** Right, down, left, up: the order a right-hand turn steps through. */
const DIRS: [number, number][] = [[1, 0], [0, 1], [-1, 0], [0, -1]];

/** Whether a passage leads from cell `c` in direction `d`. */
export function opens(m: Maze, c: number, d: number): boolean {
  if (d === 0) return (m.open[c] & 1) !== 0;
  if (d === 1) return (m.open[c] & 2) !== 0;
  if (d === 2) return c % m.width > 0 && (m.open[c - 1] & 1) !== 0;
  return c >= m.width && (m.open[c - m.width] & 2) !== 0;
}

const towards = (m: Maze, c: number, d: number): number => c + DIRS[d][0] + DIRS[d][1] * m.width;

/** The cells from `c` to the exit, both included: downhill over the kernel's distances. */
export function wayOut(m: Maze, c: number): number[] {
  const way = [c];
  while (m.distance[c] > 0) {
    const d = DIRS.findIndex((_, k) => opens(m, c, k) && m.distance[towards(m, c, k)] < m.distance[c]);
    c = towards(m, c, d);
    way.push(c);
  }
  return way;
}

/** The cells a walker enters that keeps its right hand on the wall, from cell 0 to the exit. */
export function rightHand(m: Maze): number[] {
  let c = 0;
  let facing = 0;
  const way = [c];
  while (m.distance[c] > 0) {
    // right of where it faces, then ahead, then left, then back
    facing = [1, 0, 3, 2].map((k) => (facing + k) % 4).find((d) => opens(m, c, d))!;
    c = towards(m, c, facing);
    way.push(c);
  }
  return way;
}

/** What a player asks for: forward and to the right, each in [-1, 1]. */
export interface Drive { go: number; turn: number }

export interface Player {
  x: number;
  y: number;
  /** Radians, 0 to the right, growing clockwise as seen from above. */
  heading: number;
  cell: number;
  /** Cells entered, the start not counted. */
  steps: number;
  hints: number;
  /** Seconds the hint still shows. */
  hint: number;
  wins: number;
}

export type Rival = 'none' | 'follower' | 'solver';
export type Phase = 'ready' | 'play' | 'won';

export interface Options {
  players: number;
  width: number;
  height: number;
  algorithm: Algorithm;
  rival: Rival;
  seed: number;
}

/** Move a body inside its cell out of the walls and corner posts around it. */
export function collide(m: Maze, p: { x: number; y: number }, cell: number): void {
  const cx = cell % m.width;
  const cy = Math.floor(cell / m.width);
  const near = BODY + WALL;
  if (!opens(m, cell, 0)) p.x = Math.min(p.x, cx + 1 - near);
  if (!opens(m, cell, 2)) p.x = Math.max(p.x, cx + near);
  if (!opens(m, cell, 1)) p.y = Math.min(p.y, cy + 1 - near);
  if (!opens(m, cell, 3)) p.y = Math.max(p.y, cy + near);
  for (const px of [cx, cx + 1]) {
    for (const py of [cy, cy + 1]) {
      const dx = p.x - px;
      const dy = p.y - py;
      const r = Math.hypot(dx, dy);
      if (r >= BODY + POST) continue;
      // exactly on the post: out towards the middle of the cell
      const ux = r > 0 ? dx / r : Math.sign(cx + 0.5 - px) * Math.SQRT1_2;
      const uy = r > 0 ? dy / r : Math.sign(cy + 0.5 - py) * Math.SQRT1_2;
      p.x = px + ux * (BODY + POST);
      p.y = py + uy * (BODY + POST);
    }
  }
}

export class Game {
  maze!: Maze;
  players: Player[] = [];
  phase: Phase = 'ready';
  /** Seconds of the race. */
  time = 0;
  /** Who won the last race. */
  winner = -1;
  /** Races started over in a new maze. */
  round = 0;
  /** Per cell: 0 never entered, else 1 + the last player who entered it. */
  trail!: Uint8Array;
  rivalWay: number[] = [];
  /** Cells the rival has walked, with its fraction of the next. */
  rivalAt = 0;

  constructor(readonly options: Options) {
    const heading = 0;
    this.players = Array.from({ length: options.players }, () =>
      ({ x: 0, y: 0, heading, cell: 0, steps: 0, hints: 0, hint: 0, wins: 0 }));
    this.build();
  }

  private build(): void {
    const o = this.options;
    this.maze = carve(o.width, o.height, o.algorithm, o.seed + this.round * 104729);
    this.rivalWay = o.rival === 'follower' ? rightHand(this.maze) : o.rival === 'solver' ? wayOut(this.maze, 0) : [];
    this.restart();
  }

  /** The same maze from its start. */
  restart(): void {
    this.phase = 'ready';
    this.time = 0;
    this.winner = -1;
    this.rivalAt = 0;
    this.trail = new Uint8Array(this.maze.width * this.maze.height);
    const n = this.players.length;
    this.players.forEach((p, i) => {
      // side by side across the first cell, facing its way out
      const along = 0.5 + (n > 1 ? (i / (n - 1) - 0.5) * 0.4 : 0);
      const right = opens(this.maze, 0, 0);
      Object.assign(p, right ? { x: 0.5, y: along, heading: 0 } : { x: along, y: 0.5, heading: Math.PI / 2 },
        { cell: 0, steps: 0, hints: 0, hint: 0 });
    });
  }

  /** The next maze; the wins stay. */
  next(): void {
    this.round++;
    this.build();
  }

  start(): void {
    if (this.phase === 'ready') this.phase = 'play';
  }

  hint(i: number): void {
    const p = this.players[i];
    if (this.phase !== 'play' || !p || p.hint > 0) return;
    p.hint = HINT_S;
    p.hints++;
  }

  /** Where the rival stands, or null without one. */
  rivalPlace(): { x: number; y: number; heading: number } | null {
    const way = this.rivalWay;
    if (!way.length) return null;
    const w = this.maze.width;
    const i = Math.min(way.length - 1, Math.floor(this.rivalAt));
    const a = way[i];
    const b = way[Math.min(way.length - 1, i + 1)];
    const f = this.rivalAt - i;
    const dx = (b % w) - (a % w);
    const dy = Math.floor(b / w) - Math.floor(a / w);
    return { x: (a % w) + 0.5 + dx * f, y: Math.floor(a / w) + 0.5 + dy * f, heading: Math.atan2(dy, dx) };
  }

  rivalHome(): boolean {
    return this.rivalWay.length > 0 && this.rivalAt >= this.rivalWay.length - 1;
  }

  /**
   * One step of DT seconds. `compass` reads a drive as directions on the map (the view from
   * above), otherwise as walking and turning. The first player to reach the exit wins.
   */
  step(drives: Drive[], compass: boolean, rivalSpeed: number): void {
    if (this.phase !== 'play') return;
    this.time += DT;
    const m = this.maze;
    if (this.rivalWay.length) this.rivalAt = Math.min(this.rivalWay.length - 1, this.rivalAt + rivalSpeed * DT);
    this.players.forEach((p, i) => {
      const d = drives[i] ?? { go: 0, turn: 0 };
      p.hint = Math.max(0, p.hint - DT);
      let vx: number;
      let vy: number;
      if (compass) {
        const len = Math.max(1, Math.hypot(d.go, d.turn));
        vx = d.turn / len;
        vy = -d.go / len;
        if (vx || vy) p.heading = Math.atan2(vy, vx);
      } else {
        p.heading += d.turn * TURN * DT;
        const go = d.go < 0 ? d.go * 0.6 : d.go;
        vx = Math.cos(p.heading) * go;
        vy = Math.sin(p.heading) * go;
      }
      p.x += vx * SPEED * DT;
      p.y += vy * SPEED * DT;
      collide(m, p, p.cell);
      const cell = Math.floor(p.y) * m.width + Math.floor(p.x);
      if (cell !== p.cell) {
        p.cell = cell;
        p.steps++;
      }
      this.trail[cell] = i + 1;
      if (m.distance[cell] === 0 && this.phase === 'play') {
        this.phase = 'won';
        this.winner = i;
        p.wins++;
      }
    });
  }
}

/** Screen rectangles of each player's view, and the map's when it has a place of its own. */
export interface Rect { x: number; y: number; w: number; h: number }
export function layout(players: number, w: number, h: number): { views: Rect[]; map: Rect | null } {
  if (players === 1) return { views: [{ x: 0, y: 0, w, h }], map: null };
  if (players === 2) {
    const wide = w >= h;
    const size = wide ? { w: w / 2, h } : { w, h: h / 2 };
    return { views: [{ x: 0, y: 0, ...size }, { x: wide ? w / 2 : 0, y: wide ? 0 : h / 2, ...size }], map: null };
  }
  const at = (i: number): Rect => ({ x: (i % 2) * (w / 2), y: Math.floor(i / 2) * (h / 2), w: w / 2, h: h / 2 });
  return { views: [at(0), at(1), at(2)], map: at(3) };
}
