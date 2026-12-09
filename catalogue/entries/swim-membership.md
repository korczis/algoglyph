---
id: swim-membership
title: SWIM membership
taxonomy: systems/membership
status: planned
engine: systems
schema: algoglyph.entry/v2
tags:
  - membership
  - failure detection
  - gossip
---

Each period a member pings a random peer, asks k others to ping it indirectly on silence, and gossips membership changes.

Reference to start from: Das, Gupta, Motivala (2002), SWIM: scalable weakly-consistent infection-style process group membership, DSN.
