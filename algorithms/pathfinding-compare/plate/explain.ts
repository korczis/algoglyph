// What a finished comparison says, derived from that run's own result and nothing else: the
// option each prediction question measured, and the sentences that explain it. A sentence is
// chosen by what the counts show (equal or not, found or not, h = 0 or Manhattan), never by
// what A* usually does, and none of them turns one map into a general rule.
import type { Outcome, Question } from '../../../src/core/plate';
import type { CompareResult } from './engine';

export const QUESTIONS: Question[] = [
  {
    id: 'length',
    prompt: 'Will both find a shortest path of the same length?',
    options: [
      { value: 'same', label: 'Yes, the same length' },
      { value: 'different', label: 'No, different lengths' },
      { value: 'none', label: 'Neither finds a path' },
    ],
  },
  {
    id: 'fewer',
    prompt: 'Which one processes fewer cells while it searches?',
    options: [
      { value: 'dijkstra', label: 'Dijkstra' },
      { value: 'astar', label: 'A*' },
      { value: 'equal', label: 'Both process the same number' },
    ],
  },
];

const same = (a: [number, number][], b: [number, number][]) =>
  a.length === b.length && a.every((c, i) => c[0] === b[i][0] && c[1] === b[i][1]);

export function outcome(r: CompareResult): Outcome {
  const d = r.dijkstra;
  const a = r.astar;
  const lines: string[] = [];
  const length = r.findings.both_found ? (r.findings.same_cost ? 'same' : 'different')
    : d.status === 'no_path' && a.status === 'no_path' ? 'none' : 'different';

  if (length === 'none') {
    lines.push('Neither search found a path: no route through the free cells joins the start to the goal.');
  } else if (length === 'same') {
    lines.push(`Both paths cost ${d.cost} moves. Every move costs 1, and both searches return a `
      + 'shortest path: Dijkstra always, A* because one move never lowers its estimate by more than '
      + 'the move costs, so a cell it has processed never needs a second look.');
    lines.push(same(d.path, a.path) ? 'Here they even took the same cells.'
      : 'Their paths are not the same cells: several different paths can share the shortest length.');
  } else {
    lines.push(`The path costs differ: Dijkstra ${d.cost ?? 'none'}, A* ${a.cost ?? 'none'}.`);
  }

  const fewer = r.findings.fewer_processed;
  const diff = Math.abs(r.findings.processed_difference);
  if (r.heuristic === 'zero') {
    lines.push(`With h = 0, A*'s priority g + h is just g, the cost so far: Dijkstra's priority. `
      + 'Both also try the neighbours in the same order and break ties the same way (first in, first '
      + `out), so here they processed the same cells in the same order: ${d.processed} each.`);
  } else if (length === 'none') {
    lines.push(`Each processed ${d.processed === a.processed ? `the same ${d.processed} cells` : `${d.processed} and ${a.processed} cells`}: `
      + 'to be sure there is no path a search must rule out every cell it can reach, and an estimate '
      + 'of the distance left cannot spare any of them.');
  } else if (fewer === 'astar') {
    lines.push(`A* processed ${a.processed} cells, Dijkstra ${d.processed}: ${diff} fewer on this map. `
      + 'Dijkstra spreads out evenly in every direction; A* takes first the cells whose cost so far '
      + 'plus Manhattan distance to the goal is smallest, so cells pointing away from the goal wait, '
      + 'and many are never needed.');
  } else if (fewer === 'equal') {
    lines.push(`Both processed ${d.processed} cells: on this map the estimate let A* skip nothing.`);
  } else {
    lines.push(`Dijkstra processed ${diff} fewer cells here (${d.processed} against ${a.processed}): `
      + 'on this grid the proof in algorithm.lean rules that out, so this result is a fault of the '
      + 'engine and worth reporting.');
  }
  lines.push('This is one map. How many cells an estimate saves depends on the walls, the goal and '
    + 'the estimate itself; change one and run again. The replay speed is a pace for watching, not '
    + 'a measurement of running time.');
  return { answers: { length, fewer }, lines };
}
