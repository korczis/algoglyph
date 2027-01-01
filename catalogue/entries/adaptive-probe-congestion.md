---
id: adaptive-probe-congestion
title: Probe scheduling with two congestion windows
taxonomy: security/network-measurement
status: planned
engine: systems
schema: algoglyph.entry/v2
tags:
  - congestion-control
  - scheduling
  - slow-start
  - networking
---

Limits outstanding probes by one window per host and one for the group, growing them on answers in proportion to how rare answers are and cutting them when a drop is detected.

Reference to start from: Lyon (2009), Nmap Network Scanning, chapter 5: Scan Code and Algorithms, nmap.org. <https://nmap.org/book/port-scanning-algorithms.html>

Before the page is built, read what is still open about this source in docs/evidence/security-wing-sources.md.
