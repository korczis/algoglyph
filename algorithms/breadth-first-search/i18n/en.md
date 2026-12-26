---
schema: algoglyph.i18n/v1
id: breadth-first-search
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

A robot on a factory floor, a figure in a game and a wave of water in a maze all want the same
thing: the fewest steps from here to there. When every step costs the same, no cleverness is needed.
Look at everything one step away, then at everything two steps away, and the first time you see the
goal you know its distance.

## steps

1. Give the start distance 0 and put it in the queue.
2. Take the first cell from the queue. If it is the goal, stop.
3. Look right, down, left and up. An open cell without a distance gets one more than this cell,
   remembers where it was reached from, and goes to the end of the queue.
4. Repeat from step 2 until the goal is taken or the queue is empty.
5. If the goal was taken, walk back from it along the remembered cells: that is the path.

## complexity-interpretation

Each open cell enters the queue once and has four sides to look at, so the work grows with the
number of cells and not with the number of paths, which is astronomically larger. `processed` counts
the cells taken before the goal. It can be nearly the whole grid even for a near goal, because the
search spreads in every direction alike; that waste is what A* saves by asking which way the goal
lies.

## experiment

1. Run the reference grid and step through it: the distances grow as a diamond until the wall bends
   them.
2. Close the gap at `[10, 2]`. The status is `no_path`, and `processed` counts every cell on the
   start's side.
3. Move the goal beside the start and compare `processed` with the cost.
4. Open a second gap at `[10, 6]` and see the path straighten.
5. Run the broken variants and read which property the independent oracle names for each.

## teaching

The question to ask is how anyone could be sure that no shorter way exists, without trying them all.
The distances answer it. Lay them out on the grid: no step ever raises the number by more than one,
and the start has 0, so a way that ends on a cell numbered 24 has made at least 24 steps. Lean
proves exactly this sentence for the package, and its own `check()` tests exactly this on the
answer. Finding the distances takes a search; checking them takes one look at each cell.

## accessibility

The picture names its state in text: how many cells were reached, how many were taken and how many
wait in the queue. Every cell carries its place, its state and its distance in words as well as in
colour, and every event has a caption, so a screen reader can follow the run step by step. The Step
slider moves with the arrow keys.

## objective.queue-by-distance

Watch the vertices leave a FIFO queue in order of their distance in hops from the source, one level per round.

## objective.read-the-tree

Read the BFS tree, in which each edge joins a vertex to one a hop nearer the source.

## objective.diamond-on-the-grid

See the visited region on the grid grow as a diamond, because hop distance on a grid is the Manhattan distance.

## objective.compare-small-world

Compare the levels of the small-world input, where a few rewired edges act as shortcuts, with its size.

## misconception.weights-play-no-part

Breadth-first search does not find the cheapest route when edges have weights; edge weights play no part, it counts hops.

## misconception.whole-grid-needed

The search has to look at the whole grid before the distance to the goal is certain; it is certain when the goal leaves the queue, because no cell taken later is nearer.
