---
id: provenance-path-anomaly-score
title: Provenance path anomaly score
taxonomy: security/detection
status: planned
engine: graph
schema: algoglyph.entry/v2
tags:
  - provenance
  - anomaly-detection
  - alert-triage
  - transition-probability
---

Ranks an alert by how rare its causal paths are, multiplying event transition ratios and node scores along each bounded path and subtracting the product from one.

Reference to start from: Hassan, Guo, Li, Chen, Jee, Li and Bates (2019), NoDoze: Combatting Threat Alert Fatigue with Automated Provenance Triage, NDSS 2019. <https://doi.org/10.14722/ndss.2019.23349>
