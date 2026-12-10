// The view of the `graph-events` trace adapter (dijkstra): the graph, the frontier, the settled
// vertices and the edge being relaxed, drawn from the events the script emitted
// (src/contract/graph-view.ts). Discovered by src/contract/views.ts; nothing lists this file.
import type { Edge, GraphFrame } from '../dijkstra.mjs';
import { graphCaption, graphSvg } from '../graph-view';
import type { ContractView } from '../views';

export const ADAPTER = 'graph-events';

export const view: ContractView = {
  svg: (input, frames, upto) => {
    const i = input as { edges?: unknown; start?: unknown; target?: unknown };
    const edges = Array.isArray(i.edges) ? (i.edges as Edge[]) : [];
    return graphSvg({ edges, start: String(i.start), target: String(i.target), frames: frames as GraphFrame[], upto });
  },
  caption: (frames, at, mode) => (mode === 'step' ? graphCaption(frames as GraphFrame[], at)
    : `${frames.length} operation${frames.length === 1 ? '' : 's'} in the trace the script emitted.`),
};
