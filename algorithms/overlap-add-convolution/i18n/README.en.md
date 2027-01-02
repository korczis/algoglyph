---
# Derived by `node scripts/i18n.mjs --write` from algorithms/overlap-add-convolution (i18n/*.md, algorithm.rhai, contract.json), algorithms/overlap-add-convolution/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: overlap-add-convolution
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Overlap-add convolution

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/overlap-add-convolution?file=algorithms%2Foverlap-add-convolution%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

A long sound through a long filter, block by block, with a fraction of the products.

## Motivation

Everything that echoes, blurs or filters is a convolution: a hall, a lens, an equaliser. The long ones are out
of reach by the definition. Cut into blocks and sent through the frequencies they run while one listens.

## How it works

To convolve is to start the filter anew at every sample and add up: with `t` taps that is `t` products a sample. In the frequencies it is one product for each frequency. So the signal is cut into blocks of `size - taps + 1` samples. Each is filled up with zeros to `size`, transformed by an FFT, multiplied by the transform of the filter and transformed back. The result is longer than the block by one less than the taps, and this tail lies over the start of the next one: there the two are added. `values` is the whole convolution, one less than the taps longer than the signal. `steps` holds for every block where it starts, how many samples it takes, what the tail had left at its first place and what the block adds there.

### Step by step

1. Fill the filter up with zeros to the length of the transform, and transform it once.
2. Take the next block of samples, as many as leave room for the tail, and transform it too.
3. Multiply the two frequency by frequency and transform back.
4. Add the result to what is there already: the block's start falls on the tail of the one before.

```math
Y_k = X_k H_k
```

At every frequency k the transform of the block's result is the transform of the block times that of the
filter.

## Assumptions

- samples holds 1 to 2048 numbers within ±1e6.
- taps holds 1 to 512 numbers within ±1e6 and size is a power of two from 2 to 1024, at least twice as many.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `samples` | list of numbers | `[1, 2, 3, 4, … 7 items]` | at most 2048 items | the signal, 1 to 2048 values within ±1e6 |
| `size` | integer | `8` | from 2, to 1024 | the length of the transform, a power of two from 2 to 1024, at least twice the taps |
| `taps` | list of numbers | `[1, 0, 2]` | at most 512 items | the filter, 1 to 512 values within ±1e6, at most half of `size` |

## Output

| Field | Type |
|---|---|
| `steps` | list of records (added, block, from, tail, taken) |
| `values` | list of numbers |

## Complexity

**O(n log t) for n samples and t taps**

A transform of N costs about N times its logarithm, and a block of N less the taps shares that price. With N a
few times the taps a sample pays for the logarithm of the taps, and no longer for the taps themselves.

## Learning objectives

- Explain why a convolution may be cut into blocks at any place.
- Say how long a transform must be for a block and its tail.
- Tell when the way over the frequencies is cheaper than the definition.

## Common misconceptions

- The blocks leave no seam; the added tails give the same values as the whole, but for rounding.
- A longer transform is not always cheaper; past a few times the taps the price rises again.
- A transform as long as the block is too short; the tail would come round and fall on the block's own start.

## Exercises

- **tail-thrown-away** · Let every block write over what the one before left, run it and read which property the independent oracle names. That is the click heard at every seam.
- **check-lies** · Say of every block that it found no tail, and rewrite check() to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/overlap-add-convolution) and run the
request below. The transform of 8 takes blocks of 6. The seventh sample starts the second block, at place 6. The
first block left 10 there, twice the fifth sample; the second adds 7, and the value is 17.

```json input
{"samples":[1,2,3,4,5,6,7],"taps":[1,0,2],"size":8}
```

## What the independent oracle checks

- `values-of-the-whole-convolution`: every value is the sum of the taps times the samples before it, and none is missing at the end
- `blocks-with-their-tails`: the blocks follow each other as long as the transform has room for, and each finds the tail of the one before

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves, for its own model over whole numbers, that every value of the convolution is the sum of the samples times the filter at the distance between the places, that the convolution of pieces put together is the sum of their convolutions, each moved to its place, so that for every filter and every way to cut a signal the added blocks are the convolution of the whole, that the cutting leaves nothing out and no block is longer than the transform has room for, and that every reference case has the values stated. Nothing proves that the FFT convolves a block, how many products are saved, anything about rounding, or that the Rhai script computes this model.

## Teaching notes

Give each group of the class one block to convolve on paper. Then let the groups lay their strips under each
other, moved to their places, and add the columns. A class that did the whole in one piece compares.

## Accessibility

The IDE shows the trace as a table, one row per block with its start, its length, the tail it finds and what it
adds, so nothing depends on colour. The Step slider moves through the blocks with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"samples":[1,2,3,4,5,6,7],"size":8,"taps":[1,0,2]}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.overlap-add-convolution) · [its plate](https://korczis.github.io/algoglyph/#/p/overlap-add-convolution) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/overlap-add-convolution?file=algorithms%2Foverlap-add-convolution%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"samples":[1,2,3,4,5,6,7],"size":8,"taps":[1,0,2]}' \| just capabilities invoke algoglyph.overlap-add-convolution -` |
| HTTP | `POST /capabilities/algoglyph.overlap-add-convolution/invoke` (`just capabilities http`) |
| MCP | `algoglyph_overlap-add-convolution` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 2, `sha256:ed574a24100fe50502c71fff51031514f3f448d2986ba0e5678e25cf710a97f4` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/overlap-add-convolution/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:68e060525daf8a56c27a6972ad4558ec49c2c572455667a86f5ef52c29484ad3` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
