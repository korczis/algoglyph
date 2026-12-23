---
schema: algoglyph.i18n/v1
id: median-of-medians
locale: en
provenance:
  authored_by: Codex agent
  method: authored
  review: draft
---

## motivation

Find a percentile even when the input order is chosen to defeat quickselect.

## steps

Order each group by adjacent exchanges and collect its lower median. Recursively select the
middle of that prefix, then partition around it.

## complexity-interpretation

At least half the full groups on each side contribute three keys on that side, up to rounding
and one incomplete group. The recursive sizes are at most n/5 and 7n/10 plus constants. Their
sum contracts, so linear work per level gives a linear total.

## experiment

Choose Already sorted, 32 keys and a rank of 50 percent. Compare the small ranges used to
collect medians with the wider partition they prepare.

## teaching

First predict which indices can hold a five in the example. Then try the missing-step exercise.
Even if the value is correct, the independent replay detects an incomplete history.

## accessibility

Choose Step in the IDE and use the arrow keys to advance one partition. Read lo and hi for the
active span and lt and gt for the equal band. Both intervals include both endpoints.

## objective.strategy

Track each lower median into the front of the active range and find the pivot in that prefix.

## objective.ties

Verify the selected value by counting smaller and equal keys, including duplicates.

## misconception.pivot

The median of the medians need not be the median of the original list.
