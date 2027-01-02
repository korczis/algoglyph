---
id: atomic-file-replace
title: Replacing a file through a new one
taxonomy: systems/storage
status: planned
engine: systems
schema: algoglyph.entry/v2
tags:
  - file-system
  - atomicity
  - crash-safety
  - rename
---

Writes new content to a temporary file beside the old one, flushes it to disk and renames it over the original, so readers see the old or the new version, never a mix.

Reference to start from: IEEE and The Open Group (2024), POSIX.1-2024, function rename(). <https://pubs.opengroup.org/onlinepubs/9799919799/functions/rename.html>

Before the page is built, read what is still open about this source in docs/evidence/security-wing-sources.md.
