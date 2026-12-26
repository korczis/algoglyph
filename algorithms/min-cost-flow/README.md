---
id: min-cost-flow
title: Minimum-cost flow
taxonomy: graphs/flows
status: live
engine: graph
sources:
  - id: sedgewick-aic
    ref: "Part 5: Graph Algorithms"
tags:
  - min cost flow
  - negative cycles
complexity: "O(VE) per cancelled cycle (Bellman–Ford); with integer costs the cycles are finite"
interaction: 'The Vertices slider sets the size of the network and the Largest capacity slider how much an edge can carry. Once the flow is as large as it can be, negative cycles light up and flow is moved round them: its value stays and its cost falls.'
related:
  - bellman-ford
schema: algoglyph.entry/v2
pedagogy:
  difficulty: advanced
  prerequisites:
    - edmonds-karp
    - bellman-ford
  objectives:
    - Find a maximum flow by shortest augmenting paths, then lower its cost by pushing flow round negative-cost cycles of the residual network.
    - Price the residual network, a forward arc at +c and a backward one at −c, and find a negative cycle with Bellman–Ford from a virtual source.
    - Read the flow value staying flat while the cost falls, until no negative cycle is left and the flow is of minimum cost.
  misconceptions:
    - That cancelling a cycle changes the flow value; flow pushed round a cycle leaves the value as it was, and only the cost falls.
data:
  - id: edges
    title: Your edges (from, to, weight)
    kind: table
    accepts: [csv, json]
    columns:
      - { key: from, unit: id, min: -1.0e12, max: 1.0e12 }
      - { key: to, unit: id, min: -1.0e12, max: 1.0e12 }
      - { key: weight, unit: '1', min: 0, max: 1.0e12 }
    rows: { min: 1, max: 400 }
    bytes: 131072
    replaces: shape
    ignores: [n, maxCapacity]
    url_bytes: 1800
    note: 'Each row is an edge from its from vertex to its to vertex, of capacity weight; list an edge both ways to let flow run either way. Vertices are your distinct ids, numbered from 0 in ascending order of id, at most 80 of them; edges to ids past the first 80 are left out and the Input readout says how many. The source is your smallest id and the sink your largest; a table that names a single id has its source as its sink, nothing to send, and its run stops at the event cap, which the Progress readout says. No capacity may be negative, which the column refuses. Whole numbers keep the arithmetic exact; with fractions a residual room can be left a rounding error above zero. An edge list carries one number per edge and here it is the capacity, so every unit of flow costs 1 on every edge: the minimum cost is then the maximum flow that crosses the fewest edges in total, and the cycles cancelled are the detours of the first maximum flow, often none. Your graph is laid out by a force layout from a circle in id order, the same picture wherever the link is opened.'
claims:
  - id: flow-value-is-dinics
    statement: >-
      The first phase ends with a maximum flow and cancelling keeps its value: on the default
      30-vertex network at seed 4242 Dinic's algorithm, written in test/flows-claims.test.ts,
      finds 5, and the flow value is exactly 5 (integer capacities, tolerance 0).
    readout: Flow value
    expect: { value: 5 }
  - id: flow-value-is-dinics-at-seed-7
    statement: >-
      On the network seed 7 draws Dinic's algorithm finds 10, and the flow value after every
      cancelled cycle is 10, exactly.
    readout: Flow value
    expect: { value: 10 }
    setup:
      seed: 7
  - id: minimum-cost-is-successive-shortest-paths
    statement: >-
      With no negative cycle left the flow is of minimum cost: successive shortest paths,
      written in test/flows-claims.test.ts, which augment along the cheapest residual path
      instead of cancelling cycles, reach the same maximum flow at cost 188 on the default
      network, and the plate's cost is 188, exactly (integer costs, tolerance 0).
    readout: Minimum cost
    expect: { value: 188 }
  - id: minimum-cost-at-seed-7
    statement: >-
      On the network seed 7 draws successive shortest paths cost 416, and so does the plate,
      exactly.
    readout: Minimum cost
    expect: { value: 416 }
    setup:
      seed: 7
  - id: minimum-cost-on-80-vertices
    statement: >-
      On the largest network, 80 vertices at seed 4242, successive shortest paths cost 131, and so
      does the plate, exactly.
    readout: Minimum cost
    expect: { value: 131 }
    setup:
      params: { n: 80 }
  - id: minimum-cost-on-4-vertices
    statement: >-
      On the smallest network, 4 vertices at seed 4242, successive shortest paths cost 128 for
      the maximum flow of 17, and so does the plate, exactly.
    readout: Minimum cost
    expect: { value: 128 }
    setup:
      params: { n: 4 }
  - id: max-flow-is-dinics-at-unit-capacity
    statement: >-
      At largest capacity 1 Dinic's algorithm in test/flows-claims.test.ts finds a maximum flow
      of 1 on the default 30-vertex network, and the plate reads 1, exactly.
    readout: Flow value
    expect: { value: 1 }
    setup:
      params: { maxCapacity: 1 }
  - id: minimum-cost-at-unit-capacity
    statement: >-
      At largest capacity 1 successive shortest paths in the test send that one unit for a cost
      of 37, and the plate ends at 37, exactly (integer costs, tolerance 0).
    readout: Minimum cost
    expect: { value: 37 }
    setup:
      params: { maxCapacity: 1 }
  - id: max-flow-is-dinics-at-capacity-1000
    statement: >-
      At largest capacity 1,000 Dinic's algorithm finds 376 on the default network, and the plate
      reads 376, exactly.
    readout: Flow value
    expect: { value: 376 }
    setup:
      params: { maxCapacity: 1000 }
  - id: minimum-cost-at-capacity-1000
    statement: >-
      At largest capacity 1,000 successive shortest paths find the minimum cost of that flow,
      14,142, and the plate ends at 14,142, exactly.
    readout: Minimum cost
    expect: { value: 14142 }
    setup:
      params: { maxCapacity: 1000 }
---

A maximum flow whose cost is reduced by cancelling negative cycles in the residual graph.

Each edge has a capacity from 1 to the largest capacity (12 by default) and a cost per unit from 1 to 9. The plate first finds a maximum flow by shortest augmenting paths, then repeatedly finds a negative-cost cycle in the residual network and pushes flow round it; the cycle flashes in the foreground colour.

The flow value in the chart stays flat while the cost falls; the readouts give the final cost and how many cycles were cancelled. Rounds counts both phases: the augmentations that build the maximum flow, then the cycles cancelled.
