---
id: input-addressed-store-path
title: Input-addressed store path
taxonomy: security/supply-chain
status: planned
engine: hash
schema: algoglyph.entry/v2
tags:
  - package-management
  - build-inputs
  - cryptographic-hash
  - immutable-store
---

Names a built component by a hash over all its build inputs, taken recursively, so any changed dependency gives a new path and versions never overwrite each other.

Reference to start from: Dolstra, de Jonge and Visser (2004), Nix: A Safe and Policy-Free System for Software Deployment, LISA 2004. <https://www.usenix.org/conference/lisa-04/nix-safe-and-policy-free-system-software-deployment>

Before the page is built, read what is still open about this source in docs/evidence/security-wing-sources.md.
