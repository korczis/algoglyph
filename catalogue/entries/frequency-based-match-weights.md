---
id: frequency-based-match-weights
title: Match weights from value frequencies
taxonomy: security/entity-resolution
status: planned
engine: numeric
schema: algoglyph.entry/v2
tags:
  - record-linkage
  - log-likelihood-ratio
  - value-frequency
  - match-weight
---

Weights agreement on a value by the log ratio of its chance among matches and non-matches, so sharing a rare name counts for more than sharing a common one.

Reference to start from: Fellegi and Sunter (1969), A Theory for Record Linkage, Journal of the American Statistical Association 64(328). <https://doi.org/10.1080/01621459.1969.10501049>
