---
id: quotient-filter
title: Quotient filter
taxonomy: searching/probabilistic
status: planned
engine: hash
schema: algoglyph.entry/v2
tags:
  - membership
  - quotient
  - fingerprint
---

Approximate membership that stores hash remainders in a linear-probing table indexed by the quotient, with three metadata bits per slot.

Reference to start from: Bender et al., (2012), Don't thrash: how to cache your hash on flash.
