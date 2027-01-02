---
schema: algoglyph.i18n/v1
id: rejection-sampling
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

Often a curve can be worked out at any place and nothing more is known about it: no inverse, not even its
area. To draw from it exactly all the same, throw even points at a box around it and keep the right ones.

## steps

1. Put a box around the curve, as high as its highest point or higher.
2. Take one number for a place and one for a height in the box.
3. If the height is below the curve at that place, the place is drawn.
4. If not, throw the try away and take two new numbers.

## complexity-interpretation

A try costs two numbers and one look at the curve. How many tries a value takes is a matter of chance; on
average it is the area of the box over the area under the curve.

```math
N = \frac{M\,(b - a)}{\int_a^b f(x)\,dx}
```

The mean number of tries N is the area of the box, M high and from a to b wide, over the area under the
curve f.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/rejection-sampling) and run the request
below, a curve that rises to 2 and falls to 1 in a box 2 high. Of the five tries the first, third and fourth
are under the curve and draw 1, 2 and 3. The curve fills 0.625 of the box. Set `bound` to 4 and only the first
is kept.

```json input
{"heights":[0,2,1],"bound":2,"low":0,"high":4,"uniforms":[0.25,0.25,0.125,0.75,0.5,0.875,0.75,0.5,0.875,0.875]}
```

## teaching

Draw a hill on squared paper, throw two dice for a square, and keep the throws under the hill. Count the kept
ones column by column beside the hill. Then let the class guess the area of the hill from the share kept.

## accessibility

The IDE shows the trace as a table, one row per try with its place, its height, the height of the curve and
whether it was kept, and the picture tells kept from thrown away by full and empty marks, so nothing depends
on colour. The Step slider moves through the tries with the arrow keys.

## objective.places-follow-the-curve

Explain why the places kept follow the curve.

## objective.tries-from-areas

Work out from two areas how many tries a value costs.

## objective.curve-above-the-box

Say what happens when the curve rises above the box.

## misconception.thrown-away-spoils

The tries thrown away are not a mistake that spoils the result; under a box that covers the curve, and with even and independent numbers, the values kept follow it exactly.

## misconception.area-of-one

The curve need not have an area of 1; only its form counts.

## misconception.higher-is-safer

A higher box is not safer once it covers the curve; it only costs more tries.
