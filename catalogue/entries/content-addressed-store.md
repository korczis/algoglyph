---
id: content-addressed-store
title: Storage under the hash of the content
taxonomy: systems/storage
status: planned
engine: hash
schema: algoglyph.entry/v2
tags:
  - content-addressing
  - deduplication
  - sha-256
  - integrity
---

Stores each block of data under the hash of its content, so equal data is kept once and every read can be checked against its name.

Reference to start from: Quinlan and Dorward (2002), Venti: A New Approach to Archival Data Storage, FAST 2002. <https://www.usenix.org/conference/fast-02/venti-new-approach-archival-data-storage>

Before the page is built, read what is still open about this source in docs/evidence/security-wing-sources.md.
