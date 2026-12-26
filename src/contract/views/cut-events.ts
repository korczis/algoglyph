// The view of the `cut-events` trace adapter (articulation-points): the open and finished vertices
// with their low points, and the vertices under which a block has closed. Discovered by
// src/contract/views.ts.
import type { CutFrame, CutInput } from '../articulation-points.mjs';
import { VALIDATORS } from '../registry.mjs';
import { applied, num, OUT_OF_RANGE, searchCaption, searchSvg } from '../search-view';
import type { ContractView } from '../views';

export const ADAPTER = 'cut-events';

export const view: ContractView = {
  svg(input, all, upto) {
    if (VALIDATORS['cut-vertex-graph'].check(input)) return OUT_OF_RANGE;
    const { vertices, edges } = input as CutInput;
    const frames = applied<CutFrame>(all, upto);
    const low = new Map<number, number>(), done = new Set<number>(), closed = new Map<number, number>(), roots = new Set<number>(), walked = new Map<string, string>();
    for (const f of frames) {
      low.set(f.vertex, f.low);
      if (f.other < 0) roots.add(f.vertex);
      if (f.event === 'finish') done.add(f.vertex); else walked.set([f.vertex, f.other].sort((a, b) => a - b).join(), f.event === 'enter' ? 'tree edge' : 'way back up');
      if (f.block >= 0) closed.set(f.other, (closed.get(f.other) ?? 0) + 1);
    }
    // a root separates only when a second block closes under it
    const separates = (v: number) => (closed.get(v) ?? 0) >= (roots.has(v) ? 2 : 1);
    const cuts = [...closed.keys()].filter(separates).length;
    return searchSvg({
      title: `Articulation points: ${low.size} of ${vertices} vertices entered, ${cuts} cut vertices found`,
      vertices, edges, shown: frames.length, total: all.length,
      vertex: (v) => {
        if (!low.has(v)) return { tone: 'quiet', state: 'not entered' };
        const state = separates(v) ? 'cut vertex' : done.has(v) ? 'finished' : 'open';
        return { tone: separates(v) ? 'found' : done.has(v) ? 'done' : 'open', state: `${state}, low point ${num(low.get(v))}`, note: `low ${num(low.get(v))}` };
      },
      edge: (e) => { const s = walked.get([...edges[e].slice(0, 2)].sort((a, b) => a - b).join()); return s ? { tone: s === 'tree edge' ? 'open' : 'done', state: s } : { tone: 'quiet', state: 'not walked' }; },
    });
  },
  caption: (all, at, mode) => searchCaption<CutFrame>(all, at, mode, 'no vertex is entered', (f) => ({
    enter: `enter vertex ${num(f.vertex)}${f.other < 0 ? ', the root of a new tree' : ` from ${num(f.other)}`}, entry time ${num(f.low)}`,
    back: `an edge from ${num(f.vertex)} climbs back to ${num(f.other)}, so its low point is now ${num(f.low)}`,
    finish: `finish vertex ${num(f.vertex)} with low point ${num(f.low)}${f.block >= 0 ? `: nothing below climbs above ${num(f.other)}, so block ${num(f.block)} closes there` : ''}`,
  })[f.event]),
};
