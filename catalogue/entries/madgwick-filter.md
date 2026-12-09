---
id: madgwick-filter
title: Madgwick orientation filter
taxonomy: motion/imu-fusion
status: planned
engine: signal
schema: algoglyph.entry/v2
tags:
  - imu
  - quaternion
  - ahrs
---

Corrects gyroscope-integrated quaternions with a gradient-descent step towards gravity and magnetic north.

Reference to start from: Madgwick, Harrison, Vaidyanathan (2011), Proc. IEEE ICORR.
