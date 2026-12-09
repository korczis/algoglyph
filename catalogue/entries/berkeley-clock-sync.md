---
id: berkeley-clock-sync
title: Berkeley algorithm
taxonomy: systems/time
status: planned
engine: systems
schema: algoglyph.entry/v2
tags:
  - clock sync
  - averaging
  - master
---

A master polls all clocks, averages them while discarding outliers, and sends each machine its correction.

Reference to start from: Gusella, Zatti (1989), The accuracy of the clock synchronization achieved by TEMPO in Berkeley UNIX 4.3BSD, IEEE TSE 15(7).
