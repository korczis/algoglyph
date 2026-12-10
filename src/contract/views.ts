// The picture of a contracted run, chosen by the contract's trace adapter (ADR 0031): each adapter
// id names the pure SVG view that draws its frames and the caption of one frame. The IDE's
// contract panel asks for the view by id, so a new adapter brings its own view and the panel stays
// generic. test/contract-dijkstra.test.ts.
import { graphCaption, graphSvg } from './graph-view';
import type { Edge, GraphFrame } from './dijkstra.mjs';
import { caption, probeSvg } from './probe-view';
import type { Frame } from './registry.mjs';

type Input = Record<string, unknown>;

export interface RunView {
  /** What one frame is called, singular and plural. */
  unit: [string, string];
  svg(input: Input, frames: readonly unknown[], upto: number): string;
  caption(frames: readonly unknown[], at: number): string;
}

export const VIEWS: Record<string, RunView> = {
  'probe-interval': {
    unit: ['probe', 'probes'],
    svg: (input, frames, upto) => probeSvg({ keys: Array.isArray(input.keys) ? (input.keys as number[]) : [], key: Number(input.key), frames: frames as Frame[], upto }),
    caption: (frames, at) => caption(frames as Frame[], at),
  },
  'graph-events': {
    unit: ['operation', 'operations'],
    svg: (input, frames, upto) => graphSvg({
      edges: Array.isArray(input.edges) ? (input.edges as Edge[]) : [],
      start: String(input.start), target: String(input.target), frames: frames as GraphFrame[], upto,
    }),
    caption: (frames, at) => graphCaption(frames as GraphFrame[], at),
  },
};

/** Drawn when no view is registered for an adapter: says so, and invents nothing. */
export const noView = (adapter: string): RunView => ({
  unit: ['step', 'steps'],
  svg: () => `<p class="text-xs text-gray-600 dark:text-gray-400" data-contract-no-view="">No view is registered for the trace adapter ${adapter.replace(/[^\w.-]/g, '')}.</p>`,
  caption: () => '',
});

/** The view of an adapter; a registry adapter without one gets noView (a test refuses that). */
export const viewFor = (adapter: string): RunView => (Object.hasOwn(VIEWS, adapter) ? VIEWS[adapter] : noView(adapter));
