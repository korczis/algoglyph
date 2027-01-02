---
id: project.mcp-answers-certified
version: 1
kind: rule
title: An MCP tool whose problem has a certificate is checked by it, with an exact prediction and mutants, on every commit
description: Shortest paths, topological order and gcd answers served over MCP are judged by certificates a short checker verifies, predicted exactly from the documented strategy, and every checker rejects its mutants; seeded inputs are portable across JavaScript engines.
statement: Keep every MCP tool whose problem has a checkable certificate in CERTIFIED (scripts/lib/mcp-certificates.mjs) with a seeded generator, a certificate checker sound by a cited theorem, an exact prediction of the documented strategy, and at least one mutant per way an answer can lie; send its seeded requests through the native server's own tools/call in test/mcp-certificates.test.ts and require every answer certified and predicted and every mutant rejected; build seeded inputs only with portable shuffles (Fisher-Yates), never a sort whose comparator ignores its arguments.
status: active
class: blocking
depends_on: [project.capability-contract@1, project.no-fake-science@1]
tags: [mcp, webmcp, capabilities, proof, testing, certificates]
---

# Rationale

ADR 0026. The 2026-12-09 proof of three tools through production showed that a certificate checks
an answer without trusting the kernel, the transport or a second implementation, and that mutants
show the checker itself works. The owner asked that it be enforced in the repository.

# Required behaviour

- `CERTIFIED` holds `algoglyph_graph_dijkstra` (LP-dual potentials), `algoglyph_graph_astar`
  (the same potentials, and the expansions between the vertices that must and those that may be
  expanded), `algoglyph_topological-sort`
  (forward order, or a cycle of real edges), `algoglyph_euclid-gcd` (division trace and
  Bézout), `algoglyph_dynamic-time-warping` (LP-dual potentials on the band's grid and the path
  replayed), `algoglyph_bin-packing` (loads re-added, the first-fit replay and any two bins
  overflowing), `algoglyph_poisson-grid` (the residual recomputed from the potential) and
  `algoglyph_kepler-orbits` (Kepler's residual, the radius, the half-angle identity and every
  Newton step replayed). It holds them by the served tool name, and each must be a capability of
  `public/capabilities.json`. A certified tool needs no lab: `config/certified-labs.yaml` holds
  the ones the home page shows, and `certified.json` publishes the others with `lab: null`.
- Each entry has `gen(seed)`, `certify(req, answer)`, `predict(req, answer)` and
  `mutants(answer, req)`. The checker cites its theorem in a comment and imports nothing from
  algoglyph. The test sends 300 seeded requests per tool; a tool whose own answer is slow may
  declare `seeds` (at least 100, below 300) with its `seedsReason`, which the test refuses without
  (`algoglyph_poisson-grid`: 100, a Rhai-served solve takes about 45 ms a call).
- A prediction claims no more than holds in every arithmetic. A* with a straight-line estimate off
  the target's row and column rests on a rounded square root, whose last bit may decide a tie, so
  there `predict` holds the theorem's bounds; elsewhere it predicts every counter.
- Every other served tool is in `UNCERTIFIED` with a decision. A `candidate` has a certificate a
  short checker can verify and names it; it joins `CERTIFIED` in the change that next touches its
  kernel, or sooner. A tool marked `none` says why its answers cannot be certified. A new tool is
  classified in the change that serves it. A tool whose manifest summary says it sorts integer keys is classified
  without a hand-written entry: it is a candidate with the sorting certificate (`SORT_CERTIFICATE`,
  derived from `public/capabilities.json`).
- Visible: the home page's proof shows a "Certified MCP tools" card. Its count and its candidates
  come from `CERTIFIED` and `UNCERTIFIED` through the build (`__ALGOGLYPH_CERTIFIED__`,
  `src/landing/proof.ts`), and it links this rule.
- Seeded generators are portable: `shuffle` (Fisher–Yates) is used, and no file in `src`,
  `scripts`, `test` or `examples` sorts with `sort(() => …)`.

# Failure behaviour

`test/mcp-certificates.test.ts` fails when:
- a served tool is neither certified nor classified;
- a classified tool is not served, or a tool is in both;
- a candidate names no certificate, or a `none` gives no reason;
- an answer is refused or fails its certificate;
- the documented strategy predicts other counters, another order or another division count;
- a mutant passes its checker;
- the pinned Fisher–Yates permutation changes;
- any source orders with a comparator that ignores its arguments.

`test/landing.test.ts` fails when the card's counts differ from the library. The browser gate's
landing section (`scripts/audit-ui.mjs --only landing`) fails when the rendered card is missing,
shows another count, or does not link the rule.

The test proves the classification and the pattern with negative controls.

`scripts/mcp-proof.mjs` also sends 30 seeded requests per certified tool through the native server
over stdio and through the page's service worker (`POST <base>/mcp`). It fails on an answer that is
not certified and on transports that differ.

# Verification

`npx vitest run test/mcp-certificates.test.ts` runs in `npm test`. `scripts/mcp-proof.mjs` runs in
CI and in `scripts/verify-all.sh`. Both run before every deploy.
