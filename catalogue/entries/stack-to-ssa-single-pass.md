---
id: stack-to-ssa-single-pass
title: Direct translation of stack code to SSA
taxonomy: graphs/digraphs
status: planned
engine: graph
schema: algoglyph.entry/v2
tags:
  - compilers
  - ssa-form
  - stack-machine
  - webassembly
---

Converts structured stack code to single-assignment form in one pass by keeping a stack of value names and placing phi nodes at loop starts and block ends.

Reference to start from: Haas et al. (2017), Bringing the web up to speed with WebAssembly, PLDI 2017. <https://doi.org/10.1145/3062341.3062363>

Before the page is built, read what is still open about this source in docs/evidence/security-wing-sources.md.
