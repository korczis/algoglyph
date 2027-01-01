---
id: stateless-cookie-probe
title: Stateless probe validation with a keyed cookie
taxonomy: security/network-measurement
status: planned
engine: hash
schema: algoglyph.entry/v2
tags:
  - syn-cookie
  - keyed-hash
  - stateless
  - tcp
---

Sends a keyed hash of the connection's addresses and ports as the sequence number, so a reply can be matched to its probe by recomputing the hash instead of keeping a table.

Reference to start from: Bernstein (1996), SYN cookies, author's page. <https://cr.yp.to/syncookies.html>

Before the page is built, read what is still open about this source in docs/evidence/security-wing-sources.md.
