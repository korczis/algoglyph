---
# Derived by `node scripts/i18n.mjs --write` from algorithms/karatsuba (i18n/*.md, algorithm.rhai, contract.json), algorithms/karatsuba/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: karatsuba
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Polynomial multiplication by divide and conquer

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/karatsuba?file=algorithms%2Fkaratsuba%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

Karatsuba's product of two coefficient lists: split both factors in half, x = x0 + x1·t^h, and recurse on three half-size products, x0·y0, x1·y1 and (x0 + x1)(y0 + y1), from which the middle term follows by two subtractions; four would be the schoolbook method.

## Motivation

Multiplying two long numbers or polynomials by hand takes every pair of digits: twice the length,
four times the work. In 1960 Anatoly Karatsuba found that three half-size products are enough where
the schoolbook method takes four, which was the first proof that multiplication can grow more slowly
than the square of the length. Libraries for large integers still use it between the schoolbook
method and the Fourier methods.

## How it works

Coefficients are listed lowest power first. Both factors are padded with zeros to the same power of two n = 2^k, so the recursion reaches single coefficients after k levels and costs exactly 3^k multiplications, against the schoolbook method's len(a)·len(b). A call on s coefficients counts s additions to form the two operand sums and five per coefficient of its s − 1 long sub-products when combining them, 6s − 5 in all, as the plate's meter does. With decimal digits as coefficients (each 0 to 9) the product, carried, is the product of the two integers they spell, `integer`, least significant digit first in the lists. `steps` has one row per depth of the recursion, from the whole factors down to single coefficients: 3 times as many calls each time, of half the size.

### Step by step

1. Pad both factors with zeros to the same power of two, n = 2^k.
2. A factor of one coefficient is multiplied directly.
3. Otherwise split both in half, into `x0`, `x1` and `y0`, `y1`.
4. Recurse three times: `x0·y0`, `x1·y1` and `(x0 + x1)·(y0 + y1)`.
5. The middle term is the third product less the other two; add the three parts at offsets 0, h and 2h.
6. With decimal digits as coefficients, carry the result into the integer it spells.

The third product holds all four products of the halves, so taking away the first two leaves exactly the middle term.

```math
x = x_0 + x_1 t^h, \qquad y = y_0 + y_1 t^h
```

Each factor is a low half and a high half that stands h places further up.

```math
(x_0 + x_1)(y_0 + y_1) - x_0 y_0 - x_1 y_1 = x_0 y_1 + x_1 y_0
```

The third product less the other two is the middle term.

## Assumptions

- a and b each hold 1 to 256 integers within ±1,000,000, lowest power first.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `a` | list of integers | `[5, 2, 9, 5, … 8 items]` | at most 256 items | coefficients of the first factor, lowest power first, each within ±1,000,000 |
| `b` | list of integers | `[3, 5, 7, 7, … 8 items]` | at most 256 items | coefficients of the second factor, lowest power first, each within ±1,000,000 |

## Output

| Field | Type |
|---|---|
| `additions` | integer |
| `integer` | text |
| `levels` | integer |
| `multiplications` | integer |
| `n` | integer |
| `product` | list of integers |
| `schoolbook` | integer |
| `steps` | list of records (additions, calls, depth, multiplications, size) |

## Complexity

**3^lg n = n^1.585 multiplications for n coefficients**

The count is exact: 3^k multiplications for 2^k coefficients, so doubling the length triples the
work where the schoolbook method quadruples it. For 32 coefficients that is 243 against 1,024. The
additions grow as well, `6s − 5` in every call on s coefficients, and for short factors they outweigh
the saving; that is why libraries switch to the schoolbook method below a threshold.

## Learning objectives

- Split both factors in half and find the middle coefficients from three half-size products instead of four.
- Read each row as one depth of the recursion, with three times the calls of the row above on half the size.
- Explain why the number of multiplications is 3^k for 2^k coefficients, and that the saving is paid for with additions.

## Common misconceptions

- The middle term needs two products of its own; one product of the two sums and two subtractions give it.
- Fewer multiplications mean less work at every size; for short factors the extra additions cost more than they save.
- The coefficients are digits, so they must carry; the product of polynomials has no carry, and carrying is a separate last step.

## Exercises

- **forget-a-subtraction** · Leave the high product inside the middle term, then run it and read which properties the independent oracle names.
- **drop-a-carry** · Carry the digits without adding what the column before passed on. The coefficients stay right; which property refuses the integer?
- **check-lies** · The first broken product with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/karatsuba) and run the
reference request below, two factors of eight decimal digits. Read `steps` from the top: 1, 3, 9 and
27 calls on 8, 4, 2 and 1 coefficients. Then add a ninth digit to one factor: both are padded to 16,
and the multiplications triple at once.

```json input
{"a":[5,2,9,5,6,2,2,4],"b":[3,5,7,7,6,9,3,7]}
```

## What the independent oracle checks

- `product-matches-convolution`: the coefficients are those of the schoolbook convolution
- `carried-integer-is-the-product`: with decimal digits as coefficients the carried integer is the product of the two integers, and it is empty otherwise
- `karatsuba-depth-rows-replay`: each depth has three times the calls of the one above on half the size, and the rows add up to the totals
- `schoolbook-count`: the schoolbook count is the product of the two lengths

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves, for its own recursion on integer lists, that the product has the value of the two factors multiplied at every integer x, that it takes 3^k multiplications and the closed form of the additions, and states each reference case to Lean at one large x; nothing proves that algorithm.rhai computes that model.

## Teaching notes

Let learners multiply 99 by 99 with four products first and then look for the one that can be saved.
The first broken exercise leaves the high product inside the middle term, so both the coefficients
and the integer are wrong. The second loses only the carry: the coefficients stay right, which shows
that carrying is a separate step. Lean proves the recursion for a model; the script itself is checked
by tests and by the independent convolution.

## Accessibility

The trace is a table of numbers, one row per depth: how many calls, on how many coefficients, with
how many multiplications and additions. Nothing is said by colour alone. The plate plays the calls in
the order they finish and writes the coefficients of each product as numbers; its readouts give the
counts as text. The Step slider moves with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"a":[5,2,9,5,6,2,2,4],"b":[3,5,7,7,6,9,3,7]}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.karatsuba) · [its plate](https://korczis.github.io/algoglyph/#/p/karatsuba) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/karatsuba?file=algorithms%2Fkaratsuba%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"a":[5,2,9,5,6,2,2,4],"b":[3,5,7,7,6,9,3,7]}' \| just capabilities invoke algoglyph.karatsuba -` |
| HTTP | `POST /capabilities/algoglyph.karatsuba/invoke` (`just capabilities http`) |
| MCP | `algoglyph_karatsuba` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:34d0906384616b7df5e45282e2c28b9aaf4e1c5cbb6f82625ea82b464ddc1f67` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/karatsuba/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:b6d9b6c035a16dacc3a53e93897a92d300a649fd135823e9e1fd4dbfa5a50ab4` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
