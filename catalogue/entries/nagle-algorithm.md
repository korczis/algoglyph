---
id: nagle-algorithm
title: Nagle's algorithm
taxonomy: systems/flow-control
status: planned
engine: systems
schema: algoglyph.entry/v2
tags:
  - tcp
  - small-packets
  - buffering
  - network-protocol
---

Holds back small writes while earlier data is still unacknowledged and sends them together once an acknowledgement arrives or a full segment is ready.

Reference to start from: Nagle (1984), RFC 896: Congestion Control in IP/TCP Internetworks, RFC Editor. <https://doi.org/10.17487/RFC0896>

Before the page is built, read what is still open about this source in docs/evidence/security-wing-sources.md.
