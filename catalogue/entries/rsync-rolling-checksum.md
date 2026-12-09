---
id: rsync-rolling-checksum
title: rsync delta transfer
taxonomy: systems/integrity
status: planned
engine: hash
schema: algoglyph.entry/v2
tags:
  - delta sync
  - rolling checksum
  - transfer
---

Matches blocks of a remote file with a weak rolling checksum and a strong hash, sending only the bytes that differ.

Reference to start from: Tridgell, Mackerras (1996), The rsync algorithm, ANU TR-CS-96-05.
