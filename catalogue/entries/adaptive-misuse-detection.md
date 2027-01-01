---
id: adaptive-misuse-detection
title: Adaptive misuse detection
taxonomy: security/detection
status: planned
engine: numeric
schema: algoglyph.entry/v2
tags:
  - support-vector-machine
  - tf-idf
  - rule-evasion
  - log-analysis
---

Trains a linear classifier on detection-rule text against benign events, so an event resembling a rule raises an alert even when it evades the rule's exact match.

Reference to start from: Uetz, Herzog, Hackländer, Schwarz and Henze (2024), You Cannot Escape Me: Detecting Evasions of SIEM Rules in Enterprise Networks, 33rd USENIX Security Symposium. <https://www.usenix.org/conference/usenixsecurity24/presentation/uetz>
