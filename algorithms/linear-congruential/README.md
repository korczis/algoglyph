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
---

x ← (ax + c) mod m, and the lattice its consecutive pairs fall on.

Consecutive pairs of a linear congruential generator lie on a few parallel lines and triples on a few parallel planes. The spectral test measures their spacing from the shortest nonzero vector of the dual lattice: exactly, by Gauss reduction, for pairs; by bounded search for triples, whose shortest vector also gives the direction to look along.

RANDU passes for pairs and fails for triples: because a = 2^16 + 3, every triple satisfies 9x − 6y + z ≡ 0 (mod 2^31), and the right panel, viewed along that normal, shows the planes edge-on. A multiplicative generator (c = 0) with a power-of-two modulus visits only one class of odd numbers, so, as in Knuth's tables, its test runs with m/4 in place of m. The period is measured by Brent's cycle detection up to a cap.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `a` | integer | 65539 | 1 to 2147483647 |
| `c` | integer | 0 | 0 to 2147483647 |
| `count` | integer | 4096 | 2 to 65536 |
| `m` | integer | 2147483648 | 2 to 2147483648 |
| `seed` | integer | 4242 | 0 to 2147483647 |

## Result of the reference request

| Field | Value |
|---|---|
| `chi_square` | 12.6484375 |
| `normal` | [9, -6, 1] |
| `nu2_squared` | 536936458 |
| `nu3_squared` | 118 |
| `pair_vector` | [-16387, -16383] |
| `period` | null |
| `serial_correlation` | 0.013691219405789901 |
| `start` | 4243 |
| `test_modulus` | 536870912 |
| `values` | [278081977, 1668453675, 1065533313, 2114535043, … 4096 items] |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `chi_square`, `nu2_squared`, `nu3_squared`, `period`, `serial_correlation`, `start`, `test_modulus`
- a chart of `normal`
- a chart of `pair_vector`
- a chart of `values`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.linear-congruential) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/linear-congruential) |
| CLI | `echo '{"a":65539,"c":0,"count":4096,"m":2147483648,"seed":4242}' \| just capabilities invoke algoglyph.linear-congruential -` |
| Rhai | `linear_congruential(#{ … })` or `invoke("algoglyph.linear-congruential", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.linear-congruential/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_linear-congruential` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
