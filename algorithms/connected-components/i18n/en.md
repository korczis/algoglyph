---
schema: algoglyph.i18n/v1
id: connected-components
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

Is everything here connected? A network engineer asks it about cables, a biologist about a protein
network, an image program about the pixels of one shape, and an investigator about people who share
an address. The answer splits the graph into pieces: inside a piece every vertex can be reached from
every other, and between two pieces there is no way at all.

[weapon](https://github.com/korczis/weapon) asks it which hosts of a network scan answered alike: a
host and what it shares with others are vertices, and the answer's pieces are the groups.
[ARCHITECTURE.md](https://github.com/korczis/algoglyph/blob/main/docs/ARCHITECTURE.md#runtime-capabilities) says what weapon relies on, so
read it before you change the request, the answer or the limits.

## steps

1. Take the smallest vertex without a label and give it the next label.
2. Put it on the stack.
3. Take a vertex off the stack and go through its edges.
4. A neighbour without a label gets the same one and goes on the stack.
5. When the stack is empty, the piece is complete: note its size.

Repeat from step 1 until every vertex has a label.

## complexity-interpretation

Every vertex is labelled once and put on the stack once, and every edge is looked at from both of
its ends, so `scans` is twice the number of edges, less one for each loop, on every input. The
number and the shape of the pieces change nothing: a graph in one piece costs as much as the same
number of edges in a hundred.

## experiment

1. Run the reference graph: seven vertices, a pair and a vertex alone.
2. Add the edge `[6, 7]`. Two pieces become one and the labels after them move down by one.
3. Add an edge inside a piece: no label changes, only `scans` grows by two.
4. Reorder the edges. The trace changes, the labels do not.
5. Run the broken variants and read which property the independent oracle names for each.

## teaching

Let the class find the pieces in two ways and compare. In the first, everyone floods outward from a
start, as the script does. In the second, every vertex holds up its own number and keeps replacing
it by the smallest number among its neighbours until nobody changes; this is how the oracle judges
the script. The two share no step and end with the same pieces, because both only ever pass
something along an edge, and nothing passes where there is no walk.

## accessibility

The picture names its state in text: how many vertices have a label, how many pieces were met and
how many vertices wait on the stack. Every vertex and every edge carries its state in words as well
as in colour, and every event has a caption, so a screen reader can follow the run step by step. The
Step slider moves with the arrow keys.

## objective.label-every-piece

Label every vertex with the component a search from it reaches, one depth-first search from each vertex not yet labelled, each component in a colour of its own.

## objective.compare-the-inputs

Compare the Separate islands input, which has several components by construction, with the random sparse input, usually one large component and a few small ones, and with the connected geometric and grid inputs.

## objective.watch-pieces-merge

Raise the edges per vertex of the random input and watch its many small components merge into one large one.

## misconception.edge-order-decides-labels

The labels depend on the order the edges are listed in; only the trace does, since a piece gets its number from its smallest vertex.

## misconception.one-search-suffices

One search finds all the pieces; a search stops at the border of its piece, and each further piece needs a new start.
