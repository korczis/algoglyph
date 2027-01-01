---
id: audit-hash-lattice
title: Hash lattice across audit logs
taxonomy: security/audit-trails
status: planned
engine: graph
schema: algoglyph.entry/v2
tags:
  - audit-log
  - hash-chain
  - cross-linking
  - tamper-evidence
---

Has machines write each other's current hash-chain value into their own logs, so rewriting one log unnoticed would mean rewriting every log that has recorded it.

Reference to start from: Schneier and Kelsey (1999), Secure audit logs to support computer forensics, ACM Transactions on Information and System Security 2(2). <https://doi.org/10.1145/317087.317089>
