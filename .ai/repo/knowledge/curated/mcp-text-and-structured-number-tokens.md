---
schema: knowledge/v1
id: mcp-text-and-structured-number-tokens
kind: knowledge
class: lesson
title: "A tool result's text writes a float as 10.0 while structuredContent holds the number 10: compare and hash the text, never a re-serialisation of the structure"
description: "Before writing a check, a digest or a display that compares MCP results across transports (WebMCP, stdio, the MCP routes, Claude Code's transcript)."
status: verified
epistemics: observed
date: 2026-12-09
tags:
  - mcp
  - serialisation
  - testing
about: "crates/algoglyph-runtime"
route: project
provenance:
  origin: authored
  derived_from:
    - commit:c8a1f4fc3439c56f9dfebd2f8e616edcd868b275
---

# Text says 10.0, structure says 10

The native server prints a result's text with `serde_json::Value::to_string()`: keys in byte
order and an `f64` as `10.0`. The same result's `structuredContent`, once it is parsed by any
JavaScript client, holds the number `10`, and `JSON.stringify` writes `10`. Observed on 2026-12-09
for Dijkstra's reference call (`"cost":10.0` in the text, `cost: 10` in the structure) on WebMCP
and on the stdio host alike, so both are faithful to the native server.

Consequences that are easy to get wrong:

- Claude Code displays the structured content, so its transcript shows `"cost":10`, not the text.
- A byte-for-byte check or a digest takes `content[0].text` as it arrived. Re-serialising the
  parsed structure changes both the key order and the number tokens and compares a different
  string. `scripts/webmcp-check.mjs` and `scripts/mcp-routes-check.mjs` already compare the text.
- A cross-transport proof states which of the two it hashed. The WebMCP paper of 2026-12-09
  hashed the text (SHA-256 `971099224cbe…` for Dijkstra's reference call, equal on all three
  transports).
