// The experiment's maps: a few authored layouts on one 21 × 13 grid, each turned into a request
// of the capability algoglyph.pathfinding.compare by its parameters, so a link carries the whole
// map (the preset, the passage row, the goal row and the estimate) and nothing else is needed to
// rebuild it. The default is the reference scenario every interface runs
// (crates/algoglyph-kernels/fixtures/pathfinding/reference.json; algorithms/pathfinding-compare/tests/pathfinding-compare.test.ts
// holds the two equal).

export type MapKind = 'wall' | 'open' | 'closed' | 'pocket';
export type Heuristic = 'manhattan' | 'zero';
export type Cell = [number, number];

export const WIDTH = 21;
export const HEIGHT = 13;
/** The start, left of centre, on the middle row. */
export const START: Cell = [2, 6];
/** The goal's column; its row is a parameter. */
export const GOAL_X = 18;
/** The wall's column, halfway between them. */
export const WALL_X = 10;

export const MAPS: { value: MapKind; label: string }[] = [
  { value: 'wall', label: 'Wall with one passage' },
  { value: 'open', label: 'Open field' },
  { value: 'closed', label: 'Closed wall' },
  { value: 'pocket', label: 'Pocket around the start' },
];

export interface CompareRequest {
  contract_version: 1;
  grid: { width: number; height: number; walls: Cell[] };
  start: Cell;
  goal: Cell;
  heuristic: Heuristic;
  detail: 'summary' | 'trace';
}

/** The impassable cells of a map. */
export function walls(kind: MapKind, gap: number): Cell[] {
  const out: Cell[] = [];
  if (kind === 'wall' || kind === 'closed') {
    for (let y = 0; y < HEIGHT; y++) if (kind === 'closed' || y !== gap) out.push([WALL_X, y]);
  }
  if (kind === 'pocket') {
    // a cup around the start whose bottom faces the goal and whose mouth faces away from it
    const [sx, sy] = START;
    for (let y = sy - 3; y <= sy + 3; y++) out.push([sx + 3, y]);
    for (let x = sx - 1; x < sx + 3; x++) out.push([x, sy - 3], [x, sy + 3]);
  }
  return out;
}

/** The request for one setting of the experiment's parameters. */
export function request(kind: MapKind, gap: number, goalRow: number, heuristic: Heuristic,
  detail: 'summary' | 'trace' = 'summary'): CompareRequest {
  return {
    contract_version: 1,
    grid: { width: WIDTH, height: HEIGHT, walls: walls(kind, gap) },
    start: [...START],
    goal: [GOAL_X, goalRow],
    heuristic,
    detail,
  };
}
