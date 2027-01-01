---
id: fast-retransmit-recovery
title: Fast retransmit and fast recovery
taxonomy: systems/flow-control
status: planned
engine: systems
schema: algoglyph.entry/v2
tags:
  - tcp
  - congestion-control
  - duplicate-acks
  - loss-recovery
---

Resends a segment after three duplicate acknowledgements instead of waiting for the timer, halves the sending rate and carries on without a new slow start.

Reference to start from: Allman, Paxson and Blanton (2009), RFC 5681: TCP Congestion Control, section 3.2, RFC Editor. <https://doi.org/10.17487/RFC5681>

Before the page is built, read what is still open about this source in docs/evidence/security-wing-sources.md.
