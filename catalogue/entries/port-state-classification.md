---
id: port-state-classification
title: Port state from the answer to a probe
taxonomy: security/network-measurement
status: planned
engine: custom
schema: algoglyph.entry/v2
tags:
  - port-scanning
  - decision-table
  - classification
  - ambiguity
---

Looks up a probe's answer, an error message or silence in a table for that probe type and returns one of six port states, two of which admit that silence has two possible causes.

Reference to start from: Lyon (2009), Nmap Network Scanning, chapter 15: Port Scanning Basics, nmap.org. <https://nmap.org/book/man-port-scanning-basics.html>

Before the page is built, read what is still open about this source in docs/evidence/security-wing-sources.md.
