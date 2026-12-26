---
id: additive-congruential
title: Additive congruential generator
taxonomy: numerics/random
status: live
engine: numeric
sources:
  - id: sedgewick-aic-1990
    ref: Mathematical Algorithms
tags:
  - random numbers
  - lagged fibonacci
interaction: "The seed reseeds the 55-word table; the run draws its numbers step by step, the table's two taps outlined as they walk, each number against the next, and the lowest bits row by row."
complexity: 'one addition per number, a table of 55 words'
related:
  - linear-congruential
claims:
  - id: chi-square-within-three-sd
    statement: >-
      The 4,096 outputs scaled to [0, 1) fill 16 equal bins as uniform numbers do: χ² with 15
      degrees of freedom has mean 15 and standard deviation √30 ≈ 5.48, and it stays below 15 + 3√30
      = 31.43, plus 0.005 of display rounding, at every seed of the fixed seed set 1–5.
    readout: χ² over 16 bins (15 dof)
    expect: { below: 31.44 }
    setup:
      seeds: [1, 2, 3, 4, 5]
  - id: serial-correlation-within-three-se
    statement: >-
      The lag-one serial correlation of the 4,096 outputs is within three standard errors of 0,
      ±3/√4096 = ±0.046875 (plus display rounding), at every seed of the fixed seed set 1–5.
    readout: Serial correlation
    expect: { range: [-0.04688, 0.04688] }
    setup:
      seeds: [1, 2, 3, 4, 5]
pedagogy:
  difficulty: intermediate
  objectives:
  - Find each number as the sum of the words 24 and 55 places back, and say when 2^30 is taken off.
  - Explain why a circular table of 55 words is enough, and why the oldest word is the one to overwrite.
  - Say why the lowest bits form a sequence of their own that no carry ever reaches.
  prerequisites:
  - linear-congruential
  misconceptions:
  - The seed is the first number; it only fills the table, and the first number is the sum of two of its words.
  - Passing χ² and the correlation test makes the numbers random; the next one follows from the last 55, and nothing secret may come from them.
  - Every bit is as good as the others; the lowest one obeys an exact rule that uses two earlier bits only.
  exercises:
  - id: wrong-lag
    prompt: Read the second word 25 places back instead of 24, then run it and read which properties the independent oracle names. The statistics still look good.
    input: { seed: 7, count: 64 }
    mutations:
    - { find: 'let sum = t[j] + t[(j + 31) % 55];', replace: 'let sum = t[j] + t[(j + 30) % 55];' }
    violates: [numbers-are-lagged-sums, lowest-bit-relation-counted, lagged-trace-replays]
  - id: even-first-word
    prompt: Leave the first word of the table as drawn, for a seed that draws it even. Which properties notice the one changed bit?
    input: { seed: 1, count: 64 }
    mutations:
    - { find: 't[0] = t[0] | 1;', replace: 't[0] = t[0];' }
    violates: [table-from-the-seed, numbers-are-lagged-sums, lagged-trace-replays]
  - id: check-lies
    prompt: The wrong lag again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
    input: { seed: 7, count: 64 }
    mutations:
    - { find: 'let sum = t[j] + t[(j + 31) % 55];', replace: 'let sum = t[j] + t[(j + 30) % 55];' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [numbers-are-lagged-sums, lowest-bit-relation-counted, lagged-trace-replays]
contract:
  version: 2
  runtime:
    mode: live
  preconditions:
  - { id: lagged-request-in-range, statement: 'seed is an integer from 0 to 2^31 - 1 and count one from 2 to 65,536.' }
  oracle: lagged-reference
  properties:
  - table-from-the-seed
  - numbers-are-lagged-sums
  - lowest-bit-relation-counted
  - lagged-statistics
  - lagged-trace-replays
  trace:
    path: steps
    adapter: lagged-sums
  formal:
    lean: algorithm.lean
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.AdditiveCongruential
      title: Additive congruential generator, the reference cases stated to Lean
      statement: 'outputs {seed} {count} = {values}'
      proof: 'by decide +kernel'
    relation_to_rhai: model-only
    scope: Lean proves, for its own sequence, that every number lies below 2^30, that the lowest bit is the exclusive or of the two lagged ones, and that the circular table computes the sequence, and it states every reference case, seeding included; the statistics are not stated to Lean, and nothing proves that algorithm.rhai computes that model.
  cases: cases.json
  walk:
    edit: { find: 'let sum = t[j] + t[(j + 31) % 55];', replace: 'let sum = t[j] + t[(j + 30) % 55];' }
    editViolates: numbers-are-lagged-sums
    editLabel: the lag of 24
    stepWord: Number
    lieViolates: [numbers-are-lagged-sums]
---

Each number the sum of two earlier ones in a shift register, with a very long period.

The table holds the last 55 outputs; each new number is the sum of the words 24 and 55 places back, modulo 2^30, written over the oldest. The outlined cells are the two taps as they walk around the table.

The lowest bits do not depend on carries, so they obey b_n = b_{n−24} ⊕ b_{n−55}, a linear feedback shift register whose trinomial x^55 + x^24 + 1 is primitive; the readout checks that relation on every output. The pairs panel shows no lattice of the kind a linear congruential generator draws.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `count` | integer | 4096 | 2 to 65536 |
| `seed` | integer | 4242 | 0 to 2147483647 |

## Result of the reference request

| Field | Value |
|---|---|
| `bit_relation_held` | 4096 |
| `chi_square` | 20.28125 |
| `serial_correlation` | 0.014825040904047328 |
| `steps` | [{"back_24":387791221,"back_55":587021241,"outcome":"fits","value":974812462}, {"back_24":134021376,"back_55":299153909,"outcome":"fits","value":433175285}, {"back_24":917328636,"back_55":999908026,"outcome":"wraps","value":843494838}, {"back_24":86026303,"back_55":544625976,"outcome":"fits","value":630652279}, … 24 items] |
| `table` | [587021241, 299153909, 999908026, 544625976, … 55 items] |
| `values` | [974812462, 433175285, 843494838, 630652279, … 4096 items] |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `bit_relation_held`, `chi_square`, `serial_correlation`
- a table of `steps` (["back_24", "back_55", "outcome", "value"])
- a chart of `table`
- a chart of `values`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.additive-congruential) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/additive-congruential) |
| CLI | `echo '{"count":4096,"seed":4242}' \| just capabilities invoke algoglyph.additive-congruential -` |
| Rhai | `additive_congruential(#{ … })` or `invoke("algoglyph.additive-congruential", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.additive-congruential/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_additive-congruential` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
