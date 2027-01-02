---
# Derived by `node scripts/i18n.mjs --write` from algorithms/halfband-decimation (i18n/*.md, algorithm.rhai, contract.json), algorithms/halfband-decimation/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: halfband-decimation
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Half-band decimation filter

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/halfband-decimation?file=algorithms%2Fhalfband-decimation%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

A sample rate halved by a filter of which every second coefficient is zero and the middle one a half.

## Motivation

Coming down from two million samples to fifty thousand in one step takes a filter of hundreds of
coefficients at the highest rate. In steps of two, each filter is short, each runs at half the rate of the
one before, and half of its coefficients are zero. That is why receivers, sound converters and
image pyramids go down by twos.

## How it works

`side` holds the coefficients on one side at the distances 1, 3, 5 and so on from the middle; those at even distances are zero, and the other side is the mirror image. So an output takes half of the middle sample and, for every coefficient, the two samples that lie its distance before and after it, added before they are multiplied. With K coefficients in `side` the filter is 4K − 1 long and costs K + 1 `multiplications` an output; `whole` is what all its coefficients would cost. An output is made after every second sample, and its middle lies 2K − 1 samples back. The gain at a frequency f of the old rate and the gain at 1/2 − f, which folds onto it, add up to one: `passes` is the gain of a constant, `stops` that of the fastest alternation, 1 − `passes`. `steps` holds, for every output, the middle sample, what the pairs add and the value.

### Step by step

1. Wait for two samples; the `centre` is the one 2K − 1 places before the newest.
2. Take half of it.
3. For every coefficient of `side`, add the two samples at its distance, then multiply once.
4. The half and the `pairs` make the value; the samples at even distances are never read.
5. Read `passes` and `stops`: a constant is to give one and the fastest alternation nothing.

```math
y = \frac{x_c}{2} + \sum_{k=0}^{K-1} h_k \bigl( x_{c-d_k} + x_{c+d_k} \bigr), \qquad d_k = 2k + 1
```

The value is half of the middle sample, plus each of the K coefficients in `side` times the two samples
at its odd distance d.

## Assumptions

- samples holds 1 to 1024 numbers within ±1e6.
- side holds 1 to 64 numbers within ±1e6.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `samples` | list of numbers | `[0, 1, 2, 3, … 12 items]` | at most 1024 items | the signal, 1 to 1024 values within ±1e6 |
| `side` | list of numbers | `[0.28125, -0.03125]` | at most 64 items | the coefficients at the distances 1, 3, 5 ... from the middle, 1 to 64 values; they add up to about a quarter |

## Output

| Field | Type |
|---|---|
| `multiplications` | integer |
| `passes` | number |
| `steps` | list of records (centre, m, pairs, value) |
| `stops` | number |
| `whole` | integer |

## Complexity

**K + 1 multiplications and 2K additions an output, for a filter of 4K − 1 coefficients**

A general filter of the same length would multiply almost four times as often. In a chain by twos the
first stage costs as much as all the later ones together, since each runs half as often as the one
before; so the first ones are made short, and only the last is steep.

## Learning objectives

- Explain why half of the coefficients are zero when the filter cuts at a quarter of the sample rate.
- Predict the gain of the tone that folds from the gain of the wanted one.
- Count the multiplications the zeros and the mirror image save.

## Common misconceptions

- The filter does not stop what lies just above the new half rate; there it still passes nearly a half.
- The ripple in the band cannot be chosen apart from that in the stopband; the one is the other's mirror image.
- The middle coefficient is a half exactly, not about a half, whatever the design.

## Exercises

- **distance-of-two** · Reach one place further out in every pair, as if the zeros were at the odd distances, then run it and read which property the independent oracle names. A constant hides the mistake.
- **check-lies** · The same mistake with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/halfband-decimation) and run the
request below: a constant of two with the fastest alternation of one laid over it. After the first outputs
every value is 2 and the alternation is gone. Then set `side` to one coefficient, 0.25: still 2. Change it
to 0.2 and read in `passes` and `stops` how much is lost and how much comes through.

```json input
{"samples":[3,1,3,1,3,1,3,1,3,1,3,1],"side":[0.28125,-0.03125]}
```

## What the independent oracle checks

- `one-output-a-pair`: there is one step for every two samples, in order, with the sample in the middle of the filter
- `values-are-the-whole-filter`: every value is that of the whole filter with its zeros, and is half of the middle sample and the pairs
- `gains-add-up-to-one`: passes is the sum of the whole filter, stops its alternating sum, and the two add up to one
- `half-the-products-and-half-again`: multiplications is one for every coefficient given and one for the middle, whole the length of the filter

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves, for its own model over any commutative ring, that the middle sample and the pairs give the whole convolution with all the coefficients, the zeros among them, that the outputs for a signal and for the same signal with every other sample turned round add up to twice the middle coefficient times the middle sample, that a constant comes out times the sum of the filter, and that each reference case has the values stated of the whole convolution. Nothing proves how well a filter stops, anything about rounding, or that the Rhai script computes this model.

## Teaching notes

Let learners turn every other sample round on paper and filter both rows; the outputs add up to the middle
sample, and then the side can be crossed out as it cancels. The rest is a consequence. The
broken exercise reaches to the even distances; ask which signal would not show it. Say aloud that the Lean
file proves the law of the two gains for every side, so no design can escape it.

## Accessibility

The IDE shows the trace as a table, one row per output with the middle sample, the sum from the pairs and
the value, so each output can be checked by one addition. `passes`, `stops` and `multiplications` are
single values a screen reader announces. The Step slider moves through the outputs with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"samples":[0,1,2,3,4,5,6,7,8,7,6,5],"side":[0.28125,-0.03125]}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.halfband-decimation) · [its plate](https://korczis.github.io/algoglyph/#/p/halfband-decimation) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/halfband-decimation?file=algorithms%2Fhalfband-decimation%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"samples":[0,1,2,3,4,5,6,7,8,7,6,5],"side":[0.28125,-0.03125]}' \| just capabilities invoke algoglyph.halfband-decimation -` |
| HTTP | `POST /capabilities/algoglyph.halfband-decimation/invoke` (`just capabilities http`) |
| MCP | `algoglyph_halfband-decimation` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:d541fc763a15ff92d6387eaa015ee32d87942278ef602b08a5a730246bb709fd` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/halfband-decimation/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:826dafed18e2b3ec3019ab034978a031e518e0b9987d9e77a03368ef49e5a47b` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
