---
id: rds-block-sync
title: RDS block synchronisation
taxonomy: signals/radio
status: live
engine: signal
schema: algoglyph.entry/v2
sources:
  - id: cenelec-en-50067-1998
    ref: 'The baseband coding: the block, its check bits, the offset words and the groups that carry a name'
    purpose: algorithm-reference
tags:
  - rds
  - cyclic-code
  - synchronisation
complexity: O(n) divisions of 26 bits for a stream of n bits, and for a block with errors one more for each of up to 367 bursts
interaction: Turn more of the bits and watch blocks fall out and the name fill up more slowly. Repair longer bursts and more blocks come through, some of them with the wrong data.
motivation: A car radio shows the name of the station within a second of tuning in; the name comes in a stream of bits without a mark where anything begins, and many of the bits are wrong.
bounds:
  model: divisions of a word of 26 bits, for a stream of n bits
  best: 'n − 25'
  worst: 'n − 25 + 367 a block'
relations:
  - type: requires
    target: digital-pll
    reason: The bits ride on a carrier at three times the pilot, which the loop finds.
  - type: requires
    target: crc-division
    reason: The syndrome is the remainder of that division.
pedagogy:
  difficulty: intermediate
  objectives:
    - Explain how check bits can mark where a block begins, with no other mark in the stream.
    - Work out which error patterns a syndrome can stand for, and which it hides.
    - Weigh a repair that saves blocks against the wrong data it lets in.
  misconceptions:
    - The offset word is not sent beside the block; it is added into the check bits and costs nothing.
    - A block with the right syndrome is not certainly right; one in 1024 wild blocks has it by chance.
    - Repairing more is not always better; a repair guesses the likeliest burst, and with many errors the guess is often wrong.
  exercises:
  - id: starts-at-one-block
    prompt: Take the first place where a single block looks right, without asking for its follower, then run it and read which property the independent oracle names. In a long stream of noise one place in two hundred looks right by chance; here a stray block B stands before the first group.
    input: { bits: '0000010000001000011110101100100011001010100010000001000001000000100001111010111110000011001101011110100101010010010000010001101110', repair: 0 }
    mutations:
    - { find: 'follows[name].some(|next| at[i + 26].syndrome == offset_words()[next])', replace: 'follows[name].len() > 0' }
    violates: [starts-at-the-first-pair]
  - id: check-lies
    prompt: The repair broken so that it takes back a burst one place off, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
    input: { bits: '00100011001010100010000001000001000000100001111010111110000001001101011110100101010010010000010001101110', repair: 2 }
    mutations:
    - { find: 'word ^= burst << after;', replace: 'word ^= burst << (after + 1);' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [only-short-bursts-repaired]
algorithm:
  properties:
    deterministic: true
  preconditions:
    - The bits are those after the differential decoding; the stream as it is on the carrier turns with its phase.
  invariants:
    - Every step lies a multiple of 26 bits behind the start.
  limitations:
    - It never starts again; a receiver that slips a bit must notice the lost blocks and search anew.
    - Letters are read as ASCII; the alphabet of RDS differs from it for accents and a few signs.
    - It reads the station's code and name only; the radio text and the clock come in other groups.
experiments:
  - id: no-repair
    title: Without repair
    params: { repair: 0 }
    observe: At two wrong bits in a hundred four blocks in ten are lost, and still the name is there after eleven groups, one second.
  - id: long-repair
    title: The longest repair
    params: { repair: 5 }
    observe: A few more blocks come through than with bursts of two, and three times as many pass with wrong data.
  - id: harm
    title: A repair that harms
    params: { errors: 10, repair: 5 }
    observe: Among the blocks that seem to come through more than a third are wrong, and the name flickers.
  - id: clean
    title: A clean channel
    params: { errors: 0 }
    observe: Four groups carry the whole name, two letters each.
claims:
  - id: right-as-the-table-says
    statement: Of 6000 blocks with one bit in fifty turned, as many come through right as the table of bursts says, within 1.5 points in a hundred.
    readout: Blocks right (measured)
    expect: { against: By the table of bursts, tolerance: 1.5 }
  - id: without-repair
    statement: Without repair as many blocks come through as have no error, 0.98 to the power of 26.
    readout: By the table of bursts
    expect: { value: 59.14, tolerance: 0.01 }
    setup:
      params: { repair: 0 }
contract:
  version: 3
  runtime:
    mode: live
  preconditions:
  - { id: stream-of-bits, statement: 'bits is a text of 26 to 4096 characters, every one 0 or 1.' }
  - { id: repair-up-to-five, statement: 'repair is a whole number from 0 to 5.' }
  oracle: rows-of-the-check-matrix
  properties:
  - starts-at-the-first-pair
  - a-block-every-26-bits
  - only-short-bursts-repaired
  - station-name-and-losses
  trace:
    path: steps
    adapter: blocks-read
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: >-
      Lean proves, for its own model of the receiver over blocks of 26 bits with the script's sixteen steps of division, that no burst of up to 10 bits leaves the syndrome zero, that the bursts tried are exactly the errors that lie within so many places and no two of up to 5 leave the same syndrome, that with a known word the data come out as sent exactly when nothing is wrong or all of it lies within the repair, that the start is the first pair, that a run over whole groups behind bits without a pair starts at the first group and gives every block, all data and the station when the first two blocks came without errors and what is wrong with any other lies within the repair, which one error turns a third block of one kind into the other, and that each reference case has the places, syndromes, kinds, data, station, losses and name stated. Nothing proves that the first pair is the right start in noise, how a name is spelled beyond the cases, or that the Rhai script computes this model.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.RdsBlockSync
      title: RDS block synchronisation, the reference cases stated to Lean
      statement: 'Answers {ones} {repair_of} {at} {syndromes} {words} {kinds} {datas} {told} {name}'
      proof: 'by unfold Answers; decide +kernel'
  cases: cases.json
  walk:
    edit: { find: 'let wrong = syndrome ^ words[block];', replace: 'let wrong = syndrome;' }
    editViolates: only-short-bursts-repaired
    editLabel: the offset word
    stepWord: Block
    lieViolates: [only-short-bursts-repaired]
---

The step between the bits of a radio station's data channel and what they say. A receiver of FM stereo locks on the pilot, takes the bits from the carrier at 57 kHz, and has an endless row of ones and zeros. This finds where the blocks begin, mends or drops the damaged ones, and spells the station's name.

**The check bits as a mark.** Every block holds 16 bits of data and 10 that make the whole divisible by a fixed polynomial over single bits. To these ten the station adds one of five words, by the block's place in its group. The receiver divides any 26 bits in a row: at the start of an errorless block the remainder is that word, and elsewhere it is anything. One hit may be chance. Two hits 26 bits apart, in the right order, happen by chance once in some hundred thousand places. So the search can stop too early: bits that stand before the first group may, with its own, make such a pair. Then the blocks that follow come out lost, and the receiver has to search again.

**What a syndrome says.** Division is linear: the remainder of a block is its word plus the remainder of the errors, whatever the data. No burst of up to ten bits leaves zero, so each is noticed where the word is known. The bursts of up to five bits, 367 of them in a block, all leave different remainders, so each can be found again and taken back.

**Where the word is not known.** The third block of a group has one of two words, C or C2. One error of three wrong bits within five places turns the first into the second, and the damaged block would look right. A bit in the second block says which it is, so the receiver goes by that. Only where the second block is lost does it go by the syndrome, and then it can be misled.

**What a repair costs.** There are 1023 remainders that mean an error, and a table of 367 bursts claims a third of them. A block with scattered errors lands on one of those by chance, and is mended into something else. With few errors that is rare and the repair wins much. With many it fills the name with wrong letters; receivers repair one or two bits, or wait for the next group.

**The name.** Groups of type 0 carry two of the eight letters each, with their place, about eleven groups a second. A letter that is missing now comes again within a second.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `bits` | string | "1010010001100101010001000000100000100000010000111101011111000001100110101111010010101001001000001000110111000100011001010100010000001000001000000100100010100101110000011001101011110100101000100010010011010101110" |  |
| `repair` | integer | 2 | 0 to 5 |

## Result of the reference request

| Field | Value |
|---|---|
| `lost` | 0 |
| `name` | "RADI____" |
| `start` | 3 |
| `station` | 9002 |
| `steps` | [{ 5 fields }, { 5 fields }, { 5 fields }, { 5 fields }, … 8 items] |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `lost`, `name`, `start`, `station`
- a table of `steps` (["at", "block", "data", "state", "syndrome"])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.rds-block-sync) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/rds-block-sync) |
| CLI | `echo '{"bits":"1010010001100101010001000000100000100000010000111101011111000001100110101111010010101001001000001000110111000100011001010100010000001000001000000100100010100101110000011001101011110100101000100010010011010101110","repair":2}' \| just capabilities invoke algoglyph.rds-block-sync -` |
| Rhai | `rds_block_sync(#{ … })` or `invoke("algoglyph.rds-block-sync", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.rds-block-sync/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_rds-block-sync` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
