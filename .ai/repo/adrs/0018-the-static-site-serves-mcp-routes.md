---
schema: adr/v1
id: adr-0018
kind: adr
title: "The static site serves MCP routes: derived files and POST /mcp answered by the service worker"
status: accepted
date: 2026-12-09
tags:
  - runtime
  - capabilities
  - mcp
  - pages
  - service-worker
provenance:
  origin: authored
---

# 18. The static site serves MCP routes

## Context

The owner, on 2026-12-09 (verbatim): "Nejvetsi priorita nasazeni derived/infered/generic/dynamic/wasm
algoglyph mcp routes via github pages + validate in browser" (highest priority: deploy derived,
inferred, generic, dynamic, wasm algoglyph MCP routes via GitHub Pages, and validate them in a
browser).

What existed: the native server (`algoglyph capabilities mcp`, ADR 0013), the same server's code
in the lab module (`algoglyph_runtime::mcp::reply`, ADR 0017), WebMCP in the page for browsers
that offer it (ADR 0016) and the install line for Claude Code (ADR 0017). Nothing at a URL of the
site said "here is an MCP server", and a browser without WebMCP could not call a tool at all.
GitHub Pages serves files only: no POST handler, no server process.

## Decision

1. **Static routes, derived at build time.** The build writes the server card
   (`.well-known/mcp.json`, and `mcp/server.json` for the precache), the `tools/list` result
   (`mcp/tools.json`, byte for byte), one file per tool (`mcp/tools/<name>.json`, its entry and
   each example of its capability as the request line and the server's reply line verbatim) and
   `mcp/index.html`. `scripts/lib/vite-mcp-routes.mjs` asks the lab module the page emits;
   `src/mcp-routes/routes.ts` writes no tool by hand.
2. **The dynamic route in the service worker.** `POST <base>/mcp` takes one JSON-RPC message and
   answers with the line the native server writes for it (a notification: 202, no body), from the
   lab module the worker precaches; `GET <base>/mcp` gives the card; an event stream or another
   method gets 405. Every answer names who gave it (`x-algoglyph-mcp`). The offline policy is
   unchanged for every other request.
3. **Honest reach.** The route exists for same-origin requests of a page the worker controls.
   Clients outside the browser use the install line (ADR 0017); browser agents use WebMCP
   (ADR 0016) and this route. The card says so.
4. **A page that uses it.** `#/mcp` calls the route with fetch: it lists the tools, loads a tool's
   examples from its file, sends the reader's arguments and shows the request, the response, the
   time and who answered. The landing and the sidebar link it.
5. **Proved in a real browser, before and after every deploy.** `scripts/mcp-routes-check.mjs`
   reproduces every file from the site's lab module and revision, holds them and every answer of
   the route (every example, the fixtures, the refusals) to the native binary (`--native`) or the
   lab module, byte for byte, and drives `#/mcp` by clicks; CI's validate job and
   `npm run verify` run it on the build, the Verify production job on production.

## Alternatives rejected

- **A hosted MCP endpoint (a Cloudflare Worker, a Fly.io app).** A second deployment with its own
  secrets and uptime; the site is static by design, and the owner asked for GitHub Pages.
- **Static JSON only.** A client could read the tools but call none; the call is the point.
- **The route answered by the page (a fetch override, a MessageChannel).** Only that page's code
  would see it; the worker answers every same-origin client, devtools included, and works offline.
- **Tool files written from `public/capabilities.json` in TypeScript.** A second printer of every
  result, whose bytes would differ from the server's (key order, number tokens).
- **Re-serialising the POST body.** `1.0` would become `1`, and an integer field would accept what
  the native server refuses; the body is passed as it is, its line breaks made spaces.

## Consequences

- Every browser can call every algoglyph capability at a URL of the site, with no flag and no
  install, offline after the first visit; nothing leaves the browser.
- `include-hidden-files: true` on the site's artifacts (ci.yml, pages.yml, pages-fast.yml): the
  card is in a dot directory, which both upload actions drop by default.
- The Verify production job also fails a deploy whose routes differ from the native server.
- Rule `project.capability-contract` names the MCP routes among the interfaces held to one
  fixture.
