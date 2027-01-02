---
# Derived by `node scripts/i18n.mjs --write` from algorithms/pcg-random (i18n/*.md, algorithm.rhai, contract.json), algorithms/pcg-random/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: pcg-random
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# PCG random number generator

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/pcg-random?file=algorithms%2Fpcg-random%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

PCG32 (O'Neill, PCG-XSH-RR 64/32): a 64-bit linear congruential state whose output is permuted. The state steps by one multiplication and one addition modulo 2^64. A word is read from the state before the step: its high bits are folded down, 32 bits are taken, and the top five bits say how far those are turned to the right.

## Motivation

A drawing, a shuffle or a simulation often needs numbers that look random, and just as often it must
come out the same tomorrow and on another machine. A generator does that: from a seed it computes a
sequence nobody would take for a pattern. The simplest one, a multiplication and an addition, has low
bits that repeat every few steps. PCG keeps the step and hides the weakness, at the cost of a few
more operations.

## How it works

The four calls of the reference implementation are here: `seed` and `stream` start it, `skip` jumps over that many words by repeated squaring, and a `bound` other than 0 gives numbers below it, without the bias a plain remainder has: words below the threshold are thrown away.

Rhai's integers have a sign and stop at an overflow, so the state is two halves of 32 bits and products go through pieces of 16. The trace tells about the first 24 words at most.

### Step by step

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

## Assumptions

- seed, stream and skip are integers from 0 to 2^53 - 1, bound one from 0 to 2^32 - 1, where 0 asks for whole 32-bit words, and count one from 1 to 1024.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `bound` | integer | `0` | from 0, to 4294967295 | numbers from 0 to one less than this; 0 gives whole 32-bit words |
| `count` | integer | `6` | from 1, to 1024 | how many numbers |
| `seed` | integer | `42` | from 0, to 9007199254740991 | where in its stream it starts |
| `skip` | integer | `0` | from 0, to 9007199254740991 | words to jump over first |
| `stream` | integer | `54` | from 0, to 9007199254740991 | which of the sequences |

## Output

| Field | Type |
|---|---|
| `state_high` | integer |
| `state_low` | integer |
| `steps` | list of records (folded, outcome, state_high, state_low, turn, word) |
| `threshold` | integer |
| `thrown_away` | integer |
| `values` | list of integers |
| `words` | integer |

## Complexity

**one 64-bit multiplication and addition, a few shifts and one rotation per word; jumping over n words takes about log2 n doublings**

A word costs the same whatever came before it: one 64-bit multiplication, one addition, a few shifts
and a rotation. A bound throws away fewer than half of the words on average, and none when it is a power of
two. A jump costs about as many doublings as the number of skipped words has binary digits, at most
53 here, so entering the sequence a billion words on is as quick as reading a few dozen of them.

## Learning objectives

- Step a 64-bit state by one multiplication and one addition, and read a word from it that hides the weakness of its low bits.
- Say why the plain remainder favours small numbers, and how throwing some words away makes every number equally likely.
- Jump over any number of words by doubling the step, instead of taking them one by one.

## Common misconceptions

- A generator that passes statistical tests is fit for keys and passwords; this one can be predicted from its output, and nothing secret may come from it.
- Two streams of one seed are independent; without the output permutation, one sequence of states is the other shifted by a constant, or negated and shifted, so nothing may rest on their independence.
- Taking the remainder by the bound is fair; unless the bound divides 2^32, the smallest numbers get one word more than the others.

## Exercises

- **forget-the-turn** · Give the folded bits without turning them. Read which word of the trace shows it first, and which two properties the independent oracle names.
- **plain-remainder** · Keep every word and take the remainder at once. With a bound of two thirds of the range the first half of the numbers comes twice as often; find the first number that differs.
- **even-increment** · Leave the last bit of the increment out, so it is even. The state still moves, but the promise that it passes every value before it repeats is gone, and the words are others.
- **check-lies** · The turn left out again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses the answer.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/pcg-random), choose **Step**
and run the reference request below. The six words are those the author's own demo prints, a15c02b7
first. Then set `skip` to 1 and see the list begin with the second, and set `bound` to 6 for a die.

```json input
{"seed":42,"stream":54,"skip":0,"bound":0,"count":6}
```

## What the independent oracle checks

- `words-by-closed-form`: every number is the one the closed form gives for its place, found without the words before it
- `fair-threshold`: the words thrown away are those below 2^32 modulo the bound, so every number below the bound keeps equally many, and they are counted
- `end-state-by-closed-form`: the state left behind is the one the closed form gives after the skipped and the read words, so a caller can go on from it
- `word-trace-replays`: the first words of the trace show the state, the fold, the turn and the outcome the closed form gives

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves, for a model over 64-bit words that wrap, that a step can be undone, that the jump by doubling lands where that many single steps do, that every stream with an odd increment passes 2^64 different states before one comes again, and that the words kept are a whole number of times the bound; it states each reference case to Lean. Nothing proves that algorithm.rhai, which keeps the state in two halves, computes this model, nor anything about how random the words look.

## Teaching notes

Look at the plate first: the stripes on the left are the state's low bits, and nobody needs the
theory to see them. Then ask where they went on the right. The first broken exercise leaves out the
turn, the second takes the plain remainder; the second is the more instructive, because its numbers
still look random and only a count shows that the small ones come twice as often. Say plainly that
looking random is not being secret: whoever sees a few words can work out the rest.

## Accessibility

The trace is a table with one row per word: the state in two hexadecimal halves, the folded bits, the
turn and the word, and in words whether it was kept or thrown away. The plate draws set and clear
bits in two tones, one row per word, and writes the state and the word of the current row as text
under the picture. The Step slider moves with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"bound":0,"count":6,"seed":42,"skip":0,"stream":54}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.pcg-random) · [its plate](https://korczis.github.io/algoglyph/#/p/pcg-random) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/pcg-random?file=algorithms%2Fpcg-random%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"bound":0,"count":6,"seed":42,"skip":0,"stream":54}' \| just capabilities invoke algoglyph.pcg-random -` |
| HTTP | `POST /capabilities/algoglyph.pcg-random/invoke` (`just capabilities http`) |
| MCP | `algoglyph_pcg-random` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:3d8fa19f54d3213474efa3ef277d69c954726dfd6ad9c81ca6318ebf9af79552` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/pcg-random/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:6546ff6bb4b273308e13084f37b547a7dd0160345f72c3990cc9bbb3f3614b1e` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
