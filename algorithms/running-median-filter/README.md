---
id: running-median-filter
title: Running median
taxonomy: signals/filters
status: live
engine: signal
schema: algoglyph.entry/v2
sources:
  - id: tukey-eda-1977
    ref: 'Chapter 7, Smoothing sequences: running medians and what they keep'
    purpose: algorithm-reference
tags:
  - median
  - nonlinear
  - spikes
complexity: O(n · w) for n samples and a window of w, of which the searches take only O(n log w)
interaction: Strike more of the samples, and watch where the median begins to lose while the mean has long been lost. Widen the window to win again, until it is wider than what should stay.
motivation: A scratch on a record, a spark in a radio or a sensor that reads nonsense once in a while spoils a few samples entirely and leaves the rest untouched. Averaging spreads the damage. The median throws it out.
bounds:
  model: values shifted in the sorted window, for n samples and a window of w
  best: '0'
  worst: 'n(w − 1)'
relations:
  - type: related_to
    target: window-method-fir
    reason: The linear way to smooth, which spreads a click where this one drops it.
pedagogy:
  difficulty: introductory
  objectives:
    - Explain why a value that is far off counts no more in a median than one that is slightly off.
    - Say how long a click a window of a given width removes.
    - Keep a window sorted while it slides, instead of sorting it anew.
  misconceptions:
    - The median does not smooth everything; a ramp and an edge pass it unchanged.
    - It is not a filter with a frequency response; two signals added do not give the sum of their medians.
    - A wider window is not always better; what is shorter than half of it disappears, wanted or not.
  exercises:
  - id: one-place-off
    prompt: Take the value just below the middle of the window, run it and read which property the independent oracle names.
    input: { samples: [1, 2, 30, 1, 2, 9, 10], width: 3 }
    mutations:
    - { find: 'let value = window[half];', replace: 'let value = window[half - 1];' }
    violates: [middle-of-the-sorted-window]
  - id: check-lies
    prompt: The sample that leaves taken one place too late, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
    input: { samples: [1, 2, 30, 1, 2, 9, 10], width: 3 }
    mutations:
    - { find: 'let left = samples[max(0, n - half - 1)];', replace: 'let left = samples[max(0, n - half)];' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [one-out-one-in]
algorithm:
  properties:
    deterministic: true
  preconditions:
    - The width is odd, so that the window has a middle.
  invariants:
    - The window is sorted before and after every step, and holds exactly the samples around the present one.
  limitations:
    - It cuts off peaks narrower than half the window, those of the signal too.
    - It looks half a window ahead, so its answer comes that much later in a live stream.
    - Hiss that touches every sample is lowered less than by a mean of the same width.
experiments:
  - id: no-window
    title: A window of one
    params: { half: 0 }
    observe: Every sample is its own median, and every click stays.
  - id: three
    title: A window of three
    params: { half: 1 }
    observe: Single clicks go. Where two of three neighbours are struck the click wins, which happens to about three samples in a hundred.
  - id: many-clicks
    title: Two samples in five struck
    params: { clicks: 40, half: 12 }
    observe: The widest window still drops most of the clicks, and the edges of the steps begin to wander.
  - id: nothing-wrong
    title: No clicks
    params: { clicks: 0 }
    observe: The steps come out as they went in, while the mean has rounded them all.
claims:
  - id: clicks-by-the-law
    statement: Of 120000 samples as many are clicks after the filter as the binomial law says, within a tenth of a point in a hundred.
    readout: Clicks left (measured)
    expect: { against: By the binomial law, tolerance: 0.1 }
  - id: nothing-to-remove
    statement: Without a filter a signal without clicks has no error at all.
    readout: Error without a filter
    expect: { value: 0, tolerance: 0 }
    setup:
      params: { clicks: 0 }
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: samples-to-smooth, statement: 'samples holds 1 to 1024 numbers within ±1e9.' }
  - { id: odd-width, statement: 'width is an odd number from 1 to 63.' }
  oracle: windows-sorted-afresh
  properties:
  - middle-of-the-sorted-window
  - one-out-one-in
  - changes-and-shifts-counted
  trace:
    path: steps
    adapter: median-windows
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: >-
      Lean proves, for its own model over whole numbers that keeps the sorted window as the script does, by halving, taking out and putting in, for every signal and every odd width: that the halving ends at the first place whose value is not below the one sought, that the window stays sorted and always holds exactly the samples around the current one, the first and the last repeated beyond the ends, and that every step names the value that left, the one that came, the lowest, the highest and the median of that window; that `changed` counts the samples that are not their median and `moved` is at most the width less one for each sample; that a window has one median only; that the output lies in any range that holds all but at most half of the places of the window, whatever the others hold, an end sample counting once for every place it fills; that the median goes along with any rising function, and is the middle value of a window that only rises; and that the run gives the values of every reference case. Nothing proves that a sample beside a click gets back the value it would have had without it, anything about the values as floats, or that the Rhai script computes this model.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.RunningMedianFilter
      title: Running median, the reference cases stated to Lean
      statement: 'Answers {half} {samples} {values}'
      proof: 'by unfold Answers; decide +kernel'
  cases: cases.json
  walk:
    edit: { find: 'let value = window[half];', replace: 'let value = window[half - 1];' }
    editViolates: middle-of-the-sorted-window
    editLabel: the middle
    stepWord: Sample
    lieViolates: [middle-of-the-sorted-window]
---

John Tukey smoothed series by hand, with a pencil, and wanted a way that one wrong number could not spoil. He looked at three neighbours and wrote down the middle one.

**A vote, not a sum.** In a mean every value pulls with its whole weight, so one reading of a million moves everything near it. In a median each value has one vote: above or below. As long as fewer than half of a window are wrong, the middle one lies among the right ones, however wrong the others are. Away from the ends a window of 2h + 1 samples removes every click up to h long; beyond an end the last sample is repeated, so a click there has more votes than one.

**Edges stay.** Where the signal only rises or only falls, the middle of the window in time is its middle in height, and the filter returns the sample itself. A step stays a step. A mean of the same width turns it into a ramp.

**The window kept sorted.** From one sample to the next only one value leaves the window and one comes. Both places are found by halving, and only the values between them move over by one. Sorting anew each time would give the same and cost far more.

**Where it fails.** When clicks come so often that they hold more than half of some windows, they win there. The chance of that is a binomial sum, and the plate counts it. Hiss in every sample has no wrong minority to be outvoted.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `samples` | json | [1.0, 2.0, 30.0, 1.0, … 10 items] | at most 1024 items |
| `width` | integer | 3 | 1 to 63 |

## Result of the reference request

| Field | Value |
|---|---|
| `changed` | 4 |
| `moved` | 7 |
| `steps` | [{ 6 fields }, { 6 fields }, { 6 fields }, { 6 fields }, … 10 items] |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `changed`, `moved`
- a table of `steps` (["came", "high", "left", "low", "n", "value"])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.running-median-filter) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/running-median-filter) |
| CLI | `echo '{"samples":[1.0,2.0,30.0,1.0,2.0,9.0,10.0,-20.0,9.0,10.0],"width":3}' \| just capabilities invoke algoglyph.running-median-filter -` |
| Rhai | `running_median_filter(#{ … })` or `invoke("algoglyph.running-median-filter", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.running-median-filter/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_running-median-filter` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
