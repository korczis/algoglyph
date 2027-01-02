---
# Derived by `node scripts/i18n.mjs --write` from algorithms/roots-and-logarithms (i18n/*.md, algorithm.rhai, contract.json), algorithms/roots-and-logarithms/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: roots-and-logarithms
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Roots and Logarithms by Hand

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/roots-and-logarithms?file=algorithms%2Froots-and-logarithms%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

√a and log₁₀ a from nothing but integer arithmetic: Newton's iteration, the secant method and bisection on x² = a, against a reference root found by the pencil method, and Feynman's ladder of square roots of 10, one bit of log₁₀ a a rung, against an atanh series.

## Motivation

A square root and a logarithm can be computed with nothing but arithmetic, and how fast the digits come
is the whole story. Before pocket calculators, tables of logarithms were made this way, by people adding
and dividing for years. In his lectures Richard Feynman rebuilds such a table from ten square roots of 10,
taken one from another.

## How it works

Every number is an integer scaled by S = 10^digits (fixed point), exactly as the plate holds them, but in 64-bit integers, so `digits` is at most 8 where the plate carries 200 and 120: the iterates are the plate's own at that precision. Roots: x² = a is X² = T for X = x·S and T = a·S²; Newton runs X ← (X + T/X)/2 from S, the secant method from S and a·S, bisection keeps the bracket [S, a·S] for `steps` halvings; the reference is ⌊√T⌋ by the pencil method, two digits at a time, and `reference_holds` says r² ≤ T < (r + 1)². Correct digits are log₁₀ r − log₁₀ |X − r|, capped at `digits`, in double precision; the ratios and rates are read as the plate reads them. Ladder: rung k is ⌊√(r_{k−1}·S)⌋ from r_0 = 10·S, so r_k ≈ 10^(1/2^k); each rung that fits beneath what is left of a divides it out and adds the bit 1/2^k; `ladder_corrected` adds Feynman's δ/ln 10 with ln 10 ≈ 2^k(r_k − S) from the ladder itself. `steps` sets Newton and the secant method side by side: each iterate with its correct digits.

Correct digits, ratios and rates are rounded to nine decimals, so that a platform's last bit of log₁₀ never changes a recorded result.

At 8 digits the readings the plate takes deep into its 200 (bisection's rate over hundreds of steps, the digit ratios short of the cap, the ln 10 error ratio at the last rung) saturate: they are the plate's numbers at this precision, not its 200-digit readouts.

### Step by step

1. To find √a, guess 1. If the guess is too low, a divided by it is too high, so take the middle of the two and repeat: that is Newton's way.
2. The secant method draws a line through the last two guesses and goes where it meets zero.
3. Bisection keeps a bracket around the root and halves it, throwing away the wrong half.
4. For log₁₀ a, take the square root of 10, then the root of that, and so on: these are 10 to the powers ½, ¼, ⅛…
5. Divide a by each of them that still fits. Every one that does adds its power to the logarithm.
6. What is left is close to 1, and its logarithm is close to the remainder divided by ln 10: add that too.

```math
x \leftarrow \frac{1}{2} \left( x + \frac{a}{x} \right)
```

Newton's step is the middle of the guess x and of a divided by it.

```math
\log_{10} a \approx \sum_k 2^{-k} + \frac{q - 1}{\ln 10}
```

The logarithm of a adds up the powers of the roots that fitted, and the little by which the last
quotient q is above 1, over the natural logarithm of 10.

## Assumptions

- a is an integer from 2 to 9, digits from 2 to 8, iterations from 1 to 30, steps from 1 to 400, and rungs from 2 to three times the digits.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `a` | integer | `2` | from 2, to 9 | the number whose root and logarithm are computed |
| `digits` | integer | `8` | from 2, to 8 | decimal digits carried, S = 10^digits |
| `iterations` | integer | `14` | from 1, to 30 | Newton and secant iterations |
| `rungs` | integer | `24` | from 2, to 24 | rungs of the ladder, at most 3·digits |
| `steps` | integer | `30` | from 1, to 400 | bisection steps |

## Output

| Field | Type |
|---|---|
| `bisection` | list of integers |
| `bisection_rate` | number |
| `bits_rate` | number |
| `corrected_rate` | number |
| `digits_bisection` | list of numbers |
| `digits_bits` | list of numbers |
| `digits_corrected` | list of numbers |
| `digits_newton` | list of numbers |
| `digits_secant` | list of numbers |
| `ladder_bits` | list of integers |
| `ladder_corrected` | list of integers |
| `ladder_ln10` | list of integers |
| `ladder_rungs` | list of integers |
| `ladder_sums` | list of integers |
| `ln10_error_ratio` | number |
| `ln10_reference` | integer |
| `log10_reference` | integer |
| `newton` | list of integers |
| `newton_ratio` |  |
| `reference` | integer |
| `reference_holds` | yes or no |
| `scale` | integer |
| `secant` | list of integers |
| `secant_ratio` |  |
| `steps` | list of records (k, newton, newton_digits, secant, secant_digits) |

## Complexity

**O(log D) Newton iterations for D digits, each one D-digit division; bisection takes about 3.3 D steps**

Newton doubles the correct digits with each step, so twice the precision costs one step more. The secant
method multiplies them by about 1.6. Bisection and the ladder gain one bit a step, about three steps for
every decimal digit, whatever the number.

## Learning objectives

- Run Newton's iteration x ← (x + a/x)/2 and watch the correct digits of √a double each step once they pass a few.
- Measure the order of convergence as the ratio of correct digits from one iterate to the next, and compare Newton's 2, the secant method's 1.618 and bisection's single bit.
- Build log₁₀ a from successive square roots of 10, one bit a rung, and see the correction δ/ln 10 double the digits gained a rung.
- See ln 10 itself appear as 2ᵏ(10^(1/2ᵏ) − 1).

## Common misconceptions

- Newton's method does not gain a fixed number of digits a step; it doubles the number it has, so the first steps from a poor start gain almost nothing.
- The secant method is not a slower Newton by a constant; its order is the golden ratio, so its digits multiply by 1.618 a step.
- A logarithm does not need a series to begin; square roots and division alone give it, one bit at a time.

## Exercises

- **lean-on-the-old-guess** · Weight the old iterate twice in Newton's mean, as one would for a cube root, then run it and read which properties the independent oracle names. Where do the iterates settle, and how fast do the digits come?
- **subtract-the-rung** · Take each rung that fits away from the number by subtraction instead of dividing it out. A logarithm turns products into sums; what do the bits add up to now?
- **check-lies** · The first broken line again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/roots-and-logarithms) and run the
request below. Newton's iterates go 1.5, 1.416666, 1.414215 and 1.414213, while bisection is still at
1.375 after four halvings. Then set `a` to 4: the root is a whole number, and Newton lands on it exactly.

```json input
{"a":2,"digits":6,"iterations":8,"steps":30,"rungs":12}
```

## What the independent oracle checks

- `root-found-in-exact-integers`: the reference is the largest integer whose square is at most a · 10^(2 · digits)
- `iterates-computed-without-overflow`: the iterates of Newton, of the secant method and of bisection are those of the same rules in unbounded integers
- `ladder-climbed-rung-by-rung`: the rungs, bits, sums, corrections and estimates of ln 10 are those of the ladder in unbounded integers, and the references are the logarithms of the platform
- `digits-and-rates-measured`: the correct digits of every value, their ratios and their rates are those measured again from the values told
- `steps-trace-repeats-the-iterates`: the steps set the iterates of Newton and of the secant method side by side, each with its correct digits

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves that the bound on the reference root names one integer, that no Newton iterate after the first falls below it, and that bisection keeps its bracket, and states the root and both lists of iterates of each reference case; the orders of convergence and the logarithms are not proved, and nothing proves that algorithm.rhai computes this model.

## Teaching notes

Let the class find √2 on paper with fractions: 3/2, 17/12, 577/408. Three divisions give five correct
decimals, which surprises everybody. The first broken exercise changes one weight in the mean; the method
still settles, but on the wrong number. The second subtracts where a logarithm asks for a division.

## Accessibility

The trace is a table with one row per iteration: both iterates and their correct digits as numbers. The
plate gives the digit ratios, the rates and the references as readouts in text beside the curves. The
experiment and the number are chosen in menus that work from the keyboard.

## Run it

The reference request, as the package runs it:

```json input
{"a":2,"digits":8,"iterations":14,"rungs":24,"steps":30}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.roots-and-logarithms) · [its plate](https://korczis.github.io/algoglyph/#/p/roots-and-logarithms) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/roots-and-logarithms?file=algorithms%2Froots-and-logarithms%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"a":2,"digits":8,"iterations":14,"rungs":24,"steps":30}' \| just capabilities invoke algoglyph.roots-and-logarithms -` |
| HTTP | `POST /capabilities/algoglyph.roots-and-logarithms/invoke` (`just capabilities http`) |
| MCP | `algoglyph_roots-and-logarithms` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:95e4b0352029eedc7023832ce092998e0b9eaa25fa7f11b116e08bc98a2e5056` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/roots-and-logarithms/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:41012d86717160fcee6329a3050ce7f345e9a885434a80284666c481794c2acb` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
