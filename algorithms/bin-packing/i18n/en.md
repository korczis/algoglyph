---
schema: algoglyph.i18n/v1
id: bin-packing
locale: en
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
---

## motivation

Parcels into vans, virtual machines onto servers, files onto disks, cuts from stock lengths: each is
items of given sizes packed into containers of one capacity, as few containers as possible. Finding
the fewest is NP-hard, so practice runs heuristics with proven guarantees. First fit decreasing is
the classic one: sort the items largest first and put each into the first bin with room. It is never
worse than 11/9 of the optimum plus a constant, and it is fast enough to run on every order.

## steps

1. Sort the item indices by size, largest first, keeping arrival order on ties (a stable merge sort).
2. Take the items in that order.
3. Scan the open bins from the first; the first one with room for the item takes it.
4. If no open bin has room, open a new bin for the item.
5. Report each item's bin, every bin's load, and the lower bound.

```math
B = \left\lceil \frac{\sum_i s_i}{C} \right\rceil
```

The lower bound B is the sum of the sizes s over the capacity C, rounded up.

## complexity-interpretation

The sort makes O(n log n) comparisons, counted in `compares`. The scan as written examines up to
every open bin per item, O(n · bins) fit tests in the worst case, counted in `tests`; a tournament tree
over the free space would find the first bin that fits in O(log n). The lower bound costs one sum and
says how far from the optimum the packing can at most be.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/bin-packing) and run the
reference request below: ten items into bins of 10. Every bin ends full, so the packing meets the
lower bound and is optimal. Then try the near-thirds example, where first fit decreasing uses four
bins against a lower bound of three, and ask whether three are possible at all.

```json input
{"capacity":10,"sizes":[6,5,5,4,3,7,2,2,5,1]}
```

## teaching

Ask learners to pack the items by hand before they run the request, then compare. The broken
exercise lets the fit test accept one unit too many: every item still has exactly one bin, so only
the independent re-addition of the loads against the capacity exposes it. Point out the any-fit
property the certificate checks: no two bins of a first-fit packing would fit together, which is why
it never uses more than twice the optimum. Say aloud that the
Lean file proves both for its own model of first fit, and that nothing proves the script to be that
model.

## accessibility

The IDE shows the trace as a table, one row per placement in the order the items were placed: the
item, its size, the bin it went into, whether it opened a new bin, and its fit tests. Nothing depends
on colour. The result's `assignment` and `loads` are plain lists a screen reader can follow, and the
Step slider moves through the placements with the arrow keys.

## objective.three-heuristics

Pack the same items by next fit, which keeps only its newest bin open, first fit, which uses the earliest bin the item fits, and first fit decreasing, which sorts the items largest first and then runs first fit.

## objective.halves-and-crumbs

Explain why halves and crumbs cost next fit nearly twice the bins of first fit decreasing, since every half-full bin takes one crumb and then refuses the next half.

## objective.judge-against-bounds

Judge a packing against the lower bound ⌈Σ size / capacity⌉ and against the proven bounds of first fit and first fit decreasing.
