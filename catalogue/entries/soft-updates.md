---
id: soft-updates
title: Soft updates
taxonomy: systems/storage
status: planned
engine: systems
schema: algoglyph.entry/v2
tags:
  - file systems
  - crash consistency
  - write ordering
---

File-system metadata kept consistent across crashes by tracking update dependencies and ordering delayed writes, without a journal.

Reference to start from: Ganger and Patt (1994), Metadata update performance in file systems, OSDI.
