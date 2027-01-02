---
id: backtracking-dependency-graph
title: Backward dependency graph from a detection point (GraphGen)
taxonomy: security/provenance-forensics
status: planned
engine: graph
schema: algoglyph.entry/v2
tags:
  - forensics
  - provenance
  - dependency-graph
  - event-log
---

Reads an event log once from the newest event to the oldest and keeps each event that could have influenced a suspicious object before that object's own time limit.

Reference to start from: King, Chen (2003), Backtracking Intrusions, ACM SOSP. <https://doi.org/10.1145/945445.945467>
