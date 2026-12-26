---
id: ford-fulkerson
title: Augmenting paths (Ford–Fulkerson)
taxonomy: graphs/flows
status: live
engine: graph
labs:
  - max-flow
sources:
  - id: sedgewick-aic
    ref: "Part 5: Graph Algorithms"
tags:
  - max flow
  - augmenting paths
  - cuts
complexity: "O(E f) for integer capacities, f the maximum flow"
interaction: 'The Input menu takes a made network or your own edges, and the Vertices slider sets the size of the made one. The Largest capacity slider sets how much an edge can carry: edges thicken as each path the depth-first search finds adds its flow, and at 1 every path carries one unit.'
related:
  - preflow-push
  - min-cost-flow
schema: algoglyph.entry/v2
pedagogy:
  difficulty: intermediate
  prerequisites:
    - depth-first-search
  objectives:
    - Search the residual network depth-first for a path with spare room and push its bottleneck along it, round after round.
    - Read an edge's thickness and colour as its flow against its capacity.
    - Recognise, once no such path is left, the vertices still reachable as one side of a minimum cut, whose capacity equals the flow value (the max-flow min-cut theorem).
bounds:
  model: augmenting paths (rounds), each pushing its bottleneck of at least one unit
  worst: f, the value of the maximum flow, for integer capacities
data:
  - id: edges
    title: Your edges (from, to, weight)
    kind: table
    accepts: [csv, json]
    columns:
      - { key: from, unit: id, min: -1.0e12, max: 1.0e12 }
      - { key: to, unit: id, min: -1.0e12, max: 1.0e12 }
      - { key: weight, unit: '1', min: 0, max: 1.0e12 }
    rows: { min: 1, max: 1000 }
    bytes: 131072
    replaces: shape
    ignores: [n, maxCapacity]
    url_bytes: 1800
    note: 'Each row is an edge from its from vertex to its to vertex, of capacity weight; list an edge both ways to let flow run either way. Vertices are your distinct ids, numbered from 0 in ascending order of id, at most 150 of them; edges to ids past the first 150 are left out and the Input readout says how many. The source is your smallest id and the sink your largest; a table that names a single id has its source as its sink, nothing to send, and its run stops at the event cap, which the Progress readout says. No capacity may be negative, which the column refuses. Whole numbers keep the arithmetic exact; with fractions a residual room can be left a rounding error above zero. Depth-first search may take an augmenting path of bottleneck 1 for every unit of a large capacity: a run that passes the event cap stops, and the Progress readout says so. Your graph is laid out by a force layout from a circle in id order, the same picture wherever the link is opened.'
claims:
  - id: max-flow-is-dinics
    statement: >-
      The flow it ends with is a maximum one: on the default 40-vertex network at seed 4242
      Dinic's algorithm, written in test/flows-claims.test.ts, finds a maximum flow of 12, so the
      flow value is exactly 12 (integer capacities, tolerance 0).
    readout: Flow value
    expect: { value: 12 }
  - id: max-flow-is-dinics-at-seed-7
    statement: >-
      On the network seed 7 draws Dinic's algorithm finds 15, and so does the plate, exactly.
    readout: Flow value
    expect: { value: 15 }
    setup:
      seed: 7
  - id: max-flow-is-dinics-on-150-vertices
    statement: >-
      On the largest network, 150 vertices at seed 4242, Dinic's algorithm finds a maximum flow
      of only 1: a single edge of capacity 1 separates the source from the sink, and the plate
      reads 1, exactly.
    readout: Flow value
    expect: { value: 1 }
    setup:
      params: { n: 150 }
  - id: max-flow-is-dinics-on-4-vertices
    statement: >-
      On the smallest network, 4 vertices at seed 4242, Dinic's algorithm finds 17, and so does
      the plate, exactly.
    readout: Flow value
    expect: { value: 17 }
    setup:
      params: { n: 4 }
  - id: cut-equals-flow
    statement: >-
      Max-flow min-cut: the edges from the vertices still reachable at the end to the rest are
      all saturated and carry nothing back, so their capacity is the flow value, exactly
      (tolerance 0).
    readout: Cut capacity
    expect: { against: Flow value, tolerance: 0 }
  - id: cut-equals-flow-at-seed-7
    statement: >-
      On the network seed 7 draws the final cut's capacity equals the flow value as well,
      exactly.
    readout: Cut capacity
    expect: { against: Flow value, tolerance: 0 }
    setup:
      seed: 7
  - id: cut-equals-flow-on-150-vertices
    statement: >-
      On 150 vertices the final cut is the one edge of capacity 1, equal to the flow value,
      exactly.
    readout: Cut capacity
    expect: { against: Flow value, tolerance: 0 }
    setup:
      params: { n: 150 }
  - id: augmentations-at-most-flow
    statement: >-
      Capacities are integers, so every augmentation pushes at least one unit and the rounds
      never exceed the flow value: rounds minus flow value below 1, that is at most 0 for two
      integers.
    readout: Rounds
    expect: { against: Flow value, below: 1 }
  - id: augmentations-at-most-flow-on-4-vertices
    statement: >-
      On 4 vertices the flow of 17 needs at most 17 augmentations by the same count: rounds minus
      flow value below 1.
    readout: Rounds
    expect: { against: Flow value, below: 1 }
    setup:
      params: { n: 4 }
  - id: unit-capacities-one-unit-per-round
    statement: >-
      At largest capacity 1 every residual room is 0 or 1, so each augmentation carries exactly
      one unit and the rounds equal the flow value: rounds minus flow value is 0 (tolerance 0).
    readout: Rounds
    expect: { against: Flow value, tolerance: 0 }
    setup:
      params: { maxCapacity: 1 }
  - id: unit-capacities-one-unit-per-round-at-seed-7
    statement: >-
      On the unit-capacity network seed 7 draws the rounds equal the flow value as well, exactly.
    readout: Rounds
    expect: { against: Flow value, tolerance: 0 }
    setup:
      params: { maxCapacity: 1 }
      seed: 7
  - id: max-flow-is-dinics-at-unit-capacity
    statement: >-
      At largest capacity 1 the flow value counts edge-disjoint source–sink paths: Dinic's
      algorithm in test/flows-claims.test.ts finds 2 on the default network, and the plate reads
      2, exactly.
    readout: Flow value
    expect: { value: 2 }
    setup:
      params: { maxCapacity: 1 }
  - id: max-flow-is-dinics-at-capacity-1000
    statement: >-
      At largest capacity 1,000 Dinic's algorithm finds a maximum flow of 760 on the default
      network, and the plate reads 760, exactly (integer capacities, tolerance 0).
    readout: Flow value
    expect: { value: 760 }
    setup:
      params: { maxCapacity: 1000 }
---

Push flow along any path with spare capacity until none is left; the saturated edges form a cut.

The source is circled on the left, the sink boxed on the right; an edge’s thickness and colour show its flow against its capacity. Each round a depth-first search over the residual network (ringed as it explores) finds a path with spare room and pushes its bottleneck.

When no such path is left, the vertices still reachable are filled: one side of a minimum cut, and the saturated edges leaving it are drawn as the cut. The flow value equals the cut’s capacity, the max-flow min-cut theorem.

Capacities are integers from 1 to the largest capacity (12 by default), so every augmentation adds at least one unit to the flow and the rounds never exceed the flow value; at largest capacity 1 every augmentation adds exactly one, and the rounds equal the flow value. The readouts give the flow value and the capacity of the final cut side by side.
