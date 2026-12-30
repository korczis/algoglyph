---
schema: algoglyph.i18n/v1
id: nlms-adaptive-filter
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

Speech changes its power by a factor of a thousand between a whisper and a shout, and a radio signal by far more
as the receiver moves. A rule whose speed depends on that power has to be tuned again all the time. Dividing by
the power, which the filter can sum up from the samples it holds anyway, does the tuning.

## steps

1. Put the new sample in front and drop the oldest.
2. Guess: every weight times the sample it stands at, added up. The error is the wanted value less the guess.
3. Sum up the squares of the samples held, and add the small number.
4. Move every weight by the rate times the error times its sample, over that sum.

```math
y_n = \sum_i w_i x_{n-i}, \qquad e_n = d_n - y_n
```

The guess y is every weight times its sample, added up; the error e is the wanted value d less the
guess.

```math
w_i \leftarrow w_i + \frac{\mu\,e_n x_{n-i}}{\varepsilon + \sum_j x_{n-j}^2}
```

Every weight moves by the rate μ times the error times its sample, over the small number ε plus the
squares of the samples held.

## complexity-interpretation

One product for each weight to guess, one to learn and one for the power, and a single division. The power can
also be kept from sample to sample, by adding the newest square and taking the oldest away; two products then do.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/nlms-adaptive-filter) and run the
request below. Look at `error` and `after`: the second is always half of the first, because the rate is a half.
Now divide every sample and every wanted value by ten. The errors are a tenth, and the weights at the end are
the same, 1.75 and 0.75. Set `small` to 100 and try both again: now they differ.

```json input
{"samples":[10,0,-10,20,10,-10],"wanted":[20,10,-20,30,40,-10],"taps":2,"rate":0.5,"small":0}
```

## teaching

Take two weights and draw them as a point on squared paper. Each sample draws a straight line: all weights that
would have been right about it. With a rate of 1 the point goes to that line by the shortest way. Let the class
find out why the loudness of the sample does not matter: it is not in the picture.

## accessibility

The IDE shows the trace as a table, one row per sample with the guess, the error, the error asked again and the
power, and the weights as a list, so nothing depends on colour. The Step slider moves through the samples with
the arrow keys.

## objective.loudness-out

Show why dividing by the power held takes the loudness out of the rule.

## objective.share-of-the-error

Read the rate as the share of the error that one move takes away.

## objective.small-number

Say what the small number beside the power is for and what it costs.

## misconception.changes-the-volume

Normalising does not change the volume of the signal; only the size of the step is divided.

## misconception.above-one

A rate above 1 does not learn faster; it goes past the answer, and at 2 it ends as far on the other side.

## misconception.any-signal

Independence of the level is not independence of the signal; one that is strong at some frequencies only is
still learnt slowly at the others.
