---
id: rsync-algorithm
title: rsync algorithm
taxonomy: strings/diff
status: planned
engine: string
schema: algoglyph.entry/v2
tags:
  - delta
  - rolling-hash
  - synchronisation
---

Synchronising a remote file by sending block checksums and matching them with a rolling weak hash and a strong hash.

Reference to start from: Tridgell and Mackerras, (1996), The rsync algorithm (ANU technical report TR-CS-96-05).
