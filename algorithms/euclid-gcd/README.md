---
id: euclid-gcd
title: Euclid's algorithm
taxonomy: numerics/number-theory
status: live
engine: numeric
sources:
  - id: sedgewick-aic-1990
    ref: Mathematical Algorithms
tags:
  - gcd
  - euclid
complexity: 'O(log min(a, b)) divisions; at most five per decimal digit of the smaller input (Lamé)'
related:
  - karatsuba
claims:
  - id: fibonacci-pair-takes-k-minus-2-steps-4-digits
    statement: >-
      Consecutive Fibonacci numbers are Euclid's worst case (Lamé): every quotient is 1 but the
      last, so the remainders step down the sequence one term at a time. The largest pair below
      10⁴ is F₂₀ = 6,765 and F₁₉ = 4,181, and it takes exactly k − 2 = 18 divisions.
    readout: Steps
    expect: { value: 18 }
    setup:
      params: { pair: fibonacci, digits: 4 }
  - id: fibonacci-pair-takes-k-minus-2-steps-7-digits
    statement: >-
      Below 10⁷ the pair is F₃₅ = 9,227,465 and F₃₄ = 5,702,887: exactly k − 2 = 33 divisions,
      inside the Lamé bound of five per decimal digit of the smaller input, 35.
    readout: Steps
    expect: { value: 33 }
    setup:
      params: { pair: fibonacci, digits: 7 }
---

The greatest common divisor by repeated remainders, the oldest algorithm in use.

Each division a = q b + r cuts q squares of side b from the a × b rectangle, leaving r × b to cut the other way. The last square fits exactly; its side is gcd(a, b). The quotients are the terms of the continued fraction of a / b.

Consecutive Fibonacci numbers are the worst case: every quotient is 1, so each step removes as little as possible, and the chart compares them with the mean over random pairs. The extended algorithm carries the Bezout coefficients x and y along, and the readout checks a x + b y = gcd.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `a` | integer | 1071 | 1 to 1000000000000 |
| `b` | integer | 462 | 1 to 1000000000000 |

## Result of the reference request

| Field | Value |
|---|---|
| `divisions` | 3 |
| `gcd` | 21 |
| `steps` | [{"a":1071,"b":462,"q":2,"r":147}, {"a":462,"b":147,"q":3,"r":21}, {"a":147,"b":21,"q":7,"r":0}] |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `divisions`, `gcd`
- a table of `steps` (["a", "b", "q", "r"])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.euclid-gcd) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/euclid-gcd) |
| CLI | `echo '{"a":1071,"b":462}' \| just capabilities invoke algoglyph.euclid-gcd -` |
| Rhai | `euclid_gcd(#{ … })` or `invoke("algoglyph.euclid-gcd", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.euclid-gcd/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_euclid-gcd` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
