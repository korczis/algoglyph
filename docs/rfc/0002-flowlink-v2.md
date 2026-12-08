# RFC 0002 — Portable FlowLink v2 workflow documents

Status: draft; canonical components and raw V2 URL decoder are implemented, contract awaits broader security, CLI and release verification.
Baseline: AlgoGlyph `main` at `b5c14bfc5c0ce42068aca195c8ded4e2d24b21aa`.

## 1. Problem and scope

Flow Studio already shares a complete `algoglyph.graph/v1` document as base64url in
`#/flow?g=...`. `parseGraph()` bounds and validates imports, `check()` validates typed ports and
acyclicity, and the same TypeScript `Runtime` executes a restored graph. The V1 document combines
execution inputs with editor coordinates, so it has no stable computational identity and cannot
reuse topology with another parameter set.

This RFC evolves the existing `GraphDoc` and runtime. It does not define another executor or a
registry of node types. Node types, parameters, defaults, state parsers, ports and kernels remain
owned by `src/flow/nodes.ts`, adapters and the catalogue-derived registry. Every imported V2
document must be reconstructed as the existing `GraphDoc`, passed through `parseGraph()` and
`check()`, and loaded through the existing store.

## 2. Current V1 contract and compatibility

The V1 payload is UTF-8 of `serialiseGraph(GraphDoc)`, encoded as unpadded base64url. Its JSON
contains `schema`, `seed`, `nodes` (including `id`, `type`, `params`, optional owned `state`, and
rounded `at` coordinates), and `edges`. V1 remains readable and its serializer and route stay
unchanged while V2 is introduced. Existing plate links are outside this contract.

`parseGraph()` currently enforces `LIMITS.bytes = 64 KiB`, `nodes = 48`, `edges = 96`, and
`depth = 8`, validates known parameter definitions and node-owned state, then calls `check()`.
Those constants remain the single source of limits. Reader-attached CSV text is held by the
Studio in tab memory and is not part of `GraphDoc`; V2 must retain that privacy boundary.

## 3. V2 canonical components (implemented first slice)

`src/flow/canonical.ts` defines three versioned, separate values:

```ts
canonicalTopology(doc)       // node instance ids/types and sorted typed edges
canonicalConfiguration(doc)  // effective params and shareable node-owned state
canonicalPresentation(doc)   // node positions
canonicalizeWorkflow(doc)    // the three values and the seed together
```

Callers must first obtain a valid graph through the existing validator; canonicalization is not
a second validator and does not invent defaults. Parsing remains responsible for parameter
validation/snapping and current defaults. The v2 configuration carries the effective parameter
and state values present in the validated `GraphDoc`, so omitted V1 parameters only acquire
current defaults under the existing V1 migration behavior. The seed is a distinct workflow
field for transport; an execution digest must include it only when a reachable node declares
`seeded` (as `NodeDef` already does).

Canonical JSON recursively sorts object keys, emits arrays in their defined order, rejects
non-finite numbers and non-JSON values, normalizes negative zero to `0`, and preserves exact
Unicode code points. It rejects unpaired UTF-16 surrogates rather than allowing a lossy UTF-8
replacement. It does not normalize Unicode (for example NFC), because that could merge distinct
input strings. Nodes sort by stable instance id. Edges sort by source node, source port,
destination node, then destination port. Parameter object keys sort lexically. Optional state is
omitted only when absent; explicit `null` remains distinct.

Stable node IDs are identity-bearing. This contract does not claim that arbitrarily renamed but
isomorphic graphs share identity. Coordinates, including negative zero normalization, occur only
in presentation.

## 4. Raw V2 wire and URL boundary (implemented draft)

The current raw codec uses these hash-route query fields:

```text
#/flow?g=ag2j.<base64url canonical topology>
       &p=ag2j.<base64url canonical configuration>
       &seed=4242
       &ui=ag2j.<base64url canonical presentation>
```

`ag2j` identifies FlowLink version 2 with canonical JSON encoded as UTF-8 and unpadded base64url.
There is no compression in this codec. `g` and `p` are independent components, so one topology
can be combined with another validated parameter/state configuration. `seed` is a decimal
integer from the existing graph contract. `ui` is optional; when omitted, the existing
deterministic graph layout supplies positions. The encoder currently writes `ui` to preserve the
editor arrangement. Configuration includes an entry for every node and every currently declared
parameter; owned state is explicit when the node contract has state. This prevents a V2 link from
silently inheriting a newly added current default.

The decoder refuses repeated or unknown fields, unsupported `ag<number>.<codec>` tokens,
malformed base64url, invalid UTF-8/JSON, incomplete node configuration, unknown node types, invalid
state/parameters/edges and graph-limit violations. It reconstructs the existing
`algoglyph.graph/v1` `GraphDoc`, then invokes `parseGraph()` and `check()`. The V1 `g=<base64url>`
document remains accepted without V2 fields. Existing plate links use their own routes and are
unchanged. All query fields remain inside the GitHub Pages hash route.

Tokens are individually bounded by the existing 64 KiB document limit, and the reconstructed
`GraphDoc` is checked against that same limit, 48 nodes, 96 edges and nesting depth 8. This does
not define a universal browser URL maximum or a published-artifact fallback. The URL fragment is
shareable public text, not a secrets container. Large documents must offer JSON export; a digest
alone cannot retrieve an artifact without a real publication store.

Compression will be selected only after the actual presets and bounded near-limit fixtures are
benchmarked. Base64url is encoding, not compression. If compression is used, its codec and
version, limits, options, and determinism contract must be pinned and tested in browser and CLI
environments. The current raw codec adds no compression and makes no URL-size savings claim.

## 5. Identity and reproducibility semantics

Canonical component bytes are future inputs to SHA-256 identities, not cryptographic proof. A
hash identifies bytes under this canonicalization contract; it does not authenticate a link,
prove that an input digest corresponds to available data, or guarantee historical executable
availability. Presentation identity is separate and must not invalidate computation.

The current V1 runtime fingerprint is an incremental in-memory cache key, not a durable content
identity. V2 will not replace it. A useful execution digest needs canonical topology and
configuration, only relevant seeds, external-input digests, and a declared capability/runtime
identity. Until those inputs are defined and pinned, restored means structurally reconstructable,
not verified replay. GitHub Pages serves the current application, so a link alone cannot promise
that old code will execute years later. Missing reader data must be reported and reattached by
the user; private table text must not be serialized as parameters or state.

## 6. Migration, failure handling, and verification

Migration is compatibility-first: V1 decode stays supported; V2 encode/decode is additive; both
feed `GraphDoc`, `parseGraph()`, `check()`, `FlowStore`, and `Runtime`. Unknown node/parameter
values, malformed state, invalid edges, cycles and resource-limit violations are refusals. No
code from a workflow is evaluated or loaded.

The first slice is exercised in `test/flow-graph.test.ts` for node/edge permutation, presentation
independence, parameter/state/seed changes, Unicode and numeric edge cases. The new pure module is
listed in `test/flow-boundaries.test.ts` and must remain headless. Follow-on wire, compression,
identity, privacy and browser tests are required before calling the V2 URL stable or releasing
it. Benchmarks and production claims must be generated from the implementation and verified
against the actual deployed revision.

## 7. Alternatives

- Replacing `GraphDoc` and adding a parallel DAG executor is rejected: it duplicates the one
  validator/runtime and makes browser and CLI behavior diverge.
- Hashing current `serialiseGraph()` directly is rejected for execution identity because V1
  includes presentation coordinates and retains document array order.
- Treating base64url as compression or a hash as artifact storage is rejected: neither claim is
  supported by the implementation.
- A custom binary format, hosted database, remote MCP execution and immutable historical runtime
  hosting are deferred until an actual requirement and measured implementation justify them.
