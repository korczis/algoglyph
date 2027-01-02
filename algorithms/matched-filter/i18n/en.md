---
schema: algoglyph.i18n/v1
id: matched-filter
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

Whoever knows what to listen for hears it in more noise. This is that saying as arithmetic, with a proof that
nobody can listen better.

## steps

1. Work out the energy of the pulse, the sum of its squares.
2. Lay the pulse over the signal, multiply sample by sample and add up: the score of the place.
3. Keep the place if its score is larger in size than the best so far, and move on by one sample.
4. Divide the best score by the energy. That is the strength of the pulse, below zero if it is upside down.

```math
E = \sum_i p_i^2, \qquad s_k = \sum_i p_i x_{k+i}, \qquad a = \frac{s_b}{E}
```

The energy E adds up the squares of the pulse. The score s of the place k is the pulse times the signal
under it, added up. The strength a is the score of the best place b over the energy.

## complexity-interpretation

Every place costs one multiplication for every sample of the pulse. For a long pulse the same scores come cheaper
through a Fourier transform. For a flat pulse a running sum does it with no multiplication at all.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/matched-filter) and run the request below, a
biphase bit upside down in some noise. It is found at sample 2 with a strength of -2.5: the bit is a nought. Turn the
signs of the pulse and only the sign of the answer changes.

```json input
{"samples":[1,-1,-2,-3,2,3,0,1],"pulse":[1,1,-1,-1]}
```

## teaching

Write a short pulse on a strip of paper and a longer signal on another. Let the class slide one along the other and
work out a score at every place. Then let them look for a strip of the same energy that scores more.

## accessibility

The IDE shows the trace as a table, one row per place with its score and the best place so far, so nothing depends on
colour. The Step slider moves through the places with the arrow keys.

## objective.score-by-hand

Work out the score of a pulse at a place by hand and say what it is made of.

## objective.noise-grows-slower

Explain why noise grows more slowly in the score than the pulse does.

## objective.none-better

Say why no other filter lifts the pulse further out of even noise.

## misconception.shape-not-kept

The filter does not give the pulse back in its old shape; what comes out has another shape and one high point.

## misconception.upside-down

A pulse upside down is not missed; its score is as large and below zero.

## misconception.energy-counts

Twice the loudness at half the length does not give the same score over noise; what counts is the energy.
