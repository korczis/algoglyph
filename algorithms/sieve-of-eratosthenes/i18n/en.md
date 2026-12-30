---
schema: algoglyph.i18n/v1
id: sieve-of-eratosthenes
locale: en
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
---

## motivation

The sieve of Eratosthenes finds every prime up to n without dividing once: it only steps through
multiples and crosses them out. It is more than two thousand years old and still the way to list the
primes of a range, and it is the first place a learner meets an algorithm whose cost, about
n·ln ln n crossings, grows only slightly faster than its input. It also shows where the work goes:
a composite with several small prime factors is crossed once by each of them, the repeated work that
the linear sieve was later designed to avoid.

## steps

1. Write down the numbers from 2 to n; none is crossed out yet.
2. Take the smallest number p that is not crossed out and is larger than the last prime taken: it is prime.
3. Cross out the multiples of p from p² on, p² + p, p² + 2p and so on up to n; the smaller multiples have a smaller prime factor and are already crossed.
4. Repeat while p² ≤ n; once p² passes n no number left has a factor that has not been used.
5. Every number from 2 to n still standing is prime; count them as you go to get π(x) at every x.

## complexity-interpretation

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

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/sieve-of-eratosthenes), choose
**Step** and run the reference request below, then read each crossing row: the prime and how many of
its multiples it crossed from its square on. Add the rows and compare with the crossings, then with
the 74 composites from 4 to 100. Finally set n to a square, such as 121, and see the row of 11 appear.

```json input
{"n":100}
```

## teaching

Ask learners to compute ⌊n/p⌋ − p + 1 for each prime up to √n by hand before running it, then add
the numbers and compare the sum with `crossings`. The broken exercises are chosen so that the output
can still look right: starting each prime at 2p instead of p² lists the same primes, so a check
of the primes alone would pass, while the package's own check and the independent oracle both refuse
the crossing count. Say aloud what the Lean file proves: that its own list model of the sieve lists exactly the
primes up to n by trial division, not that this Rhai computes that model, nor anything about its
crossings; the Rhai is conformance-tested by the oracle and the reference cases.

## accessibility

The picture draws one bar per prime whose square is at most n, as long as the number of multiples
it crossed, against the longest bar, which belongs to 2. Nothing is said by colour alone, as the
caption under the picture gives the prime, its position among the crossing primes, the multiples it
crossed and the square it started from as words and numbers. The result's `by_prime` holds the same
rows as data, so a screen reader can follow the sieve prime by prime. The Step slider moves with the
arrow keys.

## objective.read-the-readouts

Read Primes found and Crossings at N = 200: 46 primes and 232 crossings, more than the 153 composites, because a composite is crossed once by each prime factor whose square it reaches.

## objective.start-at-the-square

Explain why each prime p starts crossing at p², and why the sieve can stop once p² passes N.

## objective.count-one-prime

Count the crossings of one prime as ⌊N/p⌋ − p + 1 and add them up over the primes up to √N.

## misconception.crossed-once

The sieve crosses every composite exactly once; a composite with several small prime factors is crossed once by each of them, which is the repeated work a linear sieve avoids.
