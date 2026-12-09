---
id: sliding-window-rate-limit
title: Sliding window rate limiter
taxonomy: systems/flow-control
status: planned
engine: systems
schema: algoglyph.entry/v2
tags:
  - rate limiting
  - window
  - counters
---

Counts requests in the trailing window, weighting the previous fixed window by its overlap, to avoid boundary bursts.

Reference to start from: Kleppmann (2017), Designing Data-Intensive Applications; Cloudflare 2017, How we built rate limiting capable of scaling to millions of domains.
