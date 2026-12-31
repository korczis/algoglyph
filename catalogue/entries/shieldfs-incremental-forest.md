---
id: shieldfs-incremental-forest
title: Incremental multi-tier process classification
taxonomy: security/detection
status: planned
engine: tree
schema: algoglyph.entry/v2
tags:
  - random-forest
  - ransomware
  - behaviour-analysis
  - file-system
---

Classifies a process again as it touches more files, with random forests over short and long spans of its history, and flags it after K malicious decisions in a row.

Reference to start from: Continella et al. (2016), ShieldFS: a self-healing, ransomware-aware filesystem, ACSAC 2016. <https://doi.org/10.1145/2991079.2991110>
