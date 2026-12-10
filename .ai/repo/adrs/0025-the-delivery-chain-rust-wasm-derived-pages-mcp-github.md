---
schema: adr/v1
id: adr-0025
kind: adr
title: "The delivery chain: Rust → WebAssembly → derived Pages (MCP) → GitHub Pages, shown and derived everywhere"
status: accepted
date: 2026-12-09
tags:
  - runtime
  - capabilities
  - mcp
  - webmcp
  - wasm
  - pages
  - derived
provenance:
  origin: authored
---

# 25. The delivery chain: Rust → WebAssembly → derived Pages (MCP) → GitHub Pages

## Context

On 2026-12-09, after the WebMCP proof of Dijkstra, topological sort and Euclid's gcd through
production, the owner asked: "pochopitelneji vzdy propaguj Rust -> WASM -> Odvozeny Pages s MCP
konvenci, deployed na github + https://developer.chrome.com/docs/ai/webmcp" (always explain, more
clearly, Rust → WASM → derived Pages with the MCP convention, deployed on GitHub, and Chrome's
WebMCP documentation), and then: "enforce it via .ai/rules .ai/adrs .ai/knowledge ...".

The chain already exists, decided piece by piece: one capability contract in the Rust kernels and
the runtime's registry (ADR 0013), the lab module that is the native MCP server compiled to wasm
and registered in the page through WebMCP (ADR 0016), the install channel that gives Claude Code
the same server (ADR 0017), and the MCP routes the static site publishes and answers (ADR 0018),
all deployed by the Pages workflows (ADR 0002, ADR 0003). No document said it in one place, in
one order. The README named WebMCP and the routes in separate paragraphs, the home page showed
WebMCP without the Rust and WebAssembly behind it, and nothing linked Chrome's own documentation
of the API the tools are registered with.

## Decision

1. **Four stages, in one order, named the same way everywhere.** Rust → WebAssembly → Derived
   Pages (MCP) → GitHub Pages. Every public explanation of what algoglyph is (the README, the
   architecture document, the home page) shows all four in this order, and links Chrome's WebMCP
   documentation (<https://developer.chrome.com/docs/ai/webmcp>) and the MCP specification the
   server speaks.
2. **Every fact on a stage is derived.** The crates, the capabilities by kernel kind (Rust or a
   Rhai package on the Rust runtime), the WebAssembly modules `scripts/wasm.sh` builds from a
   crate, the tool count and the workflows that deploy to GitHub Pages are read from the
   repository by `scripts/lib/chain-facts.mjs` and turned into the stages by
   `src/landing/chain.ts`, one pure model for the README's derived `chain` region and the home
   page's `data-landing-chain` section (through the build's `__ALGOGLYPH_CHAIN__`). Nothing typed
   by hand can go stale (rule `project.derived-facts`).
3. **Derived Pages means the MCP convention, not a description of it.** The third stage is the
   native server's own answers published by the build: `capabilities.json`,
   `.well-known/mcp.json`, `mcp/tools.json`, `mcp/tools/*`, the WebMCP tools on
   `document.modelContext` and `POST <base>/mcp` from the service worker. A page that describes a
   tool in its own words is not this stage (rule `project.capability-contract`).
4. **Checked, not trusted.** `checkChain` refuses an explanation that misses a stage, puts one out
   of order or omits the WebMCP link; the README generator refuses to write an incomplete region,
   `test/delivery-chain.test.ts` holds the README, `docs/ARCHITECTURE.md` and the home page to it
   with negative controls, and the browser gate's `landing` section reads the rendered stages and
   their values against the repository's facts in a real browser.

## Alternatives rejected

- **A diagram drawn once in the README.** It would carry counts that drift with every new
  capability or workflow, the failure `project.derived-facts` exists to refuse.
- **A rule with no check.** The owner asked for enforcement; a sentence a reviewer must remember
  is how the chain went unexplained in the first place.
- **One chain per audience** (agents, Claude Code, readers). The chain is the same for all of
  them; what differs is the last hop (WebMCP, stdio, the MCP routes), and the third stage names
  each one.

## Consequences

- A new crate, a new wasm module, a new capability or a new deploy workflow changes the README and
  the home page at the next `npm run readme` and build, and `build-readme.mjs --check` refuses a
  commit that forgot the README.
- A rename of a stage is a change of this decision: `STAGE_TITLES` in `src/landing/chain.ts` is
  the one list, and every surface that shows the chain follows it.
- Rule `project.delivery-chain` carries the obligation; the knowledge notes of 2026-12-09 under
  `.ai/repo/knowledge/curated/` carry what Chrome's documentation and the WebMCP proof taught.
