---
schema: algoglyph.i18n/v1
id: partial-quicksort
locale: en
provenance:
  authored_by: Codex agent
  method: authored
  review: draft
---

## motivation

Display the cheapest offers in order without ordering the entire tail.

## steps

Split around the middle cell. Visit the left side first and skip every right side starting past
k. At the final rank the entire array is ordered.

## complexity-interpretation

Choose the middle cell as pivot. Order the left part and visit the right part only if it still
intersects indices zero through k. Unbalanced partitions can repeatedly scan almost the entire
range. With many ties, a single band can settle several output cells.

## experiment

Choose Already sorted, 32 keys and a rank of 50 percent. Move the rank from the middle to the
last key and compare how many right subarrays are visited.

## teaching

First predict which indices can hold a five in the example. Then try the missing-step exercise.
Even if the value is correct, the independent replay detects an incomplete history.

## accessibility

Choose Step in the IDE and use the arrow keys to advance one partition. Read lo and hi for the
active span and lt and gt for the equal band. Both intervals include both endpoints.

## objective.strategy

Decide which side can be skipped once the equal band crosses the requested cutoff.

## objective.ties

Verify the selected value by counting smaller and equal keys, including duplicates.

## misconception.pivot

Placing the key at k alone does not order the smaller keys.
