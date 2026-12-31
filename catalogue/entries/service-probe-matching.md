---
id: service-probe-matching
title: Service detection by ordered probes
taxonomy: security/network-measurement
status: planned
engine: string
schema: algoglyph.entry/v2
tags:
  - pattern-matching
  - fingerprinting
  - protocols
  - search-order
---

Listens for a greeting, then sends the probes suited to the port, then the others up to a rarity limit; a full pattern match stops the search and a soft match narrows it.

Reference to start from: Lyon (2009), Nmap Network Scanning, chapter 7: Technique Described, nmap.org. <https://nmap.org/book/vscan-technique.html>

Before the page is built, read what is still open about this source in docs/evidence/security-wing-sources.md.
