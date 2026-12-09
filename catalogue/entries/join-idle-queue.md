---
id: join-idle-queue
title: Join the idle queue
taxonomy: systems/placement
status: planned
engine: systems
schema: algoglyph.entry/v2
tags:
  - load balancing
  - dispatch
  - scalability
---

Idle servers report to dispatchers, which send arrivals to a known idle server, removing queue polling from the request path.

Reference to start from: Lu, Xie, Kliot, Geller, Larus, Greenberg (2011), Join-Idle-Queue, Performance Evaluation 68(11).
