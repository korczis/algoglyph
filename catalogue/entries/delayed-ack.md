---
id: delayed-ack
title: Delayed acknowledgement
taxonomy: systems/flow-control
status: planned
engine: systems
schema: algoglyph.entry/v2
tags:
  - tcp
  - acknowledgement
  - timer
  - network-protocol
---

Holds back a TCP acknowledgement for less than half a second so that it can travel with data or cover two full segments, which saves packets.

Reference to start from: Braden (ed.) (1989), RFC 1122: Requirements for Internet Hosts - Communication Layers, section 4.2.3.2, RFC Editor. <https://doi.org/10.17487/RFC1122>

Before the page is built, read what is still open about this source in docs/evidence/security-wing-sources.md.
