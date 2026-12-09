---
id: truetime-commit-wait
title: TrueTime and commit wait
taxonomy: systems/time
status: planned
engine: systems
schema: algoglyph.entry/v2
tags:
  - external consistency
  - clock uncertainty
  - spanner
---

Clock readings as bounded intervals; a commit waits out the uncertainty so timestamp order matches real-time order.

Reference to start from: Corbett et al. (2012), Spanner: Google's globally-distributed database, OSDI.
