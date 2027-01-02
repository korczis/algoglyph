---
id: epss-score
title: Exploit prediction score by logistic regression
taxonomy: security/attack-graphs
status: planned
engine: numeric
schema: algoglyph.entry/v2
tags:
  - vulnerability
  - logistic-regression
  - probability
  - exploitation
---

Adds fixed weights for vendor, exploit code, tags and the log of the reference count, and maps the sum to the probability that a flaw is exploited within a year of publication.

Reference to start from: Jacobs, Romanosky, Edwards, Adjerid and Roytman (2021), Exploit Prediction Scoring System (EPSS), Digital Threats: Research and Practice 2(3). <https://doi.org/10.1145/3436242>

Before the page is built, read what is still open about this source in docs/evidence/security-wing-sources.md.
