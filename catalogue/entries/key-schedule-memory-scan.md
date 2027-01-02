---
id: key-schedule-memory-scan
title: Search for an expanded cipher key in memory
taxonomy: security/provenance-forensics
status: planned
engine: string
schema: algoglyph.entry/v2
tags:
  - forensics
  - aes
  - key-schedule
  - memory-scan
---

Tries every memory offset as the start of an AES key, expands it and compares the result with the bytes that follow; a complete match reveals a cipher in use.

Reference to start from: Halderman, Schoen, Heninger, Clarkson, Paul, Calandrino, Feldman, Appelbaum, Felten (2008), Lest We Remember: Cold Boot Attacks on Encryption Keys, USENIX Security. <https://www.usenix.org/conference/17th-usenix-security-symposium/lest-we-remember-cold-boot-attacks-encryption-keys>

Before the page is built, read what is still open about this source in docs/evidence/security-wing-sources.md.
