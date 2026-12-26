---
schema: algoglyph.i18n/v1
id: kahn-waves
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

A plan has a hundred tasks, and some wait for others. Two questions matter every morning: what can
start now, and what can never start because it waits for itself? Waves answer both. The first wave
is what waits for nothing, the next is what the first one frees, and whatever no wave reaches is
held back by a cycle, which somebody has to break. Build systems, schedulers and teams all use it.

## steps

1. For each vertex, count the edges that lead into it.
2. Put every vertex with no incoming edge into wave 0.
3. Take the vertices of the current wave in increasing order, and take away the edges that leave each.
4. A vertex that has just lost its last incoming edge is free: put it into the next wave.
5. When the current wave is done, go on with the next one, until a wave is empty.
6. Vertices still waiting are on a cycle or behind one. Walk back from the smallest of them along edges from others still waiting; the first vertex met twice closes a cycle.

## complexity-interpretation

Every edge is counted once at the start and taken away at most once, so the work grows with V + E.
`edges_examined` counts the edges taken away: all of them when there is no cycle, fewer when
some vertices are held back, because the edges that leave those are never touched. The number of
waves is the least number of rounds in which everything can be done, however many workers there are.

## experiment

1. Run the reference graph. Vertex 0 leads straight into vertex 7, yet 7 is in wave 3: the longer way through 2 and 4 decides.
2. Remove the edge `[8, 5]` and run again. Nothing moves, because 5 waits for 3 anyway.
3. Add the edge `[7, 3]`. Now 3, 4, 5 and 7 wait for one another; read `left` and `cycle`.
4. Give a chain of ten vertices and then ten vertices without edges: ten waves of one, one wave of ten.
5. Run the broken variants and read which properties the independent oracle names for each.

## teaching

Hand out the tasks of a real plan on cards and let the class lay out the first wave, then the next.
Someone will place a card too early, because one of its dependencies is done; that is the exercise
that frees by the first edge. Then add one card that closes a cycle and ask what is stuck: more
cards than the cycle itself. Close with the bound: with any number of helpers, could the plan be
done in fewer rounds? The longest chain says no.

## accessibility

The picture has one column for each wave and names its state in text: how many events are shown and
how many vertices are taken, free and held back. Each vertex says its state and its wave, and every
event has a caption, so a screen reader can follow the run step by step. The Step slider moves with
the arrow keys.

## objective.rounds-are-waves

Remove every vertex without incoming edges at once, so each round is a wave whose tasks can run in parallel.

## objective.width-of-a-wave

Read the width of each wave as the most tasks that could run at once if every task took one step.

## objective.waves-and-chain

Relate the number of waves to the dependencies, one more than the number of edges on the longest dependency chain.

## misconception.waits-for-the-last

A vertex can start when the first of its dependencies is done; it waits for the last, so the longest way to it decides, not the shortest.

## misconception.as-many-workers

Every plan of this kind needs as many workers as its widest wave; that many finish it soonest, and fewer finish it later but just as rightly.

## misconception.behind-the-cycle

Only the vertices on a cycle can never be done; everything behind the cycle waits for it too.

## misconception.listed-twice

A dependency listed twice holds its vertex back twice as long; both copies go at once, when what they come from is taken.
