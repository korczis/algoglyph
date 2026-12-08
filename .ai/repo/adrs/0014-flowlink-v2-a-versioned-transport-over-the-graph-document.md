---
schema: adr/v1
id: adr-0014
kind: adr
title: "FlowLink v2: a versioned transport over the graph document"
status: proposed
date: 2026-12-08
tags:
  - flow
  - links
  - canonical
  - reproducibility
provenance:
  origin: authored
---

# 14. FlowLink v2: a versioned transport over the graph document

## Context

The owner's mission of 2026-12-08 ("AlgoGlyph FlowLink v2") asks for workflows that are built
from the collection's nodes, shared by a stable URL, restored elsewhere and executed, with an
identity that tells a computation from its drawing and with honest limits on reproducibility.

What existed (ADR 0011, `src/flow/graph.ts`): the document `algoglyph.graph/v1`, one validator,
and a link that is the whole document as one base64url token, `#/flow?g=<token>`. The token
mixes card positions with parameters and edges, cannot be varied by hand, and says nothing
about what a later build will compute from it. Design and measurements:
`docs/rfc/0002-flowlink-v2.md`.

## Decision

1. **Version 2 is a transport, not a model.** `src/flow/link.ts` decodes a query into canonical
   parts and `src/flow/canon.ts` rebuilds a `GraphDoc` v1 that passes `parseGraph()` and
   `check()`. There is no second document schema, validator or executor.
2. **Four concerns travel separately**: topology (`g`, `algoglyph.flowlink-core/v2`),
   configuration (`p`, `algoglyph.flowlink-params/v1`: parameters and node-owned state), the
   seed (`seed`) and presentation (`ui`, `algoglyph.flowlink-ui/v1`). The link version (`ag2`)
   and each part's schema version move independently.
3. **One canonical text per concern** (`canonicalJson`): sorted keys, nodes by id, edges by
   port, effective parameter values on their control's grid, no non-finite number, no repair.
   Node ids are part of the identity; no isomorphism is claimed.
4. **Configuration is explicit by default.** Every parameter is written. The `pinned` form
   leaves defaults out and names their digest; a build with other defaults refuses it.
5. **Precedence is defaults, then `p`, then explicit `set.<node>.<key>` overrides**, each
   validated by the node's contract; an out-of-range value is refused, never clamped.
6. **A link is untrusted and bounded**: syntax, version, codec, size, encoding, JSON, depth and
   shape are checked before the graph validator, each refusal has a code, and a refused link is
   never opened as another workflow. The limits are `LIMITS` of `graph.ts`.
7. **Version 1 links stay readable for good**, proven by fixtures frozen before version 2.
8. **A reader's data never enters a link** (ADR 0010, rule `project.user-data-stays-local`).

## Alternatives rejected

- **A new in-memory schema** — two sources of truth and two validators.
- **One opaque token** — a configuration could not vary, and a moved card would change it.
- **Identity up to graph isomorphism** — ids are how intents and views address nodes.
- **A shortener or content store** — there is no backend; a hash cannot fetch a graph.
- **A custom binary format** — not before JSON with DEFLATE is measured and found wanting.

## Consequences

- `src/flow/canon.ts` and `src/flow/link.ts` are headless and held to the flow's boundaries
  (`test/flow-boundaries.test.ts`); the editor reads and writes links only through them.
- A node type, port or parameter cannot be removed without a migration: the version 1 fixtures
  and the version 2 round trips fail.
- Compression, content hashes and reproducibility levels (RFC 0002 §10 to §12) build on the
  canonical text and change no decision above.
- This decision is proposed until the owner accepts it; the code it describes is tested and
  ships behind the same gates as the rest of the flow.
