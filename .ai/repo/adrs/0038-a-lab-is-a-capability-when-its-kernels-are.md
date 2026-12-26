---
schema: adr/v1
id: adr-0038
kind: adr
title: A comparison lab is a capability when every kernel in it runs outside the page
status: accepted
date: 2026-12-22
tags:
  - capability
  - labs
  - mcp
provenance:
  origin: authored
---

# 38. A comparison lab is a capability when every kernel in it runs outside the page

## Context

Issue #68: the coverage matrix showed all 21 comparison labs with a gap in `mcp` and in `api`. A lab
runs several algorithms on one input and compares the work they measure, which is what an agent
would ask for, yet only the page could do it. The registry (ADR 0013) is Rust and Rhai; most labs
have entries whose kernel exists only in TypeScript. Measured on 2026-12-22, over live entries: in
two labs every entry has a compiled kernel or a Rhai package, once two small kernels of the sorting
lab are ported; in the other 19 at least one entry has neither.

## Decision

1. **One capability per lab, `algoglyph.lab.<lab id>`.** Sorting takes keys and a graph search takes
   a grid with a start and a goal. One capability parameterised by a lab id would have an input
   schema that is a union, so a caller could not tell from the schema what a lab accepts, and a
   refusal could not be typed.
2. **One implementation of what labs share** (`crates/algoglyph-runtime/src/labs/`). The answer is
   one envelope: the lab, its unit of work, facts of the input, one run per entry (the kernel, its
   status, its work, its measures) and the finished entries ranked by work. The tool, its schemas,
   the HTTP route, WebMCP and the coverage cells derive from the registry as for any capability.
3. **A lab holds no algorithm.** It runs the kernels the registry already compiles, or the entries'
   own packages, unedited. Which entry runs which kernel is derived by `scripts/labs.mjs` from the
   catalogue; `config/callable-labs.yaml` says only what the catalogue cannot.
4. **A lab is callable only when all its live entries are.** A comparison that silently left some
   out would be another comparison. A partial lab gets no tool.
5. **A count that is not the plate's says so.** The compiled kernel of 8 sorting entries is another
   formulation than the TypeScript one its plate plays. Each such run carries
   `counts_as_plate: false` and `differs`, the reason. A test compares every entry with its plate
   and refuses a claim of equality that is false and a `differs` that is no longer true.
6. **A lab without a tool has a reason that is checked.** `config/lab-mcp-reasons.txt` lists, per
   lab, exactly the entries that exist only in TypeScript. `scripts/capability-matrix.mjs --check`
   refuses a lab with neither a tool nor a reason, a reason for a lab that has a tool, and a list
   that is not the measured one. So a kernel that gains a package makes its lab's line stale.
7. **Kernels are not ported in bulk to serve a lab.** Two were, median-of-three quicksort and the
   perfect shuffle merge, because they were all the sorting lab lacked.

## Consequences

- `algoglyph_lab_sorting` and `algoglyph_lab_graph-search` are served natively, by the service
  worker and through WebMCP. `scripts/mcp-proof.mjs` judges both transports with an oracle that
  imports no kernel (`scripts/lib/lab-oracle.mjs`).
- The lab module now carries the sorting kernels: 6,421,579 to about 7.2 million bytes, about 240 KB
  more when compressed.
- The graph-search tool searches a grid of at most 300 cells, because the breadth-first package
  reads a grid and the depth-first one at most 300 vertices. The page draws general graphs.
- `algoglyph_lab_shortest-paths` joined them when the last of its four entries gained a package: a
  directed graph without a cycle is the one input all four read, at most 40 vertices because of the
  matrix. A negative weight leaves Dijkstra's run `unsupported` and out of the ranking.
- `algoglyph_lab_strong-components` followed with Kosaraju's package; it and Tarjan's read one request.
- `algoglyph_lab_union-find` followed when all five of its entries had packages. They count the array
  reads and writes the plates count, so none of its runs differs from its plate.
- The page keeps running its own TypeScript kernels; the 8 differences stay visible until a plate
  plays the compiled kernel (ADR 0034).
- Precomputed answers were rejected: a tool that returns stored counts computes nothing.
