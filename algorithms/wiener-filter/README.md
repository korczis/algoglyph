---
id: wiener-filter
title: Wiener filter
taxonomy: signals/adaptive
status: live
engine: signal
schema: algoglyph.entry/v2
sources:
  - id: levinson-wiener-1946
    ref: 'The filter for sampled signals with a finite number of weights, and the recursion that computes them one by one'
    purpose: algorithm-reference
  - id: wiener-time-series-1949
    ref: 'The chapter on the linear filter for a single time series: the best filter from the correlations, for signals that never stop'
    purpose: history
tags:
  - wiener
  - mmse
  - optimal
complexity: O(n · t + t²) for n samples and t weights
interaction: Let the answer wait a few samples and the error falls, because the filter then sees both sides of the moment it is asked about. Add weights and the response closes in on the best one. More noise makes the peak lower, not only narrower.
motivation: An engine hums under the noise of the road, and somebody wants to hear the engine. Where in the spectrum to listen, and how much to trust each part, need not be guessed. It follows from how alike the signals are to themselves and to each other.
bounds:
  model: multiplications for n samples and t weights, the lower terms aside
  best: 2 · n · t + 2 · t²
  worst: 2 · n · t + 2 · t²
relations:
  - type: related_to
    target: lms-adaptive-filter
    reason: It comes near the same weights sample by sample, without the correlations and without solving anything.
pedagogy:
  difficulty: intermediate
  objectives:
    - Explain why the error of the best weights has nothing in common with any sample the filter holds.
    - Write down the equations for two weights from the correlations of two short signals.
    - Say what waiting for a few more samples buys, and why more weights alone cannot replace it.
  misconceptions:
    - The best filter is not the one that lets the wanted signal through whole; where noise is as strong as the signal, half is best.
    - An error with nothing in common with the samples is not a small error; it is one that no weights can make smaller.
    - The weights are best for signals like the one they were computed from; when the signal changes they are not.
  exercises:
  - id: no-look-at-the-neighbours
    prompt: Compute each new weight as if the samples had nothing in common with each other, run it and read which property the independent oracle names. The first weight is right, the second is not.
    input: { samples: [1, 2, -1, 0, 1, 1], wanted: [2, 5, 0, -1, 2, 3], taps: 2 }
    mutations:
    - { find: 'gap -= weights[j] * own[m - j];', replace: 'gap -= 0.0;' }
    violates: [error-has-nothing-in-common, left-is-the-squared-error]
  - id: check-lies
    prompt: Add the new weight and leave the older ones as they were, and rewrite check() to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
    input: { samples: [1, 2, 1, 0, 1, 1], wanted: [2, 5, 4, 1, 2, 3], taps: 2 }
    mutations:
    - { find: 'weights[j] += gain * foretold[m - j];', replace: 'weights[j] += if j == m { gain } else { 0.0 };' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [error-has-nothing-in-common]
algorithm:
  properties:
    deterministic: true
    online: false
  preconditions:
    - The wanted signal is known for a recording that is like those the filter will meet.
    - The samples are not silent.
  invariants:
    - After every step the weights are the best there are with so many taps.
    - The squared error never grows from one step to the next.
  limitations:
    - A signal whose nature changes needs new weights; an adaptive filter follows it by itself.
    - Only weighted sums are considered; a rule that bends, such as a median, may do better on clicks.
    - From a short recording the weights learn its chance likenesses too, and do worse on the next one.
experiments:
  - id: no-waiting
    title: An answer at once
    params: { wait: 0 }
    observe: The error rises by 2 dB, however many weights there are; the future of the hum was worth that much.
  - id: too-few
    title: Two weights for a wait of eight
    params: { taps: 2 }
    observe: Both weights stand far from the moment asked about, and hardly anything is gained over silence.
  - id: loud-noise
    title: Noise twice as high
    params: { noise: 2 }
    observe: The best response passes less even at the pitch of the hum, since what comes through there is in part noise.
claims:
  - id: near-the-least
    statement: With 24 weights and a wait of eight samples the error on the new recording shown first is within a quarter of a decibel of the least for any linear filter; other recordings stray a little further.
    readout: Error on a new recording
    expect: { against: Least for any linear filter, tolerance: 0.25 }
  - id: holds-on-a-new-one
    statement: On the recordings shown first, the error on the one it has not seen is that of the one it was computed from, within a quarter of a decibel; others stray a little further.
    readout: Error on a new recording
    expect: { against: Error where it was computed, tolerance: 0.25 }
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: signal-and-wanted, statement: 'samples and wanted hold equally many numbers within ±1000, 1 to 2048, and the samples are not silent.' }
  - { id: taps-to-weigh, statement: 'taps is a whole number from 1 to 32.' }
  oracle: judged-by-the-error
  properties:
  - measured-in-common
  - error-has-nothing-in-common
  - left-is-the-squared-error
  trace:
    path: steps
    adapter: growing-filter
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: >-
      Lean proves, for its own model of the whole computation over fractions, Levinson's recursion included, that as long as no power is 0 the weights after every turn satisfy all equations so far; that weights which satisfy them leave errors that have nothing in common with any sample held; that no other weights then have a smaller squared error, and none as small a one; that the squared error returned is exactly theirs; and that the weights stated by a reference case are therefore those of the model. Nothing proves when a power comes near 0, how the filter does on a signal it was not computed from, anything about rounding, or that the Rhai script computes this model.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.WienerFilter
      title: Wiener filter, the reference cases stated to Lean
      statement: 'Answers {taps} {samples} {wanted} {wNums} {wDens} {left_of}'
      proof: 'by unfold Answers; decide +kernel'
  cases: cases.json
  walk:
    edit: { find: 'let turn = miss / power;', replace: 'let turn = -miss / power;' }
    editViolates: error-has-nothing-in-common
    editLabel: the sign of what one sample foretells of the next
    stepWord: Weight
    lieViolates: [left-is-the-squared-error]
---

During the Second World War Norbert Wiener was asked where an aeroplane will be when the shell arrives. Its track was known only through noise. His answer, printed in 1942 in a yellow cover and full of hard mathematics, treated the wanted signal and the noise alike, as things known by their correlations. In 1946 Norman Levinson showed how to do it with a finite list of weights and simple arithmetic.

**The one idea.** Take the best weights, and look at what they leave. If that error still rose and fell with one of the samples the filter holds, a bit more or less of this sample would make it smaller, and the weights would not have been the best. So at the best weights the error has nothing in common with any of them. Lean proves the other direction: when it has nothing in common, no other weights do better.

**The equations.** That sentence, once for every weight, is a set of linear equations. They need only two lists: how alike the samples are to themselves some places earlier, and how alike the wanted signal is to them. The signals themselves can be thrown away.

**One weight at a time.** The table of the equations has the same number along every diagonal. Levinson used it: the best filter with one more weight is the old one, corrected by the best way to foretell the oldest sample from the others. For `taps` weights this costs their square, where plain elimination takes their cube.

**What it does to a spectrum.** With enough weights, and time to wait for the answer, each frequency passes by its share of signal in what is heard. Where the hum is nine times as strong as the noise, nine tenths pass. Where there is only noise, nothing does.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `samples` | json | [1.0, 2.0, -1.0, 0.0, 1.0, 1.0] | at most 2048 items |
| `taps` | integer | 2 | 1 to 32 |
| `wanted` | json | [2.0, 5.0, 0.0, -1.0, 2.0, 3.0] | at most 2048 items |

## Result of the reference request

| Field | Value |
|---|---|
| `steps` | [{ 5 fields }, { 5 fields }] |
| `weights` | [2.015873015873016, 0.873015873015873] |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- a table of `steps` (["cross", "left", "n", "own"])
- a chart of `weights`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.wiener-filter) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/wiener-filter) |
| CLI | `echo '{"samples":[1.0,2.0,-1.0,0.0,1.0,1.0],"taps":2,"wanted":[2.0,5.0,0.0,-1.0,2.0,3.0]}' \| just capabilities invoke algoglyph.wiener-filter -` |
| Rhai | `wiener_filter(#{ … })` or `invoke("algoglyph.wiener-filter", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.wiener-filter/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_wiener-filter` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
