---
schema: adr/v1
id: adr-0013
kind: adr
title: "One capability contract for the page and every caller"
status: accepted
date: 2026-12-06
tags:
  - runtime
  - capabilities
  - wasm
  - interconnection
provenance:
  origin: authored
---

# 13. One capability contract for the page and every caller

## Context

The owner asked, in session 94f4544c-586d-4acc-a230-73403c3a0471 on 2026-12-06, for one
didactic experiment (Dijkstra against A*: predict, run both, change the map) and for the same
computation to be callable as a Rust library, from the browser through WebAssembly, as a Rhai
function, an HTTP operation, an MCP tool and from a Majordomus workflow, under one typed,
versioned contract (`algoglyph.pathfinding.compare`, `contract_version: 1`).

What existed: the Cartographer (`algorithms/pathfinding-terrain/plate/search.ts`) searches weighted
terrain in TypeScript, with Dijkstra, A* and greedy best-first over eight neighbours; the Rust
crate `algoglyph-kernels` ran sorting in the browser through a plain C ABI; the CLI hosted Rhai
for the derived-facts port. There was no HTTP host, no MCP server and no capability registry.

## Decision

1. **The kernel is the engine and the contract.** `crates/algoglyph-kernels/src/pathfinding`
   holds the request, result and error types, the limits (64 cells a side, 1 MiB a request, a
   trace bound per run), the rules of the search as data, `validate`, the two searches and
   `handle`/`respond` (JSON in, an envelope out). The browser calls `respond` through the wasm
   ABI (`ag_path_*`); native callers call `compare` or `handle`. One validation path for all.
2. **A runtime crate owns the registry and every transport.** `crates/algoglyph-runtime` holds a
   `Capability` trait and a `Registry`; HTTP (tiny_http, local), MCP (stdio, protocol
   2025-06-18) and Rhai are generic adapters over it, and the manifest, OpenAPI document and
   tool list are derived from it. A second capability is one `impl Capability` and one
   `register` call; no transport changes.
3. **The page replays the kernel's trace.** The experiment plate asks the wasm kernel for a
   trace and replays it: a shared step moves each running search by at most one processed cell.
   The page computes nothing the kernel did not.
4. **The Cartographer keeps its TypeScript search.** Weighted terrain, eight neighbours and
   greedy best-first are a different contract; the tests compare it with the kernel on unit
   costs (the same cost; processed counts within the bound tie-breaking allows) instead of
   moving it now.
5. **A guess is a plate's own hook.** `PlateCode.predict` lists questions, `ctx.outcome` reports
   the measured answers and the lines that explain them; the shell renders the guess, the
   verdicts and the run controls. Guesses stay in the tab and never enter a link.

## Majordomus

Verified on Majordomus 1.5.0 (source `prismatic-majordomus` at 23c5d317): a repository cannot
register an executable capability. The registry holds the built-in modules and the layer's
declarative objects only (`apps/majordomus-cli/src/capability/registry.rs`, "nothing else adds
to it"); a declarative object is a resource, and the execution engine refuses to run one
(`src/execution/engine.rs`, "is a resource: it is read, never executed"). Majordomus does
discover the repository's recipe `just capabilities` as `workflow.capabilities`, but withholds
it from MCP and HTTP: "effect RepositoryMutation is above the machine ceiling LocalMutation"
(`src/command_graph/policy.rs`, `MACHINE_CEILING`). `majordomus run workflow.capabilities` and
`majordomus run algoglyph.pathfinding.compare` both answer "no capability …; the executable ones
are listed by capabilities.list". Its MCP bridge (`src/mcp/bridge.rs`) forwards only to the
checkout's own Majordomus server. The Majordomus step therefore is **blocked**: the comparison
workflow ships as `examples/pathfinding/compare-heuristics.rhai` and as the MCP client
`examples/pathfinding/mcp-client.mjs`, each returning the machine-readable conclusion, verified
by real calls against the local hosts.

## Alternatives rejected

- **The TypeScript search as the engine.** It would serve the page but not Rust, Rhai or a host
  without a JavaScript runtime, and a second implementation for native callers would drift.
- **wasm-bindgen.** The crate already uses a plain C ABI with no binding generator; one JSON
  call (`ag_path_input`, `ag_path_run`, `ag_path_output`) is enough for this contract.
- **A hosted HTTP service.** Production is a static site; the HTTP and MCP hosts are local
  processes (`algoglyph capabilities http|mcp`) and are reported as local hosts.

## Consequences

- The wasm module grows by about 115 KB (708,487 → 823,234 bytes; 272,716 gzipped) for serde and
  the pathfinding kernel.
- Rule `project.capability-contract` enforces the contract; CI runs the runtime and CLI tests,
  `capabilities export --check` and the MCP SDK client before every deploy.
- A Majordomus integration waits on Majordomus' own plan, where the gap is already recorded:
  I3157 (a scripted capability declared in an adopting repository's layer reaches its surfaces),
  I4486 (a program run by one typed capability: an executable and an argument list) and I4481
  (the highest effect each transport may cause, named in the policy). With I3157 and I4486, this
  repository declares a read-only capability that runs `algoglyph capabilities invoke`, and the
  comparison workflow runs through `majordomus run`.
