---
id: linear-congruential
title: Linear congruential generator
taxonomy: numerics/random
status: live
engine: numeric
sources:
  - id: sedgewick-aic-1990
    ref: Mathematical Algorithms
tags:
  - random numbers
  - lcg
  - spectral test
interaction: "The Generator select picks the toy, small, RANDU or minimal standard generator; the run draws its numbers step by step, the pairs on the left and the triples viewed along their planes on the right."
complexity: 'O(1) per number; period at most m'
claims:
  - id: toy-generator-has-full-period
    statement: >-
      x ← (137x + 187) mod 256 meets the Hull–Dobell conditions for a full period: c = 187 is
      prime to m = 256, and a − 1 = 136 is divisible by 2, the only prime of m, and by 4, since 4
      divides m. Every seed then lies on one cycle of all 256 residues, and Brent's cycle detection
      measures exactly 256.
    readout: Period from the seed
    expect: { value: 256 }
    setup:
      params: { generator: toy }
  - id: small-generator-has-full-period
    statement: >-
      x ← (1365x + 1) mod 2¹⁶ meets the same conditions (c = 1, and a − 1 = 1,364 = 4 · 341), so
      its period from any seed is the full 65,536, measured exactly.
    readout: Period from the seed
    expect: { value: 65536 }
    setup:
      params: { generator: small }
  - id: randu-triples-lie-on-planes
    statement: >-
      RANDU's multiplier a = 2¹⁶ + 3 satisfies a² = 6a − 9 (mod 2³¹), so every triple of
      consecutive outputs obeys 9x − 6y + z ≡ 0 and the triples lie on few planes: the dual
      lattice's shortest vector, on the modulus 2²⁹ the test uses for this multiplicative
      generator, is (9, −6, 1), of length ν₃ = √118 = 10.8628, which an exhaustive search over
      every shorter vector confirms. The tolerance is the readout's display rounding.
    readout: Spectral test, triples
    expect: { value: 10.8628, tolerance: 0.005 }
    setup:
      params: { generator: randu }
pedagogy:
  difficulty: introductory
  objectives:
  - Draw the next number by one multiplication, one addition and one remainder, and read in each row how often the modulus was taken off.
  - Tell from the multiplier, the increment and the modulus whether every residue comes before the first repeats.
  - Read the spectral test as the distance between the lines and planes that all pairs and triples lie on.
  misconceptions:
  - A large modulus gives a long period; a multiplier of small order repeats after 331 numbers even modulo 2^31 - 1.
  - A full period makes the numbers good; RANDU's triples lie on a few planes although each number alone looks uniform.
  - A stream that never changes is perfectly correlated; it does not vary, so its correlation is not defined.
  exercises:
  - id: forget-the-increment
    prompt: Leave the increment out of the draw, then run it and read which properties the independent oracle names.
    input: { a: 137, c: 187, m: 256, seed: 4242, count: 256 }
    mutations:
    - { find: 'let y = a * x + c;', replace: 'let y = a * x;' }
    violates: [numbers-follow-the-recurrence, draw-trace-replays]
  - id: correlation-of-a-constant
    prompt: Take away the guard for a stream that never changes. Rounding then makes up a correlation of 1 where there is none; which property refuses it?
    input: { a: 1, c: 0, m: 10, seed: 1, count: 4096 }
    mutations:
    - { find: 'if values[0] == values[1] { () } else { serial(values, m) }', replace: 'serial(values, m)' }
    violates: [congruential-statistics]
  - id: check-lies
    prompt: The increment left out again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
    input: { a: 137, c: 187, m: 256, seed: 4242, count: 256 }
    mutations:
    - { find: 'let y = a * x + c;', replace: 'let y = a * x;' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [numbers-follow-the-recurrence, draw-trace-replays]
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: congruential-request-in-range, statement: 'm is an integer from 2 to 2^31, a one from 1 to m - 1 that is prime to m, c one from 0 to m - 1, seed one from 0 to 2^31 - 1 and count one from 2 to 65,536.' }
  oracle: congruential-reference
  properties:
  - numbers-follow-the-recurrence
  - period-is-the-first-return
  - pair-vector-is-shortest
  - triple-vector-is-shortest
  - congruential-statistics
  - draw-trace-replays
  trace:
    path: steps
    adapter: congruential-draws
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: Lean proves, for its own step on the naturals, that every number lies below the modulus, that the toy generator has its full period of 256 and that RANDU's triples lie on planes, and states the numbers of each reference case to Lean; the periods, spectral lengths and statistics of the cases are not stated to it, and nothing proves that algorithm.rhai computes that model.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.LinearCongruential
      title: Linear congruential generator, the numbers of the reference cases stated to Lean
      statement: 'orbit {a} {c} {m} {count} (step {a} {c} {m} {start}) = {values}'
      proof: by decide +kernel
  cases: cases.json
  walk:
    edit: { find: 'let y = a * x + c;', replace: 'let y = a * x;' }
    editViolates: numbers-follow-the-recurrence
    editLabel: the increment
    stepWord: Draw
    lieViolates: [numbers-follow-the-recurrence]
---

x ← (ax + c) mod m, and the lattice its consecutive pairs fall on.

Consecutive pairs of a linear congruential generator lie on a few parallel lines and triples on a few parallel planes. The spectral test measures their spacing from the shortest nonzero vector of the dual lattice: exactly, by Gauss reduction, for pairs; by bounded search for triples, whose shortest vector also gives the direction to look along.

RANDU passes for pairs and fails for triples: because a = 2^16 + 3, every triple satisfies 9x − 6y + z ≡ 0 (mod 2^31), and the right panel, viewed along that normal, shows the planes edge-on. A multiplicative generator (c = 0) with a power-of-two modulus visits only one class of odd numbers, so, as in Knuth's tables, its test runs with m/4 in place of m. The period is measured by Brent's cycle detection up to a cap.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `a` | integer | 1365 | 1 to 2147483647 |
| `c` | integer | 1 | 0 to 2147483647 |
| `count` | integer | 4096 | 2 to 65536 |
| `m` | integer | 65536 | 2 to 2147483648 |
| `seed` | integer | 4242 | 0 to 2147483647 |

## Result of the reference request

| Field | Value |
|---|---|
| `chi_square` | 19.296875 |
| `normal` | [1, 6, 9] |
| `nu2_squared` | 2560 |
| `nu3_squared` | 118 |
| `pair_vector` | [16, 48] |
| `period` | 65536 |
| `serial_correlation` | 0.004479495750583165 |
| `start` | 4242 |
| `steps` | [{"before":4242,"taken_off":88,"value":23163}, {"before":23163,"taken_off":482,"value":29144}, {"before":29144,"taken_off":607,"value":1209}, {"before":1209,"taken_off":25,"value":11886}, … 24 items] |
| `test_modulus` | 65536 |
| `values` | [23163, 29144, 1209, 11886, … 4096 items] |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `chi_square`, `nu2_squared`, `nu3_squared`, `period`, `serial_correlation`, `start`, `test_modulus`
- a chart of `normal`
- a chart of `pair_vector`
- a table of `steps` (["before", "taken_off", "value"])
- a chart of `values`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.linear-congruential) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/linear-congruential) |
| CLI | `echo '{"a":1365,"c":1,"count":4096,"m":65536,"seed":4242}' \| just capabilities invoke algoglyph.linear-congruential -` |
| Rhai | `linear_congruential(#{ … })` or `invoke("algoglyph.linear-congruential", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.linear-congruential/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_linear-congruential` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
