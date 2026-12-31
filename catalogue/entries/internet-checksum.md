---
id: internet-checksum
title: Internet checksum
taxonomy: systems/integrity
status: planned
engine: hash
schema: algoglyph.entry/v2
tags:
  - checksum
  - ones-complement
  - error-detection
  - network-protocol
---

Adds the 16-bit words of a packet with end-around carry and stores the inverted sum; the receiver adds everything, checksum included, and expects all ones.

Reference to start from: Braden, Borman and Partridge (1988), RFC 1071: Computing the Internet Checksum, RFC Editor. <https://doi.org/10.17487/RFC1071>

Before the page is built, read what is still open about this source in docs/evidence/security-wing-sources.md.
