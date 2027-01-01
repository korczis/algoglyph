---
id: rule-based-event-correlation
title: Rule-based event correlation
taxonomy: security/detection
status: planned
engine: systems
schema: algoglyph.entry/v2
tags:
  - log-analysis
  - sliding-window
  - pattern-matching
  - intrusion-detection
---

Links entries from several logs that share values and lie close in time, and emits a new event when all parts of a rule have been seen within its window.

Reference to start from: Kent and Souppaya (2006), Guide to Computer Security Log Management, NIST Special Publication 800-92. <https://doi.org/10.6028/NIST.SP.800-92>

Before the page is built, read what is still open about this source in docs/evidence/security-wing-sources.md.
