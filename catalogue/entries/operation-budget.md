---
id: operation-budget
title: Execution bounded by an operation counter
taxonomy: systems/flow-control
status: planned
engine: systems
schema: algoglyph.entry/v2
tags:
  - interpreter
  - resource-limit
  - sandboxing
  - termination
---

Counts the elementary operations an interpreter performs and stops the script with an error at a set limit, so an endless program is always cut short.

Reference to start from: The Rhai Book, chapter Maximum Number of Operations. <https://rhai.rs/book/safety/max-operations.html>

Before the page is built, read what is still open about this source in docs/evidence/security-wing-sources.md.
