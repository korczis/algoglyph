---
# Derived by `node scripts/i18n.mjs --write` from algorithms/crc-division (i18n/*.md, algorithm.rhai, contract.json), algorithms/crc-division/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: crc-division
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# CRC as polynomial division

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/crc-division?file=algorithms%2Fcrc-division%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

Read the message as a polynomial over GF(2), append w zero bits, and divide by the generator x^w + `poly`: wherever the leading bit is 1 the generator is XORed in, and where it is 0 the division moves on. The w bits left over are the remainder, and the check value is made of them.

## Motivation

Noise on a wire flips bits, and the receiver needs a short number that almost surely changes when
the message does. Adding the bytes up misses two errors that cancel out. A cyclic redundancy check
divides instead: Ethernet frames, ZIP files and PNG images all carry the remainder of such a
division. It costs one shift and at most one XOR per bit, which is why it was first built in
hardware.

## How it works

`quotient` is the leading bit of every step, one per message bit, and `remainder` is what the division leaves. The register's start `init` is XORed into the first w bits of the dividend. A reflecting model takes each byte least significant bit first and reverses the remainder; then `final_xor` is XORed in, which gives `check`. `xors` counts single bits, w + 1 for each step whose leading bit is 1.

### Step by step

1. Write the message as bits and append w zeros. A reflecting model takes each byte from its least significant bit.
2. XOR the register's start into the first w bits.
3. Look at the leading bit. If it is 1, XOR the generator in beneath it, which clears that bit; if it is 0, do nothing.
4. Move one bit on and repeat, once for each bit of the message.
5. The last w bits are the remainder. Reverse them if the model reflects, then XOR the final constant in.

The number of steps is the number of message bits, so the division always ends.

## Assumptions

- message is a list of at most 256 bytes, each an integer from 0 to 255.
- width is an integer from 3 to 32, and poly, init and final_xor are integers below 2^width, with poly at least 1.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `final_xor` | integer | `0` | from 0, to 4294967295 | XORed into the result, below 2^w |
| `init` | integer | `0` | from 0, to 4294967295 | the register's start, below 2^w |
| `message` | list of integers | `[49, 50, 51, 52, … 9 items]` | at most 256 items | the message's bytes, each 0 to 255 |
| `poly` | integer | `7` | from 1, to 4294967295 | the generator without its leading x^w, below 2^w |
| `reflect` | yes or no | `false` |  | take each byte least significant bit first, and reverse the remainder |
| `width` | integer | `8` | from 3, to 32 |  |

## Output

| Field | Type |
|---|---|
| `check` | integer |
| `quotient` | list of integers |
| `remainder` | integer |
| `steps` | integer |
| `xors` | integer |

## Complexity

**O(n w) bit operations for n message bits and a w-bit generator**

The bound counts single bits: n steps, and w + 1 XORs in each step whose leading bit is 1. On random
data about half of the steps are such, so the usual count is near half of the worst one. A processor
does a whole step in a few instructions, because the window fits into one word, and the table method
that the oracle uses takes a byte at a time.

## Learning objectives

- Divide the message bits followed by w zero bits by the generator x^w plus the model's polynomial over GF(2).
- XOR the generator in wherever the leading bit is 1, and move on where it is 0.
- Check the published check values of CRC-8, CRC-16/CCITT-FALSE, CRC-24/OpenPGP and CRC-32 on 123456789.

## Common misconceptions

- A CRC protects against tampering; it is linear, so anyone can change a message and correct its check value.
- A matching check value proves the message arrived intact; every error that the generator divides goes unseen.

## Exercises

- **forget-the-start** · Leave the register's start out of the dividend, then run it and read which properties the independent oracle names. With a start of zero nobody would notice.
- **check-lies** · The same omission with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/crc-division), choose **Step**
and run the reference request below: the bytes of 123456789 under CRC-8 give 244, which is 0xF4, the
published check value. Then change one byte and watch the check value change.

```json input
{"message":[49,50,51,52,53,54,55,56,57],"width":8,"poly":7,"init":0,"reflect":false,"final_xor":0}
```

## What the independent oracle checks

- `crc-matches-table-method`: the check value is the one a table of 256 remainders gives, a byte at a time
- `crc-quotient-multiplies-back`: quotient times generator plus remainder is the dividend, with the remainder below 2^w
- `crc-check-from-remainder`: the check value is the remainder, reversed where the model reflects, XORed with final_xor
- `crc-work-counted`: one step per message bit, and w + 1 bit XORs for each quotient bit that is 1

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves that the quotient times the generator plus the remainder is the dividend, that only one pair of quotient and remainder is, and that an error goes unseen exactly when it leaves no remainder, and states each reference case to Lean; nothing proves that algorithm.rhai computes that model.

## Teaching notes

Do the division of the single byte 1 by hand first: seven zeros pass by, and the last bit leaves the
generator without its leading term, which is 7. Then ask which errors cannot be seen. Lean proves the
answer for its model: exactly those that leave no remainder of their own. The first broken exercise
forgets the start of the register, a mistake that a model with start 0 never shows.

## Accessibility

The quotient is a list of bits in the result, one for each step, and the numbers of steps and XORs
are given beside it, so the division can be followed without the picture. In the picture the rows are
text: the dividend, the generator beneath the bit it clears, and at the end the remainder. The Step
slider moves with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"final_xor":0,"init":0,"message":[49,50,51,52,53,54,55,56,57],"poly":7,"reflect":false,"width":8}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.crc-division) · [its plate](https://korczis.github.io/algoglyph/#/p/crc-division) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/crc-division?file=algorithms%2Fcrc-division%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"final_xor":0,"init":0,"message":[49,50,51,52,53,54,55,56,57],"poly":7,"reflect":false,"width":8}' \| just capabilities invoke algoglyph.crc-division -` |
| HTTP | `POST /capabilities/algoglyph.crc-division/invoke` (`just capabilities http`) |
| MCP | `algoglyph_crc-division` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:a2074c5563e8df9c013e5f3c85d96f2b521f1555754ab4d9811483c50bca989a` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/crc-division/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:47c3a88f18232370a258956f6ed80c5b29eeeb773da5b8498a2cf1271c42b6ec` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
