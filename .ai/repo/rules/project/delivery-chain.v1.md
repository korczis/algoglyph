---
id: project.delivery-chain
version: 1
kind: rule
title: Every explanation shows the delivery chain Rust → WebAssembly → derived Pages (MCP) → GitHub Pages, derived and checked
description: The README, the architecture document and the home page each show the four stages of the delivery chain in one order, with facts read from the repository, and link Chrome's WebMCP documentation; the README generator, a vitest file and the browser gate refuse a surface that misses a stage, reorders them, types a fact or drops the link.
statement: Show the delivery chain as four stages in this order, Rust → WebAssembly → Derived Pages (MCP) → GitHub Pages (STAGE_TITLES in src/landing/chain.ts), on every public surface that explains the project (README.md's derived `chain` region, docs/ARCHITECTURE.md "Delivery chain", the home page's `data-landing-chain` section); read every fact on a stage (crates, capabilities by kernel kind, the wasm modules scripts/wasm.sh builds from a crate, the tool count, the workflows that deploy to GitHub Pages) from the repository through scripts/lib/chain-facts.mjs and render it through chainStages, never by hand; link https://developer.chrome.com/docs/ai/webmcp and the MCP specification beside it; and keep `build-readme.mjs --check`, test/delivery-chain.test.ts and the browser gate's landing section green.
status: active
class: blocking
depends_on: [project.capability-contract@1, project.derived-facts@1, project.ui-quality-gate@1]
tags: [runtime, capabilities, mcp, webmcp, wasm, pages, derived, documentation]
---

# Rationale

ADR 0021. The owner asked on 2026-12-09 that the chain from Rust to an MCP server on GitHub Pages
be explained "pochopitelneji vzdy" (more clearly, always) and that the explanation be enforced.
The chain itself is held by other rules: one contract and one validation path
(`project.capability-contract`), the install channel (`project.install-channel`). This rule holds
the *explanation*: without it the stages are described in scattered paragraphs, a reader meets
WebMCP before the Rust and WebAssembly behind it, and a count typed into a diagram drifts with the
next capability.

# Required behaviour

- Four stages, one order, one set of names: `Rust`, `WebAssembly`, `Derived Pages (MCP)`,
  `GitHub Pages`, from `STAGE_TITLES` (`src/landing/chain.ts`). Renaming one is a change of ADR 0021.
- On every public surface that explains the project: `README.md` (the derived `chain` region,
  written by `scripts/build-readme.mjs`), `docs/ARCHITECTURE.md` (section "Delivery chain") and the
  home page (`index.html` `data-landing-chain`, rendered from `chainStages`). A new surface that
  explains the project (a guide, a paper, a talk's page) shows the chain too and is added to the
  test below.
- Derived facts: crates from `crates/*/Cargo.toml`, capabilities by `cell.origin.kind` from
  `public/capabilities.json`, modules from `scripts/wasm.sh` kept only when a crate's library builds
  them, deploy workflows from `.github/workflows/` that use `actions/deploy-pages`
  (`scripts/lib/chain-facts.mjs`). The home page receives them as the build's
  `__ALGOGLYPH_CHAIN__` (`vite.config.ts`).
- The third stage is the MCP convention as the build publishes it (`capabilities.json`,
  `.well-known/mcp.json`, `mcp/tools.json`, `mcp/tools/*`, WebMCP on `document.modelContext`,
  `POST <base>/mcp`), each file the native server's own answer, never a description.
- Linked: Chrome's WebMCP documentation, <https://developer.chrome.com/docs/ai/webmcp>, beside the
  chain on every surface, and the MCP specification revision the server speaks.

# Failure behaviour

`checkChain` returns a finding for a missing stage, a stage out of order and a missing WebMCP link.
`scripts/build-readme.mjs` refuses to write an incomplete region and `--check` refuses a stale one;
`test/delivery-chain.test.ts` fails on any finding in the README, the architecture document or the
home page's template, and on a fact that differs from the repository; the browser gate's `landing`
section fails when the rendered stages, their order or their values differ from `chainStages` over
the repository's facts, or the WebMCP link is missing.

# Verification

`npm run readme -- --check`, `npx vitest run test/delivery-chain.test.ts` (facts on a fixture tree
and on the repository, the stages, the check with its negative controls, the three surfaces), and
`node scripts/audit-ui.mjs --only landing` (in `npm run verify` and in CI before every deploy).
