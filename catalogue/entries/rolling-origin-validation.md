---
id: rolling-origin-validation
title: Rolling forecasting origin validation
taxonomy: dynamics/time-series
status: planned
engine: numeric
schema: algoglyph.entry/v2
tags:
  - time-series
  - forecasting
  - cross-validation
  - backtesting
---

Scores a forecasting model by training only on data before an origin, testing on the period just after it, moving the origin forward and averaging the errors.

Reference to start from: Tashman (2000), Out-of-sample tests of forecasting accuracy: an analysis and review, International Journal of Forecasting 16. <https://doi.org/10.1016/S0169-2070(00)00065-0>
