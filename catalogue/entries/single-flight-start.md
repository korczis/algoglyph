---
id: single-flight-start
title: "Single flight: one start for all waiters"
taxonomy: systems/caching
status: planned
engine: systems
schema: algoglyph.entry/v2
tags:
  - concurrency
  - request-coalescing
  - condition-variable
  - deduplication
---

When several callers ask for the same thing at once, lets one do the work while the others wait and share its result or its error.

Reference to start from: The Go Authors, Package singleflight, golang.org/x/sync. <https://pkg.go.dev/golang.org/x/sync/singleflight>

Before the page is built, read what is still open about this source in docs/evidence/security-wing-sources.md.
