---
schema: algoglyph.i18n/v1
id: lfsr-keystream
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

A few cells and a few XOR gates can produce a sequence that looks random and takes a very long time to
repeat. Radio systems spread and scramble signals with such registers, and test equipment uses them as
a source of bits. The register is also a warning: it was used as a cipher, and it is a weak one, because
everything it does is linear.

## steps

1. Fill the register with a starting state that is not zero.
2. Take the bit that leaves on the right: it is the next keystream bit.
3. XOR the tapped cells, as they were before the shift.
4. Shift right and let that XOR enter on the left.
5. XOR each keystream bit with a bit of the message.

Tap w is the cell that leaves, so every step can be undone. The states therefore run in a circle, and
the starting state must come back.

## complexity-interpretation

Each keystream bit costs one shift and one XOR fewer than there are taps, whatever the state is.
Measuring the period costs as many steps as the period has, up to 2^w − 1, so one more cell about
doubles the work. The check does not walk that far: it squares the matrix of one step, which reaches
any distance in about w squarings.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/lfsr-keystream), choose **Step**
and run the reference request below: the period is 255, all the non-zero states of 8 bits. Then set
`width` to 4, `state` to 1 and `taps` to 4 and 2: the state returns after 6 steps instead of 15,
because that polynomial is not primitive.

```json input
{"width":8,"taps":[8,6,5,4],"state":103,"message":[107,101,121]}
```

## teaching

Let the learners run a register of 4 cells on paper with taps 4 and 3 and write down all 15 states,
then with taps 4 and 2 and find the three separate cycles. After that, ask whether a period of 65,535
makes a good cipher. One of the tests recovers the taps from 2w bits of keystream, and that answers it.
Lean proves that a period the check accepts is the least one; which taps give the longest period it
only computes, for the reference cases.

## accessibility

The keystream is a list of bits in the result, and the period is a number, so nothing depends on the
picture. In the picture the register, the message, the keystream and the ciphertext are rows of
digits, and a line of text under them names the bit that left. The Step slider moves with the arrow
keys.

## objective.shift

Shift the register once per step, the leaving bit the keystream and the entering bit the XOR of the taps.

## objective.encrypt

XOR the keystream with the message bits to encrypt, and again to decrypt.

## objective.primitive

See a primitive feedback polynomial visit every non-zero state once, period 2^w − 1.

## misconception.secrecy

A long period is not secrecy; being linear, the keystream is predictable from 2w of its bits.

## misconception.any-taps

Any set of taps gives the full period; only a primitive feedback polynomial does.
