---
id: dangling-record-search
title: Finding dangling DNS records
taxonomy: security/network-measurement
status: planned
engine: graph
schema: algoglyph.entry/v2
tags:
  - dns
  - audit
  - domain-takeover
  - reference-chain
---

Follows each DNS record's resolution chain to its end and flags records whose target, an expired domain, abandoned service or released cloud address, someone else could claim.

Reference to start from: Liu, Hao, Wang (2016), All Your DNS Records Point to Us: Understanding the Security Threats of Dangling DNS Records, ACM CCS. <https://doi.org/10.1145/2976749.2978387>

Before the page is built, read what is still open about this source in docs/evidence/security-wing-sources.md.
