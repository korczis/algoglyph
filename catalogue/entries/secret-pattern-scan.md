---
id: secret-pattern-scan
title: Secret scanning by key format
taxonomy: security/detection
status: planned
engine: string
schema: algoglyph.entry/v2
tags:
  - secret-scanning
  - regular-expressions
  - leak-detection
  - repository
---

Scans text for keys with a distinctive prefix, alphabet and length, using one regular expression per key type and refusing matches inside longer tokens.

Reference to start from: Meli, McNiece and Reaves (2019), How Bad Can It Git? Characterizing Secret Leakage in Public GitHub Repositories, NDSS 2019. <https://doi.org/10.14722/ndss.2019.23418>
