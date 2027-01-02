---
id: evenly-spaced-lines
title: Evenly spaced lines
taxonomy: signals/measurement
status: live
engine: signal
schema: algoglyph.entry/v2
sources:
  - id: casey-sadler-1996
    ref: 'The problem: the period of events of which some are missing, some are strange and all are a little off'
    purpose: further-reading
  - id: fischler-bolles-1981
    ref: 'The way of searching: the fewest points that suggest a model, those near it, and the model again from all of them'
    purpose: algorithm-reference
  - id: harris-1978-windows
    ref: 'How wide a bare line stands in a spectrum after a window, which tells it from a modulated signal'
    purpose: further-reading
tags:
  - spectrum
  - interference
  - least-squares
complexity: O(n⁴) lines compared with a place at most, for n lines; 42 random lines need about 2 million steps of the script
interaction: Add other steady lines and see the row still found among twelve and mostly given up among twenty-four. Move the lines off their places and watch the row lose them.
motivation: A cheap charger fills a radio band with false carriers; they give themselves away, because all stand the same distance apart.
bounds:
  model: lines compared with a place, for n lines
  best: none for fewer than five lines
  worst: 'n⁴: n²/2 pairs of lines, up to 5n/4 steps between two, n lines each'
relations:
  - type: requires
    target: least-squares
    reason: The start and the spacing of the places come from the straight line through the lines of the row.
  - type: related_to
    target: ransac
    reason: It too lets the fewest points suggest a model and keeps the model most points agree with, but draws them at random.
pedagogy:
  difficulty: intermediate
  objectives:
    - Explain why two lines and a number of steps between them are enough to suggest a whole row.
    - Judge how many places a row must take when more lines are in view, and why chance sets that number.
    - Name what even spacing alone cannot tell, such as channels from interference.
  misconceptions:
    - An even row is not proof of a power supply; stations on a channel raster stand as evenly.
    - The smallest gap between two lines is not the spacing; a strange line between two places makes a smaller one.
    - The fullest row the search meets need not be the fullest there is; the search takes only what two lines suggest.
  exercises:
  - id: five-are-always-enough
    prompt: Let five lines be enough however many are in view, then run it and read which property the independent oracle names. Six of these fifteen lines stand 100 kHz apart, give or take a little; among so many, that happens by chance.
    input: { lines: [0, 40000, 100000, 161000, 200000, 233000, 300000, 338000, 361000, 400000, 500000, 554000, 671000, 777000, 838000], tolerance: 3000, rasters: [] }
    mutations:
    - { find: 'max(5, 4 + (n + 5) / 6)', replace: '5' }
    violates: [enough-lines-few-gaps-no-channels]
  - id: check-lies
    prompt: The answer broken so that the spacing is one hertz too wide, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
    input: { lines: [0, 96000, 192000, 288000, 480000], tolerance: 3000, rasters: [] }
    mutations:
    - { find: '        spacing: spacing,', replace: '        spacing: spacing + 1,' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [best-row-of-the-search]
algorithm:
  properties:
    deterministic: true
  preconditions:
    - The lines are already found, steady and narrow; the script does not read a spectrum.
  invariants:
    - Each row in the steps has more lines than the one before, or as many and a wider spacing.
  limitations:
    - Stations on a channel raster that is not named are a row like any other, and a real row whose lines all fall on a named raster is not marked. Spacing alone cannot tell the two apart.
    - Lines at random form a row now and then. In 400 simulated bands of 2 MHz with 12 random lines each, none had one, and in 40,000 there were 9; without the rule that more lines in view ask for a longer row, 2 of the 400 had one.
    - The row found is the fullest the search meets, not always the fullest there is.
    - A row whose lines all stand within the tolerance of some places can be missed, when the straight line, rounded to whole hertz, puts one at the edge of the tolerance outside it.
    - A raster is measured from the first line of the row. Channels that are off by more than half the tolerance can be marked as a row, as -1, 31, 60, 90 and 120 Hz are on a raster of 30 Hz with a tolerance of 1 Hz.
    - Of several lines on one place only the nearest is marked; the others are left out, though they may belong to the row.
    - The script's own check refuses a row with a nearer line left out, and an empty answer where as many lines in a row as are needed at least show one. Any other wrong empty answer passes it; the oracle of the page and of the certificate repeats the whole search.
    - Strange lines can pull the answer to another spacing that fits them as well, half the true one for instance.
    - At most 42 lines, so that one request stays within what the browser allows; the kernel in Rust has no such limit.
experiments:
  - id: crowded
    title: Three strangers to every line
    params: { strangers: 24 }
    observe: Among so many lines a row needs more of its own than these eight, so most seeds end without one. That is the price of few false rows.
  - id: channels
    title: A row on a channel raster
    params: { spacing: 100, raster: 100, off: 0 }
    observe: Lines on the channels of the raster are not marked, whatever sent them.
  - id: loose
    title: A supply that wanders
    params: { off: 6 }
    observe: Lines farther from their places than the tolerance drop out, and with a few of them gone the row is given up.
  - id: too-few
    title: Four lines
    params: { row: 4, strangers: 0 }
    observe: They stand as evenly as any, and nothing is marked.
claims:
  - id: spacing-within-a-bin
    statement: With the seed 4242 the spacing found is within half a kilohertz of the one sent, though the display shows each line only to within a bin of 2.34 kHz; of the seeds 1 to 400 it is so for 397.
    readout: Spacing found
    expect: { against: Spacing sent, tolerance: 0.5 }
  - id: seldom-by-chance
    statement: With the seed 4242, of 400 bands with twelve random lines each no more than one has a row.
    readout: Random bands with a row
    expect: { value: 0.125, tolerance: 0.125 }
    setup:
      params: { strangers: 12 }
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: lines-in-order, statement: 'lines holds at most 42 whole numbers from -1e10 to 1e10, none of them -0, each above the one before.' }
  - { id: tolerance-in-hertz, statement: 'tolerance is a whole number from 1 to 1000000.' }
  - { id: rasters-four-tolerances-wide, statement: 'rasters holds at most 8 whole numbers, each at least four tolerances and at most 1e10.' }
  oracle: every-pair-and-every-count
  properties:
  - given-lines-near-even-places
  - enough-lines-few-gaps-no-channels
  - best-row-of-the-search
  - each-step-a-better-row
  trace:
    path: steps
    adapter: rows-so-far
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: >-
      Lean proves, for its own model of the search over whole numbers, that the lines of a row stand on places that are all different, each later than the one before, as many as a row of that spacing needs among so many lines and four of every five from the first to the last, that they are lines that were given, in their order, each within the tolerance of its own place, that the spacing is at least three tolerances and the row follows no raster, that of the given lines within the tolerance of a place of the row the one marked is the nearest, of two as near the lower, that fewer than five lines give none, whether in view or left after the second straight line, and more lines in view never ask for fewer, that lines on a named raster, each to within half the tolerance, are never marked, that passing over what was tried changes no answer and each step is better than the one before, that lines exactly on places nine tolerances apart or more, four of five taken, enough for a row and on no named raster, are all marked when nothing else is in view, with a line on every place at their own spacing or one that differs by no more than two tolerances over the whole row, that a receiver off by the same amount everywhere finds the same row, and that each reference case has the spacing, start, places and lines stated. Nothing proves that the row is the fullest there is, that the straight line has the least squares of all, that every row within the tolerance of some even places is found, that the steps hold every row that was the best so far, that a row among strangers or off its places is found beyond the cases, how seldom chance makes a row, that the numbers fit the 64 bits of the script or a double of the plate, or that the Rhai script, the Rust kernel or the plate computes this model.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.EvenlySpacedLines
      title: Evenly spaced lines, the reference cases stated to Lean
      statement: 'Answers {tolerance} {rasters} {lines} {spacing} ({start}) {places} {at}'
      proof: 'by unfold Answers; decide +kernel'
  cases: cases.json
  walk:
    edit: { find: 'count < best || count == best && d <= spacing', replace: 'best > 0' }
    editViolates: best-row-of-the-search
    editLabel: the fullest row
    stepWord: Row
    lieViolates: [best-row-of-the-search]
---

A switched power supply, the kind in every charger, puts a comb of false carriers into a radio band. Each looks like a station that says nothing. What gives them away is that all stand the same distance apart. This takes the places of the narrow, steady lines of a spectrum and finds the fullest evenly spaced row among them, or says that there is none.

**What the data look like.** Of the row some lines are missing, others stand between them that belong to something else, and each is known only to within a bin of the display. The smallest gap is therefore no guide: a strange line makes a smaller one. Nor is the average. Casey and Sadler (1996) treat the same problem in time, as the period of pulses of which many are lost.

**Two lines suggest a row.** Take two lines and say how many steps lie between them, and the whole row follows: where its places are and how far apart. The search does this for every two lines and every number of steps, as in the random sample consensus of Fischler and Bolles (1981), but tries all of them instead of a random few. Where the lines from the one to the other take enough of the places, a straight line through all lines on places gives a new start and spacing, and a second one leaves out the strangers that the rough first guess let in. The line makes the sum of the squared distances least and is then rounded to whole hertz. Mostly that brings the places closer to the lines; it is no promise that each line stays within the tolerance.

**When it is a row.** A place is taken when a line stands within the tolerance of it. If several do, it is still taken once: the nearest line counts, of two as near the lower, and the others stay unmarked. Of the places from the first to the last four in five must be taken. There must be five, and more when more lines are in view, a sixth of them and four, since among many lines some stand evenly by chance. Places closer than twenty tolerances are so easily hit that they ask for one more and for seven at least. And lines that all follow a raster of channels are channels: the caller says which rasters the band has. Only how far apart the channels are is given, not where they begin, so the raster is laid through the first line of the row and every other line must stand within the tolerance of it. Lines within half the tolerance of their channels always pass for channels; beyond that, the error of the first line adds to that of another, and a row of channels can be marked.

**How often chance makes one.** The tests throw 400 bands of 2 MHz with twelve random lines each, a tolerance of 2441 Hz and the rasters of 10, 12.5, 25 and 100 kHz, and count the bands in which a row is marked. There is none. With five places enough, however many lines are in view, there are 2. To see how rare the false rows are, the plate's own search goes through 40,000 such bands and finds 9. The seeds are fixed, so the counts are the same on every run. It matters here that a place counts once: five lines crowded on three places are no row, though there are five of them.

**What it does not know.** Even spacing says nothing about the cause. Stations on a raster nobody named are marked, and a supply that happens to run at 100 kHz in a band with channels of 25 kHz is not. The search can also miss a longer row: it passes over two lines with fewer between them than the best row has so far, though a row may reach beyond both. Nor does it find every row whose lines stand within the tolerance of some places. Five lines at 0, 31, 61, 89 and 120 Hz are each within 1 Hz of places 30 Hz apart, yet with a tolerance of 1 Hz none is marked: the first straight line starts at 1 instead of 0, and the line at 89 falls out. The tests hold one case of a longer row missed, seventeen lines of which it marks nine where ten would do. A search for such cases found one in 56,000 random bands. Strangers can also bend the spacing: with the picture's own settings it is within half a kilohertz of the one sent for 397 of the seeds 1 to 400, and for the other three up to 0.7 kHz off.

**How large the numbers get.** Lines may stand anywhere within 10 GHz of zero and off their places by up to a megahertz. The script's whole numbers have 64 bits and hold every product at those ends. The plate has only the 53 bits of a double; it fits how far each line is from where the first guess puts it, not where it stands, and so stays below 4·10¹⁵ and loses no hertz. The tests compare the two at the far ends.

**Which lines are steady.** That is decided before this search. The kernel `crates/algoglyph-kernels/src/dsp/even_row.rs` follows each line from look to look and keeps those that are there in 95 looks of 100, stand still, and are no wider than a bare line is after the window of the transform (Harris 1978). The plate shows that step too; the script here starts from the finished list. The method and its first cases come from [waveglass](https://github.com/korczis/waveglass), a radio receiver in the browser, whose file of cases the kernel and the plate must both answer.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `lines` | json | [149995300, 150002700, 150098800, 150190200, … 12 items] | at most 42 items |
| `rasters` | json | [12500, 25000, 100000] | at most 8 items |
| `tolerance` | integer | 2930 | 1 to 1000000 |

## Result of the reference request

| Field | Value |
|---|---|
| `at` | [150002700, 150098800, 150190200, 150286300, … 8 items] |
| `places` | 8 |
| `spacing` | 95877 |
| `start` | 150001142 |
| `steps` | [{ 5 fields }, { 5 fields }, { 5 fields }] |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `places`, `spacing`, `start`
- a chart of `at`
- a table of `steps` (["from", "spacing", "start", "to"])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.evenly-spaced-lines) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/evenly-spaced-lines) |
| CLI | `echo '{"lines":[149995300,150002700,150098800,150190200,150286300,150384800,150440800,150480900,150565400,150577000,150673000,150681000],"rasters":[12500,25000,100000],"tolerance":2930}' \| just capabilities invoke algoglyph.evenly-spaced-lines -` |
| Rhai | `evenly_spaced_lines(#{ … })` or `invoke("algoglyph.evenly-spaced-lines", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.evenly-spaced-lines/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_evenly-spaced-lines` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
