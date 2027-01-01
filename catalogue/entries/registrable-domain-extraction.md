---
id: registrable-domain-extraction
title: Registrable domain by the public suffix list
taxonomy: strings/patterns
status: planned
engine: string
schema: algoglyph.entry/v2
tags:
  - domain-names
  - public-suffix-list
  - longest-match
  - wildcard-rules
---

Matches a host name from the right against the public suffix rules, lets exceptions beat wildcards and longer rules beat shorter, and returns the suffix plus one more label.

Reference to start from: Public Suffix List maintainers, Public Suffix List: Format, Mozilla. <https://github.com/publicsuffix/list/wiki/Format>

Before the page is built, read what is still open about this source in docs/evidence/security-wing-sources.md.
