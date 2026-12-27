---
schema: algoglyph.i18n/v1
id: crc-division
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

Noise on a wire flips bits, and the receiver needs a short number that almost surely changes when
the message does. Adding the bytes up misses two errors that cancel out. A cyclic redundancy check
divides instead: Ethernet frames, ZIP files and PNG images all carry the remainder of such a
division. It costs one shift and at most one XOR per bit, which is why it was first built in
hardware.

## steps

1. Write the message as bits and append w zeros. A reflecting model takes each byte from its least significant bit.
2. XOR the register's start into the first w bits.
3. Look at the leading bit. If it is 1, XOR the generator in beneath it, which clears that bit; if it is 0, do nothing.
4. Move one bit on and repeat, once for each bit of the message.
5. The last w bits are the remainder. Reverse them if the model reflects, then XOR the final constant in.

The number of steps is the number of message bits, so the division always ends.

## complexity-interpretation

The bound counts single bits: n steps, and w + 1 XORs in each step whose leading bit is 1. On random
data about half of the steps are such, so the usual count is near half of the worst one. A processor
does a whole step in a few instructions, because the window fits into one word, and the table method
that the oracle uses takes a byte at a time.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/crc-division), choose **Step**
and run the reference request below: the bytes of 123456789 under CRC-8 give 244, which is 0xF4, the
published check value. Then change one byte and watch the check value change.

```json input
{"message":[49,50,51,52,53,54,55,56,57],"width":8,"poly":7,"init":0,"reflect":false,"final_xor":0}
```

## teaching

Do the division of the single byte 1 by hand first: seven zeros pass by, and the last bit leaves the
generator without its leading term, which is 7. Then ask which errors cannot be seen. Lean proves the
answer for its model: exactly those that leave no remainder of their own. The first broken exercise
forgets the start of the register, a mistake that a model with start 0 never shows.

## accessibility

The quotient is a list of bits in the result, one for each step, and the numbers of steps and XORs
are given beside it, so the division can be followed without the picture. In the picture the rows are
text: the dividend, the generator beneath the bit it clears, and at the end the remainder. The Step
slider moves with the arrow keys.

## objective.divide

Divide the message bits followed by w zero bits by the generator x^w plus the model's polynomial over GF(2).

## objective.leading-bit

XOR the generator in wherever the leading bit is 1, and move on where it is 0.

## objective.published-values

Check the published check values of CRC-8, CRC-16/CCITT-FALSE, CRC-24/OpenPGP and CRC-32 on 123456789.

## misconception.tampering

A CRC protects against tampering; it is linear, so anyone can change a message and correct its check value.

## misconception.intact

A matching check value proves the message arrived intact; every error that the generator divides goes unseen.
