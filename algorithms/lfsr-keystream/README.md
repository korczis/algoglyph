---
id: lfsr-keystream
title: Linear-feedback shift register
taxonomy: strings/cryptology
status: live
engine: string
sources:
  - id: pocorgtfo
tags:
  - lfsr
  - keystream
  - polynomials
motivation: A staple of the reverse-engineering literature.
complexity: "O(1) per keystream bit; period 2^w − 1 for a primitive feedback polynomial"
interaction: 'The Register bits slider sets the length of the register, and one bit more about doubles the steps before its starting state returns. The Message characters slider sets how many bits the keystream has to cover.'
related:
  - linear-congruential
schema: algoglyph.entry/v2
pedagogy:
  difficulty: intermediate
  objectives:
  - Shift the register once per step, the leaving bit the keystream and the entering bit the XOR of the taps.
  - XOR the keystream with the message bits to encrypt, and again to decrypt.
  - See a primitive feedback polynomial visit every non-zero state once, period 2^w − 1.
  misconceptions:
  - A long period is not secrecy; being linear, the keystream is predictable from 2w of its bits.
  - Any set of taps gives the full period; only a primitive feedback polynomial does.
  exercises:
  - id: forget-one-fold
    prompt: Drop one of the four folds, so that some taps no longer reach the feedback bit, then run it and read which properties the independent oracle names.
    input: { width: 8, taps: [8, 6, 5, 4], state: 103, message: [107, 101, 121] }
    mutations:
    - { find: 'x ^= x >> 1;', replace: 'x ^= 0;' }
    violates: [lfsr-keystream-matches-cells, lfsr-cipher-decrypts, lfsr-period-is-first-return]
  - id: check-lies
    prompt: The same missing fold with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
    input: { width: 8, taps: [8, 6, 5, 4], state: 103, message: [107, 101, 121] }
    mutations:
    - { find: 'x ^= x >> 1;', replace: 'x ^= 0;' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [lfsr-keystream-matches-cells, lfsr-cipher-decrypts, lfsr-period-is-first-return]
bounds:
  model: shifts and tap XORs
  best: 'one shift and t − 1 tap XORs per keystream bit, for t taps'
  worst: 'one shift and t − 1 tap XORs per keystream bit, for t taps'
  space: w bits of register
claims:
  - id: period-of-eight-bit-register
    statement: >-
      With the 8-bit register's primitive taps every non-zero state appears once before the
      starting state returns, so the measured period is exactly 2^8 − 1 = 255.
    readout: Period
    expect: { value: 255 }
  - id: period-of-five-bit-register
    statement: >-
      With the 5-bit register's primitive taps the measured period is exactly 2^5 − 1 = 31.
    readout: Period
    expect: { value: 31 }
    setup:
      params: { width: 5 }
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: lfsr-register-valid, statement: 'width is an integer from 3 to 16, the taps are distinct integers from 1 to the width with the width among them, and the state is an integer from 1 to 2^width - 1.' }
  - { id: lfsr-message-bytes, statement: 'message is a list of at most 256 bytes, each an integer from 0 to 255.' }
  oracle: lfsr-keystream-reference
  properties:
  - lfsr-keystream-matches-cells
  - lfsr-cipher-decrypts
  - lfsr-period-is-first-return
  - lfsr-period-bound
  trace:
    path: keystream
    adapter: lfsr-keystream-bits
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: Lean proves that a period the check accepts is the least one, for any step function, and that encrypting twice gives the message back, and states the keystream and the least period of each reference case to Lean; nothing proves that algorithm.rhai computes that model.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.LfsrKeystream
      title: Linear-feedback shift register, the reference cases stated to Lean
      statement: 'keystream {width} {taps} (8 * ({message} : List Nat).length) {state} = {keystream} ∧ isPeriod (step {width} {taps}) {state} {period} = true'
      proof: by decide +kernel
  cases: cases.json
  walk:
    edit: { find: 'x ^= x >> 1;', replace: 'x ^= 0;' }
    editViolates: lfsr-keystream-matches-cells
    editLabel: the bits that leave
    stepWord: Shift
    lieViolates: [lfsr-keystream-matches-cells, lfsr-cipher-decrypts, lfsr-period-is-first-return]
---

A shift register whose feedback taps are a polynomial over GF(2), period up to 2ⁿ − 1.

The register shifts right once per step. The bit that leaves on the right is the keystream bit; the bit that enters on the left is the XOR of the tapped cells, which are the exponents of the feedback polynomial. XORing the keystream with the message bits gives the ciphertext row, and XORing again gives the message back.

The taps for each width come from primitive polynomials, so every non-zero state appears exactly once before the starting state returns: the Period readout is measured by stepping until that happens, and equals 2^w − 1. Being linear, the keystream is predictable from 2w of its bits, which is why such registers are combined non-linearly in real ciphers.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `message` | json | [107, 101, 121] | at most 256 items |
| `state` | integer | 103 | 1 to 65535 |
| `taps` | json | [8, 6, 5, 4] | at most 16 items |
| `width` | integer | 8 | 3 to 16 |

## Result of the reference request

| Field | Value |
|---|---|
| `cipher` | [141, 72, 91] |
| `keystream` | [1, 1, 1, 0, … 24 items] |
| `period` | 255 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `period`
- a chart of `cipher`
- a chart of `keystream`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.lfsr-keystream) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/lfsr-keystream) |
| CLI | `echo '{"message":[107,101,121],"state":103,"taps":[8,6,5,4],"width":8}' \| just capabilities invoke algoglyph.lfsr-keystream -` |
| Rhai | `lfsr_keystream(#{ … })` or `invoke("algoglyph.lfsr-keystream", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.lfsr-keystream/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_lfsr-keystream` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
