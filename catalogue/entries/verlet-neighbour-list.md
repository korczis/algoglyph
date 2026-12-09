---
id: verlet-neighbour-list
title: Verlet neighbour lists and cell lists
taxonomy: physics/molecular
status: planned
engine: geometry
schema: algoglyph.entry/v2
tags:
  - neighbour-list
  - cell-list
  - molecular-dynamics
---

Bins atoms into cells and keeps a skin-padded list of near pairs, cutting force evaluation from O(N²) to O(N).

Reference to start from: Verlet (1967), Phys. Rev. 159; Allen & Tildesley 1987, Computer Simulation of Liquids.
