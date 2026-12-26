---
id: horner-evaluation
title: Horner's rule
taxonomy: numerics/arithmetic
status: live
engine: numeric
sources:
  - id: sedgewick-aic-1990
    ref: Mathematical Algorithms
tags:
  - polynomials
  - evaluation
interaction: "The Degree n slider sets the polynomial's degree; the run evaluates it left to right, one point a step, with the nested values of that point in the right panel."
complexity: 'n multiplications and n additions for degree n'
related:
  - karatsuba
  - polynomial-interpolation
claims:
  - id: horner-degree-9-takes-9-multiplications
    statement: >-
      Horner's rule nests p(x) as b_k = b_{k+1}·x + a_k, one multiplication per coefficient below
      the leading one: at degree 9 the meter counts exactly 9 multiplications for the evaluation at
      the last of the 49 points, an exact count with no margin.
    readout: This evaluation
    expect: { value: 9 }
    setup:
      params: { degree: 9 }
  - id: horner-degree-16-takes-16-multiplications
    statement: >-
      At degree 16, the control's top, Horner's rule still costs exactly n = 16 multiplications
      for one evaluation, where powers computed from scratch would cost n(n + 1)/2 = 136.
    readout: This evaluation
    expect: { value: 16 }
    setup:
      params: { degree: 16 }
  - id: horner-every-point-costs-n
    statement: >-
      Not only the last evaluation costs n: over all 49 evaluation points at degree 9 the meter
      totals exactly 49 · 9 = 441 Horner multiplications.
    readout: Multiplications so far
    expect: { value: 441 }
    setup:
      params: { degree: 9 }
  - id: horner-degree-9-takes-9-additions
    statement: >-
      The other half of the cost: each nesting step adds one coefficient, so at degree 9 the meter
      counts exactly 9 additions for the evaluation at the last point, the n additions Horner's
      rule states, an exact count with no margin.
    readout: Additions this evaluation
    expect: { value: 9 }
    setup:
      params: { degree: 9 }
  - id: horner-degree-16-takes-16-additions
    statement: >-
      At degree 16 one evaluation still costs exactly n = 16 additions, so Horner's rule spends n
      multiplications and n additions and nothing else.
    readout: Additions this evaluation
    expect: { value: 16 }
    setup:
      params: { degree: 16 }
pedagogy:
  difficulty: introductory
  objectives:
  - Nest a polynomial from its leading coefficient, so that one multiplication and one addition absorb each remaining coefficient.
  - Read a row b_n … b_0 as the partial values of that nesting, the last of them p(x).
  - Compare n multiplications with 2n − 1 when the powers are carried along and n(n + 1)/2 when each power is computed anew.
  misconceptions:
  - The powers of x must be known before the terms can be added; the nesting never forms a power of x on its own.
  - Fewer multiplications mean a different result; over the integers all three methods give the same number.
  - The coefficients are read from the constant term up; the loop starts at the leading one and ends at the constant.
  exercises:
  - id: add-before-multiplying
    prompt: Add the next coefficient before multiplying by x instead of after, then run it and read which properties the independent oracle names.
    input: { coefficients: [-6, 11, -6, 1], points: [0, 1, 2, 3, 4] }
    mutations:
    - { find: 'v = v * x + a[k];', replace: 'v = (v + a[k]) * x;' }
    violates: [values-match-power-sum, nested-rows-replay, methods-agree]
  - id: wrong-count
    prompt: Report the multiplications of the from-scratch method as Horner's. Every value stays right; which property still refuses the result?
    input: { coefficients: [-6, 11, -6, 1], points: [0, 1, 2, 3, 4] }
    mutations:
    - { find: 'horner_multiplications: counts.hm,', replace: 'horner_multiplications: counts.sm,' }
    violates: [operation-counts]
  - id: check-lies
    prompt: The first broken loop with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
    input: { coefficients: [-6, 11, -6, 1], points: [0, 1, 2, 3, 4] }
    mutations:
    - { find: 'v = v * x + a[k];', replace: 'v = (v + a[k]) * x;' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [values-match-power-sum, nested-rows-replay, methods-agree]
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: polynomial-is-integers, statement: 'coefficients holds 1 to 17 integers, lowest power first, and points 1 to 256 integers.' }
  - { id: values-stay-exact, statement: 'The sum of the coefficients'' magnitudes times max(1, |x|)^n stays within 2^53 at every point, so every partial value is exact.' }
  oracle: horner-evaluation-reference
  properties:
  - values-match-power-sum
  - nested-rows-replay
  - methods-agree
  - operation-counts
  trace:
    path: nested
    adapter: horner-rows
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: Lean proves, for its own loop over the integers, that Horner's rule gives the power sum at every point and that it takes n multiplications and n additions, and states each reference case to Lean; nothing proves that algorithm.rhai computes that model.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.HornerEvaluation
      title: Horner's rule, the reference cases stated to Lean
      statement: '({points} : List Int).map (fun x => (hornerLoop x ({coefficients} : List Int).dropLast (({coefficients} : List Int).getLastD 0)).1) = {values}'
      proof: by decide
  cases: cases.json
  walk:
    edit: { find: 'v = v * x + a[k];', replace: 'v = (v + a[k]) * x;' }
    editViolates: values-match-power-sum
    editLabel: the values
    stepWord: Point
    lieViolates: [values-match-power-sum, nested-rows-replay, methods-agree]
---

Evaluate a polynomial with n multiplications by nesting it from the highest coefficient.

The polynomial is evaluated left to right across the panel. At each point the bars on the right are the nested values b_n, b_{n−1}, …, b_0 = p(x), each one the previous times x plus the next coefficient.

The meter counts every multiplication: n for Horner's rule, 2n − 1 when powers are carried along, n(n + 1)/2 when every power is computed from scratch. It counts the additions too, n for each of the three. The readout also tracks the largest difference between Horner's value and the naive sum, which is rounding only.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `coefficients` | json | [3, -1, 4, -1, … 10 items] | at most 17 items |
| `points` | json | [-24, -23, -22, -21, … 49 items] | at most 256 items |

## Result of the reference request

| Field | Value |
|---|---|
| `additions_each` | 9 |
| `degree` | 9 |
| `horner_additions` | 9 |
| `horner_multiplications` | 9 |
| `largest_difference` | 0 |
| `nested` | [[1, -19, 450, -10798, … 10 items], [1, -18, 408, -9382, … 10 items], [1, -17, 368, -8094, … 10 items], [1, -16, 330, -6928, … 10 items], … 49 items] |
| `running_multiplications` | 17 |
| `scratch_multiplications` | 45 |
| `total_horner_multiplications` | 441 |
| `total_running_multiplications` | 833 |
| `total_scratch_multiplications` | 2205 |
| `values` | [-2063456596197, -1388813369997, -917649376399, -594149945925, … 49 items] |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `additions_each`, `degree`, `horner_additions`, `horner_multiplications`, `largest_difference`, `running_multiplications`, `scratch_multiplications`, `total_horner_multiplications`, `total_running_multiplications`, `total_scratch_multiplications`
- a grid of `nested`
- a chart of `values`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.horner-evaluation) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/horner-evaluation) |
| CLI | `echo '{"coefficients":[3,-1,4,-1,5,-9,2,-6,5,1],"points":[-24,-23,-22,-21,-20,-19,-18,-17,-16,-15,-14,-13,-12,-11,-10,-9,-8,-7,-6,-5,-4,-3,-2,-1,0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24]}' \| just capabilities invoke algoglyph.horner-evaluation -` |
| Rhai | `horner_evaluation(#{ … })` or `invoke("algoglyph.horner-evaluation", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.horner-evaluation/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_horner-evaluation` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
