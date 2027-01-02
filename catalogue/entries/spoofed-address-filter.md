---
id: spoofed-address-filter
title: Filtering spoofed source addresses
taxonomy: security/network-measurement
status: planned
engine: stochastic
schema: algoglyph.entry/v2
tags:
  - spoofing
  - noise-calibration
  - network-measurement
  - thinning
---

Learns the rate of forged source addresses from blocks known to be empty, drops blocks with no more hits than chance explains, and thins the rest at random to match.

Reference to start from: Zander, Andrew, Armitage (2014), Capturing Ghosts: Predicting the Used IPv4 Space by Inferring Unobserved Addresses, ACM IMC. <https://doi.org/10.1145/2663716.2663718>
