---
# Derived by `node scripts/i18n.mjs --write` from algorithms/horner-evaluation (i18n/*.md, algorithm.rhai, contract.json), algorithms/horner-evaluation/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: horner-evaluation
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Horner's rule

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/horner-evaluation?file=algorithms%2Fhorner-evaluation%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

Evaluate p(x) = a0 + a1·x + … + an·x^n at every point by nesting it from the highest coefficient: b_n = a_n, b_k = b_{k+1}·x + a_k, and p(x) = b_0. That is n multiplications and n additions an evaluation, against 2n − 1 multiplications when the powers are carried along and n(n + 1)/2 when every power is computed from scratch; all three spend n additions.

## Motivation

A polynomial is evaluated wherever a curve is drawn, a function is approximated or a number is read
from its digits. Written out, `a₀ + a₁·x + … + aₙ·xⁿ` invites computing each power anew, which costs
n(n + 1)/2 multiplications. Taking x out of the brackets again and again leaves one multiplication
and one addition per coefficient. Reading the decimal number 4096 digit by digit, `((4·10 + 0)·10 +
9)·10 + 6`, is the same rule at x = 10.

## How it works

Coefficients and points are integers, so every method is exact and they agree to the last digit; the request is refused when a value could pass 2^53, beyond which a JSON reader in double precision would round it. `values` holds p at each point, `nested` the values b_n … b_0 at each point, and the counts are those of one evaluation and of all of them.

### Step by step

1. Start with the leading coefficient: `b = aₙ`.
2. For k from n − 1 down to 0, multiply by x and add the next coefficient: `b = b·x + aₖ`.
3. After the constant term, `b` is p(x).
4. Repeat for every point. The package also evaluates each point with carried powers and with powers from scratch, to compare the counts.

After the step for aₖ the value holds every coefficient from aₖ up, so nothing is left over when k reaches 0.

```math
b_n = a_n, \qquad b_k = b_{k+1}\,x + a_k
```

The value starts as the leading coefficient; each step multiplies it by x and adds the next coefficient
a.

```math
b_k = a_k + a_{k+1} x + \ldots + a_n x^{n-k}
```

This is what the value holds after the step for the coefficient k; at k = 0 it is p(x).

## Assumptions

- coefficients holds 1 to 17 integers, lowest power first, and points 1 to 256 integers.
- The sum of the coefficients' magnitudes times max(1, |x|)^n stays within 2^53 at every point, so every partial value is exact.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `coefficients` | list of integers | `[3, -1, 4, -1, … 10 items]` | at most 17 items | a0 … an, lowest power first, degree up to 16 |
| `points` | list of integers | `[-24, -23, -22, -21, … 49 items]` | at most 256 items | integer points x to evaluate p at |

## Output

| Field | Type |
|---|---|
| `additions_each` | integer |
| `degree` | integer |
| `horner_additions` | integer |
| `horner_multiplications` | integer |
| `largest_difference` | integer |
| `nested` | [array] |
| `running_multiplications` | integer |
| `scratch_multiplications` | integer |
| `total_horner_multiplications` | integer |
| `total_running_multiplications` | integer |
| `total_scratch_multiplications` | integer |
| `values` | list of integers |

## Complexity

**n multiplications and n additions for degree n**

The count is exact, not a bound: a polynomial of degree n costs n multiplications and n additions at
every point, whatever the coefficients. At degree 16 that is 16 multiplications, against 31 when the
powers are carried along and 136 when each is computed from scratch. The number of points multiplies
all three alike.

## Learning objectives

- Nest a polynomial from its leading coefficient, so that one multiplication and one addition absorb each remaining coefficient.
- Read a row b_n … b_0 as the partial values of that nesting, the last of them p(x).
- Compare n multiplications with 2n − 1 when the powers are carried along and n(n + 1)/2 when each power is computed anew.

## Common misconceptions

- The powers of x must be known before the terms can be added; the nesting never forms a power of x on its own.
- Fewer multiplications mean a different result; over the integers all three methods give the same number.
- The coefficients are read from the constant term up; the loop starts at the leading one and ends at the constant.

## Exercises

- **add-before-multiplying** · Add the next coefficient before multiplying by x instead of after, then run it and read which properties the independent oracle names.
- **wrong-count** · Report the multiplications of the from-scratch method as Horner's. Every value stays right; which property still refuses the result?
- **check-lies** · The first broken loop with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/horner-evaluation) and run
the reference request below: x³ − 6x² + 11x − 6 is zero at 1, 2 and 3. Read a row of `nested` from
left to right as the values of the nesting. Then add a coefficient and watch Horner's count rise by
one while the from-scratch count rises by the new degree.

```json input
{"coefficients":[-6,11,-6,1],"points":[0,1,2,3,4]}
```

## What the independent oracle checks

- `values-match-power-sum`: the value at every point is the sum of a_k times x^k, each power raised on its own
- `nested-rows-replay`: every row starts at the leading coefficient, each next value is the one before times x plus the next coefficient, and it ends at p(x)
- `methods-agree`: the three methods differ nowhere: the arithmetic is exact
- `operation-counts`: n multiplications and n additions an evaluation, against 2n - 1 with carried powers and n(n + 1)/2 from scratch, and the totals over the points

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves, for its own loop over the integers, that Horner's rule gives the power sum at every point and that it takes n multiplications and n additions, and states each reference case to Lean; nothing proves that algorithm.rhai computes that model.

## Teaching notes

Have learners expand the brackets by hand for degree 3 before showing the loop, and ask where the
powers of x went. The first broken exercise adds before it multiplies: some values stay right by
chance (at x = 0 only zero comes out), so a single test point would miss it. The second leaves every
value right and reports a wrong count, which shows why a result is judged field by field. Integers
keep the arithmetic exact here; in floating point the methods round differently.

## Accessibility

The result is a table of numbers: one row per point with the nested values from the leading
coefficient to p(x). Nothing is said by colour alone. The plate draws the curve and, beside it, the
nested values of the current point as numbers; its readouts give the multiplications and additions
as text. The Step slider moves with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"coefficients":[3,-1,4,-1,5,-9,2,-6,5,1],"points":[-24,-23,-22,-21,-20,-19,-18,-17,-16,-15,-14,-13,-12,-11,-10,-9,-8,-7,-6,-5,-4,-3,-2,-1,0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24]}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.horner-evaluation) · [its plate](https://korczis.github.io/algoglyph/#/p/horner-evaluation) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/horner-evaluation?file=algorithms%2Fhorner-evaluation%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"coefficients":[3,-1,4,-1,5,-9,2,-6,5,1],"points":[-24,-23,-22,-21,-20,-19,-18,-17,-16,-15,-14,-13,-12,-11,-10,-9,-8,-7,-6,-5,-4,-3,-2,-1,0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24]}' \| just capabilities invoke algoglyph.horner-evaluation -` |
| HTTP | `POST /capabilities/algoglyph.horner-evaluation/invoke` (`just capabilities http`) |
| MCP | `algoglyph_horner-evaluation` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:c2a50d82ca46113becd3525c3e074a65a27ba8e51fca29f1c218393d1af21b79` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/horner-evaluation/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:a6331a78fe0919fab248c0744035ea03150f454d99623cd6b462dbf7f93aa2f4` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
