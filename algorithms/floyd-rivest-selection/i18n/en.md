---
schema: algoglyph.i18n/v1
id: floyd-rivest-selection
locale: en
provenance:
  authored_by: Codex agent
  method: authored
  review: draft
---

## motivation

Estimate a useful pivot from fewer keys when the requested rank is close to an end.

## steps

For spans above 16, select the target index inside a biased window before splitting the full
span. This is a one-pivot variant with integer sample sizes.

## complexity-interpretation

This one-pivot adaptation of SELECT uses an integer window of up to floor(n^(2/3)) cells. Shift
the sample rank toward the middle by roughly half the square root of the sample size times the
bit length of n − 1. The cutoff is small so sampling is visible. The paper’s comparison
constants do not transfer to this three-way partition.

## experiment

Choose Already sorted, 32 keys and a rank of 50 percent. The first partition works inside the
sample. The next uses its selected key across all 32 cells.

## teaching

First predict which indices can hold a five in the example. Then try the missing-step exercise.
Even if the value is correct, the independent replay detects an incomplete history.

## accessibility

Choose Step in the IDE and use the arrow keys to advance one partition. Read lo and hi for the
active span and lt and gt for the equal band. Both intervals include both endpoints.

## objective.strategy

Locate the small sample containing k before the full partition.

## objective.ties

Verify the selected value by counting smaller and equal keys, including duplicates.

## misconception.pivot

A sample guides the pivot choice. Only the full partition can establish its global rank.
