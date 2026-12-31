---
id: cidr-aggregation
title: Aggregating prefixes into supernets
taxonomy: security/network-measurement
status: planned
engine: tree
schema: algoglyph.entry/v2
tags:
  - ip-prefix
  - cidr
  - routing
  - merging
---

Merges two equal-sized neighbouring address blocks into one with a prefix one bit shorter whenever they share that parent, and repeats until no pair merges.

Reference to start from: Fuller, Li (2006), Classless Inter-domain Routing (CIDR): The Internet Address Assignment and Aggregation Plan, RFC 4632. <https://www.rfc-editor.org/rfc/rfc4632>

Before the page is built, read what is still open about this source in docs/evidence/security-wing-sources.md.
