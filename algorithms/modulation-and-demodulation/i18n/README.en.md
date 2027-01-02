---
# Derived by `node scripts/i18n.mjs --write` from algorithms/modulation-and-demodulation (i18n/*.md, algorithm.rhai, contract.json), algorithms/modulation-and-demodulation/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: modulation-and-demodulation
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Modulation and demodulation

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/modulation-and-demodulation?file=algorithms%2Fmodulation-and-demodulation%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

Bits become points of a square table, each point is pushed by the channel, and the receiver reads the nearest point back into bits: quadrature amplitude modulation in whole numbers.

## Motivation

A radio wave can carry a number only by being changed, and every change is seen through noise. Which
changes to use, and which bits each of them stands for, decides how much a channel carries and how
often it is misread. Television, mobile networks and wireless links all answer it with the same
square table: two axes, evenly spaced levels, and labels chosen so that the likeliest mistake costs
one bit.

## How it works

A symbol takes 2·`bits_per_axis` bits, the first half for the place across and the second for the height. Each half is a Gray label, so two neighbouring levels differ in one bit and the likeliest mistake costs one bit. The levels are the odd numbers from −(`levels` − 1) to `levels` − 1, which puts neighbours 2 apart and the mean energy at `mean_energy`. `push_i` and `push_q` are what the channel adds to every point, in hundredths of half that distance; below 100 either way every bit comes back. `steps` holds each point sent and the point it was read as, `received` the bits and `bit_errors` how many of them are wrong. Four points are QPSK, sixteen 16-QAM, 1024 points 1024-QAM.

### Step by step

1. Take `2 · bits_per_axis` bits for a symbol: the first half for the place across, the second for the height.
2. Read each half as a Gray label and undo it, which gives a level from 0 to `levels - 1`.
3. Send the point: each level has its place on the axis, and neighbours are 2 apart.
4. The channel adds `push_i` and `push_q`, in hundredths of half that distance.
5. Read the nearest level on each axis, a value past the edge as the edge, and write its Gray label out as bits.
6. Count the bits that differ from the message in `bit_errors`.

```math
c_l = 2l - (L - 1)
```

With L levels an axis, the level l stands at twice its number less L minus one, so the places are even
about zero and neighbours are 2 apart.

## Assumptions

- bits_per_axis is a whole number from 1 to 5, and bits a list of 1 to 640 zeros and ones whose length is a multiple of two times bits_per_axis.
- push_i and push_q are whole numbers from -6400 to 6400, hundredths of half the distance between two levels.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `bits` | list of integers | `[0, 0, 0, 0, … 16 items]` | at most 640 items | the message, zeros and ones, in whole symbols |
| `bits_per_axis` | integer | `2` | from 1, to 5 | bits in each half of a symbol: 1 is QPSK, 2 is 16-QAM, 5 is 1024-QAM |
| `push_i` | integer | `60` | from -6400, to 6400 | what the channel adds across, in hundredths of half the distance between two levels |
| `push_q` | integer | `-80` | from -6400, to 6400 | what the channel adds upwards, in the same hundredths |

## Output

| Field | Type |
|---|---|
| `bit_errors` | integer |
| `levels` | integer |
| `mean_energy` | integer |
| `received` | list of integers |
| `steps` | list of records (i, n, q, read_i, read_q) |

## Complexity

**O(N) samples each way; a symbol costs O(1) to decide on a square lattice, O(M) on any other table and O(states) for the likeliest sequence**

Because the table is square, the receiver judges each axis by one division, however many points there
are. A table without that shape, such as rings, needs a search over all its points. One more bit an
axis doubles the levels and makes the mean energy about four times as large at the same distance,
six decibels, which is the price of two more bits a symbol.

## Learning objectives

- Read a modulation as a table of points, a step of the phase, a tone, a pulse or a waveform made of these.
- Say what more points a symbol cost, by the noise at which each table reaches the same error rate.
- Tell a receiver that is given its carrier and clock from one that finds them, and a lost one from a poor one.

## Common misconceptions

- The number of points alone does not define a modulation; 16-QAM, 16-PSK and 16-APSK stand the noise differently.
- Spreading a signal does not make it stronger against white noise; DSSS at the same energy a symbol errs as BPSK does.

## Exercises

- **plain-labels** · Let the sender number the levels in plain binary while the receiver still reads Gray labels, then run it and read which property the independent oracle names. Every point is read right, yet four bits come back wrong; the two sides must agree on the names, not only on the points.
- **check-lies** · The same plain labels with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/modulation-and-demodulation) and run the
request below. Every symbol is pushed by 0.6 across and 0.8 down and still read right, because both
stay below 1, half the distance. Set `push_i` to 101: `bit_errors` rises, one bit for each symbol
that is not already at the right edge.

```json input
{"bits_per_axis":2,"bits":[0,0,0,0,0,1,1,1,1,0,0,1,1,1,1,0],"push_i":60,"push_q":-80}
```

## What the independent oracle checks

- `points-are-gray-labelled`: there is one step a symbol, in order, and its point stands at the levels its two halves name in the reflected Gray sequence
- `decisions-are-the-nearest-points`: no level of the table lies nearer to the pushed point than the one it was read as
- `received-bits-name-the-decisions`: the received bits are the Gray labels of the points decided on, and bit_errors counts those that differ from the message
- `table-energy-is-the-mean`: levels is two to the bits_per_axis, and mean_energy the mean of the squared distance of the table's points from the middle

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves, for its own model over whole numbers, that the folds undo every Gray label the tables use, that two neighbouring labels differ in one bit, that the level read is no farther than any other for every push, that a push below half the distance between two levels changes no decision, and that each reference case has the table, the energy, the number of wrong bits and the last point stated. Nothing proves anything about filters, clock or carrier recovery or error rates under noise, or that the Rhai script or the kernel computes this model.

## Teaching notes

Ask learners why the labels in the order of the levels are 00, 01, 11, 10 and not 00, 01, 10, 11.
The broken exercise gives the sender the second order and leaves the receiver the first. The picture
shows every point read right, and bits still come back wrong: the two sides must share the names. Say aloud that the push here is one steady shift, chosen by
hand. Real noise is random, and its error rates are measured on the plate, not proved in Lean.

## Accessibility

The IDE shows the trace as a table, one row per symbol with the point sent and the point read, so a
wrong decision reads as two numbers that differ. `bit_errors`, `levels` and `mean_energy` are single
values a screen reader announces. The Step slider moves through the symbols with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"bits":[0,0,0,0,0,1,1,1,1,0,0,1,1,1,1,0],"bits_per_axis":2,"push_i":60,"push_q":-80}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.modulation-and-demodulation) · [its plate](https://korczis.github.io/algoglyph/#/p/modulation-and-demodulation) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/modulation-and-demodulation?file=algorithms%2Fmodulation-and-demodulation%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"bits":[0,0,0,0,0,1,1,1,1,0,0,1,1,1,1,0],"bits_per_axis":2,"push_i":60,"push_q":-80}' \| just capabilities invoke algoglyph.modulation-and-demodulation -` |
| HTTP | `POST /capabilities/algoglyph.modulation-and-demodulation/invoke` (`just capabilities http`) |
| MCP | `algoglyph_modulation-and-demodulation` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:451fdce21d9fe0c85e6bffee9427e1df74faa1156f9a92e932ce12d954d8ed92` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/modulation-and-demodulation/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:4966e011c406f889f9b150f30c8e1e5ecd0a26359c42fcb5b625fd7a5cd444ac` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
