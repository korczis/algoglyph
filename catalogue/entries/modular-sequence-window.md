---
id: modular-sequence-window
title: Sequence comparison modulo 2^32
taxonomy: systems/time
status: planned
engine: systems
schema: algoglyph.entry/v2
tags:
  - tcp
  - sequence-numbers
  - modular-arithmetic
  - sliding-window
---

Compares wrapping 32-bit sequence numbers by the sign of their difference and accepts a segment when its first or last octet falls inside the receive window.

Reference to start from: Eddy (ed.) (2022), RFC 9293: Transmission Control Protocol (TCP), sections 3.4 and 3.10.7.4, RFC Editor. <https://doi.org/10.17487/RFC9293>

Before the page is built, read what is still open about this source in docs/evidence/security-wing-sources.md.
