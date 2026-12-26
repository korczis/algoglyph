---
id: pcg-random
title: PCG random number generator
aliases:
  - pcg32
  - PCG-XSH-RR
taxonomy: numerics/random
status: live
engine: custom
schema: algoglyph.entry/v2
sources:
  - id: oneill-2014-pcg
    ref: "PCG-XSH-RR, 64 bits of state and 32 of output, with its streams and jumping ahead"
    purpose: algorithm-reference
tags:
  - prng
  - random
  - pcg
related:
  - linear-congruential
  - additive-congruential
interaction: "The seed and the stream choose the sequence; each row is one word: the eight lowest bits of the state on the left, those of the word read from it on the right."
complexity: "one 64-bit multiplication and addition, a few shifts and one rotation per word; jumping over n words takes about log2 n doublings"
motivation: A simulation, a shuffle or a drawing that must come out the same everywhere needs numbers that look random and are a function of a seed; the simplest such generator has low bits that repeat every few steps.
pedagogy:
  difficulty: intermediate
  objectives:
  - Step a 64-bit state by one multiplication and one addition, and read a word from it that hides the weakness of its low bits.
  - Say why the plain remainder favours small numbers, and how throwing some words away makes every number equally likely.
  - Jump over any number of words by doubling the step, instead of taking them one by one.
  prerequisites:
  - linear-congruential
  misconceptions:
  - A generator that passes statistical tests is fit for keys and passwords; this one can be predicted from its output, and nothing secret may come from it.
  - Two streams of one seed are independent; without the output permutation, one sequence of states is the other shifted by a constant, or negated and shifted, so nothing may rest on their independence.
  - Taking the remainder by the bound is fair; unless the bound divides 2^32, the smallest numbers get one word more than the others.
  exercises:
  - id: forget-the-turn
    prompt: Give the folded bits without turning them. Read which word of the trace shows it first, and which two properties the independent oracle names.
    input: { seed: 42, stream: 54, skip: 0, bound: 0, count: 6 }
    mutations:
    - { find: 'let word = rotate(folded, by);', replace: 'let word = folded;' }
    violates: [words-by-closed-form, word-trace-replays]
  - id: plain-remainder
    prompt: Keep every word and take the remainder at once. With a bound of two thirds of the range the first half of the numbers comes twice as often; find the first number that differs.
    input: { seed: 7, stream: 1, skip: 0, bound: 2863311531, count: 6 }
    mutations:
    - { find: 'let kept = word >= below;', replace: 'let kept = true;' }
    violates: [words-by-closed-form, fair-threshold, end-state-by-closed-form, word-trace-replays]
  - id: even-increment
    prompt: Leave the last bit of the increment out, so it is even. The state still moves, but the promise that it passes every value before it repeats is gone, and the words are others.
    input: { seed: 42, stream: 54, skip: 0, bound: 0, count: 6 }
    mutations:
    - { find: '((stream << 1) & 0xffffffff) | 1]', replace: '((stream << 1) & 0xffffffff)]' }
    violates: [words-by-closed-form, end-state-by-closed-form, word-trace-replays]
  - id: check-lies
    prompt: The turn left out again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses the answer.
    input: { seed: 42, stream: 54, skip: 0, bound: 0, count: 6 }
    mutations:
    - { find: 'let word = rotate(folded, by);', replace: 'let word = folded;' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [words-by-closed-form, word-trace-replays]
algorithm:
  paradigm: transform
  properties: { deterministic: true }
  limitations:
  - "Not for secrets: the output can be predicted from a few words."
  - "Seed, stream and skip go up to 2^53 - 1, the integers JSON carries exactly everywhere; the reference implementation takes 64-bit seeds and 63-bit streams."
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: pcg-request-in-range, statement: 'seed, stream and skip are integers from 0 to 2^53 - 1, bound one from 0 to 2^32 - 1, where 0 asks for whole 32-bit words, and count one from 1 to 1024.' }
  oracle: pcg-closed-form
  properties:
  - words-by-closed-form
  - fair-threshold
  - end-state-by-closed-form
  - word-trace-replays
  trace:
    path: steps
    adapter: pcg-words
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: "Lean proves, for a model over 64-bit words that wrap, that a step can be undone, that the jump by doubling lands where that many single steps do, that every stream with an odd increment passes 2^64 different states before one comes again, and that the words kept are a whole number of times the bound; it states each reference case to Lean. Nothing proves that algorithm.rhai, which keeps the state in two halves, computes this model, nor anything about how random the words look."
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.PcgRandom
      title: PCG random number generator, the reference cases stated to Lean
      statement: draw {seed} {stream} {skip} {bound} {count} = {values}
      proof: by decide +kernel
  cases: cases.json
  walk:
    edit: { find: 'let word = rotate(folded, by);', replace: 'let word = folded;' }
    editViolates: words-by-closed-form
    editLabel: the turn by the top five bits
    stepWord: Word
    lieViolates: [words-by-closed-form]
---

Numbers that look random and are the same on every machine: a 64-bit state stepped by one
multiplication and one addition, and a 32-bit word read from it through a permutation.

The state alone is a linear congruential generator, and its low bits are poor: the lowest changes
at every step, the next repeats every four, the one after every eight. PCG never shows them. It
folds the high bits down over the others, takes 32 bits of the result and turns them to the right
by as many places as the top five bits of the state say, so which bit lands where changes from word
to word. The plate draws the eight lowest bits of both sides.

`seed` and `stream` choose the sequence, `skip` jumps over any number of words by doubling the step,
and `bound` asks for numbers below it. A plain remainder would favour the small ones, so the
words that do not fill the bound a whole number of times, always fewer than half of the 2^32, are
thrown away and counted. The package
gives the state it ends in, so a caller can go on from there.

The first reference case is the output the author's demo program prints. The Rust kernel of
the same algorithm (`pcg` in algoglyph-kernels) is meant for the decoration of Grand Finale's
pictures, never for a decision. Nothing secret may come from this generator; its
output can be predicted.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `bound` | integer | 0 | 0 to 4294967295 |
| `count` | integer | 6 | 1 to 1024 |
| `seed` | integer | 42 | 0 to 9007199254740991 |
| `skip` | integer | 0 | 0 to 9007199254740991 |
| `stream` | integer | 54 | 0 to 9007199254740991 |

## Result of the reference request

| Field | Value |
|---|---|
| `state_high` | 3199652023 |
| `state_low` | 1071355722 |
| `steps` | [{ 6 fields }, { 6 fields }, { 6 fields }, { 6 fields }, { 6 fields }, { 6 fields }] |
| `threshold` | 0 |
| `thrown_away` | 0 |
| `values` | [2707161783, 2068313097, 3122475824, 2211639955, 3215226955, 3421331566] |
| `words` | 6 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `state_high`, `state_low`, `threshold`, `thrown_away`, `words`
- a table of `steps` (["folded", "outcome", "state_high", "state_low", "turn", "word"])
- a chart of `values`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.pcg-random) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/pcg-random) |
| CLI | `echo '{"bound":0,"count":6,"seed":42,"skip":0,"stream":54}' \| just capabilities invoke algoglyph.pcg-random -` |
| Rhai | `pcg_random(#{ … })` or `invoke("algoglyph.pcg-random", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.pcg-random/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_pcg-random` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
