// The view of the `component-events` trace adapter (connected-components): each vertex's label under
// it, the stacked vertices, and the edges that passed a label on. Discovered by src/contract/views.ts.
import type { ComponentFrame, ComponentsInput } from '../connected-components.mjs';
import { VALIDATORS } from '../registry.mjs';
import { applied, num, OUT_OF_RANGE, searchCaption, searchSvg } from '../search-view';
import type { ContractView } from '../views';

export const ADAPTER = 'component-events';

export const view: ContractView = {
  svg(input, all, upto) {
    if (VALIDATORS['undirected-graph'].check(input)) return OUT_OF_RANGE;
    const { vertices, edges } = input as ComponentsInput;
    const frames = applied<ComponentFrame>(all, upto);
    const label = new Map<number, number>(), waiting = new Set<number>(), passed = new Set<string>();
    for (const f of frames) {
      if (f.event === 'take') waiting.delete(f.vertex);
      else { label.set(f.vertex, f.label); waiting.add(f.vertex); }
      if (f.event === 'label') passed.add(`${f.other},${f.vertex}`).add(`${f.vertex},${f.other}`);
    }
    return searchSvg({
      title: `Connected components: ${label.size} of ${vertices} vertices labelled, ${new Set(label.values()).size} pieces met, ${waiting.size} vertices on the stack`,
      vertices, edges, shown: frames.length, total: all.length,
      vertex: (v) => (!label.has(v) ? { tone: 'quiet', state: 'no label yet' }
        : { tone: waiting.has(v) ? 'open' : 'done', state: `piece ${num(label.get(v))}${waiting.has(v) ? ', on the stack' : ''}`, note: `piece ${num(label.get(v))}` }),
      edge: (e) => (passed.has(`${edges[e][0]},${edges[e][1]}`) ? { tone: 'done', state: 'passed a label on' } : { tone: 'quiet', state: 'passed nothing on' }),
    });
  },
  caption: (all, at, mode) => searchCaption<ComponentFrame>(all, at, mode, 'no vertex has a label', (f) => ({
    seed: `vertex ${num(f.vertex)} has no label, so it starts piece ${num(f.label)}`,
    take: `take vertex ${num(f.vertex)} off the stack and look along its edges`,
    label: `vertex ${num(f.vertex)} is joined to ${num(f.other)}: it gets label ${num(f.label)} too`,
  })[f.event]),
};
