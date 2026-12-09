---
id: deficit-round-robin
title: Deficit round robin
taxonomy: systems/flow-control
status: planned
engine: systems
schema: algoglyph.entry/v2
tags:
  - fair queueing
  - round robin
  - packet scheduling
---

Fair queueing in O(1) per packet: each flow gets a quantum per round and carries unused credit forward.

Reference to start from: Shreedhar, Varghese (1995), Efficient fair queueing using deficit round robin, SIGCOMM.
