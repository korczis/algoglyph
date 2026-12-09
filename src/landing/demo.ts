// The home page's "three steps" demo: a real tool call and its real answer. The request is the
// kernel's committed reference fixture and the answer is the text the MCP server prints for it,
// byte for byte (test/landing.test.ts holds it to the WebAssembly runtime). Every number the demo
// states (grid size, cost, cells processed) is read from the fixture, never typed.
import request from '../../crates/algoglyph-kernels/fixtures/pathfinding/reference.json';
import envelope from '../../crates/algoglyph-kernels/fixtures/pathfinding/reference.summary.json';

/** The tool Claude Code calls: the capability's id with dots as underscores. */
export const DEMO_CAPABILITY = 'algoglyph.pathfinding.compare';
export const DEMO_TOOL = DEMO_CAPABILITY.replaceAll('.', '_');

type Cell = [number, number];

interface Run {
  algorithm: string;
  status: string;
  cost: number;
  path: Cell[];
  processed: number;
  pushed: number;
}

interface Result {
  dijkstra: Run;
  astar: Run;
  findings: { both_found: boolean; same_cost: boolean; fewer_processed: string; processed_difference: number };
}

/** A value printed as serde_json prints a `Value`: compact, every object's keys in byte order. */
export function serde(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(serde).join(',')}]`;
  if (v && typeof v === 'object') {
    const keys = Object.keys(v).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${keys.map((k) => `${JSON.stringify(k)}:${serde((v as Record<string, unknown>)[k])}`).join(',')}}`;
  }
  return JSON.stringify(v);
}

export interface Demo {
  tool: string;
  /** What the reader types into Claude Code. */
  prompt: string;
  /** The tool call's arguments, as Claude Code sends them. */
  args: string;
  /** The tool result's text, exactly as the server prints it. */
  text: string;
  /** The answer in a sentence, from the result's own findings. */
  readout: string;
  rows: { name: string; cost: number; processed: number; pushed: number; dash: boolean }[];
  grid: { width: number; height: number; walls: Cell[] };
  /** SVG path data, one unit per cell: each algorithm's route through the cells' centres, and
   * the walls as unit squares (one path: a template inside an SVG breaks the build's HTML parser). */
  routes: { dijkstra: string; astar: string; walls: string };
}

const name = (a: string) => (a === 'astar' ? 'A*' : 'Dijkstra');

function route(path: Cell[]): string {
  return path.map(([x, y], i) => `${i ? 'L' : 'M'}${x + 0.5} ${y + 0.5}`).join('');
}

export function demo(req: typeof request = request, env: { result: unknown } = envelope): Demo {
  const r = env.result as Result;
  const g = req.grid as { width: number; height: number; walls: Cell[] };
  const f = r.findings;
  const fewer = name(f.fewer_processed);
  const other = f.fewer_processed === 'astar' ? r.dijkstra : r.astar;
  const readout = `${f.both_found ? 'Both found the goal' : 'Not both found the goal'}`
    + `${f.same_cost ? `, at the same cost of ${r.astar.cost}` : ''}; ${fewer} processed`
    + ` ${f.processed_difference} fewer cells than ${name(other.algorithm)}.`;
  return {
    tool: DEMO_TOOL,
    prompt: `Compare Dijkstra and A* on a ${g.width} × ${g.height} grid with a wall down the middle.`,
    args: JSON.stringify(req, null, 2).replace(/\[\n\s+(\d+),\n\s+(\d+)\n\s+\]/g, '[$1, $2]'),
    text: serde(r),
    readout,
    rows: [r.dijkstra, r.astar].map((x) => ({ name: name(x.algorithm), cost: x.cost, processed: x.processed,
      pushed: x.pushed, dash: x.algorithm === 'astar' })),
    grid: g,
    routes: { dijkstra: route(r.dijkstra.path), astar: route(r.astar.path),
      walls: g.walls.map(([x, y]) => `M${x} ${y}h1v1h-1z`).join('') },
  };
}
