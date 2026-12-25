---
schema: algoglyph.i18n/v1
id: depth-first-search
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

Finding the way out of a maze with one hand on the wall is a depth-first search: go on while you
can, and turn back only at a dead end. The same walk tells a compiler whether modules import each
other in a circle, orders tasks by what they depend on, and is the first half of the algorithms for
bridges, cut vertices and strongly connected components. What makes it so useful is not the order of
the visits but the two times it leaves at every vertex.

## steps

1. Enter the start: give it the next entry time and put it on the stack.
2. Look at the next unused edge of the vertex on top of the stack.
3. It leads to a vertex not yet entered: enter that one and go on from there.
4. It leads to a vertex still on the stack: this is a back edge, and it closes a cycle.
5. It leads to a finished vertex: go on to the next edge.
6. No edge is left: finish the vertex, give it the next finish time and take it off the stack.

When the stack is empty, start a new tree at the smallest vertex not yet entered.

## complexity-interpretation

Each vertex is entered once and finished once, and each edge is looked at once from every end it can
be walked from: once in a directed graph, and in an undirected one twice, less the walk back along
each tree edge. `scans` reports that number, so doubling the edges doubles the work, while the
number of possible paths, which can be exponential, plays no part. The stack never holds more than V
vertices.

## experiment

1. Run the reference graph and step to the first back edge: the vertex it reaches is still open.
2. Compare the entry and finish times of a parent and its child: the child's interval lies inside
   the parent's.
3. Set `directed` to false. The number of back edges is now the number of edges less the number of
   tree edges.
4. Change `start` to 7 and see one tree cover the vertices that 7 leads to.
5. Run the broken variants and read which property the independent oracle names for each.

## teaching

Ask for the times before the code. Give the class a graph with entry and finish times and ask which
edges are back edges: an edge is one exactly when the interval of its far end holds the interval of
its near end. Then ask what an edge would look like that leads to a vertex entered only after the
near end finished, and why no depth-first search can leave one. That missing kind of edge is the
whole proof that a search without a back edge has shown the graph acyclic.

## accessibility

The picture names its state in text: how many vertices are open, how many are finished and how many
back edges were met. Every vertex and every edge carries its state in words as well as in colour,
and every event has a caption, so a screen reader can follow the run step by step. The Step slider
moves with the arrow keys.

## objective.grey-and-black

Follow a vertex turning grey when entered and black when its edges are exhausted, the stack growing deep before it backs up.

## objective.tree-and-back-edges

Tell the DFS tree edges from the back edges, each from a vertex to an ancestor still on the stack, and see that every back edge closes a cycle.

## objective.count-the-trees

Count the trees of the forest a disconnected or directed input gives, the search restarting from the lowest-numbered vertex not yet visited.

## objective.stack-against-frontier

Compare the depth of the stack on the grid with the breadth-first frontier on the same input.

## misconception.entry-times-suffice

The entry times alone say which edges are back edges; an edge to a vertex entered earlier may lead to one already finished, and only an edge to a vertex still open closes a cycle.

## misconception.one-forest

A graph has one depth-first forest; the times and the parents depend on the start and on the order in which each vertex's edges are listed.
