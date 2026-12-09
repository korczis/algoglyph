---
schema: adr/v1
id: adr-0016
kind: adr
title: "WebMCP: the page is an MCP server for browser agents"
status: accepted
date: 2026-12-09
tags:
  - runtime
  - capabilities
  - mcp
  - webmcp
  - wasm
provenance:
  origin: authored
---

# 16. WebMCP: the page is an MCP server for browser agents

## Context

The owner asked on 2026-12-09, in prismatic-majordomus session bc51a175, "kdy bude konecne
algoglyph mcp in browser using gh pages??" and, when offered WebMCP in the page first and a Node
host installed from Pages second, answered "ano, WebMCP ve stránce, udělej to hned". The same day he
asked that it be documented, verified and shown on the landing page, the README and Pages
("vse musi byt zdokumentovane, overene, popsane na main page / app page / landing page / repo
github README.md / gh pages"). Issue #47 carries both slices: this one, and the install channel.

ADR 0013 gave every capability one contract and derived the MCP tool list from the registry.
The MCP host was a local process, `algoglyph capabilities mcp`. Production is a static site and
cannot host a server. WebMCP, the browser API on `document.modelContext`, lets a page register
tools that an agent in the browser calls. Chrome ships it as an origin trial from 149 and Edge
from 150. Behind `--enable-features=WebMCP` it runs in any Chromium, and Playwright 1.64 and later
reach it as `page.webmcp`. A probe on 2026-12-09 confirmed three facts. The repository's pinned
playwright-core 1.65.0 with its Chromium 158 lists and calls page tools. `navigator.modelContext`
is gone. The browser validates no input against `inputSchema` and fills no default.

The native server's result text is not the kernel's envelope: `tools/call` prints the result with
`serde_json::Value::to_string()`, whose keys are in byte order (no `preserve_order` in the
workspace). A TypeScript re-serialisation of an envelope would differ from it in key order and in
number tokens (`1.0`). The shared foundation of slice 2 removed that risk: `algoglyph_runtime::mcp::reply`
answers one stdio line, the lab module answers it in wasm (`{"op":"mcp","line"}`), and
`src/core/capability-host.ts` speaks it from any JavaScript runtime.

## Decision

1. **The tools are the native server's, unchanged.** The page registers one WebMCP tool per entry
   of the server's `tools/list` (name, title, description, input and output schemas, annotations)
   and answers each call with the server's `tools/call` result: its text, `isError`, and the
   structured content when the call succeeds. Nothing is described, validated or printed in
   TypeScript. Every capability of the registry is a tool, the Rhai packages included.
2. **Off the main thread, and only for an agent's browser.** The lab module runs in a Web Worker
   (`src/webmcp/worker.ts`). `src/main.ts` imports `src/webmcp/` only when `'modelContext' in
   document`. A visitor without WebMCP loads nothing more. With WebMCP, the visitor compiles the
   lab module, which the service worker already caches.
3. **The input goes to the kernel unchanged.** The browser does not validate it. The kernel
   validates on the one path every interface shares (rule `project.capability-contract`).
4. **One place for the origin-trial token.** `config/webmcp.yaml` holds it, and the build writes
   `<meta http-equiv="origin-trial">` only when it is set. The token is the owner's to register for
   `https://korczis.github.io`. Until it exists, the live tools answer browsers started with the
   feature.
5. **Proved against the native server, in a real browser, before and after every deploy.**
   `scripts/webmcp-check.mjs` takes its reference from the lab module the site serves, asked in
   Node as the server would be, plus the binary itself with `--native`. It holds
   `page.webmcp.tools()` to that list, and every example and fixture through
   `page.webmcp.callTool` to its text, byte for byte. It runs in CI's validate job, in
   `npm run verify` and in the Verify production job. `test/webmcp.test.ts` holds the same tools to
   the manifest and the fixtures in vitest.

## Alternatives rejected

- **Tools derived in TypeScript from `capabilities.json`, with `call` on the kernels' ABIs.** That
  would be a second description of every tool and a second printer of every result, and its
  result text would differ from the native text in key order and number tokens.
- **The lab module on the main thread.** A long run would freeze the page an agent is driving.
- **Fetching and compiling the lab at every page load.** It costs every visitor for a feature few
  browsers offer.
- **`navigator.modelContext`, `provideContext`.** Chrome removed them in 152.
- **The WebMCP check inside `scripts/audit-ui.mjs`.** The gate judges what a person sees. This
  check judges an interface against the native server and runs again on production, where the
  gate does not run.

## Consequences

- A browser agent on the live site calls every algoglyph capability with no install. Each tool is
  read-only, idempotent and closed-world, as natively, and nothing leaves the page.
- A real visitor's Chrome offers the tools only after the owner registers the trial token. The
  landing page says whether the visitor's browser offers WebMCP.
- The Verify production job now checks out the deployed commit, installs its npm dependencies and
  Playwright's Chromium, and fails a deploy whose live tools differ from the server.
- Rule `project.capability-contract` names WebMCP among the interfaces held to one fixture.
