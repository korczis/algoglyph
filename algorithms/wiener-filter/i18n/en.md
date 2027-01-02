---
schema: algoglyph.i18n/v1
id: wiener-filter
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

A filter drawn by hand passes a band and stops the rest. How wide the band should be, and how much of a doubtful
frequency to keep, is then a matter of taste. This filter has a measure, the squared error, and the best weights
for it can be computed from an example of what is heard and what is wanted.

## steps

1. Measure how alike the samples are to themselves, and the wanted signal to them, for every number of places.
2. The first weight is what the two have in common over the power of the samples.
3. For one weight more, find the best way to foretell the oldest sample from the others.
4. See what the new place still has in common with the error, and correct all weights by it, along that way.
5. Repeat from 3 until there are enough weights.

```math
w_0 = \frac{\sum_n d_n x_n}{\sum_n x_n^2}
```

The first weight is the wanted signal d times the samples, added up, over the squares of the samples
added up.

## complexity-interpretation

Measuring the two lists takes nearly all of the time, two products for each sample and weight. The equations
then cost about as many products as twice the square of the number of weights, which for a few dozen is nothing.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/wiener-filter) and run the request below.
With one weight 6.875 is left of the wanted signal, with two only 0.873. Every wanted value is about twice the
sample plus the one before it, and the weights are 2.02 and 0.87. Make the third wanted value 1 or 2 and see
how both weights move, although only one value has changed.

```json input
{"samples":[1,2,-1,0,1,1],"wanted":[2,5,0,-1,2,3],"taps":2}
```

## teaching

Begin with one weight. Draw the squared error over it: a bowl. Its lowest point is where the slope is nothing,
and the slope is what the error and the samples have in common. Two weights make a bowl with two directions,
and the same sentence twice.

## accessibility

The IDE shows the trace as a table, one row per weight with both measured values, all weights so far and the
error left, so nothing depends on colour. The Step slider adds the weights one by one with the arrow keys.

## objective.nothing-in-common

Explain why the error of the best weights has nothing in common with any sample the filter holds.

## objective.two-equations

Write down the equations for two weights from the correlations of two short signals.

## objective.waiting

Say what waiting for a few more samples buys, and why more weights alone cannot replace it.

## misconception.passes-it-whole

The best filter is not the one that lets the wanted signal through whole; where noise is as strong as the
signal, half is best.

## misconception.small-error

An error with nothing in common with the samples is not a small error; it is one that no weights can make smaller.

## misconception.best-for-ever

The weights are best for signals like the one they were computed from; when the signal changes they are not.
