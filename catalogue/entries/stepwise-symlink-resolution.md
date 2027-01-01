---
id: stepwise-symlink-resolution
title: Stepwise symbolic link resolution
taxonomy: security/access-control
status: planned
engine: tree
schema: algoglyph.entry/v2
tags:
  - file-system
  - symbolic-links
  - path
  - containment
---

Resolves a path one component at a time with a stack of pending parts, recording every symbolic link on the way and stopping after a fixed number of links.

Reference to start from: IEEE and The Open Group (2018), POSIX.1-2017, Base Definitions, section 4.13 Pathname Resolution. <https://pubs.opengroup.org/onlinepubs/9699919799/basedefs/V1_chap04.html>

Before the page is built, read what is still open about this source in docs/evidence/security-wing-sources.md.
