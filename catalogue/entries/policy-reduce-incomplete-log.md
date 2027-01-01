---
id: policy-reduce-incomplete-log
title: Iterative policy audit over an incomplete log
taxonomy: security/audit-trails
status: planned
engine: tree
schema: algoglyph.entry/v2
tags:
  - policy-audit
  - first-order-logic
  - partial-evaluation
  - compliance
---

Evaluates a first-order policy on a partial log and returns a smaller residual policy holding only what the log could not decide, to be checked again as the log grows.

Reference to start from: Garg, Jia and Datta (2011), Policy auditing over incomplete logs, ACM CCS 2011. <https://doi.org/10.1145/2046707.2046726>
