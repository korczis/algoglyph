---
id: recent-response-dedup
title: Bounded table that drops repeated responses
taxonomy: security/network-measurement
status: planned
engine: hash
schema: algoglyph.entry/v2
tags:
  - deduplication
  - set-associative
  - cache
  - constant-memory
---

Remembers recent responses in a fixed table of four-entry buckets: a hit is dropped as a duplicate, a miss replaces an entry, so an old duplicate may pass but a new item is never lost.

Reference to start from: Graham, masscan: mass IP port scanner, source file src/main-dedup.c. <https://github.com/robertdavidgraham/masscan/blob/master/src/main-dedup.c>

Before the page is built, read what is still open about this source in docs/evidence/security-wing-sources.md.
