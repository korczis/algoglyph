---
id: metric-since-evaluation
title: Monitoring the metric since operator
taxonomy: security/audit-trails
status: planned
engine: array
schema: algoglyph.entry/v2
tags:
  - temporal-logic
  - runtime-monitoring
  - sliding-window
  - log-analysis
---

Evaluates "a since b within an interval" over a log by keeping one partial result per past time point in range, updating all at each step and joining those inside the interval.

Reference to start from: Basin, Klaedtke, Müller and Pfitzmann (2008), Runtime Monitoring of Metric First-order Temporal Properties, FSTTCS 2008. <https://doi.org/10.4230/LIPIcs.FSTTCS.2008.1740>

Before the page is built, read what is still open about this source in docs/evidence/security-wing-sources.md.
