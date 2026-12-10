---
id: rao-blackwellised-particle-filter
title: Rao-Blackwellised particle filter
taxonomy: inference/estimation
status: planned
engine: stochastic
schema: algoglyph.entry/v2
tags:
  - particle filter
  - rao-blackwellisation
  - state space
---

Samples only the hard part of the state and handles the rest analytically with a Kalman filter per particle, cutting variance.
