---
id: kahn-waves
title: Kahn's algorithm and parallel waves
taxonomy: systems/scheduling
status: live
engine: graph
sources:
  - id: practice-systems
tags:
  - topological sort
  - waves
  - parallelism
motivation: Coordinating many workers and machines without a shared clock depends on it.
complexity: "O(V + E)"
interaction: 'The Input menu picks the graph and the Vertices slider its size. Every vertex with no incoming edge left is removed at once, and each wave gets its own colour.'
related:
  - topological-sort
  - sugiyama-layout
schema: algoglyph.entry/v2
pedagogy:
  difficulty: introductory
  objectives:
    - Remove every vertex without incoming edges at once, so each round is a wave whose tasks can run in parallel.
    - Read the width of each wave as the most tasks that could run at once if every task took one step.
    - Relate the number of waves to the dependencies, one more than the number of edges on the longest dependency chain.
data:
  - id: edges
    title: Your edges (from, to, weight)
    kind: table
    accepts: [csv, json]
    columns:
      - { key: from, unit: id, min: -1.0e12, max: 1.0e12 }
      - { key: to, unit: id, min: -1.0e12, max: 1.0e12 }
      - { key: weight, unit: '1', min: -1.0e12, max: 1.0e12 }
    rows: { min: 1, max: 3000 }
    bytes: 131072
    replaces: shape
    ignores: [n]
    url_bytes: 1800
    note: 'Each row is an edge from its from vertex to its to vertex, which depends on it. Vertices are your distinct ids, numbered from 0 in ascending order of id, at most 300 of them; edges to ids past the first 300 are left out and the Input readout says how many. The weight column is read but not used: this algorithm looks only at which vertices are joined. A vertex on a directed cycle, or behind one, never loses its last incoming edge and is never removed: the Not a DAG readout then says how many are left, A cycle names one directed cycle by its vertex numbers, and the waves and the longest chain count only the vertices removed. Your graph is laid out by a force layout from a circle in id order, the same picture wherever the link is opened.'
claims:
  - id: waves-are-the-longest-chain
    statement: >-
      The number of waves is one more than the number of edges on the longest dependency chain,
      that is the number of vertices on it: the waves equal the longest chain counted in
      vertices, exactly.
    readout: Waves
    expect: { against: Longest dependency chain, tolerance: 0 }
---

Remove every vertex without incoming edges at once: each round is a wave that can run in parallel.

Ringed vertices are the current wave, filled ones removed, and every wave has a colour of its own. The chart’s frontier line is the width of each wave, the most that could run at once if every task took one step.

The number of waves is one more than the number of edges on the longest dependency chain.
