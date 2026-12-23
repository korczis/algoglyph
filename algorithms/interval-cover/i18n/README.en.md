---
# Derived by `node scripts/i18n.mjs --write` from algorithms/interval-cover (i18n/*.md, algorithm.rhai, contract.json), algorithms/interval-cover/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: interval-cover
locale: en
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Does a union of intervals cover a window

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/interval-cover?file=algorithms%2Finterval-cover%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.5); not yet reviewed by a person.

Closed intervals [a, b] with integer ends arrive one at a time, in any order; after each, the answer says whether their union covers the window [lo, hi]. The covered prefix [lo, reach] grows from lo: an interval that starts within it extends it to its own end, and one that starts beyond it waits in a list ordered by start. Whenever the prefix grows, it absorbs every waiting interval it now reaches, so each interval is absorbed once, and the window is covered when the reach is at hi.

## Motivation

A system that acts on silence may only count the silence it watched: if reports of watching arrive
late, out of order and overlapping, it still has to say, after each one, whether the whole window
was seen. Sorting everything again at every arrival would answer, but costs a sort per report;
keeping only the end of what is already known to be covered, and parking the reports that start
past it, answers each arrival in a few steps. Grand Finale's evaluator asks exactly this of a
channel's health reports before silence may count.

## How it works

One row of `steps` per interval: what it did (behind, extends or waits), the reach before and after, the waiting intervals the prefix absorbed, and the answer.

### Step by step

1. Start with the reach at `lo`: nothing of the window is known to be covered yet.
2. An interval `[a, b]` arrives. If `b ≤ reach` it is behind the prefix and changes nothing.
3. If `a ≤ reach < b` it extends the prefix: the reach moves to `b`.
4. Otherwise it starts past the reach and waits in a list ordered by start; for one start only the longer end is kept.
5. Whenever the reach moves, absorb every waiting interval whose start is at or before it, from the smallest start, moving the reach to its end when that is further.
6. The window is covered when the reach is at `hi`. The reach never moves back, so the answer turns true once and stays true.

## Assumptions

- lo and hi are integers within ±10^12 and lo < hi: the window [lo, hi] is not empty.
- intervals is a list of at most 2000 pairs [a, b] of integers within ±10^12 with a ≤ b.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `hi` | integer | `10` | from -1000000000000, to 1000000000000 | the window's end |
| `intervals` | [array] | `[[6, 9], [0, 3], [2, 6], [8, 10]]` | at most 2000 items | closed intervals [a, b] in arrival order, a ≤ b, ends within ±10^12 |
| `lo` | integer | `0` | from -1000000000000, to 1000000000000 | the window's start; the window is [lo, hi] with lo < hi |

## Output

| Field | Type |
|---|---|
| `answers` | list of yes-or-no values |
| `covered` | yes or no |
| `first_covered` | integer |
| `reach` | integer |
| `steps` | list of records (a, absorbed, action, b, covered, index, reach, reach_before, waiting) |

## Complexity

**O(n log n) comparisons over n arrivals, each interval placed by binary search and absorbed once; the ordered array moves O(n²) entries at worst, an ordered map (the Rust kernel's) none**

Each interval is placed once by binary search and absorbed once, so the comparisons stay
O(n log n) over n arrivals, whatever their order. The list the script keeps is an array, and an
insertion shifts the entries after it; that is O(n²) moves in the worst case, which a balanced
ordered map, such as the Rust kernel's, avoids. The rows of the trace are the arrivals, one each.

## Learning objectives

- Keep the covered prefix [lo, reach] and decide each arrival against it alone, behind it, extending it or waiting beyond it.
- Absorb every waiting interval the prefix reaches, in order of start, so that each interval is absorbed once, whatever the order of arrival.
- Read coverage of a window by closed intervals as coverage of every point of it, so that two intervals that only touch still cover.

## Common misconceptions

- An interval that starts past the reach can be forgotten; it is needed the moment the reach gets to it.
- Covering every integer of the window is enough; [0, 4] and [5, 10] hold every integer of [0, 10] and still leave the gap between 4 and 5.
- The answer must be recomputed from all the intervals at each arrival; the prefix only grows, so the answer turns true once and stays true.

## Exercises

- **strict-absorb** · Absorb a waiting interval only when it starts strictly before the reach, then run the two intervals that touch at 5 and read which property the independent oracle names.
- **touching-waits** · Let an interval that starts exactly at the reach wait instead of extending. Every answer stays right; which property still refuses the run, and why does a right answer not prove a right trace?
- **check-lies** · The strict absorb again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/interval-cover), choose
**Step** and run the reference request below: the first interval waits, the next two extend the
prefix and the third absorbs it, and the last covers the window. Then try the same four intervals
in the opposite order, and the request with the gap between 4 and 5.

```json input
{"lo":0,"hi":10,"intervals":[[6,9],[0,3],[2,6],[8,10]]}
```

## What the independent oracle checks

- `answers-by-segments`: the answer after each interval is whether the elementary segments of the window are all spanned by the intervals so far
- `first-covered`: first_covered is the index of the first true answer, -1 when there is none, and every later answer is true
- `reach-by-sorted-sweep`: reach is how far the intervals cover from lo, found by sorting them all by start and sweeping once
- `absorbed-once`: each waiting start is absorbed at most once, only after it waited, and only once the reach is at it
- `cover-steps-replay`: the rows replay: each interval behind, extending or waiting against the reach before it, then the absorbed waiting intervals in order of start

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves, for its model of the online prefix with a waiting list it searches rather than orders, that after any sequence of intervals the answer is true exactly when every half-integer point of [lo, hi] lies in one of them, and that the reach never shrinks, and states each reference case to Lean; nothing proves that algorithm.rhai, with its ordered list and binary search, computes that model.

## Teaching notes

Ask learners which arrivals they expect to wait before each run, and why the answer cannot turn
false again. The first broken exercise absorbs a waiting interval only when it starts strictly
before the reach: two intervals that only touch then fail to cover, and the oracle's segment count
names it. The second lets a touching interval wait instead of extending: every answer stays right
and only the replay of the trace refuses it, which shows that a right answer does not prove a right
trace. Lean proves a model of the prefix correct against every half-integer point of the window;
the script itself is checked by the tests and the oracle.

## Accessibility

Each row of the trace is text: the interval, what it did (behind, extends or waits), the reach
before and after, the intervals absorbed and how many still wait. Nothing is said by colour alone:
a waiting interval is drawn lighter and is also named as waiting in the step's text under the
picture, and the covered prefix carries its reach as a label. The Step slider moves with the arrow
keys.

## Run it

The reference request, as the package runs it:

```json input
{"hi":10,"intervals":[[6,9],[0,3],[2,6],[8,10]],"lo":0}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.interval-cover) · [its plate](https://korczis.github.io/algoglyph/#/p/interval-cover) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/interval-cover?file=algorithms%2Finterval-cover%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"hi":10,"intervals":[[6,9],[0,3],[2,6],[8,10]],"lo":0}' \| just capabilities invoke algoglyph.interval-cover -` |
| HTTP | `POST /capabilities/algoglyph.interval-cover/invoke` (`just capabilities http`) |
| MCP | `algoglyph_interval-cover` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:5c03c75356c2ba5cd26812a8828b73ecbf939d1aa3d1edbe3ed646a89f95446b` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/interval-cover/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:17a5d072f3c9852619af0d50e167d5c11d25ece0c6b56484da6514facb0fa9f0` |
| The prose of this document | Draft: written by agent (Claude Opus 5.5) |
