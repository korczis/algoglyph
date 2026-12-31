---
id: probe-coverage-plateau
title: Estimating coverage by repeated probes
taxonomy: security/network-measurement
status: planned
engine: stochastic
schema: algoglyph.entry/v2
tags:
  - coverage
  - sampling
  - packet-loss
  - network-measurement
---

Sends a growing number of probes to one random sample until the count of responders levels off, then divides the count for a single probe by that plateau to get its coverage.

Reference to start from: Durumeric, Wustrow, Halderman (2013), ZMap: Fast Internet-wide Scanning and Its Security Applications, USENIX Security. <https://www.usenix.org/conference/usenixsecurity13/technical-sessions/paper/durumeric>

Before the page is built, read what is still open about this source in docs/evidence/security-wing-sources.md.
