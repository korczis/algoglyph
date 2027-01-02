---
schema: algoglyph.i18n/v1
id: rds-block-sync
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

Turn the dial of a car radio and the name of the station appears. It came as a whisper beside the music,
1187 bits a second, with no pause and no sign of where a word begins. Through a tunnel half of the bits may
be wrong. The code that carries it solves both at once: the same ten bits that find the errors also say
where a block starts and which one it is.

## steps

1. Take 26 bits from every place and divide; the remainder is the `syndrome`.
2. Look for a place where it is one of the five words and 26 bits on it is the word that follows: `start`.
3. From there take block after block, knowing which word to expect.
4. Where another syndrome comes, look for one burst of up to `repair` bits that explains it and turn those bits back.
5. Read the `station` from block A, and from groups of type 0 two letters of the `name` at a time.

```math
s(x) = w(x) \bmod g(x), \qquad g(x) = x^{10} + x^8 + x^7 + x^5 + x^4 + x^3 + 1
```

The 26 bits are the coefficients of the polynomial w, and the syndrome s is what is left when w is
divided by the generator g, in arithmetic where one and one make nothing.

## complexity-interpretation

The search divides once for every bit, a second's worth in about a thousand small divisions. The repair
tries every burst, 367 of them at most; a receiver keeps them in a table and looks the syndrome up, since
no two are the same.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/rds-block-sync) and run the request
below, a block A and a block B. The syndromes are 252 and 408, the words of A and B, and the station is
9002, or 232A as it is usually written. Turn the last bit of the text and run again: `start` is -1, for
now no two blocks follow each other without an error.

```json input
{"bits":"0010001100101010001000000100000100000010000111101011","repair":2}
```

## teaching

Do one division on paper with a polynomial of degree three, then add a pattern of errors and divide again:
the remainder changes by that of the errors alone. This is the whole idea, and the Lean file proves it for
every block. The first broken exercise trusts a single hit; ask how often noise would fool it. Say aloud
that a proof about bursts says nothing about scattered errors.

## accessibility

The IDE shows the trace as a table, one row per block with its place, letter, syndrome, data and fate, so
nothing depends on colour. `station`, `name` and `lost` are single values a screen reader announces.
The Step slider moves through the blocks with the arrow keys.

## objective.check-bits-as-a-mark

Explain how check bits can mark where a block begins, with no other mark in the stream.

## objective.what-a-syndrome-hides

Work out which error patterns a syndrome can stand for, and which it hides.

## objective.weigh-the-repair

Weigh a repair that saves blocks against the wrong data it lets in.

## misconception.word-sent-beside

The offset word is not sent beside the block; it is added into the check bits and costs nothing.

## misconception.right-syndrome-right-block

A block with the right syndrome is not certainly right; one in 1024 wild blocks has it by chance.

## misconception.repair-more

Repairing more is not always better; a repair guesses the likeliest burst, and with many errors the guess is often wrong.
