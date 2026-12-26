---
# Derived by `node scripts/i18n.mjs --write` from algorithms/breadth-first-search (i18n/*.md, algorithm.rhai, contract.json), algorithms/breadth-first-search/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: breadth-first-search
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Breadth-first search on a grid

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/breadth-first-search?file=algorithms%2Fbreadth-first-search%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

The fewest moves from start to goal on a 4-connected grid of open cells and walls: visit the cells in rings of equal distance, from a first-in first-out queue, and remember where each cell was first reached from.

## Motivation

A robot on a factory floor, a figure in a game and a wave of water in a maze all want the same
thing: the fewest steps from here to there. When every step costs the same, no cleverness is needed.
Look at everything one step away, then at everything two steps away, and the first time you see the
goal you know its distance.

## How it works

With every move costing one, the first time the goal leaves the queue its distance is the cheapest cost, the same number Dijkstra and A* report on the same grid. `distances` holds every cell's distance from the start, -1 where it was never reached; `processed` counts the cells taken from the queue. The request has the shape `algoglyph.pathfinding.compare` reads, so one grid feeds both. Each row of `events` is one step: a cell reached and put in the queue (`reach`) or taken from it (`take`), with its distance and the number of cells waiting after the step.

### Step by step

1. Give the start distance 0 and put it in the queue.
2. Take the first cell from the queue. If it is the goal, stop.
3. Look right, down, left and up. An open cell without a distance gets one more than this cell,
   remembers where it was reached from, and goes to the end of the queue.
4. Repeat from step 2 until the goal is taken or the queue is empty.
5. If the goal was taken, walk back from it along the remembered cells: that is the path.

## Assumptions

- grid.width and grid.height are integers from 1 to 64, grid.walls is a list of at most 4096 cells [x, y] of the grid, and start and goal are cells of the grid that are not walls; a wall may be listed twice and start may be goal.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `goal` | list of integers | `[18, 6]` | at most 65536 items |  |
| `grid.height` |  | `13` | from 1, to 64 |  |
| `grid.walls` |  | `[[10,0], [10,1], [10,3], [10,4], … 12 items]` | at most 4096 items |  |
| `grid.width` |  | `21` | from 1, to 64 |  |
| `start` | list of integers | `[2, 6]` | at most 65536 items |  |

## Output

| Field | Type |
|---|---|
| `cost` | integer |
| `distances` | [array] |
| `events` | list of records (distance, event, queue, x, y) |
| `path` | [array] |
| `processed` | integer |
| `status` | text |

## Complexity

**O(V + E)**

Each open cell enters the queue once and has four sides to look at, so the work grows with the
number of cells and not with the number of paths, which is astronomically larger. `processed` counts
the cells taken before the goal. It can be nearly the whole grid even for a near goal, because the
search spreads in every direction alike; that waste is what A* saves by asking which way the goal
lies.

## Learning objectives

- Watch the vertices leave a FIFO queue in order of their distance in hops from the source, one level per round.
- Read the BFS tree, in which each edge joins a vertex to one a hop nearer the source.
- See the visited region on the grid grow as a diamond, because hop distance on a grid is the Manhattan distance.
- Compare the levels of the small-world input, where a few rewired edges act as shortcuts, with its size.

## Common misconceptions

- Breadth-first search does not find the cheapest route when edges have weights; edge weights play no part, it counts hops.
- The search has to look at the whole grid before the distance to the goal is certain; it is certain when the goal leaves the queue, because no cell taken later is nearer.

## Exercises

- **another-shortest-path** · Try the neighbours down first, then right. The path is as short as before and every distance is right, but it is another path and the cells are met in another order; read which properties say so.
- **take-the-newest** · Take the cell reached last instead of the one reached first, a stack in place of the queue. The path still runs through open cells, and it is no longer the shortest.
- **walk-through-walls** · Do not look whether a cell is a wall. The path gets shorter than any real one, because it runs through the wall.
- **check-lies** · The walk through walls again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses the answer.

## Experiment

1. Run the reference grid and step through it: the distances grow as a diamond until the wall bends
   them.
2. Close the gap at `[10, 2]`. The status is `no_path`, and `processed` counts every cell on the
   start's side.
3. Move the goal beside the start and compare `processed` with the cost.
4. Open a second gap at `[10, 6]` and see the path straighten.
5. Run the broken variants and read which property the independent oracle names for each.

## What the independent oracle checks

- `path-through-open-cells`: a path found runs from start to goal by single moves through open cells, and its length is the cost; with no way there is no path and the cost is −1
- `fewest-moves`: the cost is the fewest moves there are, and every distance given is the fewest moves to its cell
- `search-ring-by-ring`: of the shortest paths, the one the documented search finds, with the cells it reached and took: neighbours tried right, down, left, up, stopping at the goal
- `queue-trace-replays`: the events are the documented search step by step: every cell reached and taken, its distance, and how many cells wait

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean maturity: compiled property proofs of a model. It proves that when a number is given to every cell and rises by at most one with each move, a walk of k moves from a cell numbered 0 ends at a cell numbered at most k, which is why the distances the package returns show its path to be a shortest one, and that no path is shorter than the Manhattan distance. It has no walls and no queue. Nothing proves that algorithm.rhai computes this model; the Rhai is conformance-tested by the independent oracle, the reference cases and the broken variants.

## Teaching notes

The question to ask is how anyone could be sure that no shorter way exists, without trying them all.
The distances answer it. Lay them out on the grid: no step ever raises the number by more than one,
and the start has 0, so a way that ends on a cell numbered 24 has made at least 24 steps. Lean
proves exactly this sentence for the package, and its own `check()` tests exactly this on the
answer. Finding the distances takes a search; checking them takes one look at each cell.

## Accessibility

The picture names its state in text: how many cells were reached, how many were taken and how many
wait in the queue. Every cell carries its place, its state and its distance in words as well as in
colour, and every event has a caption, so a screen reader can follow the run step by step. The Step
slider moves with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"goal":[18,6],"grid":{"height":13,"walls":[[10,0],[10,1],[10,3],[10,4],[10,5],[10,6],[10,7],[10,8],[10,9],[10,10],[10,11],[10,12]],"width":21},"start":[2,6]}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.breadth-first-search) · [its plate](https://korczis.github.io/algoglyph/#/p/breadth-first-search) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/breadth-first-search?file=algorithms%2Fbreadth-first-search%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"goal":[18,6],"grid":{"height":13,"walls":[[10,0],[10,1],[10,3],[10,4],[10,5],[10,6],[10,7],[10,8],[10,9],[10,10],[10,11],[10,12]],"width":21},"start":[2,6]}' \| just capabilities invoke algoglyph.breadth-first-search -` |
| HTTP | `POST /capabilities/algoglyph.breadth-first-search/invoke` (`just capabilities http`) |
| MCP | `algoglyph_breadth-first-search` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:4445a0e5a59bc09ee1cb575eaa8a2dea867c8538c1df1e64e935296c24355bcc` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/breadth-first-search/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:76acd080bee4723ffb0a95a762c9b7fc2f4a31028f42938850edb526cb110677` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
