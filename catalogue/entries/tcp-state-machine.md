---
id: tcp-state-machine
title: TCP connection state machine
taxonomy: systems/coordination
status: planned
engine: graph
schema: algoglyph.entry/v2
tags:
  - tcp
  - state-machine
  - connection-lifecycle
  - network-protocol
---

Tracks a TCP connection through eleven states, from CLOSED through ESTABLISHED and back, driven by user calls, arriving segments and timeouts.

Reference to start from: Eddy (ed.) (2022), RFC 9293: Transmission Control Protocol (TCP), section 3.3.2, RFC Editor. <https://doi.org/10.17487/RFC9293>

Before the page is built, read what is still open about this source in docs/evidence/security-wing-sources.md.
