// The capability algoglyph.maze.generate as the browser runs it: the Rust kernel compiled to
// wasm32 (crates/algoglyph-kernels/src/maze), ported from github.com/korczis/maze-rs. There is no
// maze generator in TypeScript here.
import { contractVersion, respond as ask, type Envelope } from '../../../src/core/capability';

export type Algorithm = 'aldous-broder' | 'binary' | 'sidewinder' | 'wilson';

/** A carved maze, its distances measured from the exit (the last cell). */
export interface Maze {
  width: number;
  height: number;
  /** Per cell (y * width + x): 1 a passage right, 2 a passage down. */
  open: number[];
  /** The passages in the order they were carved, as two cell indices. */
  carved: [number, number][];
  /** Steps to the exit, per cell. */
  distance: number[];
  passages: number;
  deadEnds: number;
  walkSteps: number;
  /** Steps from the start (cell 0) to the exit. */
  solution: number;
}

interface CellsResult {
  width: number;
  height: number;
  passages: number;
  dead_ends: number;
  walk_steps: number;
  solution_steps: number;
  output: { format: 'cells'; open: number[]; carved: [number, number][]; distance: number[]; route: number[] };
}

/** The contract version the loaded module implements. */
export const CONTRACT_VERSION = contractVersion('maze');

/** Run one request in the kernel and return its envelope, text for text as natives get it. */
export const respond = (text: string): string => ask('maze', text);

export function carve(width: number, height: number, algorithm: Algorithm, seed: number): Maze {
  const env = JSON.parse(respond(JSON.stringify({
    contract_version: 1, width, height, algorithm, seed, format: 'cells', start: [width - 1, height - 1], goal: [0, 0],
  }))) as Envelope<CellsResult>;
  if (!env.ok) throw new Error(`algoglyph.maze.generate: ${env.error.message}`);
  const r = env.result;
  return {
    width, height, open: r.output.open, carved: r.output.carved, distance: r.output.distance,
    passages: r.passages, deadEnds: r.dead_ends, walkSteps: r.walk_steps, solution: r.solution_steps,
  };
}
