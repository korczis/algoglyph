---
id: communal-detection
title: Communal detection on an application stream
taxonomy: security/detection
status: planned
engine: graph
schema: algoglyph.entry/v2
tags:
  - fraud-detection
  - data-stream
  - string-similarity
  - link-analysis
---

Scores each new application by its approximate matches with recent ones in a sliding window, giving less weight to links known to be normal, such as family.

Reference to start from: Phua, Smith-Miles, Lee and Gayler (2012), Resilient Identity Crime Detection, IEEE Transactions on Knowledge and Data Engineering 24(3). <https://doi.org/10.1109/tkde.2010.262>
