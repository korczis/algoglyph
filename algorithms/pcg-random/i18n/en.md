---
schema: algoglyph.i18n/v1
id: pcg-random
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

A drawing, a shuffle or a simulation often needs numbers that look random, and just as often it must
come out the same tomorrow and on another machine. A generator does that: from a seed it computes a
sequence nobody would take for a pattern. The simplest one, a multiplication and an addition, has low
bits that repeat every few steps. PCG keeps the step and hides the weakness, at the cost of a few
more operations.

## steps

1. Make the increment from the stream: twice its number and one more, so it is always odd.
2. Start the state: a step from 0, the seed added, another step.
3. Jump over the skipped words: double the step again and again, and take those doublings that make up the number.
4. Read a word from the state: fold its high bits down over the others, take 32 bits, and turn them to the right by the number in the top five.
5. Step the state: multiply, add the increment, keep 64 bits.
6. With a bound, throw the word away if it lies below the threshold, `2^32 mod bound`; otherwise its remainder is the number.
7. Go on from step 4 until there are enough numbers.

```math
c = 2k + 1, \qquad s \leftarrow (a\,s + c) \bmod 2^{64}
```

The increment c comes from the number k of the stream and is always odd. A step multiplies the state s
by the constant a, adds c and keeps 64 bits.

## complexity-interpretation

A word costs the same whatever came before it: one 64-bit multiplication, one addition, a few shifts
and a rotation. A bound throws away fewer than half of the words on average, and none when it is a power of
two. A jump costs about as many doublings as the number of skipped words has binary digits, at most
53 here, so entering the sequence a billion words on is as quick as reading a few dozen of them.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/pcg-random), choose **Step**
and run the reference request below. The six words are those the author's own demo prints, a15c02b7
first. Then set `skip` to 1 and see the list begin with the second, and set `bound` to 6 for a die.

```json input
{"seed":42,"stream":54,"skip":0,"bound":0,"count":6}
```

## teaching

Look at the plate first: the stripes on the left are the state's low bits, and nobody needs the
theory to see them. Then ask where they went on the right. The first broken exercise leaves out the
turn, the second takes the plain remainder; the second is the more instructive, because its numbers
still look random and only a count shows that the small ones come twice as often. Say plainly that
looking random is not being secret: whoever sees a few words can work out the rest.

## accessibility

The trace is a table with one row per word: the state in two hexadecimal halves, the folded bits, the
turn and the word, and in words whether it was kept or thrown away. The plate draws set and clear
bits in two tones, one row per word, and writes the state and the word of the current row as text
under the picture. The Step slider moves with the arrow keys.

## objective.step-and-read

Step a 64-bit state by one multiplication and one addition, and read a word from it that hides the weakness of its low bits.

## objective.fair-bound

Say why the plain remainder favours small numbers, and how throwing some words away makes every number equally likely.

## objective.jump

Jump over any number of words by doubling the step, instead of taking them one by one.

## misconception.fit-for-secrets

A generator that passes statistical tests is fit for keys and passwords; this one can be predicted from its output, and nothing secret may come from it.

## misconception.independent-streams

Two streams of one seed are independent; without the output permutation, one sequence of states is the other shifted by a constant, or negated and shifted, so nothing may rest on their independence.

## misconception.fair-remainder

Taking the remainder by the bound is fair; unless the bound divides 2^32, the smallest numbers get one word more than the others.
