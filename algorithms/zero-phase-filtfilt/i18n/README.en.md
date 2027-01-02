---
# Derived by `node scripts/i18n.mjs --write` from algorithms/zero-phase-filtfilt (i18n/*.md, algorithm.rhai, contract.json), algorithms/zero-phase-filtfilt/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: zero-phase-filtfilt
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Forward-backward zero-phase filtering

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/zero-phase-filtfilt?file=algorithms%2Fzero-phase-filtfilt%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

A recording filtered once from its start and once from its end, so that nothing in it comes late.

## Motivation

When did the heart beat, when did the ground begin to shake? A filter cleans the curve and shifts it. Run it
back over the recording and the shift is gone.

## How it works

Every filter that runs in time delays what it lets through, some pitches more than others. A recording can be filtered twice: the second pass takes the result of the first from its last sample to its first, and delays it the other way by as much. What is left is the strength alone, squared. The filter is a row of `sections` of five numbers, b0, b1, b2, a1 and a2: y = b0 x + b1 x' + b2 x'' - a1 y' - a2 y''. The way back goes through each section turned over: what was summed is spread, what was spread is summed. A recording does not start from silence. With `settled` the first value is taken off, and what the filter makes of a constant of that size is given back: as if the first value had been there for ever. The same is done with the last value before the way back. `steps` holds both passes; `energy` is that of the first.

### Step by step

1. Take the first value off every sample.
2. Send the samples through all sections, from the first to the last.
3. Give back the first value times the gain of the whole row.
4. Do the same from the last sample to the first, with the last value of the result and each section turned over.

```math
y_n = b_0 x_n + b_1 x_{n-1} + b_2 x_{n-2} - a_1 y_{n-1} - a_2 y_{n-2}
```

One section gives the last three inputs and the last two outputs, each times one of its five numbers.

## Assumptions

- samples holds 1 to 4096 numbers within ±1e6, and settled is true or false.
- sections holds 1 to 8 rows of five numbers within ±1000, with a2 within ±0.99999 and a1 below 1 + a2 in size by 0.00001 at least.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `samples` | list of numbers | `[0, 0, 0, 8, … 7 items]` | at most 4096 items | the recording, 1 to 4096 values within ±1e6 |
| `sections` | [array] | `[[0.5, 0, 0, -0.5, 0]]` | at most 8 items | 1 to 8 sections of five numbers, b0, b1, b2, a1, a2; each must settle |
| `settled` | yes or no | `true` |  | whether the first and the last value count as having been there for ever |

## Output

| Field | Type |
|---|---|
| `energy` | number |
| `steps` | list of records (forward, n, value) |

## Complexity

**O(n · s) for n samples and s sections**

Twice the work of filtering once, and room for the whole recording. The length of the delay that is taken back
does not matter.

## Learning objectives

- Explain how a second pass from the end takes back the delay of the first.
- Say what two passes do to the strength of a tone at the edge.
- Say why the ends of a recording need a start of their own.

## Common misconceptions

- The two passes do not leave the strength as one pass has it; it is squared, so the edge lies lower.
- It cannot be done live, because the second pass starts at the last sample.
- No delay does not mean no trace of an event before it; an edge is blurred to both sides.

## Exercises

- **both-from-the-start** · Let the second pass run from the start too, run it and read which property the independent oracle names. The delay is now doubled, not undone.
- **check-lies** · Say that the first pass had no energy, and rewrite check() to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/zero-phase-filtfilt) and run the request
below, one click of 8 in the middle. The first pass leaves 4, 2, 1 and a half behind the click and nothing before
it. After both there is something on both sides. Set `settled` to false and compare the last samples.

```json input
{"samples":[0,0,0,8,0,0,0],"sections":[[0.5,0,0,-0.5,0]],"settled":true}
```

## What the independent oracle checks

- `same-pass-from-both-ends`: forward is the plain filter over the samples, and value the same filter over forward from its end
- `first-pass-energy`: energy is that of the forward pass, and from silence it is what the samples have in common with the values

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves, for its own model over fractions, every signal and every row of sections, that from silence each section gives the recursion it is known by, that from silence the way back of the whole row is the way there of the signal read from its end, that one signal has as much in common with another filtered there and back as the other with the one, that a signal has in common with its filtered self what the first pass has of energy, never below zero, that taking a value off and giving back its share by the gain is the same as sections that have each held their first value for ever, that with this start a constant comes out at every sample as itself times the squared gain, and that every reference case has the values stated. Nothing proves that an event keeps its place or its sign, which frequencies pass and how strongly, that a section settles, that the ends of a recording that is not constant are right, anything about rounding, or that the Rhai script computes this model.

## Teaching notes

Draw a click on a strip of paper and smear it to the right with a finger. Turn the strip round and smear it to
the right again. The blot is wider now, and its middle is where the click was.

## Accessibility

The IDE shows the trace as a table, one row per sample with the value after one pass and after both, so nothing
depends on colour. The Step slider moves through the samples with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"samples":[0,0,0,8,0,0,0],"sections":[[0.5,0,0,-0.5,0]],"settled":true}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.zero-phase-filtfilt) · [its plate](https://korczis.github.io/algoglyph/#/p/zero-phase-filtfilt) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/zero-phase-filtfilt?file=algorithms%2Fzero-phase-filtfilt%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"samples":[0,0,0,8,0,0,0],"sections":[[0.5,0,0,-0.5,0]],"settled":true}' \| just capabilities invoke algoglyph.zero-phase-filtfilt -` |
| HTTP | `POST /capabilities/algoglyph.zero-phase-filtfilt/invoke` (`just capabilities http`) |
| MCP | `algoglyph_zero-phase-filtfilt` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 2, `sha256:74386471b1fee1c5745438ddc74ec0e183ae0fec6efb8dfebc97d0c708bd32f4` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/zero-phase-filtfilt/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:4f3ffc7da410f66e30b6e61e51cdd3b43dbe506eb5237a51bb5cdca7bfdb1ec4` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
