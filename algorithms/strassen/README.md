---
id: strassen
title: Strassen's matrix multiplication
taxonomy: numerics/arithmetic
status: live
engine: numeric
sources:
  - id: sedgewick-aic-1990
    ref: Mathematical Algorithms
tags:
  - matrices
  - divide and conquer
interaction: "The Matrix size select sets n; the run computes the seven products M1 … M7 one per step, with C assembled from the products known so far and the operand quadrants outlined."
complexity: '7^lg n = n^2.807 multiplications, with more additions than the triple loop'
related:
  - gaussian-elimination
claims:
  - id: seven-to-the-k-multiplications-16
    statement: >-
      Seven half-size products per level, recursing down to single entries with no cutoff, cost
      7^k scalar multiplications for 2^k × 2^k matrices: exactly 7⁴ = 2,401 at 16 × 16, against
      16³ = 4,096 for the triple loop.
    readout: Multiplications
    expect: { value: 2401 }
    setup:
      params: { n: '16' }
  - id: seven-to-the-k-multiplications-32
    statement: >-
      At 32 × 32 the count is exactly 7⁵ = 16,807 multiplications, against 32³ = 32,768 for the
      triple loop.
    readout: Multiplications
    expect: { value: 16807 }
    setup:
      params: { n: '32' }
  - id: additions-six-times-seven-k-minus-four-k-16
    statement: >-
      Each level forms ten operand sums and eight combining sums of half-size quadrants, 18 (n/2)²
      additions and subtractions, around its seven products. The recurrence A(n) = 7A(n/2) +
      18(n/2)² with A(1) = 0 solves to 6(7^k − 4^k), exactly 12,870 at 16 × 16: more than the
      triple loop's n²(n − 1) = 3,840, which is why practical code stops recursing at a block.
    readout: Additions
    expect: { value: 12870 }
    setup:
      params: { n: '16' }
  - id: additions-six-times-seven-k-minus-four-k-32
    statement: >-
      The same closed form 6(7^k − 4^k) gives exactly 94,698 additions at 32 × 32, k = 5.
    readout: Additions
    expect: { value: 94698 }
    setup:
      params: { n: '32' }
  - id: product-equals-the-triple-loop
    statement: >-
      Strassen's product equals the triple loop's entry by entry: with integer entries in [−9, 9]
      every intermediate is an integer far below 2^53, so the arithmetic is exact and the largest
      difference is 0, not a rounding error.
    readout: max |C − triple loop|
    expect: { value: 0 }
    setup:
      params: { n: '16' }
pedagogy:
  difficulty: intermediate
  objectives:
  - Form the seven products of quadrant sums and assemble the four quadrants of C from them.
  - Read each row as one depth of the recursion, with seven times the calls of the row above on half the side.
  - Explain why seven products instead of eight give n^2.807 multiplications, and what the 18 extra block additions cost.
  misconceptions:
  - The factors of a product may be swapped as numbers may; matrices do not commute, so every product keeps A on the left.
  - Fewer multiplications make it faster at every size; for small blocks the additions outweigh them, so practical code stops the recursion early.
  - The method is approximate; over the integers it gives exactly the entries of the triple loop.
  exercises:
  - id: wrong-sign
    prompt: Add M5 to the top left quadrant instead of subtracting it, then run it and read which property the independent oracle names.
    input: { a: [[1, 2], [3, 4]], b: [[5, 6], [7, 8]] }
    mutations:
    - { find: 'plus(plus(plus(m1.c, m4.c, 1), m5.c, -1), m7.c, 1)', replace: 'plus(plus(plus(m1.c, m4.c, 1), m5.c, 1), m7.c, 1)' }
    violates: [matrix-matches-row-by-column]
  - id: missed-additions
    prompt: Count 17 block additions a call instead of 18. The matrix stays right; which property refuses the result?
    input: { a: [[1, 2], [3, 4]], b: [[5, 6], [7, 8]] }
    mutations:
    - { find: 'm7.add + 18 * h * h;', replace: 'm7.add + 17 * h * h;' }
    violates: [strassen-depth-rows-replay]
  - id: check-lies
    prompt: The wrong sign again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
    input: { a: [[1, 2], [3, 4]], b: [[5, 6], [7, 8]] }
    mutations:
    - { find: 'plus(plus(plus(m1.c, m4.c, 1), m5.c, -1), m7.c, 1)', replace: 'plus(plus(plus(m1.c, m4.c, 1), m5.c, 1), m7.c, 1)' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [matrix-matches-row-by-column]
contract:
  version: 2
  runtime:
    mode: live
  preconditions:
  - { id: operands-are-square-powers-of-two, statement: 'a and b are square matrices of the same side, a power of two up to 32, with integer entries within ±1,000,000.' }
  oracle: strassen-reference
  properties:
  - matrix-matches-row-by-column
  - strassen-depth-rows-replay
  - triple-loop-count
  trace:
    path: steps
    adapter: recursion-depth-rows
  formal:
    lean: algorithm.lean
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.Strassen
      title: Strassen's matrix multiplication, the reference cases stated to Lean
      statement: 'product {a} {b} = ({c}, {multiplications})'
      proof: 'by decide +kernel'
    relation_to_rhai: model-only
    scope: Lean proves that the seven-product formula equals the ordinary product of 2 × 2 block matrices over every ring, the closed forms of both counts, and every reference case by the whole recursion; that the recursion is right at every size is not proved, and nothing proves that algorithm.rhai computes that model.
  cases: cases.json
  walk:
    edit: { find: 'plus(plus(plus(m1.c, m4.c, 1), m5.c, -1), m7.c, 1)', replace: 'plus(plus(plus(m1.c, m4.c, 1), m5.c, 1), m7.c, 1)' }
    editViolates: matrix-matches-row-by-column
    editLabel: the matrix
    stepWord: Depth
    lieViolates: [matrix-matches-row-by-column]
---

Seven half-size products instead of eight: n^2.81.

The seven products M1 … M7 of quadrant sums are computed one per step, each recursively down to single entries, and the panel C shows the quadrants assembled from the products known so far; the outlines mark the operand quadrants of the product in progress.

The meter counts 7^k scalar multiplications for 2^k × 2^k matrices, against n³ for the triple loop, and the chart shows the additions too: they grow at the same exponent with a larger constant, which is why practical implementations stop the recursion at a block size. The final C is compared entry by entry with the triple loop.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `a` | json | [[1, -4, 8, 0], [3, -4, -5, -2], [-3, 2, 4, 5], [2, 9, -3, 5]] | at most 32 items |
| `b` | json | [[7, -6, 3, -7], [-6, -5, -7, -6], [-7, -6, -1, -1], [1, 0, 8, -3]] | at most 32 items |

## Result of the reference request

| Field | Value |
|---|---|
| `additions` | 198 |
| `c` | [[-25, -34, 23, 9], [78, 32, 26, 14], [-56, -16, 13, -10], [-14, -39, -14, -80]] |
| `levels` | 2 |
| `multiplications` | 49 |
| `n` | 4 |
| `steps` | [{ 5 fields }, { 5 fields }, { 5 fields }] |
| `triple_loop` | 64 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `additions`, `levels`, `multiplications`, `n`, `triple_loop`
- a grid of `c`
- a table of `steps` (["additions", "calls", "depth", "multiplications", "size"])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.strassen) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/strassen) |
| CLI | `echo '{"a":[[1,-4,8,0],[3,-4,-5,-2],[-3,2,4,5],[2,9,-3,5]],"b":[[7,-6,3,-7],[-6,-5,-7,-6],[-7,-6,-1,-1],[1,0,8,-3]]}' \| just capabilities invoke algoglyph.strassen -` |
| Rhai | `strassen(#{ … })` or `invoke("algoglyph.strassen", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.strassen/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_strassen` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
