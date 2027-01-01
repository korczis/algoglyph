---
id: forward-secure-audit-log
title: Forward-secure audit log
taxonomy: security/audit-trails
status: planned
engine: hash
schema: algoglyph.entry/v2
tags:
  - audit-log
  - forward-security
  - key-evolution
  - hash-chain
  - mac
---

Encrypts each entry with a key from an evolving secret, chains and authenticates it, then erases the old secret so a later intruder can neither read nor silently alter past entries.

Reference to start from: Schneier and Kelsey (1999), Secure audit logs to support computer forensics, ACM Transactions on Information and System Security 2(2). <https://doi.org/10.1145/317087.317089>

Before the page is built, read what is still open about this source in docs/evidence/security-wing-sources.md.
