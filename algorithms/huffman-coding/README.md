---
id: huffman-coding
title: Huffman coding
taxonomy: strings/compression
status: live
engine: tree
sources:
  - id: sedgewick-aic-1990
    ref: String Processing
tags:
  - compression
  - prefix codes
  - greedy
interaction: "The Input select sets the frequencies (Zipf-like, random or Fibonacci) and the Symbols slider the size of the alphabet; the run plays each leaf entering the queue, then every merge of the two lightest trees."
complexity: n lg n for n symbols with a binary heap
relations:
  - { type: uses, target: binary-heap, reason: "The queue of trees ordered by weight is a binary heap." }
schema: algoglyph.entry/v2
pedagogy:
  difficulty: intermediate
  prerequisites:
  - binary-heap
  objectives:
  - Join the two lightest trees under a new parent until one tree is left.
  - Read a symbol's code as its path, and see why no code is a prefix of another.
  - Compare the encoded length, the sum of weight times depth, with the entropy bound.
algorithm:
  paradigm: greedy
bounds:
  model: key comparisons in the binary heap
  worst: O(n lg n) for n symbols
---

Merge the two rarest symbols until one tree is left: the optimal prefix code.

Each leaf is labelled with its symbol and its weight, the frequency drawn from the chosen distribution. The forest shrinks by one tree at every merge, the two lightest joined under a new parent; the queue is a binary heap of trees ordered by weight, and its comparisons are counted.

A symbol's code is its path, 0 for left and 1 for right. No code is a prefix of another because symbols sit only at leaves, and the encoded length, the sum of weight times depth, is the least of any prefix code, which the harness checks by exhaustive search on small alphabets. The readout sets it against the entropy bound, which no symbol-by-symbol code can beat; Fibonacci frequencies give the deepest possible tree.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `message` | string | "feedbackhelm" |  |
| `symbols` | string | "abcdefghijklmn" |  |
| `weights` | json | [125, 200, 71, 111, … 14 items] | at most 64 items |

## Result of the reference request

| Field | Value |
|---|---|
| `bits` | "1101101011011000101110000001000010110000011010100011" |
| `codes` | [{"code":"0000","length":4,"symbol":"a","weight":125}, {"code":"0111","length":4,"symbol":"b","weight":200}, {"code":"00100","length":5,"symbol":"c","weight":71}, {"code":"10001","length":5,"symbol":"d","weight":111}, … 14 items] |
| `comparisons` | 129 |
| `decoded` | "feedbackhelm" |
| `encoded_length` | 10704 |
| `longest_code` | 5 |
| `merges` | [{"left":71,"right":77,"weight":148}, {"left":83,"right":91,"weight":174}, {"left":100,"right":111,"weight":211}, {"left":125,"right":143,"weight":268}, … 13 items] |
| `message_bits` | 52 |
| `total_weight` | 3251 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `bits`, `comparisons`, `decoded`, `encoded_length`, `longest_code`, `message_bits`, `total_weight`
- a table of `codes` (["code", "length", "symbol", "weight"])
- a table of `merges` (["left", "right", "weight"])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.huffman-coding) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/huffman-coding) |
| CLI | `echo '{"message":"feedbackhelm","symbols":"abcdefghijklmn","weights":[125,200,71,111,91,1000,250,100,500,83,77,333,167,143]}' \| just capabilities invoke algoglyph.huffman-coding -` |
| Rhai | `huffman_coding(#{ … })` or `invoke("algoglyph.huffman-coding", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.huffman-coding/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_huffman-coding` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
