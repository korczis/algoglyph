---
id: shadow-capability-cache
title: Access control list with shadow capability registers
taxonomy: security/access-control
status: planned
engine: systems
schema: algoglyph.entry/v2
tags:
  - access-control
  - capabilities
  - caching
  - revocation
---

Searches an access control list only on first use of a pointer and caches the result in a hidden capability register, so later accesses are fast but revocation must clear the cache.

Reference to start from: Saltzer and Schroeder (1975), The protection of information in computer systems, Proceedings of the IEEE 63(9). <https://doi.org/10.1109/proc.1975.9939>
