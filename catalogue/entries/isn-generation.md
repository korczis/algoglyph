---
id: isn-generation
title: Initial sequence number from a keyed hash
taxonomy: security/network-measurement
status: planned
engine: hash
schema: algoglyph.entry/v2
tags:
  - tcp
  - keyed-hash
  - sequence-number
  - spoofing-defence
---

Adds a clock to a keyed hash of a connection's addresses and ports, so initial sequence numbers grow for one connection yet cannot be guessed from another.

Reference to start from: Gont, Bellovin (2012), Defending against Sequence Number Attacks, RFC 6528. <https://www.rfc-editor.org/rfc/rfc6528>

Before the page is built, read what is still open about this source in docs/evidence/security-wing-sources.md.
