---
id: random-early-detection
title: Random early detection
taxonomy: systems/flow-control
status: planned
engine: stochastic
schema: algoglyph.entry/v2
tags:
  - active queue management
  - router
  - drops
---

A router drops or marks packets with a probability rising with the average queue length, before the queue is full.

Reference to start from: Floyd, Jacobson (1993), Random early detection gateways for congestion avoidance, IEEE/ACM ToN 1(4).
