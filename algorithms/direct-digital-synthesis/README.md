---
id: direct-digital-synthesis
title: Direct digital synthesis
taxonomy: signals/radio
status: live
engine: signal
schema: algoglyph.entry/v2
sources:
  - id: tierney-rader-gold-1971
    ref: 'A sine from an indexing register and a stored table, and finer frequency steps from a longer register'
    purpose: algorithm-reference
tags:
  - dds
  - nco
  - oscillator
complexity: O(1) a sample, one addition and one table look-up, and a table of 2^P entries for P address bits
interaction: Move the tuning word and watch the register climb faster. Take address bits away and false tones rise beside the wave; take output bits away and the whole floor rises.
motivation: Every software receiver and signal generator tunes this way, because the frequency is a whole number in a register and changing it is free, exact and leaves no jump in the wave.
bounds:
  model: additions and table look-ups for one sample
  best: 'one addition and one look-up'
  worst: 'one addition and one look-up'
relations:
  - type: related_to
    target: fm-synthesis
    reason: Changing the tuning word from sample to sample is frequency modulation, with no jump in the phase.
  - type: related_to
    target: fft-butterfly
    reason: Over a whole period every line of the output falls on a bin, so the transform measures the false tones exactly.
pedagogy:
  difficulty: intermediate
  objectives:
    - Read a frequency off a tuning word, and the finest step off the register's width.
    - Explain why the wave never drifts, though its frequency is a fraction of the sample rate.
    - Relate the table's address bits to the strongest false tone, six decibels a bit.
  misconceptions:
    - A larger table does not tune finer; the register's width sets the step, and the table only the purity.
    - Cutting phase bits off does not add noise evenly; the error repeats, so it gathers into a few false tones.
    - The period of the register is not the period of the wave; the wave may cross zero anywhere between two samples and still repeat exactly only much later.
  exercises:
  - id: rounded-phase
    prompt: Let the register keep only what the table can address, as if the low bits were not worth storing, then run it and read which property the independent oracle names. The wave still looks like a sine; its frequency is wrong.
    input: { accumulator_bits: 16, table_bits: 6, output_bits: 8, tuning_word: 3000, sample_rate: 48000, samples: 32 }
    mutations:
    - { find: 'phase = (phase + input.tuning_word) % range;', replace: 'phase = (phase + input.tuning_word) % range / cut * cut;' }
    violates: [phases-are-multiples-of-the-word]
  - id: check-lies
    prompt: The same shortened register with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
    input: { accumulator_bits: 16, table_bits: 6, output_bits: 8, tuning_word: 3000, sample_rate: 48000, samples: 32 }
    mutations:
    - { find: 'phase = (phase + input.tuning_word) % range;', replace: 'phase = (phase + input.tuning_word) % range / cut * cut;' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [phases-are-multiples-of-the-word]
algorithm:
  properties:
    deterministic: true
  preconditions:
    - The tuning word lies below half of the register's range, so the wave lies below half the sample rate.
  invariants:
    - After n samples the register holds n times the tuning word, modulo its range, exactly.
  limitations:
    - The whole sine is stored; a real synthesiser stores a quarter of it and mirrors the rest.
    - The phase is cut off, not dithered, so its error stays in lines.
    - The converter that would turn the numbers into a voltage is not modelled.
experiments:
  - id: worst-word
    title: The worst word
    params: { word: 320, p: 5 }
    observe: The cut bits flip between two values, and all of the error gathers in one false tone.
  - id: nothing-cut
    title: Nothing cut off
    params: { word: 384, p: 5 }
    observe: Every phase this word reaches is a table entry, so the false tones are gone although the table is just as small.
  - id: slowest-wave
    title: The smallest word
    params: { word: 1, p: 5 }
    observe: The register climbs one step a sample; the output holds each table entry for many samples.
  - id: coarse-output
    title: Few output bits
    params: { word: 331, p: 12, out: 4 }
    observe: No phase is cut off, yet the output's own rounding fills the spectrum with weak lines.
claims:
  - id: worst-false-tone
    statement: >-
      When the cut bits alternate between two values, a table addressed by five bits puts one false tone
      20·log₁₀ tan(π/64) = −26.17 dB beside the wave; the measured line agrees within 0.02 dB.
    readout: Strongest false tone (measured)
    expect: { against: Strongest any word can make, tolerance: 0.02 }
  - id: a-bit-is-six-decibels
    statement: One address bit more lowers that tone to −32.19 dB, six decibels, within 0.02 dB.
    readout: Strongest false tone (measured)
    expect: { value: -32.19, tolerance: 0.02 }
    setup:
      params: { word: 352, p: 6 }
  - id: no-bits-cut-no-false-tone
    statement: >-
      A word whose cut bits are all zero makes no false tone of its own; what is left, the rounding of the
      table to 16 bits, lies below −90 dB.
    readout: Strongest false tone (measured)
    expect: { below: -90 }
    setup:
      params: { word: 384, p: 5 }
  - id: odd-word-visits-everything
    statement: An odd tuning word shares no factor with the range, so the register of 12 bits repeats only after 4096 samples.
    readout: Period of the register
    expect: { value: 4096, tolerance: 0 }
    setup:
      params: { word: 331 }
contract:
  version: 3
  runtime:
    mode: live
  preconditions:
  - { id: register-and-table-widths, statement: 'accumulator_bits is a whole number from 2 to 32, table_bits from 1 to 12 and at most accumulator_bits, and output_bits from 2 to 16.' }
  - { id: word-below-half-the-range, statement: 'tuning_word is a whole number from 1 to below half of the register''s range, samples from 1 to 512, and sample_rate a number from 1 to 1e9.' }
  oracle: phase-by-number
  properties:
  - phases-are-multiples-of-the-word
  - addresses-are-the-top-bits
  - values-are-the-rounded-sine
  - register-period-is-the-first-return
  - frequency-follows-from-the-word
  trace:
    path: steps
    adapter: accumulator-samples
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: >-
      Lean proves, for its own model over the natural numbers, that after any number of samples the register holds that number times the tuning word modulo its range, that it is back at its start after a number of samples exactly when the stated period divides it, that the phase a table address stands for is less than one table step behind the register's, and that each reference case has the period and the last phase stated. Nothing proves anything about the sine table, its rounding or the spectrum, or that the Rhai script computes this model.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.DirectDigitalSynthesis
      title: Direct digital synthesis, the reference cases stated to Lean
      statement: 'Answers {accumulator_bits} {tuning_word} {period} {samples} {last_phase}'
      proof: 'answers_of_eq (by decide +kernel)'
  cases: cases.json
  walk:
    edit: { find: 'phase = (phase + input.tuning_word) % range;', replace: 'phase = (phase + input.tuning_word) % range / cut * cut;' }
    editViolates: phases-are-multiples-of-the-word
    editLabel: the phases
    stepWord: Sample
    lieViolates: [phases-are-multiples-of-the-word]
---

A tunable sine wave made of whole numbers: a register of phase grows by the same word at every sample and overflows once a cycle, and its top bits look the sine up in a table. It is how a software radio brings a channel to the middle of its band and how a signal generator sets its frequency.

**The register.** With A bits in the register and the tuning word M, the wave has M·f_s/2^A hertz, and one more in the word moves it by f_s/2^A. The first panel shows the register in turns: it climbs in equal steps and wraps, the carry thrown away. Nothing is ever rounded in it, so after n samples it holds exactly n·M modulo 2^A and the wave cannot drift. The plate's register has 12 bits so that a whole period fits one transform; a real one has 32 or more and tunes to thousandths of a hertz.

**The table.** Only the top P bits address the table, because a table of 2^32 entries cannot be built. The phase it reads is up to one table step behind the register's, the gap between the two curves of the first panel. The second panel lays the output on the sine it stands for.

**The false tones.** The phase error repeats with the register, so it does not spread into noise: it gathers into lines beside the wave. The strongest any word can make comes when the cut bits flip between two values, and it is 20·log₁₀ tan(π/2^(P+1)) decibels below the wave, close to 6 dB a bit. A word whose cut bits are zero makes none. The spectrum is taken over the register's whole range, so every line falls on a bin and is measured, not estimated; the chart holds the chosen word against the worst one for every table size.

**The output bits.** The table's entries are rounded to whole steps too. That error is smaller and lies under everything else, until the output has only a few bits.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `accumulator_bits` | integer | 16 | 2 to 32 |
| `output_bits` | integer | 8 | 2 to 16 |
| `sample_rate` | number | 48000.0 | 1 to 1000000000 |
| `samples` | integer | 32 | 1 to 512 |
| `table_bits` | integer | 6 | 1 to 12 |
| `tuning_word` | integer | 3000 | 1 to 2147483647 |

## Result of the reference request

| Field | Value |
|---|---|
| `frequency` | 2197.265625 |
| `period` | 8192 |
| `resolution` | 0.732421875 |
| `steps` | [{"address":0,"n":0,"phase":0,"value":0}, {"address":2,"n":1,"phase":3000,"value":25}, {"address":5,"n":2,"phase":6000,"value":60}, {"address":8,"n":3,"phase":9000,"value":90}, … 32 items] |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `frequency`, `period`, `resolution`
- a table of `steps` (["address", "n", "phase", "value"])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.direct-digital-synthesis) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/direct-digital-synthesis) |
| CLI | `echo '{"accumulator_bits":16,"output_bits":8,"sample_rate":48000.0,"samples":32,"table_bits":6,"tuning_word":3000}' \| just capabilities invoke algoglyph.direct-digital-synthesis -` |
| Rhai | `direct_digital_synthesis(#{ … })` or `invoke("algoglyph.direct-digital-synthesis", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.direct-digital-synthesis/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_direct-digital-synthesis` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
