---
# Derived by `node scripts/i18n.mjs --write` from algorithms/running-median-filter (i18n/*.md, algorithm.rhai, contract.json), algorithms/running-median-filter/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: running-median-filter
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Running median

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/running-median-filter?file=algorithms%2Frunning-median-filter%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

Every sample replaced by the middle one of its neighbours, so that clicks go and edges stay.

## Motivation

An old record crackles. Between the crackles the music is whole, and only a few samples in a thousand are
ruined. To average them with their neighbours is to ruin the neighbours too. To ask the neighbours which
value is the ordinary one here repairs the crackle and leaves the rest.

## How it works

Around each sample lies a window of `width` samples, half of them before it and half after; beyond the ends the first and the last sample are repeated. The value is the one in the middle once the window is sorted. A click shorter than half the window is outvoted whatever its height, where a mean would smear it. The window is kept sorted from one sample to the next: the oldest value is found by halving and taken out, the newest is found its place and put in. `steps` holds, for every sample, the value that left and the one that came, the lowest and highest of the window and the median. `changed` is how many samples the filter altered, `moved` how many values were shifted to keep the window sorted.

### Step by step

1. Fill a sorted window with the samples around the first one, the ends repeated.
2. For each next sample take the one that falls out of the window, found by halving.
3. Put the new one in its place, found by halving too.
4. The value in the middle of the window is the answer.

## Assumptions

- samples holds 1 to 1024 numbers within ±1e9.
- width is an odd number from 1 to 63.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `samples` | list of numbers | `[1, 2, 30, 1, … 10 items]` | at most 1024 items | the signal, 1 to 1024 values within ±1e9 |
| `width` | integer | `3` | from 1, to 63 | how many samples the window holds, an odd number from 1 to 63 |

## Output

| Field | Type |
|---|---|
| `changed` | integer |
| `moved` | integer |
| `steps` | list of records (came, high, left, low, n, value) |

## Complexity

**O(n · w) for n samples and a window of w, of which the searches take only O(n log w)**

The searches cost a handful of comparisons. The values shifted to close one gap and open another cost
more, at most the window's width a step; `moved` counts them.

## Learning objectives

- Explain why a value that is far off counts no more in a median than one that is slightly off.
- Say how long a click a window of a given width removes.
- Keep a window sorted while it slides, instead of sorting it anew.

## Common misconceptions

- The median does not smooth everything; a ramp and an edge pass it unchanged.
- It is not a filter with a frequency response; two signals added do not give the sum of their medians.
- A wider window is not always better; what is shorter than half of it disappears, wanted or not.

## Exercises

- **one-place-off** · Take the value just below the middle of the window, run it and read which property the independent oracle names.
- **check-lies** · The sample that leaves taken one place too late, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/running-median-filter) and run the
request below, a step from 1 to 9 with one click of 30 and one of -20. Both are gone, and the step is where
it was. Set `width` to 1 and nothing changes at all.

```json input
{"samples":[1,2,30,1,2,9,10,-20,9,10],"width":3}
```

## What the independent oracle checks

- `middle-of-the-sorted-window`: every value is the middle one of its window sorted, with the lowest and the highest beside it
- `one-out-one-in`: each step takes the oldest sample out of the window and the newest in
- `changes-and-shifts-counted`: changed counts the samples the filter altered, moved the places between the values that left and came

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves, for its own model over whole numbers that keeps the sorted window as the script does, by halving, taking out and putting in, for every signal and every odd width: that the halving ends at the first place whose value is not below the one sought, that the window stays sorted and always holds exactly the samples around the current one, the first and the last repeated beyond the ends, and that every step names the value that left, the one that came, the lowest, the highest and the median of that window; that `changed` counts the samples that are not their median and `moved` is at most the width less one for each sample; that a window has one median only; that the output lies in any range that holds all but at most half of the places of the window, whatever the others hold, an end sample counting once for every place it fills; that the median goes along with any rising function, and is the middle value of a window that only rises; and that the run gives the values of every reference case. Nothing proves that a sample beside a click gets back the value it would have had without it, anything about the values as floats, or that the Rhai script computes this model.

## Teaching notes

Let seven people stand in a row by height and ask for the height of the one in the middle. Then put the
tallest on a chair and ask again. That is `outvoted`, which the Lean file proves for any window. Then let
four of the seven climb on chairs.

## Accessibility

The IDE shows the trace as a table, one row per sample with what left the window, what came, its lowest,
highest and median, so nothing depends on colour. `changed` and `moved` are single values a screen reader
announces. The Step slider moves through the samples with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"samples":[1,2,30,1,2,9,10,-20,9,10],"width":3}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.running-median-filter) · [its plate](https://korczis.github.io/algoglyph/#/p/running-median-filter) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/running-median-filter?file=algorithms%2Frunning-median-filter%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"samples":[1,2,30,1,2,9,10,-20,9,10],"width":3}' \| just capabilities invoke algoglyph.running-median-filter -` |
| HTTP | `POST /capabilities/algoglyph.running-median-filter/invoke` (`just capabilities http`) |
| MCP | `algoglyph_running-median-filter` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 2, `sha256:19655644519292391c5c2602a41032343b59cd726b2cdc06ea3bb3f98dcd8e08` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/running-median-filter/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:bc6b0fdcdf473651b232b71be3394033dfb49b2473bfd78a498582f2ee2fb939` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
