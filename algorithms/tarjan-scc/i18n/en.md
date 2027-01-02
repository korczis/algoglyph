---
schema: algoglyph.i18n/v1
id: tarjan-scc
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

A task waits for a second, the second for a third, and the third for the first. No order of work
exists, and a list of tasks does not show why. Strong components do: each component with more than
one task is a set that waits for itself, and everything outside such sets can be ordered. The same
question finds companies that own each other in a circle and modules that import each other.

## steps

1. Go through the vertices from 0 up and start a depth-first search at each one not yet entered.
2. On entering a vertex, give it the next discovery number, set its low link to the same number and put it on the waiting stack.
3. Follow its edges in the order they are listed. An edge to a vertex not yet entered: enter it.
4. An edge to a vertex still waiting: lower the low link to that vertex's discovery number, if it is less. An edge to a vertex already taken off: go on.
5. When a vertex has no edge left and its low link still equals its own number, it is the root of a component: take vertices off the waiting stack up to and including it.
6. Then pass the low link to the vertex the search came from, and lower that one's if it is greater.

```math
l_v \leftarrow \min(l_v, n_u), \qquad l_p \leftarrow \min(l_p, l_v)
```

An edge from v to a vertex u still waiting lowers the low link l to the discovery number n of u. A
finished v passes its low link to the vertex p the search came from.

## complexity-interpretation

Each vertex is entered once, waits once and is taken off once, and each listed edge is examined
once, so the work grows with V + E. `edges_examined` always equals the number of edges.
`most_waiting` is the greatest number of vertices that waited at once, which is what the search
needs to remember beyond its path: on a ring it is all of them.

## experiment

1. Run the reference graph and step through the trace: the ring 3, 4, 5 is taken off first, as component 0, because nothing leads out of it.
2. Add the edge `[5, 6]`. The ring 3, 4, 5 and the pair 6, 7 now reach each other and become one component.
3. Add the edge `[4, 0]` instead, and read which components merge.
4. Reorder the edges. The sets stay the same; their numbers may change.
5. Run the broken variants and read which properties the independent oracle names for each.

## teaching

Begin with a drawing and ask which vertices can get to each other and back, before naming anything.
Then ask what a single search could notice: an edge back to a vertex that is still waiting proves
that everything entered since then belongs together. The hard part is why finished vertices must be
ignored; the exercise that looks at them merges a component with one that never reaches it. Close
with the check: how to be sure of the answer without repeating the search.

## accessibility

The picture names its state in text: how many events are shown, how many vertices wait and how many
components are finished, and each vertex says whether it is not entered, waiting with its number and
low link, or taken off with its component. Every event has a caption, so a screen reader can follow
the run step by step. The Step slider moves with the arrow keys.

## objective.pop-as-completed

Pop each strong component as it completes, with one DFS, a stack and low links.

## objective.waiting-stack

Watch vertices wait on the component stack and take their component's colour only when the whole component is popped, as the search leaves its root, the vertex whose low link equals its own discovery time.

## objective.reverse-topological

See the components come out in reverse topological order, no component having an edge into one popped after it.

## misconception.low-link-is-any-number

The low link is the least discovery number reachable from a vertex; it looks only at vertices still waiting, since a vertex already taken off belongs to a finished component.

## misconception.one-low-link

Every vertex of a component ends with the same low link; only the root's equals its own number, and the others need not agree.

## misconception.component-is-a-cycle

A component is a cycle; it may hold many cycles that share vertices, or be one vertex on no cycle at all.

## misconception.one-way-is-enough

Two vertices joined by a path are in one component; a path back is needed as well.
