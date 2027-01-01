---
id: cfi-equivalence-classes
title: Classes of allowed indirect call targets
taxonomy: security/access-control
status: planned
engine: graph
schema: algoglyph.entry/v2
tags:
  - control-flow-integrity
  - indirect-calls
  - type-signatures
  - webassembly
---

Measures what a type check on indirect calls still permits by grouping table functions by signature and reporting the size of the group each call can reach.

Reference to start from: Lehmann, Kinder and Pradel (2020), Everything Old is New Again: Binary Security of WebAssembly, USENIX Security 2020. <https://www.usenix.org/conference/usenixsecurity20/presentation/lehmann>
