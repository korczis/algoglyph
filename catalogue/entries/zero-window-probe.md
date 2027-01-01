---
id: zero-window-probe
title: Zero-window probing
taxonomy: systems/flow-control
status: planned
engine: systems
schema: algoglyph.entry/v2
tags:
  - tcp
  - flow-control
  - probing
  - exponential-backoff
---

Keeps sending small probes at growing intervals to a receiver that announced a zero window, so a lost window update cannot leave both ends waiting forever.

Reference to start from: Eddy (ed.) (2022), RFC 9293: Transmission Control Protocol (TCP), section 3.8.6.1, RFC Editor. <https://doi.org/10.17487/RFC9293>

Before the page is built, read what is still open about this source in docs/evidence/security-wing-sources.md.
