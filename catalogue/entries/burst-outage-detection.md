---
id: burst-outage-detection
title: Burst outages by a smoothed residual
taxonomy: security/network-measurement
status: planned
engine: signal
schema: algoglyph.entry/v2
tags:
  - time-series
  - anomaly-detection
  - moving-average
  - network-measurement
---

Smooths hourly counts of missed hosts with a four-hour rolling window and flags hours whose residual exceeds two standard deviations as short outages.

Reference to start from: Wan, Izhikevich, Adrian, Yoshioka, Holz, Rossow, Durumeric (2020), On the Origin of Scanning: The Impact of Location on Internet-Wide Scans, ACM IMC. <https://doi.org/10.1145/3419394.3424214>

Before the page is built, read what is still open about this source in docs/evidence/security-wing-sources.md.
