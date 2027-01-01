---
id: retransmission-timeout
title: Retransmission timeout from smoothed round-trip times
taxonomy: systems/flow-control
status: planned
engine: systems
schema: algoglyph.entry/v2
tags:
  - tcp
  - round-trip-time
  - exponential-smoothing
  - timer
---

Keeps smoothed averages of the round-trip time and its deviation, waits their weighted sum before resending a segment, and doubles the wait after each timeout.

Reference to start from: Paxson, Allman, Chu and Sargent (2011), RFC 6298: Computing TCP's Retransmission Timer, RFC Editor. <https://doi.org/10.17487/RFC6298>

Before the page is built, read what is still open about this source in docs/evidence/security-wing-sources.md.
