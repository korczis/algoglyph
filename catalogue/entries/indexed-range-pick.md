---
id: indexed-range-pick
title: The i-th address of a set of ranges
taxonomy: security/network-measurement
status: planned
engine: array
schema: algoglyph.entry/v2
tags:
  - prefix-sum
  - binary-search
  - ranges
  - indexing
---

Turns a running number into an address without expanding the ranges, by binary search over prefix sums of the range sizes.

Reference to start from (it uses the method and is not its origin): Graham, masscan: mass IP port scanner, source file src/massip-rangesv4.c. <https://github.com/robertdavidgraham/masscan/blob/master/src/massip-rangesv4.c>

Before the page is built, read what is still open about this source in docs/evidence/security-wing-sources.md.
