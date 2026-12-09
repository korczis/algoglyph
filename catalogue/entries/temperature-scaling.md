---
id: temperature-scaling
title: Temperature scaling
taxonomy: inference/calibration
status: planned
engine: numeric
schema: algoglyph.entry/v2
tags:
  - calibration
  - softmax
  - neural-network
---

Divides a network's logits by one learned temperature so softmax confidences match observed accuracy.

Reference to start from: Guo, Pleiss, Sun and Weinberger (2017), ICML.
