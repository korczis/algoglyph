---
schema: algoglyph.i18n/v1
id: ziggurat
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

Noise in a radio channel, the jitter of a particle, the first weights of a network: programs ask for normal
numbers without end. Here nearly every one is had without a root, a logarithm or a cosine.

## steps

1. Once: find the outer end at which the layers of one area close at the top of the curve.
2. Let one number pick a layer and, for the normal, the side.
3. Let a second pick a place in the layer. Left of the next layer's end it is taken.
4. Otherwise let a third pick a height. Under the curve the place is taken, above it start again at 2.
5. In the lowest layer draw from the tail instead.

## complexity-interpretation

The table is built once, one step for each layer and round of the search. After that a number costs the same
however many layers there are; more of them only make the long way rarer, until the table no longer fits into
the fastest memory.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/ziggurat) and run the request below:
eight layers and five tries, one of nearly every kind. The first is taken at once at 0.991. The third lies
above the curve and is missed. The fourth falls into the lowest layer beyond its corner at 2.338 and comes from
the tail. So five tries give four numbers.

```json input
{"shape":"normal","layers":8,"uniforms":[0.3,0.5,0.95,0.2,0.3,0.95,0.6,0.9,0.03,0.99,0.4,0.3,0.65,0.1]}
```

## teaching

Draw a falling curve on squared paper and let groups cover it with boxes of one area from the bottom up. The
last box never closes at the first go. Finding out why, and changing the first box until it does, is the
search the script makes.

## accessibility

The IDE shows the trace as a table, one row per try with its layer, place and how it ended in words. In the
picture a missed try is a cross and a taken one a dot, so nothing depends on colour. The Step slider moves
through the tries with the arrow keys.

## objective.equally-likely

Explain why layers of one area make every point equally likely.

## objective.three-endings

Tell the three ways a try can end, and what each costs.

## objective.more-layers

Say what more layers buy and what they cost.

## misconception.stairs-are-coarse

The stairs do not make the result coarse; for any number of layers the draws follow the curve itself.

## misconception.tail-cut-off

The tail is not cut off; the lowest layer stands for all of it.

## misconception.one-height

The layers are not of one height; they have one area, so the wide ones are flat.
