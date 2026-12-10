---
schema: knowledge/v1
id: webmcp-per-chrome-docs-2026-12
kind: knowledge
class: fact
title: "WebMCP as Chrome documents it (read 2026-12-09): a proposed standard, origin trial from 149, the testing flag, the `tools` Permissions Policy, and outputSchema only from Chrome 159"
description: "Before changing src/webmcp/, the WebMCP landing card, the origin-trial token or scripts/webmcp-check.mjs, or when a browser agent sees fewer descriptor fields than the page registers."
status: verified
epistemics: observed
date: 2026-12-09
tags:
  - webmcp
  - mcp
  - chrome
  - browser
about: "src/webmcp"
route: project
provenance:
  origin: authored
---

# WebMCP as Chrome documents it (read 2026-12-09)

Chrome's documentation (https://developer.chrome.com/docs/ai/webmcp, updated 2026-10-07; its
pages `imperative-api`, updated 2026-11-26, and `declarative-api`, updated 2026-09-25) is the
reference every surface of the delivery chain links (ADR 0025). What it says that this repository
depends on:

- **Status.** A *proposed* web standard, "under active discussion and subject to change". Origin
  trial from Chrome 149; locally, `chrome://flags/#enable-webmcp-testing` set to Enabled and a
  relaunch. The explainer is https://github.com/webmachinelearning/webmcp.
- **API.** `document.modelContext` only (no `navigator.modelContext`): `registerTool(descriptor,
  { signal, exposedTo })`, `getTools({ fromOrigins })` (alphabetical), `executeTool(tool, input,
  { signal })`, the `toolchange` event, and from Chrome 160 `waitForToolsUntil(promise)`.
  Unregistering is aborting the signal given to `registerTool` (src/webmcp/ does exactly this);
  since Chrome 153 that does not break a call in flight.
- **Descriptor.** `name`, `description`, `inputSchema`, `execute`, optional `annotations`
  (`readOnlyHint`, `untrustedContentHint`, `consequentialHint`, from 156 `debugging`) and, **from
  Chrome 159, `outputSchema`**. WebMCP's `ToolAnnotations` is not MCP's, so the page translates
  (2dcfa13e, #62): `openWorldHint` → `untrustedContentHint` and a destructive write →
  `consequentialHint`; `idempotentHint` has no WebMCP counterpart and is not passed. In Chromium
  158 the in-page `Tool` from `getTools()` carries `title`. Playwright's `page.webmcp.tools()`
  projection is what omits `title` and `outputSchema`. That corrects the paper's finding F4, which
  read the projection: the agent was not losing `title`, and `outputSchema` arrives with Chrome 159.
  `scripts/webmcp-check.mjs` reads the in-page `Tool` and compares `outputSchema` wherever the
  browser exposes it.
- **Input.** Chrome 155 deprecates JSON-stringified input arguments: an agent passes an object.
- **Security.** Both APIs sit behind the `tools` Permissions Policy, default `self`: a top-level
  page and its same-origin frames register tools, a cross-origin iframe needs `allow="tools"`;
  cross-origin visibility needs the host's `exposedTo` and the caller's `fromOrigins`, both
  secure origins. `consequentialHint` lets a browser insist on a user confirmation;
  `untrustedContentHint` flags output for prompt-injection handling. None of algoglyph's tools has
  a side effect, so neither applies today.
- **Debugging.** Chrome DevTools shows the registered tools and how the browser parsed each
  schema; the Model Context Tool Inspector extension and the example agentic extension
  (https://github.com/GoogleChromeLabs/webmcp-extension) call them by hand. The documentation does
  not mention Playwright; `page.webmcp` is Playwright's own (1.64+), which ADR 0016 relies on.
