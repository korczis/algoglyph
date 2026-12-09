---
id: leaky-bucket
title: Leaky bucket
taxonomy: systems/flow-control
status: planned
engine: systems
schema: algoglyph.entry/v2
tags:
  - rate limiting
  - shaping
  - queue
---

Requests queue in a bucket that drains at a constant rate; overflow is dropped, smoothing bursts into a steady stream.

Reference to start from: Turner (1986), New directions in communications, IEEE Communications Magazine 24(10).
