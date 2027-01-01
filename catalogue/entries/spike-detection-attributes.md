---
id: spike-detection-attributes
title: Spike detection on attribute values
taxonomy: security/detection
status: planned
engine: signal
schema: algoglyph.entry/v2
tags:
  - fraud-detection
  - data-stream
  - exponential-smoothing
  - anomaly-detection
---

Raises an application's score when one of its values, such as a phone number, occurs far more often in the newest time step than its smoothed recent baseline.

Reference to start from: Phua, Smith-Miles, Lee and Gayler (2012), Resilient Identity Crime Detection, IEEE Transactions on Knowledge and Data Engineering 24(3). <https://doi.org/10.1109/tkde.2010.262>
