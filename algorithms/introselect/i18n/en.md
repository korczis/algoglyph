---
schema: algoglyph.i18n/v1
id: introselect
locale: en
provenance:
  authored_by: Codex agent
  method: authored
  review: draft
---

## motivation

Limit the cost of choosing a cheap pivot repeatedly on a badly ordered input.

## steps

Each quick partition spends its span from a budget of twice the input length. Before
overspending, switch to median of medians for the remaining work.

## complexity-interpretation

Quickselect spends at most twice the original length in scanned keys. A scan that would exceed
this allowance switches permanently to median of medians. That selection costs linear work in
the remaining length.

## experiment

Choose Already sorted, 32 keys and a rank of 50 percent. The first scans cost 32 and 31 keys.
The next span exceeds the one remaining credit.

## teaching

First predict which indices can hold a five in the example. Then try the missing-step exercise.
Even if the value is correct, the independent replay detects an incomplete history.

## accessibility

Choose Step in the IDE and use the arrow keys to advance one partition. Read lo and hi for the
active span and lt and gt for the equal band. Both intervals include both endpoints.

## objective.strategy

Predict the switch by adding the lengths of the active ranges.

## objective.ties

Verify the selected value by counting smaller and equal keys, including duplicates.

## misconception.pivot

A logarithmic depth limit can spend linear work at each level before the fallback.
