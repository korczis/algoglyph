---
id: cic-decimator
title: CIC decimation filter
taxonomy: signals/sampling
status: live
engine: signal
schema: algoglyph.entry/v2
sources:
  - id: hogenauer-1981
    ref: 'The cascade of integrators and combs, its response and the growth of its registers'
    purpose: algorithm-reference
tags:
  - cic
  - decimation
  - multiplier-free
complexity: N additions a sample coming in and N more an output, no multiplication, and N(1 + M) registers whatever the decimation
interaction: Take bits off the register and watch the output break, though the running sums overflowed long before. Add stages and the folding tone sinks, and the wanted one with it.
motivation: A radio's converter gives millions of samples a second and nothing at that rate may cost much; a filter of additions alone takes most of them away before the first multiplication.
bounds:
  model: additions for one sample coming in, for N stages and a rate going down by R
  best: 'N'
  worst: '2·N'
  average: 'N·(1 + 1/R)'
relations:
  - type: related_to
    target: polyphase-resampler
    reason: It brings the rate down the last step, by any fraction, once the sums have made that cheap.
  - type: related_to
    target: window-method-fir
    reason: Such a filter follows to level the droop that the moving sums leave in the band.
pedagogy:
  difficulty: intermediate
  objectives:
    - Explain why a running sum less its own past is a moving sum, and why the difference may be taken after decimation.
    - Work out the register's width from the decimation, the stages and the samples.
    - Find the frequencies the filter removes completely, and say why they are the right ones.
  misconceptions:
    - The running sums overflow all the time, and this is not a fault; only an answer too large for the register is.
    - The filter is not flat in its band; it droops, more with every stage.
    - A wider register in the differences does not help where the running sums were narrower.
  exercises:
  - id: difference-too-short
    prompt: Take each difference from the value itself, not from the one kept before, by reading the line after the value went in. With a delay of one the output is nothing at all; run it and read which property the independent oracle names.
    input: { samples: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1], down: 4, stages: 2, delay: 1, bits: 6 }
    mutations:
    - { find: "let before = kept[s].remove(0);\n            kept[s].push(value);", replace: "kept[s].push(value);\n            kept[s].remove(0);\n            let before = kept[s][0];" }
    violates: [values-are-the-weighted-sums]
  - id: check-lies
    prompt: The same mistake with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
    input: { samples: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1], down: 4, stages: 2, delay: 1, bits: 6 }
    mutations:
    - { find: "let before = kept[s].remove(0);\n            kept[s].push(value);", replace: "kept[s].push(value);\n            kept[s].remove(0);\n            let before = kept[s][0];" }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [values-are-the-weighted-sums]
algorithm:
  properties:
    deterministic: true
  preconditions:
    - The samples are whole numbers and the registers wrap round; in floating point the running sums lose their last digits and the filter drifts.
  invariants:
    - Every register differs from the number of any size it stands for by a multiple of 2^bits.
  limitations:
    - The band droops, by more the wider it is against the new rate.
    - Only frequencies close to multiples of the new rate are stopped well; the filter suits a narrow band.
    - One change of a register by a fault never leaves the running sums.
experiments:
  - id: one-bit-short
    title: One bit too few
    params: { spare: -1 }
    observe: Hardly more additions overflow than before, but now the answer itself does, at every crest.
  - id: one-stage
    title: One stage
    params: { stages: 1 }
    observe: A plain moving sum; the folding tone comes through a ninth as strong as it went in.
  - id: far-down
    title: Far down in six stages
    params: { down: 32, stages: 6, delay: 2 }
    observe: The gain is above ten thousand million and the register needs 52 bits for samples of 16.
  - id: edge-of-the-band
    title: At the edge of the band
    params: { tone: 0.45 }
    observe: So far out the wanted tone has drooped and the folding one is hardly weaker; there the filter is of no use.
claims:
  - id: droop-as-computed
    statement: The tone in the output is as weak as the response of four moving sums says, within 0.01 dB, though thousands of additions overflowed.
    readout: Tone in the output (measured)
    expect: { against: Tone by the response, tolerance: 0.01 }
  - id: folding-tone-as-computed
    statement: A tone as strong that folds onto the same line is weakened by 76 dB, as the response says, within 0.1 dB.
    readout: Folding tone (measured)
    expect: { against: Folding tone by the response, tolerance: 0.1 }
  - id: one-bit-decides
    statement: With one bit less than needed the tone comes out 10 dB weaker than the response says.
    readout: Tone in the output (measured)
    expect: { value: -10.94, tolerance: 0.01 }
    setup:
      params: { spare: -1 }
contract:
  version: 2
  runtime:
    mode: live
  preconditions:
  - { id: whole-samples-that-fit, statement: 'bits is a whole number from 2 to 48, and samples holds 1 to 1024 whole numbers that fit a register of so many bits.' }
  - { id: sizes-and-gain, statement: 'down is 1 to 64, stages 1 to 6 and delay 1 or 2, all whole, and (down·delay)^stages is at most 2^40 and, times the largest sample, below 2^62.' }
  oracle: weights-of-the-moving-sums
  properties:
  - one-output-a-block
  - values-are-the-weighted-sums
  - sums-are-the-samples-added-up
  - gain-and-width
  - wraps-of-the-running-sums
  trace:
    path: steps
    adapter: kept-values
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: >-
      Lean proves, for its own model in whole numbers, that the running sums, the decimation and the differences give the same outputs as that many moving sums kept once in down, that registers which wrap at every addition differ from that answer by a multiple of their size, that the answer is exact where the gain times the largest sample fits a register, that a constant comes out gain times as large once the filter has filled, and that each reference case has the values stated of the moving sums. Nothing proves what the filter passes or stops, or that the Rhai script computes this model.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.CicDecimator
      title: The CIC decimation filter, the reference cases stated to Lean
      statement: 'Answers {down} {delay} {stages} {samples} {values}'
      proof: 'by unfold Answers; decide +kernel'
  cases: cases.json
  walk:
    edit: { find: 'value -= before;', replace: 'value -= 0;' }
    editViolates: values-are-the-weighted-sums
    editLabel: the differences
    stepWord: Output
    lieViolates: [values-are-the-weighted-sums]
---

A filter that brings a sample rate far down with nothing but additions. It keeps running sums at the high rate, throws most values away, and takes differences of what is left. Hardware receivers put it first after the converter, where a multiplication would have to be done millions of times a second.

**A moving sum for two additions.** The sum of the last hundred samples is the running sum now less the running sum a hundred samples ago, one addition and one subtraction however long the sum. N such sums one after the other make the filter. Because the order of sums and differences does not matter, all the running sums go first and all the differences last.

**The differences after decimation.** A difference over R·M samples needs only every R-th value of the running sum if only every R-th output is wanted. So it is taken at the low rate, over M kept values, and needs M registers in place of R·M.

**The overflow.** A constant makes a running sum grow forever; the second panel shows the last of them running off one end of its register and back in at the other. In registers that wrap, every number is right but for a multiple of 2^B, additions and differences keep it so, and an answer that fits the register is therefore exact. It fits if B is at least N·log₂(R·M) plus the bits of a sample. One bit less, and the crests of the output wrap too.

**What it passes.** The response is (sin(π·f·R·M) / (R·M·sin(π·f)))^N. Its zeros lie at the multiples of the new rate, for M of 1, which are just the frequencies that would fold onto the middle of the band. Close to them it stops well, further off less, and within the band it droops. More stages improve the first and worsen the second.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `bits` | integer | 6 | 2 to 48 |
| `delay` | integer | 1 | 1 to 2 |
| `down` | integer | 4 | 1 to 64 |
| `samples` | json | [1, 1, 1, 1, … 16 items] | at most 1024 items |
| `stages` | integer | 2 | 1 to 6 |

## Result of the reference request

| Field | Value |
|---|---|
| `fits` | true |
| `gain` | 16 |
| `needed` | 6 |
| `steps` | [{"m":0,"sum":10,"value":10}, {"m":1,"sum":-28,"value":16}, {"m":2,"sum":14,"value":16}, {"m":3,"sum":8,"value":16}] |
| `wraps` | 5 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `fits`, `gain`, `needed`, `wraps`
- a table of `steps` (["m", "sum", "value"])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.cic-decimator) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/cic-decimator) |
| CLI | `echo '{"bits":6,"delay":1,"down":4,"samples":[1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],"stages":2}' \| just capabilities invoke algoglyph.cic-decimator -` |
| Rhai | `cic_decimator(#{ … })` or `invoke("algoglyph.cic-decimator", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.cic-decimator/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_cic-decimator` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
