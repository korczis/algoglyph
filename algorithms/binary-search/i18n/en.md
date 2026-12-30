---
schema: algoglyph.i18n/v1
id: binary-search
locale: en
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
---

## motivation

Looking something up is the most common thing a program does with data it keeps. A linear scan
reads every key until it finds the one it wants: a million keys can cost a million reads. Once the
keys are sorted, one comparison with the middle key rules out half of them, and twenty comparisons
are enough for a million keys. Binary search is the smallest algorithm in which an invariant, not
luck, does the work, and the same halving argument returns in search trees, in bisection for roots
of equations and in `git bisect`.

## steps

1. Start with the interval `lo = 0`, `hi = n − 1`: if the key is anywhere, it is inside.
2. While the interval is not empty (`lo ≤ hi`), probe its middle, `mid`.
3. If the key at `mid` is the key, stop: found at `mid`.
4. If it is smaller, the key can only be to its right: set `lo = mid + 1`.
5. If it is larger, the key can only be to its left: set `hi = mid − 1`.
6. When the interval is empty, the key is absent: the index is −1.

Every probe removes the probed element and at least half of the rest, so the interval cannot shrink
forever and the loop ends.

```math
\mathit{mid} = \left\lfloor \frac{\mathit{lo} + \mathit{hi}}{2} \right\rfloor
```

The probe is the middle of the two ends of the interval, rounded down.

## complexity-interpretation

The bound counts probes, not seconds: each probe at least halves what is left, so n keys allow at
most ⌊lg n⌋ + 1 of them. For 15 keys that is 4, for 4096 keys 13, and doubling the list costs one
probe more. A miss always walks the full path from the root of the implicit tree to a leaf; a hit
can stop on the way.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/binary-search), choose
**Step** and run the reference request below. Move the slider and watch the interval close on the
key. Then set `key` to a value that is not in the list (say 30) and count the probes: the miss uses
the full bound. Finally make the list longer than 15 keys and check that the probe count grows by
one each time the length doubles.

```json input
{"keys":[2,3,5,7,11,13,17,19,23,29,31,37,41,43,47],"key":31}
```

## teaching

Let learners predict the probe count before each run, and ask why the middle is rounded down and
why the probed element leaves the interval: the two broken exercises answer both questions with a
counterexample the independent oracle names. Stress the precondition: on an unsorted list the
algorithm still returns an answer, only the answer means nothing. Lean proves a model of the
algorithm; the script itself is checked by tests against a linear scan, and the difference is
worth saying aloud. That model searches the half-open interval from `lo` up to but not including
`hi`, while the script and the formula use the closed one that includes `hi`.

## accessibility

The probe map draws the keys as bars and the key looked for as a dashed line, then one row per
probe: a band over the interval still in play and a dot on the middle it probed, green when the key
is found there. Nothing is said by colour alone. The picture carries a text label (how many keys,
which key, how many probes are shown), each dot names its probe, interval, middle, value and
direction, and a caption under the picture says the same for the probe the slider is at. The
result's `steps` hold the same rows as data, so a screen reader can follow the search probe by
probe. The Step slider moves with the arrow keys.

## objective.keep-interval

Keep an interval that must hold the key and halve it by probing its middle.

## objective.probe-bound

See why at most ⌊lg n⌋ + 1 probes are needed, whether the key is found or not.

## objective.implicit-tree

Read the probe map as the implicit balanced binary search tree.

## misconception.round-up

The middle is rounded up, or the interval keeps the probed element; either skips a key or never ends.

## misconception.miss-is-cheap

A miss costs fewer probes than a hit; it costs the full floor of lg n plus one on a path that never hits.

## misconception.any-order

The keys may be in any order; the argument that half can be discarded needs them ascending.
