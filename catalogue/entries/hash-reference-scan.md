---
id: hash-reference-scan
title: Runtime dependency detection by hash scanning
taxonomy: security/supply-chain
status: planned
engine: string
schema: algoglyph.entry/v2
tags:
  - dependency-detection
  - string-search
  - package-management
  - closure
---

Finds the run-time dependencies of a finished build by searching its files for the hash parts of its inputs' paths, and follows those references to get the full closure.

Reference to start from: Dolstra, de Jonge and Visser (2004), Nix: A Safe and Policy-Free System for Software Deployment, LISA 2004. <https://www.usenix.org/conference/lisa-04/nix-safe-and-policy-free-system-software-deployment>

Before the page is built, read what is still open about this source in docs/evidence/security-wing-sources.md.
