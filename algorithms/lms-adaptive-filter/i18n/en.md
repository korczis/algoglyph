---
schema: algoglyph.i18n/v1
id: lms-adaptive-filter
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

The way from a speaker to a microphone, from an aerial to the next, from the mains to a cable changes all the
time, and nobody writes it down. What goes in and what comes out can both be measured. A filter that learns
from these two alone keeps up with the change.

## steps

1. Put the new sample in front and drop the oldest.
2. Guess: every weight times the sample it stands at, added up.
3. The error is the wanted value less the guess.
4. Move every weight by the rate times the error times its sample; normalised, over the power of the samples.

```math
y_n = \sum_i w_i x_{n-i}, \qquad e_n = d_n - y_n, \qquad w_i \leftarrow w_i + \mu\,e_n x_{n-i}
```

The guess y is every weight times its sample, added up; the error e is the wanted value d less the
guess. Every weight then moves by the rate μ times the error times its sample. Normalised, μ is divided
by the sum of the squares of the samples held.

## complexity-interpretation

One product for each weight to guess and one to learn, so learning doubles the work of the filter and no more.
No table of the signal's statistics is kept and no equations are solved.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/lms-adaptive-filter) and run the
request below. Every wanted value is twice the sample plus the one before it. The first guess is 0 and the
error 2; by the last sample the error is 0.09. Set `rate` to 1 and the filter is right from the third sample
on. Set it to 2 and it is not, and the last error is 27: the rate times the power has passed two.

```json input
{"samples":[1,0,-1,2,1,-1],"wanted":[2,1,-2,3,4,-1],"taps":2,"rate":0.25,"normalised":false}
```

## teaching

Start with one weight and a constant input, on paper. The error shrinks by the same factor each time. Let the
class find the rate at which it is gone at once, the one at which it only changes its sign, and what comes
beyond.

## accessibility

The IDE shows the trace as a table, one row per sample with the guess, the error and the power, and the
weights as a list, so nothing depends on colour. The Step slider moves through the samples with the arrow keys.

## objective.which-way

Explain why the error times a sample says which way to move that sample's weight.

## objective.choose-a-rate

Choose a rate between slow learning and a restless end.

## objective.running-away

Tell when the weights run away, from the rate and the power of the input.

## misconception.error-to-nothing

The error does not go to nothing; what the filter cannot explain stays, and the steps add to it.

## misconception.more-weights

More weights are not better; each one that has nothing to do still trembles.

## misconception.knows-the-path

The filter does not need to know the path; it needs a value to compare its guess with.
