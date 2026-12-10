---
schema: knowledge/v1
id: webmcp-in-page-api-quirks
kind: knowledge
class: lesson
title: "In the page, document.modelContext.executeTool takes the Tool object and an object input and resolves to the MCP result as a JSON string; a Tool's fields live on its prototype"
description: "Before writing a DevTools snippet, a test or documentation that calls WebMCP tools from inside the page rather than through Playwright's page.webmcp."
status: verified
epistemics: observed
date: 2026-12-09
tags:
  - webmcp
  - debugging
  - browser
about: "src/webmcp"
route: project
provenance:
  origin: authored
  derived_from:
    - commit:c8a1f4fc3439c56f9dfebd2f8e616edcd868b275
---

# The in-page WebMCP API is not Playwright's

Observed on 2026-12-09 in Chromium 158 (`--enable-features=WebMCP`) against production
`c8a1f4fc`, writing a DevTools snippet that calls `algoglyph_graph_dijkstra`. Each of these
failed first and was then fixed and run verbatim:

- `document.modelContext.executeTool('algoglyph_graph_dijkstra', args)` throws *parameter 1 is not
  of type 'Tool'*: pass the object from `getTools()`, found by `t.name`.
- A JSON string as the input throws *parameter 2 is not of type 'object'* (and Chrome 155
  deprecated stringified input anyway).
- The promise resolves to the whole MCP result **serialised as a JSON string**, so
  `r.content[0].text` is `undefined`; `JSON.parse(await mc.executeTool(tool, input))` gives
  `{ content, structuredContent, isError }`. Playwright's `page.webmcp.callTool` returns the object
  itself, so code that passes under Playwright breaks when pasted into DevTools.
- A `Tool`'s fields (`name, title, description, inputSchema, annotations, window, origin`) are
  accessors on its prototype: `Object.keys(tool)` is `[]` and `JSON.stringify(tool)` is `{}`. Log
  `tool.name` and `tool.inputSchema`, not the object.

The working pattern:

```js
const mc = document.modelContext;
const tool = (await mc.getTools()).find((t) => t.name === 'algoglyph_graph_dijkstra');
const r = JSON.parse(await mc.executeTool(tool, { input: { kind: 'graph', graph: { edges } },
  params: { start: 'A', target: 'B' } }));
JSON.parse(r.content[0].text); // the native server's text, byte for byte
```
