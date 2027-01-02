---
# Derived by `node scripts/i18n.mjs --write` from algorithms/strassen (i18n/*.md, algorithm.rhai, contract.json), algorithms/strassen/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: strassen
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Strassen's matrix multiplication

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/strassen?file=algorithms%2Fstrassen%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

C = A·B for two n × n integer matrices, n a power of two, by Strassen's seven products of quadrant sums in place of the eight quadrant products, applied recursively down to single entries with no cutoff.

## Motivation

Multiplying two matrices by the definition takes n³ multiplications, and for a long time nobody
expected less. In 1969 Volker Strassen showed that two 2 × 2 matrices need seven products, not eight,
and that the entries may themselves be matrices. Applied to blocks again and again this gives
n^2.807, and it opened the search for the true exponent, which is still not known.

## How it works

The seven products: M1 = (A11 + A22)(B11 + B22), M2 = (A21 + A22) B11, M3 = A11 (B12 − B22), M4 = A22 (B21 − B11), M5 = (A11 + A12) B22, M6 = (A21 − A11)(B11 + B12), M7 = (A12 − A22)(B21 + B22); then C11 = M1 + M4 − M5 + M7, C12 = M3 + M5, C21 = M2 + M4 and C22 = M1 − M2 + M3 + M6.

For n = 2^k that is exactly 7^k scalar multiplications, against n³ for the triple loop, and 6(7^k − 4^k) additions and subtractions: each level forms ten operand sums and eight combining sums of half-size quadrants, as the plate's meter counts them. The arithmetic is exact integer arithmetic, so `c` equals the triple loop's product entry by entry. `steps` has one row per depth of the recursion: 7 times as many calls each time, on blocks of half the side.

### Step by step

1. Split both operands into four quadrants of half the side.
2. Form ten sums and differences of quadrants, the factors of the seven products.
3. Compute M1 to M7, each by the same method; a single entry is multiplied directly.
4. Assemble the quadrants of C from the products with eight more additions and subtractions.

The terms that do not belong in a quadrant cancel, whatever the entries are, as long as every product keeps its A factor on the left.

```math
M_3 = A_{11}(B_{12} - B_{22}), \qquad M_5 = (A_{11} + A_{12})\,B_{22}, \qquad C_{12} = M_3 + M_5 = A_{11} B_{12} + A_{12} B_{22}
```

One quadrant as an example: in the sum of the third and the fifth product the two terms with A11 and B22
cancel, and the quadrant of the definition is left.

## Assumptions

- a and b are square matrices of the same side, a power of two up to 32, with integer entries within ±1,000,000.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `a` | [array] | `[[1, -4, 8, 0], [3, -4, -5, -2], [-3, 2, 4, 5], [2, 9, -3, 5]]` | at most 32 items | a square matrix as its rows, its side a power of two; every entry within ±1,000,000 |
| `b` | [array] | `[[7, -6, 3, -7], [-6, -5, -7, -6], [-7, -6, -1, -1], [1, 0, 8, -3]]` | at most 32 items | a square matrix of the same side as its rows; every entry within ±1,000,000 |

## Output

| Field | Type |
|---|---|
| `additions` | integer |
| `c` | [array] |
| `levels` | integer |
| `multiplications` | integer |
| `n` | integer |
| `steps` | list of records (additions, calls, depth, multiplications, size) |
| `triple_loop` | integer |

## Complexity

**7^lg n = n^2.807 multiplications, with more additions than the triple loop**

The counts are exact: 7^k multiplications and 6(7^k − 4^k) additions for side 2^k. At 32 × 32 that is
16,807 multiplications against 32,768 for the triple loop, but 94,698 additions as well. Doubling
the side costs seven times the multiplications, not eight; the gain pays off only for large blocks.

## Learning objectives

- Form the seven products of quadrant sums and assemble the four quadrants of C from them.
- Read each row as one depth of the recursion, with seven times the calls of the row above on half the side.
- Explain why seven products instead of eight give n^2.807 multiplications, and what the 18 extra block additions cost.

## Common misconceptions

- The factors of a product may be swapped as numbers may; matrices do not commute, so every product keeps A on the left.
- Fewer multiplications make it faster at every size; for small blocks the additions outweigh them, so practical code stops the recursion early.
- The method is approximate; over the integers it gives exactly the entries of the triple loop.

## Exercises

- **wrong-sign** · Add M5 to the top left quadrant instead of subtracting it, then run it and read which property the independent oracle names.
- **missed-additions** · Count 17 block additions a call instead of 18. The matrix stays right; which property refuses the result?
- **check-lies** · The wrong sign again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/strassen) and run the
reference request below. `steps` has two rows: one call on side 2 with 18 additions, then seven
multiplications of single entries. Swap `a` and `b` and see that the matrix changes, since matrices do
not commute, while the counts stay the same.

```json input
{"a":[[1,2],[3,4]],"b":[[5,6],[7,8]]}
```

## What the independent oracle checks

- `matrix-matches-row-by-column`: every entry is the row of A times the column of B
- `strassen-depth-rows-replay`: each depth has seven times the calls of the one above on half the side, and the rows add up to the totals
- `triple-loop-count`: the triple loop would make the side cubed multiplications

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves that the seven-product formula equals the ordinary product of 2 × 2 block matrices over every ring, the closed forms of both counts, and every reference case by the whole recursion; that the recursion is right at every size is not proved, and nothing proves that algorithm.rhai computes that model.

## Teaching notes

Expand one quadrant by hand, for example C12 = M3 + M5, and let learners see the terms cancel before
they trust the rest. The first broken exercise flips one sign, and the independent row-by-column
product refuses the matrix. The second leaves the matrix right and miscounts the additions, so only
the replay of the rows notices. Lean proves the seven-product formula for blocks over every ring.

## Accessibility

The trace is a table of numbers, one row per depth: how many calls, on what side, with how many
multiplications and additions. Nothing is said by colour alone. The plate computes the seven products
one per step, outlines the quadrants each one uses and names the product in text; its readouts give
the counts. The Step slider moves with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"a":[[1,-4,8,0],[3,-4,-5,-2],[-3,2,4,5],[2,9,-3,5]],"b":[[7,-6,3,-7],[-6,-5,-7,-6],[-7,-6,-1,-1],[1,0,8,-3]]}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.strassen) · [its plate](https://korczis.github.io/algoglyph/#/p/strassen) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/strassen?file=algorithms%2Fstrassen%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"a":[[1,-4,8,0],[3,-4,-5,-2],[-3,2,4,5],[2,9,-3,5]],"b":[[7,-6,3,-7],[-6,-5,-7,-6],[-7,-6,-1,-1],[1,0,8,-3]]}' \| just capabilities invoke algoglyph.strassen -` |
| HTTP | `POST /capabilities/algoglyph.strassen/invoke` (`just capabilities http`) |
| MCP | `algoglyph_strassen` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 2, `sha256:d7824ab4482500089b849e5c47c33ff70d15c1273520e213fea4c29dbbf1c99b` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/strassen/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:d8a52c5094d30bf4d62d10e604c95cab4aaf8e26dc37255810d365e849769b33` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
