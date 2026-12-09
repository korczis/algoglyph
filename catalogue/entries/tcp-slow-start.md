---
id: tcp-slow-start
title: TCP slow start and congestion avoidance
taxonomy: systems/flow-control
status: planned
engine: systems
schema: algoglyph.entry/v2
tags:
  - tcp
  - congestion window
  - slow start
---

The congestion window doubles each round trip until a threshold, then grows linearly; a loss halves the threshold.

Reference to start from: Jacobson (1988), Congestion avoidance and control, SIGCOMM.
