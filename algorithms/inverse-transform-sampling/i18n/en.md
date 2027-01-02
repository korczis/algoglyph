---
schema: algoglyph.i18n/v1
id: inverse-transform-sampling
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

Simulations need waiting times, energies, heights, and the machine gives only even numbers. Where the
distribution function is known, or measured data stand in for it, this is the plainest way from one to the
other, and the only one that keeps the order of the numbers.

## steps

1. Add up the weights of the bars from left to right.
2. Stretch the number from 0 to 1 to the whole of the weights.
3. Find by halves the bar in which the running sum passes it.
4. Go as far into the bar as the rest of the number is of the bar's weight.

```math
x = e_i + \frac{u W - S_i}{w_i}\,(e_{i+1} - e_i)
```

The number u is stretched to the whole weight W. What is left of it after the sum S of the bars before
the bar i, over the weight of that bar, says how far x lies between the two edges e of the bar.

## complexity-interpretation

The sums are made once. After that a value costs about ten looks for a thousand bars and twenty for a million,
or a single formula where the inverse is known.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/inverse-transform-sampling) and run the
request below, three bars with the weights 1, 5 and 2. The number 0.5 is 4 of the 8. The first bar uses up 1,
so 3 of the 5 in the second are left, and the value is 1.6. The number 0.75 is just used up by the first two
bars and gives the edge 2.

```json input
{"edges":[0,1,2,4],"weights":[1,5,2],"uniforms":[0.0625,0.25,0.5,0.75,0.875]}
```

## teaching

Let the class stand along a wall by height and measure their places. Draw numbers, point at the places, and
write the heights down. Then draw the curve of the shares and find the same people by reading it sideways.

## accessibility

The IDE shows the trace as a table, one row per number with its bar, the part of the bar and the value, so
nothing depends on colour. The Step slider moves through the numbers with the arrow keys.

## objective.steep-catches-many

Explain why a steep part of the distribution function catches many numbers.

## objective.bars-by-hand

Draw values from a few bars by hand.

## objective.exponential-turned-round

Turn the distribution function of the exponential round with pen and paper.

## misconception.density-turned-round

It is the distribution function that is turned round, not the density.

## misconception.makes-chance

The method does not make chance; the same numbers always give the same values.

## misconception.empty-bar

A bar without weight does no harm; the function is flat there and the search steps over it.
