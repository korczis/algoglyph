---
id: longest-prefix-match
title: Longest prefix match
taxonomy: searching/radix-search
status: planned
engine: tree
schema: algoglyph.entry/v2
tags:
  - ip-routing
  - binary-trie
  - prefixes
  - lookup
---

Finds the most specific prefix containing an address by walking its bits down a binary trie and remembering the last node that holds a prefix.

Reference to start from: Fuller and Li (2006), Classless Inter-domain Routing (CIDR): The Internet Address Assignment and Aggregation Plan, RFC 4632. <https://www.rfc-editor.org/rfc/rfc4632>

Before the page is built, read what is still open about this source in docs/evidence/security-wing-sources.md.
