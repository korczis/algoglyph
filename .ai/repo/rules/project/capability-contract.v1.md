---
id: project.capability-contract
version: 1
kind: rule
title: A runtime capability has one typed contract, one validation path and every interface tested against one fixture
description: A capability's types, limits and refusals live in its kernel; schemas, the manifest, HTTP routes and MCP tools are derived from the registry; every interface (Rust, wasm, Rhai, HTTP, MCP, WebMCP, the MCP routes) is tested against the kernel's committed outputs; the committed manifest is refused when stale.
statement: Define a capability's request, result and error types once, in its kernel crate (crates/algoglyph-kernels), validate every request there and nowhere else (the browser through the wasm ABI, every native client through the runtime registry), derive its JSON Schemas, public/capabilities.json, the OpenAPI document, the MCP tool list and the Rhai functions from crates/algoglyph-runtime's Registry and never write one by hand, expose only capabilities the registry holds, keep its reference request and the native outputs of it in the kernel's fixtures and test every interface against them, and link the capability and its catalogue entry both ways.
status: active
class: blocking
depends_on: [project.no-fake-science@1, project.catalogue-integrity@1, project.ui-quality-gate@1]
tags: [runtime, capabilities, contract, wasm, mcp, http, rhai]
---

# Rationale

ADR 0013 makes AlgoGlyph's first computation callable from outside the page: the same Dijkstra
and A* comparison runs in the browser (wasm), from Rust, from a Rhai script, over HTTP and as an
MCP tool. Five interfaces drift apart one convenient shortcut at a time: a second validator in
an adapter, a schema typed into a README, an HTTP route for an operation no registry holds, a
browser engine that answers a little differently from the native one. This rule names each of
those as a defect.

# Required behaviour

- One contract per capability: its request, result, error codes, limits and the rules of the
  search (coordinates, movement, priority, ties, what counts as processed, when it stops) are
  types and constants of its kernel module, versioned by `contract_version`. A change of meaning
  is a new version; an unsupported version is refused with `unsupported_version`.
- One validation path: the kernel's `validate` and `handle`. The wasm ABI calls `respond`, the
  runtime's `Capability::invoke` calls `handle`; no adapter checks a field itself, and every
  interface refuses an invalid request with the same domain code and reason.
- Derived, never written: the input, output and error schemas come from the types (schemars),
  the descriptor's limits, rules and error list from the kernel's constants, and from the
  registry come `public/capabilities.json` (`just capabilities`), `GET /capabilities`,
  `/openapi.json`, MCP `tools/list` and the Rhai functions. `capabilities export --check` fails
  when the committed manifest differs from what the registry derives.
- A kernel stands alone: each is behind a cargo feature, and one taken with
  `default-features = false` brings no other kernel, dependency or export
  (`scripts/kernel-alone.sh`, for `one-euro`).
- Dynamic: a host exposes exactly the capabilities its registry holds; an unknown id is refused
  as `unknown_capability` (HTTP 404, MCP -32602, Rhai a thrown map, CLI exit 1).
- One fixture: a capability's reference request and its native outputs (summary and trace) are
  committed under `crates/algoglyph-kernels/fixtures/<capability>/` and regenerated only by the
  kernel's ignored writer test. The wasm build reproduces them byte for byte
  (`algorithms/pathfinding-compare/tests/pathfinding-compare.test.ts`, `algorithms/one-euro-filter/tests/one-euro-filter.test.ts`, `algorithms/maze-runner/tests/maze-runner.test.ts`); `crates/algoglyph-cli/tests/capabilities.rs` runs the real
  binary's `invoke`, Rhai, HTTP and MCP against them; the official MCP SDK does too
  (`examples/pathfinding/mcp-client.mjs`). The page's WebMCP tools (ADR 0016) are the native
  server's own `tools/list` and `tools/call`, answered by the lab module in the browser, and
  `scripts/webmcp-check.mjs` holds them in Chromium, on the built site and on production, to the
  server's text byte for byte, for every example and fixture. The site's MCP routes (ADR 0018)
  are the same server's answers: the card, `mcp/tools.json` and each tool's file are written at
  build time from the lab module, never by hand, and `POST <base>/mcp` is answered by the service
  worker with that module; `scripts/mcp-routes-check.mjs` reproduces the files and holds every
  answer of the route, in Chromium, to the native server byte for byte, on the built site and on
  production.
- Linked both ways: a catalogue entry names its capability (`capability:`), the manifest lists
  that entry in the capability's `catalogue`, and `scripts/catalogue.mjs --check` refuses either
  side alone. The entry's page shows the capability id and version.
- Results are deterministic: no time, no randomness the request does not carry. A trace is
  complete within its declared bound (`max_trace_events_per_run`) or refused as `limit_exceeded`.
- A host binds where it is told and runs no capability it was not built with. No host grants
  more than a computation: no file, network or process access is reachable from a request.

# Verification

`cargo test -p algoglyph-kernels -p algoglyph-runtime -p algoglyph-cli`,
`algoglyph capabilities export --check`, `node examples/pathfinding/mcp-client.mjs`, `node scripts/webmcp-check.mjs --dist dist --native target/debug/algoglyph` (and `--url` on production),
`node scripts/mcp-routes-check.mjs --dist dist --native target/debug/algoglyph` (and `--url` on production),
`npx vitest run test/mcp-routes.test.ts`,
`npx vitest run algorithms/pathfinding-compare/tests/pathfinding-compare.test.ts algorithms/one-euro-filter/tests/one-euro-filter.test.ts algorithms/maze-runner/tests/maze-runner.test.ts`, `node scripts/catalogue.mjs --check` and the
browser gate's experiment walkthrough and games section, in `npm run verify` and in CI before every deploy.
