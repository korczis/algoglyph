---
schema: adr/v1
id: adr-0026
kind: adr
title: "An MCP answer that has a certificate is checked by it: certified tools, exact predictions and mutants in the test suite"
status: accepted
date: 2026-12-09
tags:
  - mcp
  - webmcp
  - capabilities
  - proof
  - testing
provenance:
  origin: authored
---

# 26. An MCP answer that has a certificate is checked by it

## Context

On 2026-12-09 three tools were proved through production by WebMCP, by the native stdio server and
by Claude Code's MCP client: `algoglyph_graph_dijkstra`, `algoglyph_topological-sort` and
`algoglyph_euclid-gcd`. The proof did not trust the kernels, an oracle written for them or the
transport. Each answer was judged by a certificate that a short checker verifies and that a
theorem makes sound:

- shortest path: LP-dual potentials (Bellman-Ford distances) with `d(v) <= d(u) + w(u, v)` on
  every edge make `d(t)` a lower bound on every path, so a path of that cost is optimal;
- topological sort: an order in which every edge points forward proves acyclic, a cycle of real
  edges proves cyclic;
- gcd: the division trace proves the last divisor is the gcd, and Bézout coefficients recovered
  from it prove no greater common divisor exists.

Mutants (corrupted answers) proved that the checkers reject lies: 4829 of 4829 were rejected. The
proof lived in a scratch harness outside the repository. The owner then asked: "enforce it via
.ai/rules .ai/adrs .ai/knowledge ...". A proof that is not in the repository proves nothing about
the next commit.

## Decision

1. `scripts/lib/mcp-certificates.mjs` holds the certified tools (`CERTIFIED`). For each tool it
   holds a seeded generator, the certificate checker, an exact prediction of the tool's documented
   strategy (counters, order or division count) and the mutants its checker must reject. It
   imports nothing from algoglyph.
2. `test/mcp-certificates.test.ts` sends the seeded requests through the native server's own
   `tools/call`. That is the lab module that WebMCP, the static MCP routes and the stdio host
   answer from. Every answer must be certified and predicted exactly, and every mutant rejected.
   It also checks the capabilities' own examples, and that every certified tool is served.
3. Seeded inputs are portable. A shuffle is Fisher–Yates, and no source sorts with a comparator
   that ignores its arguments (knowledge `random-comparator-shuffle-is-not-portable`). The same
   seed must build the same input in Node and in a browser.
4. Every other served tool is classified in `UNCERTIFIED`. A `candidate` names its
   certificate: sorted permutations, bracketing indices, matched positions, potentials, layers or
   placements. A tool marked `none` gives the reason none exists: a filter, a parser, a generator
   or language understanding. The test refuses a served tool without a decision.
5. Rule `project.mcp-answers-certified` makes this binding. When a tool's problem has a
   certificate, adding the tool, or changing its kernel, keeps the tool in `CERTIFIED` with at
   least one mutant per way an answer can lie.

## Alternatives rejected

- **Comparing with a second implementation only.** It agrees with a shared misreading of the
  problem, and it says nothing when both are wrong the same way. A certificate is judged against
  the problem's definition.
- **Fixture snapshots.** They prove that the bytes did not change, not that they are right. The
  kernels keep them for byte stability; this decision adds correctness.
- **The proof in a published paper or artifact only.** It is not run on the next commit.

## Consequences

- A kernel change that returns a wrong optimum, a wrong order or a wrong gcd fails the suite, even
  when its fixtures were regenerated along with it.
- A checker change that stops rejecting a lie fails the suite through its mutants.
- New certified tools follow the same shape. The candidates are listed in `UNCERTIFIED`, so
  the backlog is the code, and a test counts it.
- Problems not served yet have certificates too: maximum flow (a cut equal to the flow),
  matching (a Kőnig cover), MST (the cycle and cut properties) and LP (dual feasibility).
