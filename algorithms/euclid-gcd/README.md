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
interaction: 'The Inputs menu picks the pair: Consecutive Fibonacci numbers cut one square a step, the slowest there is, and a common factor leaves a last square of that size or a multiple of it. The Digits slider sets how large the two numbers are.'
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
pedagogy:
  difficulty: introductory
  objectives:
  - Replace (a, b) by (b, a mod b) until the remainder is zero, and read the last divisor as the gcd.
  - See each row as a = q*b + r with 0 <= r < b, and why a common divisor of a and b divides r.
  - Know that the number of divisions grows with the digits, not the size (Lame), slowest on Fibonacci pairs.
  misconceptions:
  - The larger number must come first; if a < b the first division has q = 0 and only swaps them.
  - The quotients matter to the answer; only the remainders do, the quotients are the continued fraction.
  - Fewer digits always means fewer divisions; consecutive Fibonacci numbers are the worst case for their size.
  exercises:
  - id: wrong-quotient
    prompt: Break the quotient so a row no longer satisfies a = q*b + r, then run it and read which property the independent oracle names. The gcd is still right.
    input: { a: 1071, b: 462 }
    mutations:
    - { find: 'let q = a / b;', replace: 'let q = a / b + 1;' }
    violates: [division-rows-replay]
  - id: check-lies
    prompt: The same broken quotient with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
    input: { a: 1071, b: 462 }
    mutations:
    - { find: 'let q = a / b;', replace: 'let q = a / b + 1;' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [division-rows-replay]
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: operands-in-range, statement: 'a and b are integers from 1 to 10^12, the package''s declared bounds.' }
  oracle: euclid-gcd-reference
  properties:
  - gcd-matches-binary-gcd
  - gcd-divides-both
  - division-rows-replay
  - divisions-match-rows
  - lame-bound
  trace:
    path: steps
    adapter: division-rows
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: Lean proves termination, euclid = gcd, the Bezout identity and the soundness of the check certificate for its own model, and states each reference case to Lean; nothing proves that algorithm.rhai computes that model.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.EuclidGcd
      title: Euclid's algorithm, the reference cases stated to Lean
      statement: euclid {a} {b} = {gcd}
      proof: by rw [euclid_eq_gcd]; decide
  cases: cases.json
  walk:
    edit: { find: 'let q = a / b;', replace: 'let q = a / b + 1;' }
    editViolates: division-rows-replay
    editLabel: the division rows
    stepWord: Division
    lieViolates: [division-rows-replay]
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
