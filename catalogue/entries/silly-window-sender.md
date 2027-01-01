---
id: silly-window-sender
title: Silly window avoidance, sender
taxonomy: systems/flow-control
status: planned
engine: systems
schema: algoglyph.entry/v2
tags:
  - tcp
  - silly-window-syndrome
  - sliding-window
  - network-protocol
---

Delays sending until a full segment, all queued data or at least half the largest window seen can go out, so a stream does not break into tiny segments.

Reference to start from: Eddy (ed.) (2022), RFC 9293: Transmission Control Protocol (TCP), section 3.8.6.2.1, RFC Editor. <https://doi.org/10.17487/RFC9293>

Before the page is built, read what is still open about this source in docs/evidence/security-wing-sources.md.
