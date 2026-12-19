---
id: interval-cover
title: Does a union of intervals cover a window
aliases:
  - online interval coverage
  - covered prefix
taxonomy: foundations/prefix-sums
status: live
engine: custom
schema: algoglyph.entry/v2
sources:
  - id: klee-1977-measure
    purpose: algorithm-reference
tags:
  - intervals
  - coverage
  - online
complexity: O(n log n) comparisons over n arrivals, each interval placed by binary search and absorbed once; the ordered array moves O(n²) entries at worst, an ordered map (the Rust kernel's) none
motivation: A decision that waits for silence may count it only where every moment of the window was watched, and the reports of that watching arrive late and in any order.
pedagogy:
  difficulty: introductory
  objectives:
  - Keep the covered prefix [lo, reach] and decide each arrival against it alone, behind it, extending it or waiting beyond it.
  - Absorb every waiting interval the prefix reaches, in order of start, so that each interval is absorbed once, whatever the order of arrival.
  - Read coverage of a window by closed intervals as coverage of every point of it, so that two intervals that only touch still cover.
  misconceptions:
  - An interval that starts past the reach can be forgotten; it is needed the moment the reach gets to it.
  - Covering every integer of the window is enough; [0, 4] and [5, 10] hold every integer of [0, 10] and still leave the gap between 4 and 5.
  - The answer must be recomputed from all the intervals at each arrival; the prefix only grows, so the answer turns true once and stays true.
  exercises:
  - id: strict-absorb
    prompt: Absorb a waiting interval only when it starts strictly before the reach, then run the two intervals that touch at 5 and read which property the independent oracle names.
    input: { lo: 0, hi: 10, intervals: [[5, 10], [0, 5]] }
    mutations:
    - { find: 'while waiting.len() > 0 && waiting[0][0] <= reach {', replace: 'while waiting.len() > 0 && waiting[0][0] < reach {' }
    violates: [answers-by-segments, reach-by-sorted-sweep]
  - id: touching-waits
    prompt: Let an interval that starts exactly at the reach wait instead of extending. Every answer stays right; which property still refuses the run, and why does a right answer not prove a right trace?
    input: { lo: 0, hi: 10, intervals: [[0, 5], [5, 10]] }
    mutations:
    - { find: '} else if a <= reach {', replace: '} else if a < reach {' }
    violates: [cover-steps-replay]
  - id: check-lies
    prompt: The strict absorb again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
    input: { lo: 0, hi: 10, intervals: [[5, 10], [0, 5]] }
    mutations:
    - { find: 'while waiting.len() > 0 && waiting[0][0] <= reach {', replace: 'while waiting.len() > 0 && waiting[0][0] < reach {' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [answers-by-segments]
algorithm:
  paradigm: incremental
  properties: { deterministic: true }
  limitations:
  - The ends are integers within ±10^12 and the window is not empty; a window of one point is refused, not decided.
  - The waiting list is an array kept in order by binary search, so one insertion moves up to n entries; the Rust kernel keeps an ordered map instead, and 2000 intervals never need one.
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: window-in-range, statement: 'lo and hi are integers within ±10^12 and lo < hi: the window [lo, hi] is not empty.' }
  - { id: intervals-well-formed, statement: 'intervals is a list of at most 2000 pairs [a, b] of integers within ±10^12 with a ≤ b.' }
  oracle: interval-cover-reference
  properties:
  - answers-by-segments
  - first-covered
  - reach-by-sorted-sweep
  - absorbed-once
  - cover-steps-replay
  trace:
    path: steps
    adapter: cover-rows
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: Lean proves, for its model of the online prefix with a waiting list it searches rather than orders, that after any sequence of intervals the answer is true exactly when every half-integer point of [lo, hi] lies in one of them, and that the reach never shrinks, and states each reference case to Lean; nothing proves that algorithm.rhai, with its ordered list and binary search, computes that model.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.IntervalCover
      title: Does a union of intervals cover a window, the reference cases stated to Lean
      statement: answers ({lo}) ({hi}) (pairs {intervals}) = {answers} ∧ (run ({lo}) (pairs {intervals})).1 = ({reach})
      proof: by decide
  cases: cases.json
  walk:
    edit: { find: 'while waiting.len() > 0 && waiting[0][0] <= reach {', replace: 'while waiting.len() > 0 && waiting[0][0] < reach {' }
    editViolates: answers-by-segments
    editLabel: the absorb condition
    stepWord: Interval
    lieViolates: [answers-by-segments]
---

Closed intervals [a, b] with integer ends arrive one at a time and in any order, and after each the
question is whether their union covers a fixed window [lo, hi].

The answer keeps one number, the reach: [lo, reach] is covered. An arriving interval that ends
within the reach changes nothing; one that starts within it and ends past it moves the reach to its
end; one that starts past the reach waits, in a list ordered by start, keeping only the longer end
for one start. Whenever the reach moves, the prefix absorbs every waiting interval it now reaches,
from the smallest start, so each interval is absorbed once; the window is covered when the reach is
at hi, and since the reach never shrinks, the answer turns true once and stays true.

The ends are closed: [0, 5] and [5, 10] cover [0, 10], while [0, 4] and [5, 10] leave the open gap
between 4 and 5, even though they hold every integer of the window. The independent oracle cuts the
window at every end into elementary segments and counts, per arrival, how many intervals span each;
the window is covered when no segment is at zero. It shares no step with the prefix.

This is the one-dimensional case of Klee's measure problem, asked online. Grand Finale's evaluator
asks it to decide whether the health reports of a channel cover a whole answer window before
silence may count, and calls the Rust kernel of the same algorithm (`cover` in algoglyph-kernels).
