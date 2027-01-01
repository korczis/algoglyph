---
id: wasm-validation
title: Single-pass validation of stack code
taxonomy: strings/patterns
status: planned
engine: string
schema: algoglyph.entry/v2
tags:
  - webassembly
  - type-checking
  - stack-machine
  - bytecode-verification
---

Checks stack code in one pass by tracking operand types and open blocks, rejecting stack underflow, type mismatches and jumps to invalid targets.

Reference to start from: Haas et al. (2017), Bringing the Web Up to Speed with WebAssembly, PLDI 2017. <https://doi.org/10.1145/3062341.3062363>
