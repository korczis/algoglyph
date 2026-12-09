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

- `CERTIFIED` holds `algoglyph_graph_dijkstra` (LP-dual potentials), `algoglyph_topological-sort`
  (forward order, or a cycle of real edges) and `algoglyph_euclid-gcd` (division trace and
  Bézout). It holds them by the served tool name, and each must be a capability of
  `public/capabilities.json`.
- Each entry has `gen(seed)`, `certify(req, answer)`, `predict(req, answer)` and
  `mutants(answer, req)`. The checker cites its theorem in a comment and imports nothing from
  algoglyph.
- A tool with a certificate (flows, matchings, spanning trees, LP, SAT models, primality) that is
  added or whose kernel changes joins `CERTIFIED` in the same change, or the change records why its
  answers cannot be certified.
- Seeded generators are portable: `shuffle` (Fisher–Yates) is used, and no file in `src`,
  `scripts`, `test` or `examples` sorts with `sort(() => …)`.

# Failure behaviour

`test/mcp-certificates.test.ts` fails when:
- a certified tool is not served;
- an answer is refused or fails its certificate;
- the documented strategy predicts other counters, another order or another division count;
- a mutant passes its checker;
- the pinned Fisher–Yates permutation changes;
- any source orders with a comparator that ignores its arguments.

The test proves that pattern on a positive and a negative example.

`scripts/mcp-proof.mjs` also sends 30 seeded requests per certified tool through the native server
over stdio and through the page's service worker (`POST <base>/mcp`). It fails on an answer that is
not certified and on transports that differ.

# Verification

`npx vitest run test/mcp-certificates.test.ts` runs in `npm test`. `scripts/mcp-proof.mjs` runs in
CI and in `scripts/verify-all.sh`. Both run before every deploy.
