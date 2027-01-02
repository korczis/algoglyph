---
id: file-signature-identification
title: File type by signature
taxonomy: security/provenance-forensics
status: planned
engine: string
schema: algoglyph.entry/v2
tags:
  - forensics
  - magic-number
  - file-format
  - pattern-matching
---

Identifies a file's type from fixed bytes in its header, taking the longest matching signature, and flags the file when its name's extension disagrees.

Reference to start from: Kent, Chevalier, Grance, Dang (2006), Guide to Integrating Forensic Techniques into Incident Response, NIST SP 800-86. <https://doi.org/10.6028/nist.sp.800-86>

Before the page is built, read what is still open about this source in docs/evidence/security-wing-sources.md.
