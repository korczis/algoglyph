---
schema: algoglyph.i18n/v1
id: huffman-coding
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

A text uses some letters often and others hardly ever, yet a plain encoding gives each the same number
of bits. Morse gave the frequent letters short signs and needed pauses between them. David Huffman
found in 1952, as a student, how to do without the pauses and lose nothing: his codes still sit inside
ZIP, PNG, JPEG and MP3.

## steps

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

## complexity-interpretation

There are n − 1 merges, each takes two trees out of a heap and puts one in, so the work grows as n lg n
in the number of symbols, not in the length of the text. The alphabet is small in practice; counting
the symbols and writing the bits, one pass over the text each, cost more than the tree.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/huffman-coding) and run the
request below. The weights double, so the tree is a path and `e` gets one bit. Then make every weight
1: the codes have two or three bits, and `encoded_length` falls to 12, the least for five equal
symbols.

```json input
{"symbols":"abcde","weights":[1,2,4,8,16],"message":"decade"}
```

## teaching

Let a class send words by raising a left or right hand, with a code of its own first and Huffman's
after. The first broken exercise spoils the order of the queue: the text still reads back, only longer,
so a test that decodes would pass. The second breaks the reading itself. The oracle finds the least
length by package-merge, a method without a tree, so it cannot repeat the mistake.

## accessibility

The trace is a table with one row per merge: the weights of the two trees and of their parent. Codes
are written in digits, never shown by colour alone. The plate labels every leaf with its symbol and
weight in text. The frequencies are chosen in a select and the number of symbols with a slider that
moves with the arrow keys.

## objective.join-lightest

Join the two lightest trees under a new parent until one tree is left.

## objective.path-is-code

Read a symbol's code as its path, and see why no code is a prefix of another.

## objective.entropy-bound

Compare the encoded length, the sum of weight times depth, with the entropy bound.

## misconception.needs-separators

A code without separators cannot be read back; it can when no code is the beginning of another, because then the first code that fits is the only one.

## misconception.one-huffman-code

There is one Huffman code; swapping the two children of a node or breaking a tie another way gives other codes with the same encoded length.

## misconception.best-possible

Huffman coding is the best possible compression; it is the best that gives each symbol its own whole number of bits, and a method that codes many symbols together can do better.
