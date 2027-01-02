---
# Derived by `node scripts/i18n.mjs --write` from algorithms/binary-search (i18n/*.md, algorithm.rhai, contract.json), algorithms/binary-search/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: binary-search
locale: en
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Binary search

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/binary-search?file=algorithms%2Fbinary-search%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.5); not yet reviewed by a person.

Find a key in an ascending list by keeping an interval that must hold it and probing its middle: the key is there, or it can only be in the left half, or only in the right.

## Motivation

Looking something up is the most common thing a program does with data it keeps. A linear scan
reads every key until it finds the one it wants: a million keys can cost a million reads. Once the
keys are sorted, one comparison with the middle key rules out half of them, and twenty comparisons
are enough for a million keys. Binary search is the smallest algorithm in which an invariant, not
luck, does the work, and the same halving argument returns in search trees, in bisection for roots
of equations and in `git bisect`.

## How it works

Each row of `steps` is one probe: the interval `lo..hi`, the middle `mid`, the key found there and where the search went. Every probe halves the interval, so a search costs at most ⌊lg n⌋ + 1 probes, hit or miss (`bound`); a hit can stop early. The probes of every possible search together trace the implicit balanced binary search tree over the list.

### Step by step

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

## Assumptions

- keys is a list of at most 4096 integers and key an integer.
- The keys are in ascending order; the discarded half is only provably empty then.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `key` | integer | `31` |  | the key to look for |
| `keys` | list of integers | `[2, 3, 5, 7, … 15 items]` | at most 4096 items | the keys, in ascending order |

## Output

| Field | Type |
|---|---|
| `bound` | integer |
| `found` | yes or no |
| `index` | integer |
| `n` | integer |
| `probes` | integer |
| `steps` | list of records (hi, lo, mid, probe, value, went) |

## Complexity

**at most ⌊lg n⌋ + 1 probes**

The bound counts probes, not seconds: each probe at least halves what is left, so n keys allow at
most ⌊lg n⌋ + 1 of them. For 15 keys that is 4, for 4096 keys 13, and doubling the list costs one
probe more. A miss always walks the full path from the root of the implicit tree to a leaf; a hit
can stop on the way.

## Learning objectives

- Keep an interval that must hold the key and halve it by probing its middle.
- See why at most ⌊lg n⌋ + 1 probes are needed, whether the key is found or not.
- Read the probe map as the implicit balanced binary search tree.

## Common misconceptions

- The middle is rounded up, or the interval keeps the probed element; either skips a key or never ends.
- A miss costs fewer probes than a hit; it costs the full floor of lg n plus one on a path that never hits.
- The keys may be in any order; the argument that half can be discarded needs them ascending.

## Exercises

- **skip-a-key** · Break the search so it steps over the probed element's right neighbour, then look up the neighbour and read which invariant the independent oracle names.
- **check-lies** · The same broken search with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/binary-search), choose
**Step** and run the reference request below. Move the slider and watch the interval close on the
key. Then set `key` to a value that is not in the list (say 30) and count the probes: the miss uses
the full bound. Finally make the list longer than 15 keys and check that the probe count grows by
one each time the length doubles.

```json input
{"keys":[2,3,5,7,11,13,17,19,23,29,31,37,41,43,47],"key":31}
```

## What the independent oracle checks

- `found-index-holds-key`: a found index holds the key
- `miss-is-real`: a miss means the key is absent, and its index is -1
- `agrees-with-linear-scan`: found or missed exactly as a linear scan says
- `probes-within-bound`: at most floor(lg n) + 1 probes, and the count equals the trace length
- `trace-replays`: the trace is a valid binary search: each probe is the middle of an interval the last one left

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves termination, a found index holds the key, a miss is real on ascending input and the probe bound, for its own model; nothing proves that algorithm.rhai computes that model.

## Teaching notes

Let learners predict the probe count before each run, and ask why the middle is rounded down and
why the probed element leaves the interval: the two broken exercises answer both questions with a
counterexample the independent oracle names. Stress the precondition: on an unsorted list the
algorithm still returns an answer, only the answer means nothing. Lean proves a model of the
algorithm; the script itself is checked by tests against a linear scan, and the difference is
worth saying aloud. That model searches the half-open interval from `lo` up to but not including
`hi`, while the script and the formula use the closed one that includes `hi`.

## Accessibility

The probe map draws the keys as bars and the key looked for as a dashed line, then one row per
probe: a band over the interval still in play and a dot on the middle it probed, green when the key
is found there. Nothing is said by colour alone. The picture carries a text label (how many keys,
which key, how many probes are shown), each dot names its probe, interval, middle, value and
direction, and a caption under the picture says the same for the probe the slider is at. The
result's `steps` hold the same rows as data, so a screen reader can follow the search probe by
probe. The Step slider moves with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"key":31,"keys":[2,3,5,7,11,13,17,19,23,29,31,37,41,43,47]}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.binary-search) · [its plate](https://korczis.github.io/algoglyph/#/p/binary-search) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/binary-search?file=algorithms%2Fbinary-search%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"key":31,"keys":[2,3,5,7,11,13,17,19,23,29,31,37,41,43,47]}' \| just capabilities invoke algoglyph.binary-search -` |
| HTTP | `POST /capabilities/algoglyph.binary-search/invoke` (`just capabilities http`) |
| MCP | `algoglyph_binary-search` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 3, `sha256:0ff5ff666384296bfcc203474ea92d82e79335db81a3d937ee1db8e491aa29ad` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/binary-search/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:ccd6b37c207ba7afa21992ef90849515ef7f1ea2128157e1389138482931329c` |
| The prose of this document | Draft: written by agent (Claude Opus 5.5) |
