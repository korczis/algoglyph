---
# Derived by `node scripts/i18n.mjs --write` from algorithms/evenly-spaced-lines (i18n/*.md, algorithm.rhai, contract.json), algorithms/evenly-spaced-lines/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: evenly-spaced-lines
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Evenly spaced lines

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/evenly-spaced-lines?file=algorithms%2Fevenly-spaced-lines%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

The fullest row of evenly spaced lines the search finds among the lines of a spectrum, or none.

## Motivation

Plug in a cheap charger and a quiet radio band fills with carriers that say nothing. Each of them alone could be a
station. Together they give themselves away: the supply switches on and off some hundred thousand times a second, and
every multiple of that rate lands in the spectrum, so the lines stand evenly. A receiver that sees the row can name
the trouble, and need not stop at each of its lines.

## How it works

`lines` are where narrow, steady lines stand in whole hertz, lowest first. Two of them and a number of steps between them suggest a spacing. Where the lines from the one to the other take enough of its places, a straight line through all lines on places gives a new start and spacing, by least squares and in whole hertz, and a second one, without the strangers of the first, the last. A place is taken when a line stands within `tolerance` of it, and of several lines there only the nearest counts, of two as near the lower. The lines on taken places are the row, without those far outside that leave too many places empty. A row takes four of every five places from its first to its last and at least five in all, and more the more lines there are in view: a sixth of them and four. Where its places stand closer than twenty tolerances it needs one more, and never fewer than seven. Lines that follow one of the `rasters` from the row's first line on are channels and no row. Of the rows met the one with the most lines is kept, and of two as full the wider; two lines with fewer between them than the best row has are passed over. `spacing` is the step of the row, or 0; `start` its first place; `at` its lines, one to a place; `places` how many places lie from the first taken one to the last. `steps` holds every row that was the best so far, with the two lines that suggested it.

### Step by step

1. Take two of the `lines` and a number of steps between them; that gives a guess of where all places are.
2. Count the places that the lines from the one to the other take; with too few taken drop the guess.
3. Put a straight line through all lines on places, which gives a new start and spacing, and do so once more.
4. Of the lines within `tolerance` of a place keep the nearest, one to a place, without those far outside, and ask
   whether they are a row: enough places taken, four of five from the first to the last, and no raster of channels.
5. Of two rows keep the one with more lines, and of two as full the wider: `spacing`, `start`, `at`, `places`.

## Assumptions

- lines holds at most 42 whole numbers from -1e10 to 1e10, none of them -0, each above the one before.
- tolerance is a whole number from 1 to 1000000.
- rasters holds at most 8 whole numbers, each at least four tolerances and at most 1e10.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `lines` | list of integers | `[149995300, 150002700, 150098800, 150190200, … 12 items]` | at most 42 items | where the lines stand, whole hertz within ±1e10, lowest first, at most 42 |
| `rasters` | list of integers | `[12500, 25000, 100000]` | at most 8 items | spacings of channels, which make no row, whole hertz, each at least four tolerances |
| `tolerance` | integer | `2930` | from 1, to 1000000 | how far a line may stand from its place, whole hertz, 1 to 1e6 |

## Output

| Field | Type |
|---|---|
| `at` | list of integers |
| `places` | integer |
| `spacing` | integer |
| `start` | integer |
| `steps` | list of records (at, from, spacing, start, to) |

## Complexity

**O(n⁴) lines compared with a place at most, for n lines; 42 random lines need about 2 million steps of the script**

Every two lines are tried with every number of steps that leaves enough places taken, and each guess looks at the
lines between the two. That is the fourth power of the number of lines at worst. Most guesses end after a few lines,
so 42 random lines take about two million steps of the script. The worst request a search for costly
ones found takes about 3.5 million, and the page allows five.

## Learning objectives

- Explain why two lines and a number of steps between them are enough to suggest a whole row.
- Judge how many places a row must take when more lines are in view, and why chance sets that number.
- Name what even spacing alone cannot tell, such as channels from interference.

## Common misconceptions

- An even row is not proof of a power supply; stations on a channel raster stand as evenly.
- The smallest gap between two lines is not the spacing; a strange line between two places makes a smaller one.
- The fullest row the search meets need not be the fullest there is; the search takes only what two lines suggest.

## Exercises

- **five-are-always-enough** · Let five lines be enough however many are in view, then run it and read which property the independent oracle names. Six of these fifteen lines stand 100 kHz apart, give or take a little; among so many, that happens by chance.
- **check-lies** · The answer broken so that the spacing is one hertz too wide, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/evenly-spaced-lines) and run the request below.
Five lines stand on six places 96 kHz apart; the fifth place is empty. Take 288000 out of the list and run again:
four lines are left, and nothing is marked. Put it back and add 12000 to `rasters`: every line is now a channel of
that raster, and again there is no row. Empty `rasters`, take 288000 out again and add 95000 instead: five lines
are there, two of them on one place, and that is still four places.

The picture of the plate is another test: its strangers can bend the answer. With its own settings the spacing found
is within half a kilohertz of the one sent for 397 of the seeds 1 to 400, and up to 0.7 kHz off for the other three.

```json input
{"lines":[0,96000,192000,288000,480000],"tolerance":3000,"rasters":[]}
```

## What the independent oracle checks

- `given-lines-near-even-places`: at holds lines that were given, in their order, each the nearest to a place of its own, the places one spacing apart from start on, and no farther from it than the tolerance
- `enough-lines-few-gaps-no-channels`: a row takes the places it needs among so many lines, four of every five from its first to its last, and follows no raster
- `best-row-of-the-search`: spacing, start and at are those of the row with the most lines, and of two as full the wider, among all that two lines suggest
- `each-step-a-better-row`: steps holds every row that was the best so far, with the two lines that suggested it

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves, for its own model of the search over whole numbers, that the lines of a row stand on places that are all different, each later than the one before, as many as a row of that spacing needs among so many lines and four of every five from the first to the last, that they are lines that were given, in their order, each within the tolerance of its own place, that the spacing is at least three tolerances and the row follows no raster, that of the given lines within the tolerance of a place of the row the one marked is the nearest, of two as near the lower, that fewer than five lines give none, whether in view or left after the second straight line, and more lines in view never ask for fewer, that lines on a named raster, each to within half the tolerance, are never marked, that passing over what was tried changes no answer and each step is better than the one before, that lines exactly on places nine tolerances apart or more, four of five taken, enough for a row and on no named raster, are all marked when nothing else is in view, with a line on every place at their own spacing or one that differs by no more than two tolerances over the whole row, that a receiver off by the same amount everywhere finds the same row, and that each reference case has the spacing, start, places and lines stated. Nothing proves that the row is the fullest there is, that the straight line has the least squares of all, that every row within the tolerance of some even places is found, that the steps hold every row that was the best so far, that a row among strangers or off its places is found beyond the cases, how seldom chance makes a row, that the numbers fit the 64 bits of the script or a double of the plate, or that the Rhai script, the Rust kernel or the plate computes this model.

## Teaching notes

Write the eight lines of a supply on the board with four strangers between them and ask for the spacing. Most people
try the smallest gap first, and it is wrong. Then ask how many lines would convince them, and let them find evenly
spaced ones among twelve random numbers. The first broken exercise does just that. Say aloud that the proof is about
what is marked, and that how seldom chance does it was counted, not proved.

## Accessibility

The IDE shows the trace as a table, one line per row found, with the two lines that suggested it, its spacing, its
first place and its lines. In the drawing the lines of the row are longer than the others, so nothing depends on colour alone. The Step
slider moves through the rows with the arrow keys, and each has a sentence a screen reader announces.

## Run it

The reference request, as the package runs it:

```json input
{"lines":[149995300,150002700,150098800,150190200,150286300,150384800,150440800,150480900,150565400,150577000,150673000,150681000],"rasters":[12500,25000,100000],"tolerance":2930}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.evenly-spaced-lines) · [its plate](https://korczis.github.io/algoglyph/#/p/evenly-spaced-lines) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/evenly-spaced-lines?file=algorithms%2Fevenly-spaced-lines%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"lines":[149995300,150002700,150098800,150190200,150286300,150384800,150440800,150480900,150565400,150577000,150673000,150681000],"rasters":[12500,25000,100000],"tolerance":2930}' \| just capabilities invoke algoglyph.evenly-spaced-lines -` |
| HTTP | `POST /capabilities/algoglyph.evenly-spaced-lines/invoke` (`just capabilities http`) |
| MCP | `algoglyph_evenly-spaced-lines` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:87b10eacf1fcbccc60f557bb485a61f5d1a9269294bb28bd5085ce50683ec7ed` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/evenly-spaced-lines/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:589fdf59e6f533a546bcfbea38158b4c73b66f4f2a3db30a4d2e2951f8b605d6` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
