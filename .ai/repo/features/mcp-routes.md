---
schema: feature/v1
id: mcp-routes
kind: feature
title: The static site is an MCP server at a URL, answered in the browser by the wasm
short_title: MCP routes
headline: "`.well-known/mcp.json`, `mcp/tools.json` and one file per tool, derived from the registry, and `POST mcp` answered by the service worker with the native server compiled to wasm: on GitHub Pages, in every browser."
summary: scripts/lib/vite-mcp-routes.mjs writes the server card, tools/list and a file per tool with its examples' native replies from the lab module the page emits; src/sw.ts answers POST <base>/mcp with that module (src/mcp-routes/serve.ts), byte for byte the line `algoglyph capabilities mcp` writes; the #/mcp page calls it; scripts/mcp-routes-check.mjs proves files, route and page in Chromium before and after every deploy.
status: stable
weight: 14
domain: backend
rules: [project.capability-contract, project.ui-quality-gate, project.user-data-stays-local]
docs: [docs/ARCHITECTURE.md, README.md]
adrs: [adr-0018, adr-0016, adr-0017, adr-0013]
related: [webmcp-in-page, install-channel, verified-delivery]
tags: [mcp, capabilities, service-worker, wasm, pages, browser]
---

## What it does

The site publishes its MCP server as files: the server card at `.well-known/mcp.json`, the
`tools/list` result at `mcp/tools.json`, one file per tool with an example call and the server's
reply, and `mcp/` for a person. In a page of the site, a JSON-RPC message POSTed to `mcp` is
answered by the service worker with the lab module: `initialize`, `ping`, `tools/list` and
`tools/call`, byte for byte what `algoglyph capabilities mcp` answers. `#/mcp` lists the tools,
calls any of them with editable arguments, completed and checked by the tool's own `inputSchema`, and shows the request, the response, the time and that
it ran locally.

## What it does not do

GitHub Pages runs no server: nothing outside the browser can POST to the route (Claude Code uses
the install line). It opens no event stream, keeps no session and sends nothing anywhere; a
browser without service workers gets the files and no route.

## Proof

`node scripts/mcp-routes-check.mjs --dist dist --native target/debug/algoglyph` (CI's validate
job, `npm run verify`), `node scripts/mcp-routes-check.mjs --url https://korczis.github.io/algoglyph/`
(the Verify production job), `npx vitest run test/mcp-routes.test.ts`.
