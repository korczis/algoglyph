---
schema: algoglyph.i18n/v1
id: overlap-add-convolution
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

Everything that echoes, blurs or filters is a convolution: a hall, a lens, an equaliser. The long ones are out
of reach by the definition. Cut into blocks and sent through the frequencies they run while one listens.

## steps

1. Fill the filter up with zeros to the length of the transform, and transform it once.
2. Take the next block of samples, as many as leave room for the tail, and transform it too.
3. Multiply the two frequency by frequency and transform back.
4. Add the result to what is there already: the block's start falls on the tail of the one before.

```math
Y_k = X_k H_k
```

At every frequency k the transform of the block's result is the transform of the block times that of the
filter.

## complexity-interpretation

A transform of N costs about N times its logarithm, and a block of N less the taps shares that price. With N a
few times the taps a sample pays for the logarithm of the taps, and no longer for the taps themselves.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/overlap-add-convolution) and run the
request below. The transform of 8 takes blocks of 6. The seventh sample starts the second block, at place 6. The
first block left 10 there, twice the fifth sample; the second adds 7, and the value is 17.

```json input
{"samples":[1,2,3,4,5,6,7],"taps":[1,0,2],"size":8}
```

## teaching

Give each group of the class one block to convolve on paper. Then let the groups lay their strips under each
other, moved to their places, and add the columns. A class that did the whole in one piece compares.

## accessibility

The IDE shows the trace as a table, one row per block with its start, its length, the tail it finds and what it
adds, so nothing depends on colour. The Step slider moves through the blocks with the arrow keys.

## objective.cut-anywhere

Explain why a convolution may be cut into blocks at any place.

## objective.room-for-the-tail

Say how long a transform must be for a block and its tail.

## objective.when-it-pays

Tell when the way over the frequencies is cheaper than the definition.

## misconception.no-seam

The blocks leave no seam; the added tails give the same values as the whole, but for rounding.

## misconception.longer-is-cheaper

A longer transform is not always cheaper; past a few times the taps the price rises again.

## misconception.as-long-as-the-block

A transform as long as the block is too short; the tail would come round and fall on the block's own start.
