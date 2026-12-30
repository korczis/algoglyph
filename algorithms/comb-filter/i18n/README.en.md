---
# Derived by `node scripts/i18n.mjs --write` from algorithms/comb-filter (i18n/*.md, algorithm.rhai, contract.json), algorithms/comb-filter/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: comb-filter
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Comb filter

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/comb-filter?file=algorithms%2Fcomb-filter%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

A sound and its own echo: evenly spaced pitches grow and the ones between them vanish.

## Motivation

Wherever a sound or a radio wave takes two ways, it meets itself. The comb is what that does to it. Whoever
knows the delay can use it: to take out a hum with all its overtones, to make a string sing, or to remove the
echo again.

## How it works

A line of `delay` samples holds what was fed in. For every sample its end is taken. `back` of that end is added to the sample and fed in at the front; `forward` of it is added to what goes out. With `forward` alone there is one echo, and the pitches that fit half a turn too many into the line are cancelled. With `back` alone the echo echoes, and the pitches that make whole turns ring. With `forward` the opposite of `back` the two undo each other and the signal passes as it came. `steps` holds, for every sample, the end of the line, what is fed in and the value that goes out; `peak` is the largest value in size.

### Step by step

1. Take what stands at the end of the line.
2. Feed in the sample and the back gain times that end.
3. Give out what was fed in and the forward gain times the same end.

```math
u_n = x_n + b\,u_{n-D}, \qquad y_n = u_n + f\,u_{n-D}
```

What is fed in, u, is the sample plus the back gain b times the end of the line, which was fed in D
samples ago. What goes out, y, is u plus the forward gain f times the same end.

## Assumptions

- samples holds 1 to 4096 numbers within ±1e6.
- forward is from -1 to 1, back from -0.999 to 0.999 and delay a whole number from 1 to 1024.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `back` | number | `0.5` | from -0.999, to 0.999 | how much of the line's end is fed in again, -0.999 to 0.999 |
| `delay` | integer | `2` | from 1, to 1024 | the length of the line in samples, 1 to 1024 |
| `forward` | number | `0` | from -1, to 1 | how much of the line's end is added to what goes out, -1 to 1 |
| `samples` | list of numbers | `[16, 0, 0, 0, … 8 items]` | at most 4096 items | the signal, 1 to 4096 values within ±1e6 |

## Output

| Field | Type |
|---|---|
| `peak` | number |
| `steps` | list of records (end, fed, n, value) |

## Complexity

**O(n) for n samples, in memory for one line of delay**

Two products and two sums for each sample, whatever the length of the line. Only the memory grows with the
delay.

## Learning objectives

- Say from the length of the line where the teeth stand.
- Tell one echo from an echo that echoes, by the shape of the teeth.
- Undo a comb with another comb.

## Common misconceptions

- A longer line does not make the teeth higher; it only puts them closer together.
- A single echo of full strength does not double every pitch; it removes some completely.
- The echo fed back must be weaker than the sound; at full strength it never ends.

## Exercises

- **feed-the-sample** · Feed the bare sample into the line, run it and read which property the independent oracle names. The echo comes once and no more.
- **check-lies** · Say that the peak is nothing, and rewrite check() to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/comb-filter) and run the request below,
one click of 16 through a line of two samples that feeds half of its end back. The values are 16, 0, 8, 0, 4,
0, 2, 0. Set `forward` to -0.5 and the click comes out alone.

```json input
{"samples":[16,0,0,0,0,0,0,0],"forward":0,"back":0.5,"delay":2}
```

## What the independent oracle checks

- `sum-of-the-echoes`: every value is the sum of the known answers to the samples before it
- `peak-is-the-loudest`: peak is the size of the largest value

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves, for its own model over fractions, that for every signal, both gains and every line a second comb with the gains exchanged and turned round gives the signal back exactly when both start with the same line, that one value goes out for each that comes in, that the loop itself, from an empty line, obeys the recursion between input and output at every sample, that the output is therefore the input and its echoes with the weights stated, and that every reference case has the values stated. Nothing proves where the teeth lie or how high they are, that the output stays bounded, anything about rounding, or that the Rhai script computes this model.

## Teaching notes

Clap in front of a long wall and count the delay of the echo. Let the class work out which pitches that wall
makes stronger, then set the same delay in the plate and compare.

## Accessibility

The IDE shows the trace as a table, one row per sample with what leaves the line, what is fed in and what goes
out, so nothing depends on colour. The Step slider moves through the samples with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"back":0.5,"delay":2,"forward":0,"samples":[16,0,0,0,0,0,0,0]}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.comb-filter) · [its plate](https://korczis.github.io/algoglyph/#/p/comb-filter) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/comb-filter?file=algorithms%2Fcomb-filter%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"back":0.5,"delay":2,"forward":0,"samples":[16,0,0,0,0,0,0,0]}' \| just capabilities invoke algoglyph.comb-filter -` |
| HTTP | `POST /capabilities/algoglyph.comb-filter/invoke` (`just capabilities http`) |
| MCP | `algoglyph_comb-filter` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 2, `sha256:f794c16c4b16df126179ff9b0d98fe362ed6fc7556930bda599c20b6e73e9e92` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/comb-filter/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:cba1b616e0f9c71293ad185e3b33fee07720093db8d7608d8a5a9d4f3bb13d6a` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
