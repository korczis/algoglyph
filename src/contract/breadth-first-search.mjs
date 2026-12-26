// The breadth-first-search entries of the contract registries (ADR 0032): the independent judge of
// algorithms/breadth-first-search/algorithm.rhai. The fewest moves to every cell come from sweeps
// over the grid that lower each cell to one more than its best neighbour until nothing changes: no
// queue and no order of visits. The path is walked move by move, and the order of the search is held
// to the documented one, ring by ring. algorithms/breadth-first-search/algorithm.lean proves why
// distances that rise by at most one a move bound every path from below, for its model.
// Discovered by modules.generated.mjs.
import { eventAdapter, fieldError, graphOracle, once, same, traceError } from './_graph-search.mjs';

/** The package's own bounds (`fn meta()`). */
export const MAX_SIDE = 64;
export const MAX_WALLS = 4096;

const ROW = { x: 'integer', y: 'integer', distance: 'integer', queue: 'integer' };
/** `queue` is the number of cells waiting after the event. */
export const EVENTS = { reach: ROW, take: ROW };

const side = (v) => Number.isInteger(v) && v >= 1 && v <= MAX_SIDE;
const inside = (g, c) => Array.isArray(c) && c.length === 2 && c.every(Number.isInteger) && c[0] >= 0 && c[1] >= 0 && c[0] < g.width && c[1] < g.height;
/** right, down, left, up: the order the search tries a cell's neighbours in. */
const MOVES = [[1, 0], [0, 1], [-1, 0], [0, -1]];

export const VALIDATORS = {
  'grid-with-open-ends': {
    title: `grid.width and grid.height are integers 1..${MAX_SIDE}; grid.walls is a list of at most ${MAX_WALLS} cells [x, y] of the grid; start and goal are open cells of it`,
    check(input) {
      const g = input?.grid;
      if (!side(g?.width) || !side(g.height)) return `the grid must be 1 to ${MAX_SIDE} cells wide and high`;
      if (!Array.isArray(g.walls) || g.walls.length > MAX_WALLS) return `walls must be a list of at most ${MAX_WALLS} cells`;
      const bad = g.walls.findIndex((c) => !inside(g, c));
      if (bad >= 0) return `wall ${bad + 1} is not a cell [x, y] of the grid`;
      for (const end of ['start', 'goal']) {
        if (!inside(g, input[end])) return `${end} is not a cell [x, y] of the grid`;
        if (g.walls.some((c) => same(c, input[end]))) return `${end} is a wall`;
      }
      return null;
    },
  },
};

const wallsOf = (g) => new Set(g.walls.map(String));
const neighbours = (g, walls, [x, y]) => MOVES.map(([dx, dy]) => [x + dx, y + dy]).filter((c) => inside(g, c) && !walls.has(String(c)));

/**
 * The fewest moves from the start to every cell, as rows, −1 where there is no way: sweeps to a fixed
 * point. The sweeps alternate direction, so a corridor that turns at every other row settles in a few
 * sweeps per turn and not in one per cell (46 s against milliseconds on a 64 by 64 grid).
 */
export const fewestMoves = once(({ grid: g, start }) => {
  const { width: w, height: h } = g, far = new Array(w * h).fill(Infinity), open = new Array(w * h).fill(true);
  for (const [x, y] of g.walls) open[y * w + x] = false;
  far[start[1] * w + start[0]] = 0;
  const settle = (i) => {
    if (!open[i]) return false;
    const x = i % w;
    const best = 1 + Math.min(x > 0 ? far[i - 1] : Infinity, x < w - 1 ? far[i + 1] : Infinity, i >= w ? far[i - w] : Infinity, i < w * (h - 1) ? far[i + w] : Infinity);
    if (best >= far[i]) return false;
    far[i] = best;
    return true;
  };
  for (let changed = true; changed;) {
    changed = false;
    for (let i = 0; i < w * h; i++) if (settle(i)) changed = true;
    for (let i = w * h - 1; i >= 0; i--) if (settle(i)) changed = true;
  }
  return Array.from({ length: h }, (_, y) => far.slice(y * w, (y + 1) * w).map((d) => (d === Infinity ? -1 : d)));
});

/** The documented search, ring by ring: it stops when it takes the goal. */
export const reference = once((input) => {
  const { grid: g, start, goal } = input, walls = wallsOf(g), events = [];
  const distances = Array.from({ length: g.height }, () => new Array(g.width).fill(-1)), from = new Map();
  let ring = [start], processed = 0, found = false;
  const reach = ([x, y], distance, waiting) => { distances[y][x] = distance; events.push({ event: 'reach', x, y, distance, queue: waiting }); };
  reach(start, 0, 1);
  for (let d = 0; ring.length && !found; d++) {
    const next = [];
    for (const [i, cell] of ring.entries()) {
      processed++;
      events.push({ event: 'take', x: cell[0], y: cell[1], distance: d, queue: ring.length - i - 1 + next.length });
      if (same(cell, goal)) { found = true; break; }
      for (const c of neighbours(g, walls, cell)) if (distances[c[1]][c[0]] < 0) {
        next.push(c);
        from.set(String(c), cell);
        reach(c, d + 1, ring.length - i - 1 + next.length);
      }
    }
    ring = next;
  }
  const path = [];
  if (found) for (let c = goal; c; c = from.get(String(c))) path.unshift(c);
  return { status: found ? 'found' : 'no_path', cost: found ? path.length - 1 : -1, processed, path, distances, events };
});

export const PROPERTIES = {
  'path-through-open-cells': {
    title: 'a path found runs from start to goal by single moves through open cells, and its length is the cost; with no way there is no path and the cost is −1',
    check(input, out) {
      const p = out.path, walls = wallsOf(input.grid);
      if (!Array.isArray(p)) return 'the output has no path';
      if (out.status !== 'found') return p.length === 0 && out.cost === -1 ? null : `the status is ${out.status}, yet a path or a cost is given`;
      if (!same(p[0], input.start) || !same(p.at(-1), input.goal)) return 'the path does not run from start to goal';
      if (p.length !== out.cost + 1) return `the path makes ${p.length - 1} moves, the cost is ${out.cost}`;
      const bad = p.findIndex((c, i) => i > 0 && !neighbours(input.grid, walls, p[i - 1]).some((q) => same(q, c)));
      return bad < 0 ? null : `move ${bad} to [${p[bad]}] is not one step onto an open cell`;
    },
  },
  'fewest-moves': {
    title: 'the cost is the fewest moves there are, and every distance given is the fewest moves to its cell',
    check(input, out) {
      const far = fewestMoves(input), [x, y] = input.goal;
      if (out.cost !== far[y][x]) return `the cost is ${out.cost}, the fewest moves are ${far[y][x]}`;
      const cells = far.flatMap((row, j) => row.map((d, i) => [i, j, d]));
      const bad = cells.find(([i, j, d]) => { const got = out.distances?.[j]?.[i]; return got !== d && !(got === -1 && d >= out.cost && out.cost >= 0); });
      return bad ? `cell [${bad[0]}, ${bad[1]}] is given distance ${out.distances?.[bad[1]]?.[bad[0]]}, the fewest moves to it are ${bad[2]}` : null;
    },
  },
  'search-ring-by-ring': {
    title: 'of the shortest paths, the one the documented search finds, with the cells it reached and took: neighbours tried right, down, left, up, stopping at the goal',
    check: (input, out) => fieldError(out, reference(input), ['status', 'processed', 'path', 'distances']),
  },
  'queue-trace-replays': {
    title: 'the events are the documented search step by step: every cell reached and taken, its distance, and how many cells wait',
    check: (input, out) => traceError(out.events, reference(input).events),
  },
};

export const ORACLES = {
  'grid-relaxation': {
    ...graphOracle({
      title: 'the fewest moves by sweeps over the grid to a fixed point, the path walked move by move, and the documented search ring by ring',
      properties: PROPERTIES,
      validator: VALIDATORS['grid-with-open-ends'],
      reference: (input) => ({ ...reference(input), cost: fewestMoves(input)[input.goal[1]][input.goal[0]] }),
      decides: ['status', 'cost', 'path'],
      contradict: (c) => ({ ...c, expect: { ...c.expect, cost: (c.expect?.cost ?? 0) + 1 } }),
    }),
  },
};

export const ADAPTERS = {
  'queue-events': eventAdapter('one event of the search per frame: a cell reached and queued, or a cell taken from the queue', EVENTS),
};
