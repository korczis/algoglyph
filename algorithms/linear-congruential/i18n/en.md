---
schema: algoglyph.i18n/v1
id: linear-congruential
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

Simulations, games and tests need numbers that look random and can be drawn again from the same
seed. One multiplication, one addition and one remainder give them, which is why this generator was
built into languages and libraries for decades. It is also the best place to see how a bad constant
ruins a good idea: RANDU was used for years before anyone looked at its triples.

## steps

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

## complexity-interpretation

A number costs the same however many came before, and the state is one word. The period is at most m,
since only m residues exist: 65,536 for the reference request. The measurements cost more than the
numbers; the search for the period stops after about a million draws, and a longer cycle is reported
as not found.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/linear-congruential) and run
the request below: modulo 16 all 16 residues appear before the first repeats, so `period` is 16.
Change `a` to 7 and run it again. Now a − 1 is not divisible by 4, the period falls, and some
residues never appear.

```json input
{"a":5,"c":3,"m":16,"seed":7,"count":16}
```

## teaching

Let learners draw the cycle modulo 16 on paper before they see a formula for the full period. Then
show RANDU: each number alone passes, the triples lie on planes. The second broken exercise is a
fault this package once had, a correlation of 1 made up by rounding for a stream that never changes;
the package's own check missed it, and the exact sums of the independent oracle did not.

## accessibility

The trace is a table with one row per draw: the number before, how many times the modulus was taken
off, and the number left. Nothing is said by colour alone. The plate shows pairs and triples as
points and gives the period, the distances of the spectral test, χ² and the correlation as text. The
Step slider moves with the arrow keys.

## objective.one-draw

Draw the next number by one multiplication, one addition and one remainder, and read in each row how often the modulus was taken off.

## objective.full-period

Tell from the multiplier, the increment and the modulus whether every residue comes before the first repeats.

## objective.spectral-test

Read the spectral test as the distance between the lines and planes that all pairs and triples lie on.

## misconception.large-modulus

A large modulus gives a long period; a multiplier of small order repeats after 331 numbers even modulo 2^31 - 1.

## misconception.full-period-is-enough

A full period makes the numbers good; RANDU's triples lie on a few planes although each number alone looks uniform.

## misconception.constant-correlates

A stream that never changes is perfectly correlated; it does not vary, so its correlation is not defined.
