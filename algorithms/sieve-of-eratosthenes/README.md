---
id: sieve-of-eratosthenes
title: Sieve of Eratosthenes
taxonomy: numerics/number-theory
status: live
engine: grid
sources:
  - id: sedgewick-aic
    ref: "Part 2: Data Structures"
tags:
  - primes
  - sieve
complexity: "Θ(N log log N) crossings"
schema: algoglyph.entry/v2
pedagogy:
  difficulty: introductory
  objectives:
  - 'Read Primes found and Crossings at N = 200: 46 primes and 232 crossings, more than the 153 composites, because a composite is crossed once by each prime factor whose square it reaches.'
  - 'Explain why each prime p starts crossing at p², and why the sieve can stop once p² passes N.'
  - 'Count the crossings of one prime as ⌊N/p⌋ − p + 1 and add them up over the primes up to √N.'
  misconceptions:
  - 'The sieve crosses every composite exactly once; a composite with several small prime factors is crossed once by each of them, which is the repeated work a linear sieve avoids.'
  exercises:
  - id: count-the-crossings
    prompt: Before you run it, list the primes up to √100 and count the multiples each one crosses from its square to 100; then run it and read every crossing row against your counts.
    input: { n: 100 }
  - id: start-at-twice-p
    prompt: Start each prime's crossing at 2p instead of p². The primes do not change; run it and read which counts the independent oracle refuses, and why a check of the primes alone would not notice.
    input: { n: 100 }
    mutations:
    - { find: 'let m = p * p;', replace: 'let m = 2 * p;' }
    violates: [sieve-crossings-closed-form, sieve-crossing-rows]
  - id: stop-before-n
    prompt: Stop each prime's crossing one short, before it reaches n itself. Run it on n = 100 and read which number survives as a false prime.
    input: { n: 100 }
    mutations:
    - { find: 'while m <= n {', replace: 'while m < n {' }
    violates: [sieve-primes-by-trial-division, sieve-count-is-pi, sieve-pi-table, sieve-crossings-closed-form]
  - id: count-one-as-prime
    prompt: Let the running count of primes take 1 in as well. The list of primes is right; run it and read which table the oracle refuses.
    input: { n: 30 }
    mutations:
    - { find: 'if x >= 2 && !composite[x] {', replace: 'if x >= 1 && !composite[x] {' }
    violates: [sieve-pi-table]
  - id: check-lies
    prompt: Start the sieve at 3, so 2 never crosses anything, and rewrite check() to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
    input: { n: 100 }
    mutations:
    - { find: 'for p in 2..=n {', replace: 'for p in 3..=n {' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [sieve-primes-by-trial-division, sieve-count-is-pi, sieve-pi-table]
interaction: The slider sets N, the last number laid out; each prime still standing crosses out its multiples from its square on, the crossings and the primes found are counted live, and the survivors are filled in when the crossing ends.
contract:
  version: 2
  runtime:
    mode: live
  preconditions:
  - { id: sieve-n-in-range, statement: 'n is an integer from 2 to 200000, the package''s declared bounds.' }
  oracle: sieve-reference
  properties:
  - sieve-primes-by-trial-division
  - sieve-count-is-pi
  - sieve-pi-table
  - sieve-crossings-closed-form
  - sieve-crossing-rows
  trace:
    path: by_prime
    adapter: sieve-crossings
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: Lean proves that its own list model of the sieve, which takes the first number left as a prime and strikes out its multiples, lists exactly the primes up to n by trial division, in strictly ascending order, and states each reference case to Lean; nothing proves that algorithm.rhai computes that model, nor its crossings from p², their count or the table pi.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.Sieve
      title: Sieve of Eratosthenes, the reference cases stated to Lean
      statement: (primesUpTo {n}).length = {count}
      proof: by decide +kernel
  cases: cases.json
  walk:
    edit: { find: 'let m = p * p;', replace: 'let m = 2 * p;' }
    editViolates: sieve-crossings-closed-form
    editLabel: the crossings from p²
    stepWord: Prime
    lieViolates: [sieve-primes-by-trial-division, sieve-count-is-pi]
claims:
  - id: primes-found-pi-200
    statement: >-
      The survivors of the sieve up to 200 are exactly the π(200) = 46 primes, counted by trial
      division independently.
    readout: Primes found
    expect: { value: 46 }
    setup:
      params: { n: 200 }
  - id: primes-found-pi-600
    statement: >-
      Up to 600, the control's top, the survivors are exactly the π(600) = 109 primes.
    readout: Primes found
    expect: { value: 109 }
    setup:
      params: { n: 600 }
  - id: crossings-from-p-squared-200
    statement: >-
      Starting each prime p at p² and stopping once p² passes N, the sieve crosses the ⌊N/p⌋ − p + 1
      multiples p², p² + p, … ≤ N of each prime p ≤ √N: for N = 200 the sum over p = 2, 3, 5, 7,
      11, 13 is 99 + 64 + 36 + 22 + 8 + 3 = 232 crossings, exactly, more than the 153 composites
      because a composite is crossed once by each prime factor whose square it reaches.
    readout: Crossings
    expect: { value: 232 }
    setup:
      params: { n: 200 }
  - id: crossings-from-p-squared-600
    statement: >-
      For N = 600 the same sum Σ (⌊N/p⌋ − p + 1) over the primes up to 23 is exactly 806 crossings.
    readout: Crossings
    expect: { value: 806 }
    setup:
      params: { n: 600 }
---

Cross out the multiples of each prime; what survives is prime.

The integers 2 to N are laid out in rows. For each number p that is still standing when the sieve reaches it, its multiples from p² on are crossed out; the smaller multiples of p have a smaller prime factor and are already gone. The sieve can stop once p² passes N.

A composite with several small prime factors is crossed once for each of them, so the crossings exceed the composites; the readouts count both, and the difference is the repeated work that the linear sieve avoids.

When the crossing ends, the survivors are the primes and are filled in. With rows of ten or twenty, the multiples of each prime fall into regular columns and slanted lines.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `n` | integer | 100 | 2 to 200000 |

## Result of the reference request

| Field | Value |
|---|---|
| `by_prime` | [{"crossed":49,"prime":2}, {"crossed":31,"prime":3}, {"crossed":16,"prime":5}, {"crossed":8,"prime":7}] |
| `count` | 25 |
| `crossings` | 104 |
| `pi` | [0, 0, 1, 2, … 101 items] |
| `primes` | [2, 3, 5, 7, … 25 items] |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `count`, `crossings`
- a table of `by_prime` (["crossed", "prime"])
- a chart of `pi`
- a chart of `primes`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.sieve-of-eratosthenes) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/sieve-of-eratosthenes) |
| CLI | `echo '{"n":100}' \| just capabilities invoke algoglyph.sieve-of-eratosthenes -` |
| Rhai | `sieve_of_eratosthenes(#{ … })` or `invoke("algoglyph.sieve-of-eratosthenes", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.sieve-of-eratosthenes/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_sieve-of-eratosthenes` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
