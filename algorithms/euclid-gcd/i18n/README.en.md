---
# Derived by `node scripts/i18n.mjs --write` from algorithms/euclid-gcd (i18n/*.md, algorithm.rhai, contract.json), algorithms/euclid-gcd/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: euclid-gcd
locale: en
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Euclid's algorithm

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/euclid-gcd?file=algorithms%2Feuclid-gcd%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.5); not yet reviewed by a person.

The greatest common divisor of two positive integers by repeated remainder: replace the pair (a, b) with (b, a mod b) until the remainder is zero; the last divisor is the answer.

## Motivation

The greatest common divisor reduces fractions, finds the period of two repeating events and sits
inside modular inverses, so every number system that divides needs it. Listing the divisors of two
twelve-digit numbers is hopeless; Euclid's remainder step finds the answer in at most sixty
divisions. It is also the oldest algorithm still in everyday use, and its running time is the
first place the Fibonacci numbers appear as a worst case.

## How it works

Each row of `steps` is one division, a = q·b + r. The count of divisions grows with the number of digits, not with the numbers: consecutive Fibonacci numbers are the slowest pairs (Lamé).

### Step by step

1. Start with the pair `(a, b)`. If `a < b` the first division has quotient 0 and only swaps them.
2. While `b` is not zero, divide `a` by it, with the quotient `q` and the remainder `r`.
3. Replace the pair by `(b, r)`: a common divisor of `a` and `b` divides `r`, so the pair has the same divisors.
4. When the remainder is zero, the last divisor `a` is the greatest common divisor.

Each division makes the second number strictly smaller, so the loop ends.

```math
a = q\,b + r, \quad 0 \le r < b, \qquad \gcd(a, b) = \gcd(b, r)
```

A division splits a into q whole b and a remainder r smaller than b. The pair b and r has the same
greatest common divisor as a and b.

## Assumptions

- a and b are integers from 1 to 10^12, the package's declared bounds.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `a` | integer | `1071` | from 1, to 1000000000000 |  |
| `b` | integer | `462` | from 1, to 1000000000000 |  |

## Output

| Field | Type |
|---|---|
| `divisions` | integer |
| `gcd` | integer |
| `steps` | list of records (a, b, q, r) |

## Complexity

**O(log min(a, b)) divisions; at most five per decimal digit of the smaller input (Lamé)**

The bound counts divisions, not seconds. The remainder at least halves every two steps, so the
count grows with the number of digits, never with the size of the numbers: at most five divisions
per decimal digit of the smaller input (Lamé). Consecutive Fibonacci numbers are the slowest pair,
because every quotient is 1: F59 and F58, twelve digits, take 57 divisions.

## Learning objectives

- Replace (a, b) by (b, a mod b) until the remainder is zero, and read the last divisor as the gcd.
- See each row as a = q*b + r with 0 <= r < b, and why a common divisor of a and b divides r.
- Know that the number of divisions grows with the digits, not the size (Lame), slowest on Fibonacci pairs.

## Common misconceptions

- The larger number must come first; if a < b the first division has q = 0 and only swaps them.
- The quotients matter to the answer; only the remainders do, the quotients are the continued fraction.
- Fewer digits always means fewer divisions; consecutive Fibonacci numbers are the worst case for their size.

## Exercises

- **wrong-quotient** · Break the quotient so a row no longer satisfies a = q*b + r, then run it and read which property the independent oracle names. The gcd is still right.
- **check-lies** · The same broken quotient with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/euclid-gcd), choose **Step**
and run the reference request below: three divisions. Then swap the two numbers and see the first
row swap them back (quotient 0). Finally try the Fibonacci pair 956722026041 and 591286729879 and
count 57 rows.

```json input
{"a":1071,"b":462}
```

## What the independent oracle checks

- `gcd-matches-binary-gcd`: the answer is the gcd Stein's binary algorithm computes
- `gcd-divides-both`: the answer divides both numbers
- `division-rows-replay`: every row is a = q*b + r with 0 <= r < b, and the rows chain (a, b) to (b, r) from the input
- `divisions-match-rows`: divisions is the number of rows, and the gcd is the last divisor
- `lame-bound`: at most five divisions per decimal digit of the smaller input, plus the one that swaps a < b

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves termination, euclid = gcd, the Bezout identity and the soundness of the check certificate for its own model, and states each reference case to Lean; nothing proves that algorithm.rhai computes that model.

## Teaching notes

Ask learners to predict the number of divisions before each run, and why swapping the operands costs
exactly one more. The first broken exercise changes the quotient so a row no longer satisfies
a = q·b + r while the answer stays right: the independent oracle names the row property, which shows
that a correct answer does not prove a correct trace. Lean proves a model of the algorithm and states
the eight reference cases; the script itself is checked by the tests and the oracle, and that
difference is worth saying aloud.

## Accessibility

The picture lists one row per division as text, a = q × b + r, with a bar for the remainder against
the divisor, green when it is zero. Nothing is said by colour alone: each row is a line of numbers and
a caption under the picture names the division the slider is at. The result's `steps` hold the same
rows as data, so a screen reader can follow the algorithm division by division. The Step slider moves
with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"a":1071,"b":462}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.euclid-gcd) · [its plate](https://korczis.github.io/algoglyph/#/p/euclid-gcd) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/euclid-gcd?file=algorithms%2Feuclid-gcd%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"a":1071,"b":462}' \| just capabilities invoke algoglyph.euclid-gcd -` |
| HTTP | `POST /capabilities/algoglyph.euclid-gcd/invoke` (`just capabilities http`) |
| MCP | `algoglyph_euclid-gcd` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:6c68bace64bbcefa22cdb30069d2a605607040e7041634beb0afe36deddc99f1` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/euclid-gcd/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:70df22cb6d5ec33feaa95c6924ad07a5ecb25df8e44d476c0956d2bc4bc695e5` |
| The prose of this document | Draft: written by agent (Claude Opus 5.5) |
