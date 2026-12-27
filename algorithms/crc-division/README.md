---
id: crc-division
title: CRC as polynomial division
taxonomy: strings/cryptology
status: live
engine: string
sources:
  - id: pocorgtfo
tags:
  - crc
  - checksums
  - polynomials
motivation: A staple of the reverse-engineering literature.
complexity: "O(n w) bit operations for n message bits and a w-bit generator"
interaction: 'The CRC menu sets the generator that slides under the dividend, and with it the width of the remainder. The Message bytes slider sets how long a random text is divided; the other choice of the Input menu is always the check input 123456789.'
related:
  - lfsr-keystream
  - hash-avalanche
schema: algoglyph.entry/v2
pedagogy:
  difficulty: intermediate
  objectives:
  - Divide the message bits followed by w zero bits by the generator x^w plus the model's polynomial over GF(2).
  - XOR the generator in wherever the leading bit is 1, and move on where it is 0.
  - Check the published check values of CRC-8, CRC-16/CCITT-FALSE, CRC-24/OpenPGP and CRC-32 on 123456789.
  misconceptions:
  - A CRC protects against tampering; it is linear, so anyone can change a message and correct its check value.
  - A matching check value proves the message arrived intact; every error that the generator divides goes unseen.
  exercises:
  - id: forget-the-start
    prompt: Leave the register's start out of the dividend, then run it and read which properties the independent oracle names. With a start of zero nobody would notice.
    input: { message: [49, 50, 51], width: 16, poly: 4129, init: 65535, reflect: false, final_xor: 0 }
    mutations:
    - { find: 'bits[k] ^= (input.init >> (w - 1 - k)) & 1;', replace: 'bits[k] ^= 0;' }
    violates: [crc-matches-table-method, crc-quotient-multiplies-back]
  - id: check-lies
    prompt: The same omission with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
    input: { message: [49, 50, 51], width: 16, poly: 4129, init: 65535, reflect: false, final_xor: 0 }
    mutations:
    - { find: 'bits[k] ^= (input.init >> (w - 1 - k)) & 1;', replace: 'bits[k] ^= 0;' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [crc-matches-table-method, crc-quotient-multiplies-back]
bounds:
  model: division steps and bit XORs, for n message bits and a w-bit generator
  worst: 'n division steps and at most (w + 1) n bit XORs, the generator XORed in wherever the leading bit is 1: O(n w)'
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: crc-message-bytes, statement: 'message is a list of at most 256 bytes, each an integer from 0 to 255.' }
  - { id: crc-model-fits-width, statement: 'width is an integer from 3 to 32, and poly, init and final_xor are integers below 2^width, with poly at least 1.' }
  oracle: crc-division-reference
  properties:
  - crc-matches-table-method
  - crc-quotient-multiplies-back
  - crc-check-from-remainder
  - crc-work-counted
  trace:
    path: quotient
    adapter: crc-quotient-bits
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: Lean proves that the quotient times the generator plus the remainder is the dividend, that only one pair of quotient and remainder is, and that an error goes unseen exactly when it leaves no remainder, and states each reference case to Lean; nothing proves that algorithm.rhai computes that model.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.CrcDivision
      title: CRC as polynomial division, the reference cases stated to Lean
      statement: crc {width} {poly} {init} {reflect} {final_xor} {message} = {check}
      proof: by decide +kernel
  cases: cases.json
  walk:
    edit: { find: 'window ^= generator;', replace: 'window ^= generator ^ 1;' }
    editViolates: crc-quotient-multiplies-back
    editLabel: the product with the generator
    stepWord: Step
    lieViolates: [crc-matches-table-method, crc-quotient-multiplies-back]
---

Divide the message by a generator polynomial over GF(2); the remainder is the check value.

The dividend row is the message bits followed by w zero bits, with the model's initial register XORed into the first w bits (a reflecting model, such as CRC-32, takes each byte least significant bit first). Wherever the leading bit is 1 the generator, x^w plus the model's polynomial, is XORed in beneath it; a leading 0 just moves on. The last w bits are the remainder, which the model may reflect and XOR with a final constant.

Choose the check input 123456789: CRC-8 gives 0xF4, CRC-16/CCITT-FALSE 0x29B1, CRC-24/OpenPGP 0x21CF02 and CRC-32 0xCBF43926, the published check values of those models.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `final_xor` | integer | 0 | 0 to 4294967295 |
| `init` | integer | 0 | 0 to 4294967295 |
| `message` | json | [49, 50, 51, 52, … 9 items] | at most 256 items |
| `poly` | integer | 7 | 1 to 4294967295 |
| `reflect` | boolean | false |  |
| `width` | integer | 8 | 3 to 32 |

## Result of the reference request

| Field | Value |
|---|---|
| `check` | 244 |
| `quotient` | [0, 0, 1, 1, … 72 items] |
| `remainder` | 244 |
| `steps` | 72 |
| `xors` | 351 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `check`, `remainder`, `steps`, `xors`
- a chart of `quotient`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.crc-division) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/crc-division) |
| CLI | `echo '{"final_xor":0,"init":0,"message":[49,50,51,52,53,54,55,56,57],"poly":7,"reflect":false,"width":8}' \| just capabilities invoke algoglyph.crc-division -` |
| Rhai | `crc_division(#{ … })` or `invoke("algoglyph.crc-division", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.crc-division/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_crc-division` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
