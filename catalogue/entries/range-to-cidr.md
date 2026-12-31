---
id: range-to-cidr
title: Splitting an address range into CIDR blocks
taxonomy: security/network-measurement
status: planned
engine: tree
schema: algoglyph.entry/v2
tags:
  - ip-prefix
  - cidr
  - greedy
  - bit-manipulation
---

Covers an address range with the fewest aligned power-of-two blocks by repeatedly taking the largest block that starts at the first uncovered address and still fits.

Reference to start from (it uses the method and is not its origin): Graham, masscan: mass IP port scanner, source file src/massip-rangesv4.c. <https://github.com/robertdavidgraham/masscan/blob/master/src/massip-rangesv4.c>

Before the page is built, read what is still open about this source in docs/evidence/security-wing-sources.md.
