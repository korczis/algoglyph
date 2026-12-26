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
  misconceptions:
    - A code without separators cannot be read back; it can when no code is the beginning of another, because then the first code that fits is the only one.
    - There is one Huffman code; swapping the two children of a node or breaking a tie another way gives other codes with the same encoded length.
    - Huffman coding is the best possible compression; it is the best that gives each symbol its own whole number of bits, and a method that codes many symbols together can do better.
  exercises:
    - id: rise-past-lighter-parents
      prompt: Turn the comparison around by which a new tree rises in the heap, then run it and read which properties the independent oracle names. The code still decodes; what has it lost?
      input: { symbols: abcde, weights: [1, 2, 4, 8, 16], message: decade }
      mutations:
        - { find: 'while k > 1 && this.lighter(weight, k, k / 2) {', replace: 'while k > 1 && this.lighter(weight, k / 2, k) {' }
      violates: [encoded-length-is-least, lightest-trees-merged, comparisons-replayed]
    - id: one-bit-for-both-children
      prompt: Give both children of a node the bit 0. Which promise breaks first, and why can the text not be read back?
      input: { symbols: abc, weights: [1, 1, 2], message: cab }
      mutations:
        - { find: 'path[right[z]] = path[z] + "1";', replace: 'path[right[z]] = path[z] + "0";' }
      violates: [codes-are-prefix-free, message-reads-back]
    - id: check-lies
      prompt: The first broken line again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
      input: { symbols: abcde, weights: [1, 2, 4, 8, 16], message: decade }
      mutations:
        - { find: 'while k > 1 && this.lighter(weight, k, k / 2) {', replace: 'while k > 1 && this.lighter(weight, k / 2, k) {' }
        - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
      violates: [encoded-length-is-least, lightest-trees-merged, comparisons-replayed]
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: weighted-alphabet-and-its-text, statement: 'symbols holds 1 to 64 different characters, weights one integer from 1 to 10,000,000,000,000 for each, and message at most 1,000 of these characters, none when there is one symbol.' }
  oracle: huffman-coding-reference
  properties:
  - codes-are-prefix-free
  - encoded-length-is-least
  - lightest-trees-merged
  - message-reads-back
  - comparisons-replayed
  trace:
    path: merges
    adapter: forest-merges
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: Lean proves that the code of a tree is prefix-free and reads back, that its Kraft sum is 1 and that its encoded length is the sum of the merge weights, and states that sum for each reference case; that no prefix code is shorter is not proved, and nothing proves that algorithm.rhai computes that model.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.Huffman
      title: Huffman coding, the encoded lengths of the reference cases stated to Lean
      statement: 'mergeSum (List.foldr (insertBy id) [] {weights}) = {encoded_length}'
      proof: by decide +kernel
  cases: cases.json
  walk:
    edit: { find: 'while k > 1 && this.lighter(weight, k, k / 2) {', replace: 'while k > 1 && this.lighter(weight, k / 2, k) {' }
    editViolates: encoded-length-is-least
    editLabel: the order of the queue
    stepWord: Merge
    lieViolates: [encoded-length-is-least]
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
