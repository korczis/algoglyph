---
id: pathfinding-compare
title: Dijkstra or A*? Predict, run, change the map
taxonomy: graphs/shortest-paths
status: live
engine: custom
capability: algoglyph.pathfinding.compare
sources:
  - id: dijkstra-1959
    purpose: algorithm-reference
  - id: hart-nilsson-raphael-1968
    purpose: algorithm-reference
tags:
  - A*
  - Dijkstra
  - heuristics
  - shortest paths
  - experiment
complexity: O(V log V) each on a grid of V cells, binary heap with lazy deletion
interaction: Guess first, then Play or Step; change the map and run again.
related:
  - dijkstra
  - pathfinding-terrain
schema: algoglyph.entry/v2
pedagogy:
  difficulty: introductory
  prerequisites:
    - breadth-first-search
  objectives:
    - Predict, before running, whether Dijkstra and A* find equally short paths and which of them processes fewer cells.
    - Read a processed cell as an accepted pop from the priority queue, and count both searches by that one rule.
    - Change the passage, the goal or the estimate and find a map where the first guess no longer holds.
  misconceptions:
    - A* never processes more cells than Dijkstra here, but not always fewer; with no path, or with h = 0, it processes exactly as many.
    - The same path cost does not mean the same path; several paths can be equally short.
    - The replay's speed is a pace for watching, not a measurement of running time.
algorithm:
  paradigm: search
  properties:
    deterministic: true
  preconditions:
    - Every move costs 1, between the four edge neighbours of a cell.
    - One move lowers A*'s estimate by at most 1, and the estimate is 0 at the goal (Manhattan distance on this grid, or 0), so it never exceeds the true distance.
  postconditions:
    - Both searches return a shortest path when one exists, and report no path otherwise.
  invariants:
    - A cell is processed at most once; a stale queue entry is skipped and never counted.
experiments:
  - id: passage-on-the-line
    title: Passage on the straight line
    params: { map: wall, gap: 6 }
    observe: The passage now lies on the straight line from S to G. Guess again before you run it — does A* still save cells, and how many?
  - id: closed-wall
    title: Close the wall
    params: { map: closed }
    observe: No passage at all. Is there anything left for an estimate to save when no path exists?
  - id: estimate-off
    title: Turn the estimate off (h = 0)
    params: { heuristic: zero }
    observe: A* keeps its queue but loses its estimate. What is left to tell the two searches apart?
  - id: pocket
    title: Start in a pocket
    params: { map: pocket }
    observe: The start sits in a cup whose bottom faces the goal. Does the estimate still lead A* the right way?
claims:
  - id: a-star-is-optimal-on-the-default-map
    statement: >-
      On the default map A*'s path costs 24 moves, the length a breadth-first search without a
      priority queue gives in the kernel's tests (every move costs 1, so BFS distances are the
      optimum).
    readout: 'A*: path cost'
    expect: { value: 24 }
    source: hart-nilsson-raphael-1968
  - id: dijkstra-cost-on-the-default-map
    statement: Dijkstra's path on the default map costs 24 moves, the BFS optimum.
    readout: 'Dijkstra: path cost'
    expect: { value: 24 }
  - id: a-star-processes-fewer-here
    statement: >-
      On the default map A* processes 125 cells and Dijkstra 219: A* fewer, on this map. Both lie
      in the bound the kernel's tests count from BFS distances for each search.
    readout: 'A*: processed cells'
    expect: { value: 125 }
  - id: dijkstra-processes-more-here
    statement: Dijkstra processes 219 cells on the default map, the goal included.
    readout: 'Dijkstra: processed cells'
    expect: { value: 219 }
  - id: h-zero-is-dijkstra
    statement: >-
      With h = 0, A*'s priority is the cost so far, Dijkstra's, and both share the neighbour order
      and the tie rule: A* processes exactly Dijkstra's 219 cells.
    readout: 'A*: processed cells'
    expect: { against: 'Dijkstra: processed cells', tolerance: 0 }
    setup:
      params: { heuristic: zero }
  - id: no-path-saves-nothing
    statement: >-
      With the wall closed there is no path, and to prove it each search must process every cell
      it can reach: 130 each, the columns left of the wall.
    readout: 'A*: processed cells'
    expect: { value: 130 }
    setup:
      params: { map: closed }
  - id: no-path-dijkstra-too
    statement: With the wall closed Dijkstra processes the same 130 cells as A*.
    readout: 'Dijkstra: processed cells'
    expect: { value: 130 }
    setup:
      params: { map: closed }
  - id: passage-on-the-line
    statement: >-
      With the passage on the straight line A* processes 17 cells, the start, the 16 cells of its
      path and nothing else, while Dijkstra processes 187.
    readout: 'A*: processed cells'
    expect: { value: 17 }
    setup:
      params: { gap: 6 }
---

Guess first: will Dijkstra and A* find paths of the same length, and which of them will process fewer cells? Then run both on the same map, side by side, and change the map until the guess stops being true.

Both searches run in the Rust kernel of the capability algoglyph.pathfinding.compare, the same code the command line, scripts, the local HTTP host and the MCP server call, and the page replays the trace it returns. Each search keeps a priority queue of cells. Dijkstra takes next the cell with the smallest cost so far, g. A* takes the cell with the smallest g + h, where h estimates the distance left: here the Manhattan distance to the goal, which can never be more than the true distance on a grid where every move costs 1, or h = 0.

A processed cell is one taken from the queue and accepted: the start and the goal count. When a cell's cost improves after it was queued, it is queued again, and the older entry is skipped and counted apart if it is popped before the search ends. Neighbours are tried north, east, south, west, and cells of equal priority leave the queue in the order they entered it; both searches follow the same rules, so with h = 0 A* is Dijkstra cell for cell.

Every move costs 1, so a path's cost is its number of moves, counted from the path itself. A map with no path shows no path, never a path of length 0. Two searches can return different paths of the same cost: several paths can be equally short.

The map, the passage, the goal and the estimate travel in the link; a guess does not. One map is one measurement: how many cells A* saves depends on the walls and the goal, and on some maps it saves none. It never costs any: every cell A* processes, Dijkstra processes too, which is proved in Lean for a model of the search, on every map.
