---
id: savitzky-golay
title: Savitzky-Golay filter
taxonomy: signals/filters
status: live
engine: signal
schema: algoglyph.entry/v2
sources:
  - id: savitzky-golay-1964
    ref: 'The convolution by least squares and its tables of whole-number weights'
    purpose: history
tags:
  - smoothing
  - least-squares
  - polynomial
complexity: O(n · w) for n samples and a window of w, after O(w² · degree) for the weights
interaction: Widen the window and the noise sinks, and with it the narrowest peak. Raise the degree and the peak stands up again, with more of the noise.
motivation: A chemist reads the height and the width of a peak off a noisy spectrum. A running mean takes the noise away, and flattens the peaks that were to be measured. This filter follows a peak's curve and takes only what does not fit it.
bounds:
  model: multiplications for n samples and a window of w, the weights at hand
  best: n · w
  worst: n · w
relations:
  - type: related_to
    target: window-method-fir
    reason: Inside the signal it is such a filter, with weights chosen by a fit and not by a cut-off.
  - type: related_to
    target: running-median-filter
    reason: The other smoother that keeps shapes; that one is for clicks, this one for hiss.
pedagogy:
  difficulty: intermediate
  objectives:
    - Explain why a least-squares fit in a moving window is one fixed weighted sum.
    - Choose a window and a degree for a peak of a known width.
    - Read off the weights how much noise they leave.
  misconceptions:
    - The polynomial is not laid through the whole signal; every sample has its own, and only one value of it is used.
    - A degree of three gives the same middle values as two; the odd powers add nothing at the middle.
    - The ends are not smoothed as well as the rest; there the window lies to one side.
  exercises:
  - id: forgotten-share
    prompt: Leave out the share of the polynomial before, run it with degree 2 and read which property the independent oracle names. The polynomials no longer stand at right angles, and the fit is none.
    input: { samples: [0, 1, 4, 9, 16, 35, 36, 49, 64], half: 2, degree: 2 }
    mutations:
    - { find: '- share * before[i]', replace: '' }
    violates: [values-of-the-best-fit, weights-of-one-click]
  - id: check-lies
    prompt: The ends served by the weights of the middle, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
    input: { samples: [0, 1, 4, 9, 16, 35, 36, 49, 64], half: 2, degree: 2 }
    mutations:
    - { find: 'let row = rows[n - start];', replace: 'let row = rows[half];' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [values-of-the-best-fit]
algorithm:
  properties:
    deterministic: true
  preconditions:
    - The window fits into the signal and holds more samples than the polynomial has powers.
  invariants:
    - Before each round the two polynomials kept are at right angles over the window.
  limitations:
    - A click is not noise to it; the fit bends towards one wild value.
    - Its response falls slowly beyond the band, with bumps, so it is a poor low-pass.
    - The samples must lie evenly.
experiments:
  - id: mean
    title: Degree zero
    params: { degree: 0 }
    observe: The running mean leaves the least noise, and of the narrowest peak a third.
  - id: wide-parabola
    title: A wide parabola
    params: { degree: 2, half: 20 }
    observe: As little noise as the mean of seventeen samples leaves, and the same third of the peak; dips appear on both sides of it.
  - id: through-every-sample
    title: Degree six over seven samples
    params: { degree: 6, half: 3 }
    observe: The polynomial goes through every sample, and nothing is smoothed at all.
claims:
  - id: noise-by-the-weights
    statement: The power left of 60000 samples of noise is the sum of the squared weights, within one point in a hundred.
    readout: Noise power left (measured)
    expect: { against: By the squared weights, tolerance: 1 }
  - id: narrow-peak-stands
    statement: With degree four over seventeen samples the narrowest peak keeps nine tenths of its height.
    readout: Narrowest peak, without noise
    expect: { value: 0.896, tolerance: 0.001 }
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: samples-that-fill-a-window, statement: 'samples holds 3 to 1024 numbers within ±1e6, half is from 1 to 25, and the window of 2 half + 1 fits the signal.' }
  - { id: degree-below-the-width, statement: 'degree is a whole number from 0 to 6 and below the width of the window.' }
  oracle: a-fit-for-every-window
  properties:
  - values-of-the-best-fit
  - weights-of-one-click
  trace:
    path: steps
    adapter: fitted-values
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: >-
      Lean proves, for its own model over fractions that makes the weights as the script does, for every window and every degree below its width: that the polynomials the loop makes are at right angles over the window, that what the values leave of a window is at right angles to every polynomial up to the degree, so that no such polynomial misses the window by less and only one with the same values misses it by as little, at every place of the window, those near an end included; that a window that is such a polynomial comes out as it went in; that in the middle the weights of degree 2 are the closed ones, which over whole numbers keep every polynomial up to the third degree and add over two signals; and that the run gives the values of every reference case. Nothing proves how much noise is taken away, anything about rounding, or that the Rhai script computes this model.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.SavitzkyGolay
      title: Savitzky-Golay filter, the reference cases stated to Lean
      statement: 'Answers {half} {degree} {den} {samples} {fits} {nums}'
      proof: 'by unfold Answers Fits; decide +kernel'
  cases: cases.json
  walk:
    edit: { find: '- share * before[i]', replace: '' }
    editViolates: values-of-the-best-fit
    editLabel: the polynomials
    stepWord: Sample
    lieViolates: [values-of-the-best-fit]
---

Abraham Savitzky and Marcel Golay had spectra on paper tape and a computer to read them. In 1964 they printed tables of whole numbers: multiply the points around each one by these, add up, divide, and the noise is less while the peaks stand. It became one of the most cited papers of its journal.

**A fit that is a sum.** Lay the best parabola through the samples of a window and take its value in the middle. The equations of the fit do not depend on what the samples are, only on where they lie, and they are linear. So the answer is a weighted sum with weights that are the same at every place. For five samples and a parabola they are -3, 12, 17, 12, -3, over 35.

**What stays.** A signal that is a polynomial of the degree fits itself, and comes out unchanged. In the middle of a window an even degree keeps the next odd one too, by symmetry; near the ends of the signal it does not. A smooth peak looks like a parabola near its top as long as the window is not much wider than the peak.

**What goes.** Noise fits no polynomial. Each output keeps the sum of the squared weights of its power: a ninth for a mean of nine, about a quarter for a parabola over nine. A higher degree keeps more of the peak and more of the noise.

**The ends.** The first samples have no neighbours before them. The first whole window serves them, and the polynomial is read off at their own places, with weights of their own.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `degree` | integer | 2 | 0 to 6 |
| `half` | integer | 2 | 1 to 25 |
| `samples` | json | [0.0, 1.0, 4.0, 9.0, … 9 items] | at most 1024 items |

## Result of the reference request

| Field | Value |
|---|---|
| `noise` | 0.4857142857142857 |
| `steps` | [{"moved":-2.220446049250313e-16,"n":0,"start":0,"value":-2.220446049250313e-16}, {"moved":0.0,"n":1,"start":0,"value":1.0}, {"moved":8.881784197001252e-16,"n":2,"start":0,"value":4.000000000000001}, {"moved":-0.8571428571428577,"n":3,"start":1,"value":8.142857142857142}, … 9 items] |
| `weights` | [-0.08571428571428569, 0.34285714285714286, 0.4857142857142857, 0.34285714285714286, -0.08571428571428569] |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `noise`
- a table of `steps` (["moved", "n", "start", "value"])
- a chart of `weights`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.savitzky-golay) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/savitzky-golay) |
| CLI | `echo '{"degree":2,"half":2,"samples":[0.0,1.0,4.0,9.0,16.0,35.0,36.0,49.0,64.0]}' \| just capabilities invoke algoglyph.savitzky-golay -` |
| Rhai | `savitzky_golay(#{ … })` or `invoke("algoglyph.savitzky-golay", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.savitzky-golay/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_savitzky-golay` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
