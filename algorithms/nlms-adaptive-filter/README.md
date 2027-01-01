---
id: nlms-adaptive-filter
title: Normalised LMS
taxonomy: signals/adaptive
status: live
engine: signal
schema: algoglyph.entry/v2
sources:
  - id: nagumo-noda-1967
    ref: 'The rule itself, called a learning method: the correction divided by the squared length of the input held'
    purpose: algorithm-reference
  - id: widrow-hoff-1960
    ref: 'The rule before it, with a fixed step'
    purpose: history
tags:
  - nlms
  - adaptive
  - normalised
complexity: O(n · t) for n samples and t weights
interaction: Turn the volume up or down and the strong line stays where it is, while the thin one of the plain rule crawls or runs away. Raise the rate and the normalised filter learns sooner and rests further from the path.
motivation: A caller whispers, then a door slams. A filter that was tuned for the whisper is thrown off by the slam, and one tuned for the slam learns nothing from the whisper. This one divides by the power it holds and treats both alike.
bounds:
  model: multiplications for n samples and t weights, the power summed anew each time
  best: 3 · n · t
  worst: 3 · n · t
relations:
  - type: related_to
    target: lms-adaptive-filter
    reason: The same filter with a fixed step, which has to be chosen anew for every loudness.
  - type: related_to
    target: wiener-filter
    reason: The best weights computed at once from the correlations, which this filter approaches sample by sample.
pedagogy:
  difficulty: intermediate
  objectives:
    - Show why dividing by the power held takes the loudness out of the rule.
    - Read the rate as the share of the error that one move takes away.
    - Say what the small number beside the power is for and what it costs.
  misconceptions:
    - Normalising does not change the volume of the signal; only the size of the step is divided.
    - A rate above 1 does not learn faster; it goes past the answer, and at 2 it ends as far on the other side.
    - Independence of the level is not independence of the signal; one that is strong at some frequencies only is still learnt slowly at the others.
  exercises:
  - id: forget-the-power
    prompt: Leave the division out, run it and read which property the independent oracle names. The signal is ten times too loud for the plain rule, and the error grows with every sample.
    input: { samples: [10, 10, 10, 10], wanted: [20, 20, 20, 20], taps: 1, rate: 0.5, small: 0 }
    mutations:
    - { find: 'let step = if power > silence() { input.rate / (input.small + power) }', replace: 'let step = if power > silence() { input.rate }' }
    violates: [one-equation-a-sample, a-share-of-the-error-gone, weights-of-all-moves]
  - id: check-lies
    prompt: Divide by the newest sample alone, not by all that are held, and rewrite check() to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
    input: { samples: [10, 5, -10, 20, 10, -10], wanted: [20, 10, -20, 30, 40, -10], taps: 2, rate: 0.5, small: 0 }
    mutations:
    - { find: 'let step = if power > silence() { input.rate / (input.small + power) }', replace: 'let step = if power > silence() { input.rate / (input.small + held[0] * held[0]) }' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [one-equation-a-sample]
algorithm:
  properties:
    deterministic: true
    online: true
  preconditions:
    - There is a wanted value for every sample.
  invariants:
    - After its move a sample keeps one less the share of its error, and the share is never above the rate.
  limitations:
    - An input that is strong at some frequencies and weak at others is learnt fast at the first and slowly at the second.
    - In a pause only noise is held, and dividing by its little power makes large moves out of it unless the small number is chosen for it.
    - Voice in the wanted signal is an error like any other and shakes the weights.
experiments:
  - id: whisper
    title: A whisper
    params: { volume: -20 }
    observe: The strong line is where it was, there after a few dozen samples. The plain rule needs thousands.
  - id: too-loud
    title: Turned up
    params: { volume: 8 }
    observe: The plain rule runs away. The normalised filter does not notice.
  - id: whole-error
    title: The whole error at once
    params: { rate: 1 }
    observe: It learns in half the time and rests almost 5 dB further from the path.
claims:
  - id: rests-by-the-law
    statement: The squared distance to the path over the second half of the recording is the rate over two less the rate, times the noise for each unit of input power, within a third of a decibel.
    readout: Rests at a distance of (measured)
    expect: { against: Rests at a distance of (expected), tolerance: 0.34 }
  - id: learnt-soon
    statement: 'At a rate of a half the normalised filter is within a tenth of the first distance after some 40 samples; over 2,000 seeds half the runs need no more than 34, and nine in ten between 24 and 56.'
    readout: Normalised, within a tenth after
    expect: { value: 40, tolerance: 16 }
  - id: plain-crawls
    statement: On the same recording at -10 dB the plain rule needs 397 samples.
    readout: Plain rule, within a tenth after
    expect: { value: 397, tolerance: 2 }
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: as-many-wanted, statement: 'samples and wanted hold equally many numbers within ±1000, 1 to 2048.' }
  - { id: taps-rate-and-small, statement: 'taps is a whole number from 1 to 32, rate from 0 to 2, small from 0 to 1000.' }
  oracle: moves-explain-every-error
  properties:
  - one-equation-a-sample
  - a-share-of-the-error-gone
  - weights-of-all-moves
  trace:
    path: steps
    adapter: moved-samples
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: >-
      Lean proves, for its own model over fractions, that a recording made louder by any factor but nothing, with the small number made larger by its square, ends at the same weights with every error larger by that factor, that asked again at once the filter is wrong by the old error times one less the share, that the share is the rate when no small number is added and never lies outside nothing to the rate, that when the wanted signal is itself such a weighted sum no sample takes the weights further from its weights for any rate up to two, however loud the sample is, and that every reference case has the errors and the last weights stated. Nothing proves how fast the weights arrive, what noise does to them, anything about rounding or about the power below which the script does not move, or that the Rhai script computes this model.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.NlmsAdaptiveFilter
      title: Normalised LMS, the reference cases stated to Lean
      statement: 'Answers {taps} {rate_of} {small_of} {samples} {wanted} {errNums} {errDens} {wNums} {wDens}'
      proof: 'by unfold Answers; decide +kernel'
  cases: cases.json
  walk:
    edit: { find: 'weights[i] += step', replace: 'weights[i] -= step' }
    editViolates: a-share-of-the-error-gone
    editLabel: the direction of the move
    stepWord: Sample
    lieViolates: [one-equation-a-sample]
---

A telephone cancels its own echo, and it cannot know in advance whether its owner whispers or shouts. In 1967 Jin-ichi Nagumo and Atsuhiko Noda published a rule for learning an unknown system that does not care. It is the old LMS rule with one division in it.

**What the loudness does.** The plain rule moves each weight by a fixed step times the error times the sample. Twice the volume makes both the error and the sample twice as large, so the move is four times as large. The weights to be found have not changed at all. A step that is right at one volume is slow at a tenth of it and runs away at three times.

**One division.** The move is divided by the sum of the squared samples held, which is four times as large too. Both cancel. Lean proves it for the whole run: with nothing added to the power, a recording ends at the same weights at any volume. The script makes one exception, for a power so small that it counts as silence.

**What the rate means now.** Asked about the same sample again, the filter is wrong by one less `rate` of what it was. At 1 it is right. It then has made the shortest move that makes it right, straight along the samples held. Past 1 it overshoots, and at 2 the error is as large as before with the other sign. Noise is learnt too, so a rate of a half or less rests closer to the path.

**The small number.** In a pause the power is close to nothing, and dividing by it turns hiss into large moves. `small` keeps the division tame. It has a level of its own, however: a signal whose power lies near it is learnt more slowly again.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `rate` | number | 0.5 | 0.0 to 2.0 |
| `samples` | json | [10.0, 0.0, -10.0, 20.0, 10.0, -10.0] | at most 2048 items |
| `small` | number | 0.0 | 0.0 to 1000.0 |
| `taps` | integer | 2 | 1 to 32 |
| `wanted` | json | [20.0, 10.0, -20.0, 30.0, 40.0, -10.0] | at most 2048 items |

## Result of the reference request

| Field | Value |
|---|---|
| `steps` | [{ 5 fields }, { 5 fields }, { 5 fields }, { 5 fields }, { 5 fields }, { 5 fields }] |
| `weights` | [1.75, 0.75] |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- a table of `steps` (["after", "error", "guess", "n", "power"])
- a chart of `weights`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.nlms-adaptive-filter) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/nlms-adaptive-filter) |
| CLI | `echo '{"rate":0.5,"samples":[10.0,0.0,-10.0,20.0,10.0,-10.0],"small":0.0,"taps":2,"wanted":[20.0,10.0,-20.0,30.0,40.0,-10.0]}' \| just capabilities invoke algoglyph.nlms-adaptive-filter -` |
| Rhai | `nlms_adaptive_filter(#{ … })` or `invoke("algoglyph.nlms-adaptive-filter", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.nlms-adaptive-filter/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_nlms-adaptive-filter` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
