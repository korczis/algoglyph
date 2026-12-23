---
schema: algoglyph.i18n/v1
id: interval-cover
locale: en
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
---

## motivation

A system that acts on silence may only count the silence it watched: if reports of watching arrive
late, out of order and overlapping, it still has to say, after each one, whether the whole window
was seen. Sorting everything again at every arrival would answer, but costs a sort per report;
keeping only the end of what is already known to be covered, and parking the reports that start
past it, answers each arrival in a few steps. Grand Finale's evaluator asks exactly this of a
channel's health reports before silence may count.

## steps

1. Start with the reach at `lo`: nothing of the window is known to be covered yet.
2. An interval `[a, b]` arrives. If `b ≤ reach` it is behind the prefix and changes nothing.
3. If `a ≤ reach < b` it extends the prefix: the reach moves to `b`.
4. Otherwise it starts past the reach and waits in a list ordered by start; for one start only the longer end is kept.
5. Whenever the reach moves, absorb every waiting interval whose start is at or before it, from the smallest start, moving the reach to its end when that is further.
6. The window is covered when the reach is at `hi`. The reach never moves back, so the answer turns true once and stays true.

## complexity-interpretation

Each interval is placed once by binary search and absorbed once, so the comparisons stay
O(n log n) over n arrivals, whatever their order. The list the script keeps is an array, and an
insertion shifts the entries after it; that is O(n²) moves in the worst case, which a balanced
ordered map, such as the Rust kernel's, avoids. The rows of the trace are the arrivals, one each.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/interval-cover), choose
**Step** and run the reference request below: the first interval waits, the next two extend the
prefix and the third absorbs it, and the last covers the window. Then try the same four intervals
in the opposite order, and the request with the gap between 4 and 5.

```json input
{"lo":0,"hi":10,"intervals":[[6,9],[0,3],[2,6],[8,10]]}
```

## teaching

Ask learners which arrivals they expect to wait before each run, and why the answer cannot turn
false again. The first broken exercise absorbs a waiting interval only when it starts strictly
before the reach: two intervals that only touch then fail to cover, and the oracle's segment count
names it. The second lets a touching interval wait instead of extending: every answer stays right
and only the replay of the trace refuses it, which shows that a right answer does not prove a right
trace. Lean proves a model of the prefix correct against every half-integer point of the window;
the script itself is checked by the tests and the oracle.

## accessibility

Each row of the trace is text: the interval, what it did (behind, extends or waits), the reach
before and after, the intervals absorbed and how many still wait. Nothing is said by colour alone:
a waiting interval is drawn lighter and is also named as waiting in the step's text under the
picture, and the covered prefix carries its reach as a label. The Step slider moves with the arrow
keys.

## objective.keep-the-reach

Keep the covered prefix [lo, reach] and decide each arrival against it alone, behind it, extending it or waiting beyond it.

## objective.absorb-once

Absorb every waiting interval the prefix reaches, in order of start, so that each interval is absorbed once, whatever the order of arrival.

## objective.closed-ends

Read coverage of a window by closed intervals as coverage of every point of it, so that two intervals that only touch still cover.

## misconception.forget-the-far

An interval that starts past the reach can be forgotten; it is needed the moment the reach gets to it.

## misconception.integers-suffice

Covering every integer of the window is enough; [0, 4] and [5, 10] hold every integer of [0, 10] and still leave the gap between 4 and 5.

## misconception.recompute

The answer must be recomputed from all the intervals at each arrival; the prefix only grows, so the answer turns true once and stays true.
