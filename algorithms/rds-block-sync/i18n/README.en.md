---
# Derived by `node scripts/i18n.mjs --write` from algorithms/rds-block-sync (i18n/*.md, algorithm.rhai, contract.json), algorithms/rds-block-sync/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: rds-block-sync
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# RDS block synchronisation

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/rds-block-sync?file=algorithms%2Frds-block-sync%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

Where the blocks of the Radio Data System begin in a stream of bits, and what the station says in them.

## Motivation

Turn the dial of a car radio and the name of the station appears. It came as a whisper beside the music,
1187 bits a second, with no pause and no sign of where a word begins. Through a tunnel half of the bits may
be wrong. The code that carries it solves both at once: the same ten bits that find the errors also say
where a block starts and which one it is.

## How it works

A station sends its name in blocks of 26 bits: 16 of data and 10 that check them, with one of the words A, B, C, C2 or D added to say which block of its group of four it is. Divided by the generator, a block without errors leaves just that word, its `syndrome`. So the search slides along bit by bit until a place and the place 26 bits on show two words that follow each other; that is `start`, or −1. From there every 26 bits are a block, whose word is known in advance: C or C2 goes by a bit of the B before it, or by the syndrome where that B is lost. A block with another syndrome has errors: a burst of up to `repair` bits that would leave that syndrome is taken back, and any other makes the block lost, its data −1. `station` is the code in the first block A that came through, or −1; `name` the eight letters that groups of type 0 carry two at a time, with _ for those still missing; `lost` how many blocks were given up. `steps` holds, for every block, its place, the word expected, the syndrome found, its data and what became of it.

### Step by step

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

## Assumptions

- bits is a text of 26 to 4096 characters, every one 0 or 1.
- repair is a whole number from 0 to 5.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `bits` | text | `"1010010001100101010001000000100000100000010000111101011111000001100110101111010010101001001000001000110111000100011001010100010000001000001000000100100010100101110000011001101011110100101000100010010011010101110"` |  | the stream, 26 to 4096 characters 0 or 1 |
| `repair` | integer | `2` | from 0, to 5 | the longest burst of errors taken back, in bits; 0 repairs nothing |

## Output

| Field | Type |
|---|---|
| `lost` | integer |
| `name` | text |
| `start` | integer |
| `station` | integer |
| `steps` | list of records (at, block, data, state, syndrome) |

## Complexity

**O(n) divisions of 26 bits for a stream of n bits, and for a block with errors one more for each of up to 367 bursts**

The search divides once for every bit, a second's worth in about a thousand small divisions. The repair
tries every burst, 367 of them at most; a receiver keeps them in a table and looks the syndrome up, since
no two are the same.

## Learning objectives

- Explain how check bits can mark where a block begins, with no other mark in the stream.
- Work out which error patterns a syndrome can stand for, and which it hides.
- Weigh a repair that saves blocks against the wrong data it lets in.

## Common misconceptions

- The offset word is not sent beside the block; it is added into the check bits and costs nothing.
- A block with the right syndrome is not certainly right; one in 1024 wild blocks has it by chance.
- Repairing more is not always better; a repair guesses the likeliest burst, and with many errors the guess is often wrong.

## Exercises

- **starts-at-one-block** · Take the first place where a single block looks right, without asking for its follower, then run it and read which property the independent oracle names. In a long stream of noise one place in two hundred looks right by chance; here a stray block B stands before the first group.
- **check-lies** · The repair broken so that it takes back a burst one place off, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/rds-block-sync) and run the request
below, a block A and a block B. The syndromes are 252 and 408, the words of A and B, and the station is
9002, or 232A as it is usually written. Turn the last bit of the text and run again: `start` is -1, for
now no two blocks follow each other without an error.

```json input
{"bits":"0010001100101010001000000100000100000010000111101011","repair":2}
```

## What the independent oracle checks

- `starts-at-the-first-pair`: start is the first place from which two blocks without errors follow each other, or -1
- `a-block-every-26-bits`: there is one step a whole block from the start on, in turn, with the syndrome of the bits that came in
- `only-short-bursts-repaired`: a block is good without errors, repaired where one burst of up to repair bits explains its syndrome, and lost otherwise
- `station-name-and-losses`: station, name and lost are read off the blocks that came through

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves, for its own model of the receiver over blocks of 26 bits with the script's sixteen steps of division, that no burst of up to 10 bits leaves the syndrome zero, that the bursts tried are exactly the errors that lie within so many places and no two of up to 5 leave the same syndrome, that with a known word the data come out as sent exactly when nothing is wrong or all of it lies within the repair, that the start is the first pair, that a run over whole groups behind bits without a pair starts at the first group and gives every block, all data and the station when the first two blocks came without errors and what is wrong with any other lies within the repair, which one error turns a third block of one kind into the other, and that each reference case has the places, syndromes, kinds, data, station, losses and name stated. Nothing proves that the first pair is the right start in noise, how a name is spelled beyond the cases, or that the Rhai script computes this model.

## Teaching notes

Do one division on paper with a polynomial of degree three, then add a pattern of errors and divide again:
the remainder changes by that of the errors alone. This is the whole idea, and the Lean file proves it for
every block. The first broken exercise trusts a single hit; ask how often noise would fool it. Say aloud
that a proof about bursts says nothing about scattered errors.

## Accessibility

The IDE shows the trace as a table, one row per block with its place, letter, syndrome, data and fate, so
nothing depends on colour. `station`, `name` and `lost` are single values a screen reader announces.
The Step slider moves through the blocks with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"bits":"1010010001100101010001000000100000100000010000111101011111000001100110101111010010101001001000001000110111000100011001010100010000001000001000000100100010100101110000011001101011110100101000100010010011010101110","repair":2}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.rds-block-sync) · [its plate](https://korczis.github.io/algoglyph/#/p/rds-block-sync) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/rds-block-sync?file=algorithms%2Frds-block-sync%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"bits":"1010010001100101010001000000100000100000010000111101011111000001100110101111010010101001001000001000110111000100011001010100010000001000001000000100100010100101110000011001101011110100101000100010010011010101110","repair":2}' \| just capabilities invoke algoglyph.rds-block-sync -` |
| HTTP | `POST /capabilities/algoglyph.rds-block-sync/invoke` (`just capabilities http`) |
| MCP | `algoglyph_rds-block-sync` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 2, `sha256:0242eb953a72346b0c9a7c7a2f72c53378f96eb5693d34afa1026fe55c9a73ec` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/rds-block-sync/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:5824e0cb46103f96bf99fee4ab8bb02d4f760164a2ff1c98d9cb17f22822622d` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
