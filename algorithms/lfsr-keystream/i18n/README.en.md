---
# Derived by `node scripts/i18n.mjs --write` from algorithms/lfsr-keystream (i18n/*.md, algorithm.rhai, contract.json), algorithms/lfsr-keystream/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: lfsr-keystream
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Linear-feedback shift register

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/lfsr-keystream?file=algorithms%2Flfsr-keystream%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

A register of w bits shifts right once per step. The bit that leaves on the right is the keystream bit, and the bit that enters on the left is the XOR of the tapped cells, whose numbers are the exponents of the feedback polynomial. XORing the keystream with the message encrypts it, and XORing again decrypts it.

## Motivation

A few cells and a few XOR gates can produce a sequence that looks random and takes a very long time to
repeat. Radio systems spread and scramble signals with such registers, and test equipment uses them as
a source of bits. The register is also a warning: it was used as a cipher, and it is a weak one, because
everything it does is linear.

## How it works

`keystream` has one bit for each bit of the message, most significant bit first, and `cipher` the encrypted bytes. `period` counts the steps until the starting state returns: 2^w − 1 when the polynomial is primitive, less when it is not. A long period is not secrecy: the keystream is linear, so 2w of its bits give the taps away.

### Step by step

1. Fill the register with a starting state that is not zero.
2. Take the bit that leaves on the right: it is the next keystream bit.
3. XOR the tapped cells, as they were before the shift.
4. Shift right and let that XOR enter on the left.
5. XOR each keystream bit with a bit of the message.

Tap w is the cell that leaves, so every step can be undone. The states therefore run in a circle, and
the starting state must come back.

## Assumptions

- width is an integer from 3 to 16, the taps are distinct integers from 1 to the width with the width among them, and the state is an integer from 1 to 2^width - 1.
- message is a list of at most 256 bytes, each an integer from 0 to 255.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `message` | list of integers | `[107, 101, 121]` | at most 256 items | the message's bytes, each 0 to 255 |
| `state` | integer | `103` | from 1, to 65535 | the starting state, below 2^width; zero would never change |
| `taps` | list of integers | `[8, 6, 5, 4]` | at most 16 items | exponents of the feedback polynomial: distinct, 1 to the width, the width among them |
| `width` | integer | `8` | from 3, to 16 |  |

## Output

| Field | Type |
|---|---|
| `cipher` | list of integers |
| `keystream` | list of integers |
| `period` | integer |

## Complexity

**O(1) per keystream bit; period 2^w − 1 for a primitive feedback polynomial**

Each keystream bit costs one shift and one XOR fewer than there are taps, whatever the state is.
Measuring the period costs as many steps as the period has, up to 2^w − 1, so one more cell about
doubles the work. The check does not walk that far: it squares the matrix of one step, which reaches
any distance in about w squarings.

## Learning objectives

- Shift the register once per step, the leaving bit the keystream and the entering bit the XOR of the taps.
- XOR the keystream with the message bits to encrypt, and again to decrypt.
- See a primitive feedback polynomial visit every non-zero state once, period 2^w − 1.

## Common misconceptions

- A long period is not secrecy; being linear, the keystream is predictable from 2w of its bits.
- Any set of taps gives the full period; only a primitive feedback polynomial does.

## Exercises

- **forget-one-fold** · Drop one of the four folds, so that some taps no longer reach the feedback bit, then run it and read which properties the independent oracle names.
- **check-lies** · The same missing fold with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/lfsr-keystream), choose **Step**
and run the reference request below: the period is 255, all the non-zero states of 8 bits. Then set
`width` to 4, `state` to 1 and `taps` to 4 and 2: the state returns after 6 steps instead of 15,
because that polynomial is not primitive.

```json input
{"width":8,"taps":[8,6,5,4],"state":103,"message":[107,101,121]}
```

## What the independent oracle checks

- `lfsr-keystream-matches-cells`: the keystream is what leaves an array of cells moved one by one
- `lfsr-cipher-decrypts`: the ciphertext XORed with the keystream is the message
- `lfsr-period-is-first-return`: the period is the first step at which the cells hold the starting state again
- `lfsr-period-bound`: the period is at most 2^w - 1, the number of non-zero states

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves that a period the check accepts is the least one, for any step function, and that encrypting twice gives the message back, and states the keystream and the least period of each reference case to Lean; nothing proves that algorithm.rhai computes that model.

## Teaching notes

Let the learners run a register of 4 cells on paper with taps 4 and 3 and write down all 15 states,
then with taps 4 and 2 and find the three separate cycles. After that, ask whether a period of 65,535
makes a good cipher. One of the tests recovers the taps from 2w bits of keystream, and that answers it.
Lean proves that a period the check accepts is the least one; which taps give the longest period it
only computes, for the reference cases.

## Accessibility

The keystream is a list of bits in the result, and the period is a number, so nothing depends on the
picture. In the picture the register, the message, the keystream and the ciphertext are rows of
digits, and a line of text under them names the bit that left. The Step slider moves with the arrow
keys.

## Run it

The reference request, as the package runs it:

```json input
{"message":[107,101,121],"state":103,"taps":[8,6,5,4],"width":8}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.lfsr-keystream) · [its plate](https://korczis.github.io/algoglyph/#/p/lfsr-keystream) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/lfsr-keystream?file=algorithms%2Flfsr-keystream%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"message":[107,101,121],"state":103,"taps":[8,6,5,4],"width":8}' \| just capabilities invoke algoglyph.lfsr-keystream -` |
| HTTP | `POST /capabilities/algoglyph.lfsr-keystream/invoke` (`just capabilities http`) |
| MCP | `algoglyph_lfsr-keystream` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:6acecbee8dcedeb77e9ef7e08ad1bcb64f11c93e5c580bdca4209af45664a564` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/lfsr-keystream/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:60df9e70aeaf31a8dc734edc0cd89235d50faaa8a4686c8754e999a3699d09df` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
