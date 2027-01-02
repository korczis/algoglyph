---
# Derived by `node scripts/i18n.mjs --write` from algorithms/huffman-coding (i18n/*.md, algorithm.rhai, contract.json), algorithms/huffman-coding/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: huffman-coding
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Huffman coding

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/huffman-coding?file=algorithms%2Fhuffman-coding%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

A prefix code built from symbol weights: the two lightest trees are joined under a new parent until one is left, and a symbol's code is its path from the root, 0 for left and 1 for right.

## Motivation

A text uses some letters often and others hardly ever, yet a plain encoding gives each the same number
of bits. Morse gave the frequent letters short signs and needed pauses between them. David Huffman
found in 1952, as a student, how to do without the pauses and lose nothing: his codes still sit inside
ZIP, PNG, JPEG and MP3.

## How it works

The queue is a binary heap of trees ordered by weight, and `comparisons` counts its weight comparisons, as the plate does. Each row of `merges` is one join, the first tree taken on the left. `encoded_length` is the sum of weight times code length over the symbols: the bits the code spends on a text in which each symbol occurs as often as its weight says. `message` is any text over the symbols; `bits` is that text encoded and `decoded` the text read back from the bits alone by walking the tree. A single symbol is one leaf with the empty code, which carries no message. The plate's entropy bound is not reported here: it needs a logarithm, whose last bits depend on the platform.

### Step by step

1. Make every symbol a tree of one leaf that weighs as much as the symbol occurs.
2. Take the two lightest trees out of the queue.
3. Join them under a new parent whose weight is their sum, and put it back.
4. Repeat until one tree is left.
5. Read each symbol's code on the way from the root to its leaf: 0 for left, 1 for right.

Rare symbols are joined first and end deep in the tree, so they get the long codes.

```math
L = \sum_s w_s d_s
```

The encoded length L is, over all symbols s, how often each occurs times the depth of its leaf.

## Assumptions

- symbols holds 1 to 64 different characters, weights one integer from 1 to 10,000,000,000,000 for each, and message at most 1,000 of these characters, none when there is one symbol.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `message` | text | `"feedbackhelm"` |  | a text over the symbols to encode and decode, at most 1,000 characters; empty for one symbol |
| `symbols` | text | `"abcdefghijklmn"` |  | the alphabet, 1 to 64 different characters, one per weight |
| `weights` | list of integers | `[125, 200, 71, 111, … 14 items]` | at most 64 items | how often each symbol occurs, in the order of symbols, each an integer from 1 to 10,000,000,000,000 |

## Output

| Field | Type |
|---|---|
| `bits` | text |
| `codes` | list of records (code, length, symbol, weight) |
| `comparisons` | integer |
| `decoded` | text |
| `encoded_length` | integer |
| `longest_code` | integer |
| `merges` | list of records (left, right, weight) |
| `message_bits` | integer |
| `total_weight` | integer |

## Complexity

**n lg n for n symbols with a binary heap**

There are n − 1 merges, each takes two trees out of a heap and puts one in, so the work grows as n lg n
in the number of symbols, not in the length of the text. The alphabet is small in practice; counting
the symbols and writing the bits, one pass over the text each, cost more than the tree.

## Learning objectives

- Join the two lightest trees under a new parent until one tree is left.
- Read a symbol's code as its path, and see why no code is a prefix of another.
- Compare the encoded length, the sum of weight times depth, with the entropy bound.

## Common misconceptions

- A code without separators cannot be read back; it can when no code is the beginning of another, because then the first code that fits is the only one.
- There is one Huffman code; swapping the two children of a node or breaking a tie another way gives other codes with the same encoded length.
- Huffman coding is the best possible compression; it is the best that gives each symbol its own whole number of bits, and a method that codes many symbols together can do better.

## Exercises

- **rise-past-lighter-parents** · Turn the comparison around by which a new tree rises in the heap, then run it and read which properties the independent oracle names. The code still decodes; what has it lost?
- **one-bit-for-both-children** · Give both children of a node the bit 0. Which promise breaks first, and why can the text not be read back?
- **check-lies** · The first broken line again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/huffman-coding) and run the
request below. The weights double, so the tree is a path and `e` gets one bit. Then make every weight
1: the codes have two or three bits, and `encoded_length` falls to 12, the least for five equal
symbols.

```json input
{"symbols":"abcde","weights":[1,2,4,8,16],"message":"decade"}
```

## What the independent oracle checks

- `codes-are-prefix-free`: every symbol has its weight and a code of bits, no code begins another, and no code could be added
- `encoded-length-is-least`: the sum of weight times code length is the least of any prefix code, found by package-merge
- `lightest-trees-merged`: every merge joins the two lightest trees, the lighter on the left, until one holds the whole weight
- `message-reads-back`: the bits are the codes of the message end to end, and the table alone reads the message out of them
- `comparisons-replayed`: the comparisons are those of a binary heap of the bare weights, replayed

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves that the code of a tree is prefix-free and reads back, that its Kraft sum is 1 and that its encoded length is the sum of the merge weights, and states that sum for each reference case; that no prefix code is shorter is not proved, and nothing proves that algorithm.rhai computes that model.

## Teaching notes

Let a class send words by raising a left or right hand, with a code of its own first and Huffman's
after. The first broken exercise spoils the order of the queue: the text still reads back, only longer,
so a test that decodes would pass. The second breaks the reading itself. The oracle finds the least
length by package-merge, a method without a tree, so it cannot repeat the mistake.

## Accessibility

The trace is a table with one row per merge: the weights of the two trees and of their parent. Codes
are written in digits, never shown by colour alone. The plate labels every leaf with its symbol and
weight in text. The frequencies are chosen in a select and the number of symbols with a slider that
moves with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"message":"feedbackhelm","symbols":"abcdefghijklmn","weights":[125,200,71,111,91,1000,250,100,500,83,77,333,167,143]}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.huffman-coding) · [its plate](https://korczis.github.io/algoglyph/#/p/huffman-coding) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/huffman-coding?file=algorithms%2Fhuffman-coding%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"message":"feedbackhelm","symbols":"abcdefghijklmn","weights":[125,200,71,111,91,1000,250,100,500,83,77,333,167,143]}' \| just capabilities invoke algoglyph.huffman-coding -` |
| HTTP | `POST /capabilities/algoglyph.huffman-coding/invoke` (`just capabilities http`) |
| MCP | `algoglyph_huffman-coding` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:00a71500b8b38664db835d19298b39aae1c1fca79c9c74453eabe320bcf16892` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/huffman-coding/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:5beb63a1f18b755b5be2c383ad3334f2f9f22a64b95ab00f9d788dcb25baa9d5` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
