---
id: critical-attack-set-greedy
title: Minimal critical attack set
taxonomy: security/attack-graphs
status: planned
engine: graph
schema: algoglyph.entry/v2
tags:
  - attack-graph
  - labelled-cut
  - hardening
  - reachability
---

Finds a set of attack kinds whose removal cuts every path to the goal by adding kinds until the goal is unreachable, then dropping each kind that proves superfluous.

Reference to start from: Sheyner, Haines, Jha, Lippmann and Wing (2002), Automated generation and analysis of attack graphs, IEEE Symposium on Security and Privacy. <https://doi.org/10.1109/secpri.2002.1004377>

Before the page is built, read what is still open about this source in docs/evidence/security-wing-sources.md.
