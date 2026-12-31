---
id: leb128-varint
title: LEB128 variable-length integers
taxonomy: strings/compression
status: planned
engine: string
schema: algoglyph.entry/v2
tags:
  - integer-coding
  - variable-length
  - webassembly
  - binary-format
---

Writes an integer as groups of seven bits, lowest first, one per byte, with the top bit of each byte saying whether another group follows.

Reference to start from: DWARF Debugging Information Format Committee (2017), DWARF Debugging Information Format Version 5, section 7.6 and appendix C. <https://dwarfstd.org/dwarf5std.html>

Before the page is built, read what is still open about this source in docs/evidence/security-wing-sources.md.
