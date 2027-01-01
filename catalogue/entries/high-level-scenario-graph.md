---
id: high-level-scenario-graph
title: High-level scenario graph
taxonomy: security/detection
status: planned
engine: graph
schema: algoglyph.entry/v2
tags:
  - provenance
  - intrusion-detection
  - rule-matching
  - information-flow
---

Lifts audit events to a graph of attack stages, adding a node when an event matches a rule and its prerequisite stages are joined to it by strong enough information flows.

Reference to start from: Milajerdi, Gjomemo, Eshete, Sekar and Venkatakrishnan (2019), HOLMES: Real-Time APT Detection through Correlation of Suspicious Information Flows, IEEE Symposium on Security and Privacy. <https://doi.org/10.1109/SP.2019.00026>
