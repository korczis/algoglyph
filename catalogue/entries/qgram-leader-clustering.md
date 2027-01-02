---
id: qgram-leader-clustering
title: Leader clustering of page fingerprints
taxonomy: geometry/clustering
status: planned
engine: hash
schema: algoglyph.entry/v2
tags:
  - clustering
  - q-grams
  - jaccard-similarity
  - web-pages
---

Clusters pages in one pass: each page's set of q-gram hashes joins the most similar cluster above a Jaccard threshold, or else starts a new cluster.

Reference to start from: Levchenko et al. (2011), Click Trajectories: End-to-End Analysis of the Spam Value Chain, IEEE Symposium on Security and Privacy. <https://doi.org/10.1109/SP.2011.24>

Before the page is built, read what is still open about this source in docs/evidence/security-wing-sources.md.
