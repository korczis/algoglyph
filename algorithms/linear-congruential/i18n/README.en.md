---
# Derived by `node scripts/i18n.mjs --write` from algorithms/linear-congruential (i18n/*.md, algorithm.rhai, contract.json), algorithms/linear-congruential/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: linear-congruential
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Linear congruential generator

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/linear-congruential?file=algorithms%2Flinear-congruential%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

x ← (a·x + c) mod m from a seed, with the measurements the plate reads: the period by Brent's cycle detection, the spectral test for pairs and triples, and the uniformity of the stream.

## Motivation

Simulations, games and tests need numbers that look random and can be drawn again from the same
seed. One multiplication, one addition and one remainder give them, which is why this generator was
built into languages and libraries for decades. It is also the best place to see how a bad constant
ruins a good idea: RANDU was used for years before anyone looked at its triples.

## How it works

The start is the seed reduced mod m and, for a multiplicative generator (c = 0), made odd, as the plate does; a must be prime to m, so the map is a permutation and every seed lies on a cycle. `values` are the next `count` numbers. `period` is the length of that cycle, or `()` when Brent's search passes 2^20 steps. The spectral test works on the dual lattice of the consecutive tuples: `nu2_squared` is the squared length of the shortest nonzero (u1, u2) with u1 + a·u2 ≡ 0 (mod m′), by Gauss reduction, and `nu3_squared` that of the shortest (u1, u2, u3) with u1 + a·u2 + a²·u3 ≡ 0 (mod m′), by search over |ui| ≤ 40 (`()` past it), `normal` its vector; m′ is m, or m/4 for a multiplicative generator with a power-of-two modulus (Knuth). Lines of pairs lie 1/ν₂ apart and planes of triples 1/ν₃. `chi_square` is Pearson's χ² of the numbers scaled to [0, 1) over 16 equal bins and `serial_correlation` their lag-one correlation, in double precision, or `()` for numbers that do not vary. `steps` shows the first 24 draws: the number before, how many times m was taken off a·x + c, and the number left.

### Step by step

1. Reduce the seed modulo m; with no increment, make it odd.
2. Multiply the number by a and add c.
3. Take the remainder modulo m; that is the next number.
4. Repeat from step 2 for as many numbers as were asked for.
5. Measure the stream: the period, the shortest vectors of the spectral test, χ² and the correlation of neighbours.

Since a is prime to m, two different numbers never lead to the same next one, so every start lies on a cycle.

```math
x_{n+1} = (a\,x_n + c) \bmod m
```

The next number is a times the last one, plus the increment c, less every whole m in it.

## Assumptions

- m is an integer from 2 to 2^31, a one from 1 to m - 1 that is prime to m, c one from 0 to m - 1, seed one from 0 to 2^31 - 1 and count one from 2 to 65,536.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `a` | integer | `1365` | from 1, to 2147483647 | the multiplier, prime to m |
| `c` | integer | `1` | from 0, to 2147483647 | the increment, below m |
| `count` | integer | `4096` | from 2, to 65536 | numbers drawn |
| `m` | integer | `65536` | from 2, to 2147483648 | the modulus, at most 2^31 |
| `seed` | integer | `4242` | from 0, to 2147483647 |  |

## Output

| Field | Type |
|---|---|
| `chi_square` | number |
| `normal` | list of integers |
| `nu2_squared` | integer |
| `nu3_squared` | integer |
| `pair_vector` | list of integers |
| `period` | integer |
| `serial_correlation` | number |
| `start` | integer |
| `steps` | list of records (before, taken_off, value) |
| `test_modulus` | integer |
| `values` | list of integers |

## Complexity

**O(1) per number; period at most m**

A number costs the same however many came before, and the state is one word. The period is at most m,
since only m residues exist: 65,536 for the reference request. The measurements cost more than the
numbers; the search for the period stops after about a million draws, and a longer cycle is reported
as not found.

## Learning objectives

- Draw the next number by one multiplication, one addition and one remainder, and read in each row how often the modulus was taken off.
- Tell from the multiplier, the increment and the modulus whether every residue comes before the first repeats.
- Read the spectral test as the distance between the lines and planes that all pairs and triples lie on.

## Common misconceptions

- A large modulus gives a long period; a multiplier of small order repeats after 331 numbers even modulo 2^31 - 1.
- A full period makes the numbers good; RANDU's triples lie on a few planes although each number alone looks uniform.
- A stream that never changes is perfectly correlated; it does not vary, so its correlation is not defined.

## Exercises

- **forget-the-increment** · Leave the increment out of the draw, then run it and read which properties the independent oracle names.
- **correlation-of-a-constant** · Take away the guard for a stream that never changes. Rounding then makes up a correlation of 1 where there is none; which property refuses it?
- **check-lies** · The increment left out again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/linear-congruential) and run
the request below: modulo 16 all 16 residues appear before the first repeats, so `period` is 16.
Change `a` to 7 and run it again. Now a − 1 is not divisible by 4, the period falls, and some
residues never appear.

```json input
{"a":5,"c":3,"m":16,"seed":7,"count":16}
```

## What the independent oracle checks

- `numbers-follow-the-recurrence`: the start is the seed reduced, and every number is (a·x + c) mod m of the one before
- `period-is-the-first-return`: the period is the number of draws until the start comes back, or none within 2^19
- `pair-vector-is-shortest`: the pair vector satisfies its congruence and none is shorter
- `triple-vector-is-shortest`: the triple vector satisfies its congruence and none is shorter, or none is as short as 40
- `congruential-statistics`: χ² and the serial correlation are those of the numbers, from exact sums; numbers that do not vary have no correlation
- `draw-trace-replays`: the first rows show the number before, how many times the modulus was taken off, and the number left

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves, for its own step on the naturals, that every number lies below the modulus, that the toy generator has its full period of 256 and that RANDU's triples lie on planes, and states the numbers of each reference case to Lean; the periods, spectral lengths and statistics of the cases are not stated to it, and nothing proves that algorithm.rhai computes that model.

## Teaching notes

Let learners draw the cycle modulo 16 on paper before they see a formula for the full period. Then
show RANDU: each number alone passes, the triples lie on planes. The second broken exercise is a
fault this package once had, a correlation of 1 made up by rounding for a stream that never changes;
the package's own check missed it, and the exact sums of the independent oracle did not.

## Accessibility

The trace is a table with one row per draw: the number before, how many times the modulus was taken
off, and the number left. Nothing is said by colour alone. The plate shows pairs and triples as
points and gives the period, the distances of the spectral test, χ² and the correlation as text. The
Step slider moves with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"a":1365,"c":1,"count":4096,"m":65536,"seed":4242}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.linear-congruential) · [its plate](https://korczis.github.io/algoglyph/#/p/linear-congruential) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/linear-congruential?file=algorithms%2Flinear-congruential%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"a":1365,"c":1,"count":4096,"m":65536,"seed":4242}' \| just capabilities invoke algoglyph.linear-congruential -` |
| HTTP | `POST /capabilities/algoglyph.linear-congruential/invoke` (`just capabilities http`) |
| MCP | `algoglyph_linear-congruential` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:848257fca18d853427497938e00848c8e91bc6339ac49fce6904a8ad422312b2` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/linear-congruential/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:34df2d9d3aec40e848be379478cd66d44fabdce66e5a64b3e8c9ff759967b52a` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
