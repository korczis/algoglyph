---
id: bbr-congestion-control
title: BBR congestion control
taxonomy: systems/flow-control
status: planned
engine: systems
schema: algoglyph.entry/v2
tags:
  - tcp
  - bandwidth estimation
  - pacing
---

Paces sending at the estimated bottleneck bandwidth and caps inflight data near the bandwidth-delay product, not on loss.

Reference to start from: Cardwell, Cheng, Gunn, Yeganeh, Jacobson (2016), BBR: congestion-based congestion control, ACM Queue 14(5).
