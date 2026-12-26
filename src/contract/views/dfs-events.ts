// The view of the `dfs-events` trace adapter (depth-first-search): the vertices open on the stack, the
// finished ones, the tree edges walked and the back edges met. Discovered by src/contract/views.ts.
import type { DfsFrame, DfsInput } from '../depth-first-search.mjs';
import { VALIDATORS } from '../registry.mjs';
import { applied, num, OUT_OF_RANGE, searchCaption, searchSvg } from '../search-view';
import type { ContractView } from '../views';

export const ADAPTER = 'dfs-events';

export const view: ContractView = {
  svg(input, all, upto) {
    if (VALIDATORS['graph-with-start'].check(input)) return OUT_OF_RANGE;
    const { vertices, edges, directed } = input as DfsInput;
    const frames = applied<DfsFrame>(all, upto);
    const open = new Set<number>(), done = new Set<number>(), tree = new Set<string>(), back = new Set<string>();
    for (const f of frames) {
      if (f.event === 'enter') { open.add(f.vertex); tree.add(`${f.other},${f.vertex}`); }
      if (f.event === 'finish') { open.delete(f.vertex); done.add(f.vertex); }
      if (f.event === 'back') back.add(`${f.vertex},${f.other}`);
    }
    const has = (s: Set<string>, [u, v]: number[]) => s.has(`${u},${v}`) || (!directed && s.has(`${v},${u}`));
    return searchSvg({
      title: `Depth-first search: ${open.size} vertices open, ${done.size} finished, ${back.size} back edges met`,
      vertices, edges, arrows: directed, shown: frames.length, total: all.length,
      vertex: (v) => (done.has(v) ? { tone: 'done', state: 'finished' } : open.has(v) ? { tone: 'open', state: 'open' } : { tone: 'quiet', state: 'not entered' }),
      edge: (e) => (has(back, edges[e]) ? { tone: 'found', state: 'back edge' } : has(tree, edges[e]) ? { tone: 'open', state: 'tree edge' } : { tone: 'quiet', state: 'not walked' }),
    });
  },
  caption: (all, at, mode) => searchCaption<DfsFrame>(all, at, mode, 'no vertex is entered', (f) => ({
    enter: f.other < 0 ? `enter vertex ${num(f.vertex)}, the root of a new tree` : `enter vertex ${num(f.vertex)} from ${num(f.other)}, at depth ${num(f.depth)}`,
    back: `the edge from ${num(f.vertex)} leads to ${num(f.other)}, which is still open: a back edge, and it closes a cycle`,
    finish: `finish vertex ${num(f.vertex)}: it has no edge left to follow`,
  })[f.event]),
};
