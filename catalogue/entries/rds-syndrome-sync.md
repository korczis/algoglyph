---
id: rds-syndrome-sync
title: Block synchronisation by syndrome
taxonomy: signals/coding
status: planned
engine: signal
schema: algoglyph.entry/v2
tags:
  - rds
  - cyclic-code
  - syndrome
  - block-synchronisation
  - error-correction
---

Slides a 26-bit window over the RDS bit stream until its syndrome matches a known offset word, confirms the block order 26 bits later, then corrects short error bursts.

Reference to start from: CENELEC (1998), EN 50067: Specification of the Radio Data System (RDS), annexes B and C. <https://web.archive.org/web/20151222114547/http://www.interactive-radio-system.com/docs/EN50067_RDS_Standard.pdf>

Before the page is built, read what is still open about this source in docs/evidence/security-wing-sources.md.
