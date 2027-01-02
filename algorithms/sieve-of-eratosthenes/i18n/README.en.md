---
# Derived by `node scripts/i18n.mjs --write` from algorithms/sieve-of-eratosthenes (i18n/*.md, algorithm.rhai, contract.json), algorithms/sieve-of-eratosthenes/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: sieve-of-eratosthenes
locale: en
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Sieve of Eratosthenes

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/sieve-of-eratosthenes?file=algorithms%2Fsieve-of-eratosthenes%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.5); not yet reviewed by a person.

Every prime up to n: walk the numbers from 2, and for each one not yet crossed out, cross out its multiples from its square on. What is left standing is prime.

## Motivation

The sieve of Eratosthenes finds every prime up to n without dividing once: it only steps through
multiples and crosses them out. It is more than two thousand years old and still the way to list the
primes of a range, and it is the first place a learner meets an algorithm whose cost, about
n·ln ln n crossings, grows only slightly faster than its input. It also shows where the work goes:
a composite with several small prime factors is crossed once by each of them, the repeated work that
the linear sieve was later designed to avoid.

## How it works

`crossings` counts every cross-out, a number crossed again by a second prime included; it grows like n·ln ln n. `pi` is the prime-counting function, π(x) at every x from 0 to n.

### Step by step

1. Write down the numbers from 2 to n; none is crossed out yet.
2. Take the smallest number p that is not crossed out and is larger than the last prime taken: it is prime.
3. Cross out the multiples of p from p² on, p² + p, p² + 2p and so on up to n; the smaller multiples have a smaller prime factor and are already crossed.
4. Repeat while p² ≤ n; once p² passes n no number left has a factor that has not been used.
5. Every number from 2 to n still standing is prime; count them as you go to get π(x) at every x.

## Assumptions

- n is an integer from 2 to 200000, the package's declared bounds.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `n` | integer | `100` | from 2, to 200000 |  |

## Output

| Field | Type |
|---|---|
| `by_prime` | list of records (crossed, prime) |
| `count` | integer |
| `crossings` | integer |
| `pi` | list of integers |
| `primes` | list of integers |

## Complexity

**Θ(N log log N) crossings**

The bound counts crossings. A prime p crosses its multiples from p² to n, ⌊n/p⌋ − p + 1 of them, so
the total is the sum of ⌊n/p⌋ − p + 1 over the primes p up to √n: 232 at n = 200 and 806 at n = 600,
more than the 153 and 490 composites, because a composite is crossed once by each prime factor whose
square it reaches. The sum of 1/p over the primes grows like ln ln n, which gives the Θ(n log log n)
crossings, close to linear for every n a computer can store.

```math
C(n) = \sum_{p \le \sqrt{n}} \left( \left\lfloor \frac{n}{p} \right\rfloor - p + 1 \right)
```

The crossings C are added up over the primes p up to the root of n, each with its multiples from its
square to n.

## Learning objectives

- Read Primes found and Crossings at N = 200: 46 primes and 232 crossings, more than the 153 composites, because a composite is crossed once by each prime factor whose square it reaches.
- Explain why each prime p starts crossing at p², and why the sieve can stop once p² passes N.
- Count the crossings of one prime as ⌊N/p⌋ − p + 1 and add them up over the primes up to √N.

## Common misconceptions

- The sieve crosses every composite exactly once; a composite with several small prime factors is crossed once by each of them, which is the repeated work a linear sieve avoids.

## Exercises

- **count-the-crossings** · Before you run it, list the primes up to √100 and count the multiples each one crosses from its square to 100; then run it and read every crossing row against your counts.
- **start-at-twice-p** · Start each prime's crossing at 2p instead of p². The primes do not change; run it and read which counts the independent oracle refuses, and why a check of the primes alone would not notice.
- **stop-before-n** · Stop each prime's crossing one short, before it reaches n itself. Run it on n = 100 and read which number survives as a false prime.
- **count-one-as-prime** · Let the running count of primes take 1 in as well. The list of primes is right; run it and read which table the oracle refuses.
- **check-lies** · Start the sieve at 3, so 2 never crosses anything, and rewrite check() to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/sieve-of-eratosthenes), choose
**Step** and run the reference request below, then read each crossing row: the prime and how many of
its multiples it crossed from its square on. Add the rows and compare with the crossings, then with
the 74 composites from 4 to 100. Finally set n to a square, such as 121, and see the row of 11 appear.

```json input
{"n":100}
```

## What the independent oracle checks

- `sieve-primes-by-trial-division`: the primes are exactly the numbers from 2 to n that trial division finds prime, in ascending order
- `sieve-count-is-pi`: the count is π(n), the number of primes up to n by trial division
- `sieve-pi-table`: the table holds π(x) for every x from 0 to n, a running count of the primes by trial division
- `sieve-crossings-closed-form`: the crossings are Σ (⌊n/p⌋ − p + 1) over the primes p with p² ≤ n: each prime crosses its multiples from p² on
- `sieve-crossing-rows`: one typed row per prime p with p² ≤ n, in ascending order, crossing ⌊n/p⌋ − p + 1 multiples, and the rows sum to the crossings

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves that its own list model of the sieve, which takes the first number left as a prime and strikes out its multiples, lists exactly the primes up to n by trial division, in strictly ascending order, and states each reference case to Lean; nothing proves that algorithm.rhai computes that model, nor its crossings from p², their count or the table pi.

## Teaching notes

Ask learners to compute ⌊n/p⌋ − p + 1 for each prime up to √n by hand before running it, then add
the numbers and compare the sum with `crossings`. The broken exercises are chosen so that the output
can still look right: starting each prime at 2p instead of p² lists the same primes, so a check
of the primes alone would pass, while the package's own check and the independent oracle both refuse
the crossing count. Say aloud what the Lean file proves: that its own list model of the sieve lists exactly the
primes up to n by trial division, not that this Rhai computes that model, nor anything about its
crossings; the Rhai is conformance-tested by the oracle and the reference cases.

## Accessibility

The picture draws one bar per prime whose square is at most n, as long as the number of multiples
it crossed, against the longest bar, which belongs to 2. Nothing is said by colour alone, as the
caption under the picture gives the prime, its position among the crossing primes, the multiples it
crossed and the square it started from as words and numbers. The result's `by_prime` holds the same
rows as data, so a screen reader can follow the sieve prime by prime. The Step slider moves with the
arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"n":100}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.sieve-of-eratosthenes) · [its plate](https://korczis.github.io/algoglyph/#/p/sieve-of-eratosthenes) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/sieve-of-eratosthenes?file=algorithms%2Fsieve-of-eratosthenes%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"n":100}' \| just capabilities invoke algoglyph.sieve-of-eratosthenes -` |
| HTTP | `POST /capabilities/algoglyph.sieve-of-eratosthenes/invoke` (`just capabilities http`) |
| MCP | `algoglyph_sieve-of-eratosthenes` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 2, `sha256:b3c39edf4a6896efe7e4f0005d14712c254d9c8ef4795519f30a3eacce81463d` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/sieve-of-eratosthenes/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:27d26d4dcf1bd94e3cabe334b0d88e92244d7af0e0072332f7e5480d3f062125` |
| The prose of this document | Draft: written by agent (Claude Opus 5.5) |
