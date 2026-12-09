---
schema: feature/v1
id: webmcp-in-page
kind: feature
title: The page is an MCP server for browser agents
short_title: WebMCP in the page
headline: In a browser with WebMCP, an agent on the site calls every algoglyph capability as an in-page tool, answered as `algoglyph capabilities mcp` answers, byte for byte.
summary: src/webmcp registers every tool of the native server's tools/list on document.modelContext and answers each call through the lab module in a Web Worker, which runs the server's own code (algoglyph_runtime::mcp::reply, src/core/capability-host.ts); config/webmcp.yaml holds the origin-trial token; scripts/webmcp-check.mjs proves the tools in Chromium against the native server before and after every deploy.
status: stable
weight: 15
domain: backend
rules: [project.capability-contract, project.ui-quality-gate, project.user-data-stays-local]
docs: [docs/ARCHITECTURE.md, README.md]
adrs: [adr-0013, adr-0016]
related: [flow-command-line, verified-delivery]
tags: [webmcp, mcp, capabilities, agents, browser, wasm]
---

## What it does

Where `'modelContext' in document`, the page registers one tool per capability of the registry.
Each tool has the native tool's name, title, description, schemas and read-only annotations. An
agent that calls one gets the native `tools/call` result: its text byte for byte, its structured
content, and the kernel's refusal (`isError: true`) for an invalid request. The landing page lists
the tools, links each to its plate, and says whether the browser offers WebMCP.

## What it does not do

It sends nothing, stores nothing and runs no capability the registry does not hold. It loads
nothing for a browser without WebMCP. Without the owner's origin-trial token in
`config/webmcp.yaml`, a visitor's Chrome does not offer the API; only a browser started with
`--enable-features=WebMCP` does.
