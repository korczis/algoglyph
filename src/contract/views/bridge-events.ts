// The view of the `bridge-events` trace adapter (bridges): the open and finished vertices with their
// low points, the way back up and the bridges found so far. Discovered by src/contract/views.ts.
import type { BridgeFrame, BridgesInput } from '../bridges.mjs';
import { VALIDATORS } from '../registry.mjs';
import { applied, num, OUT_OF_RANGE, searchCaption, searchSvg } from '../search-view';
import type { ContractView } from '../views';

export const ADAPTER = 'bridge-events';

export const view: ContractView = {
  svg(input, all, upto) {
    if (VALIDATORS['bridge-graph'].check(input)) return OUT_OF_RANGE;
    const { vertices, edges } = input as BridgesInput;
    const frames = applied<BridgeFrame>(all, upto);
    const low = new Map<number, number>(), done = new Set<number>(), walked = new Map<number, string>();
    for (const f of frames) {
      low.set(f.vertex, f.low);
      if (f.event === 'finish') done.add(f.vertex);
      if (f.edge >= 0) walked.set(f.edge, { enter: 'tree edge', back: 'way back up', finish: 'bridge' }[f.event]);
    }
    const tone = { 'tree edge': 'open', 'way back up': 'done', bridge: 'found' } as const;
    const found = [...walked.values()].filter((s) => s === 'bridge').length;
    return searchSvg({
      title: `Bridges: ${low.size} of ${vertices} vertices entered, ${found} bridges found`,
      vertices, edges, shown: frames.length, total: all.length,
      vertex: (v) => (!low.has(v) ? { tone: 'quiet', state: 'not entered' }
        : { tone: done.has(v) ? 'done' : 'open', state: `${done.has(v) ? 'finished' : 'open'}, low point ${num(low.get(v))}`, note: `low ${num(low.get(v))}` }),
      edge: (e) => { const s = walked.get(e) as keyof typeof tone | undefined; return s ? { tone: tone[s], state: s } : { tone: 'quiet', state: 'not walked' }; },
    });
  },
  caption: (all, at, mode) => searchCaption<BridgeFrame>(all, at, mode, 'no vertex is entered', (f) => ({
    enter: `enter vertex ${num(f.vertex)}${f.other < 0 ? ', the root of a new tree' : ` from ${num(f.other)}`}, entry time ${num(f.low)}`,
    back: `an edge from ${num(f.vertex)} climbs back to ${num(f.other)}, so its low point is now ${num(f.low)}`,
    finish: `finish vertex ${num(f.vertex)} with low point ${num(f.low)}${f.edge >= 0 ? `: nothing below reaches ${num(f.other)} or above, so edge ${num(f.edge)} is a bridge` : ''}`,
  })[f.event]),
};
