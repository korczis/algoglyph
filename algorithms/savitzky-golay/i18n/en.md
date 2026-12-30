---
schema: algoglyph.i18n/v1
id: savitzky-golay
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

The height of a peak says how much of a substance is there, and its width says in what state. Noise hides
both. Averaging the neighbours lowers the noise and lowers the peak with it, so the answer is wrong in a
smooth way. Following the peak's own curve leaves it standing.

## steps

1. Over the places of a window build polynomials at right angles to each other, each from the two before.
2. From them take the weights that give the fitted value at every place of the window.
3. For each sample inside the signal multiply its window by the weights of the middle and add up.
4. Near an end use the last whole window, and the weights of the place where the sample stands in it.

```math
y_n = \sum_{i=-h}^{h} w_i x_{n+i}
```

Inside the signal every value is its window of h samples on either side times the weights of the middle,
added up.

## complexity-interpretation

The fit is paid for once. After it every sample costs one multiplication for each sample of the window, the
same as a running mean with weights.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/savitzky-golay) and run the request
below, the squares from 0 to 64 with the one at the fifth place ten too high. The `value` there is 29.857
instead of 35: the parabola through five samples gives back 17 of 35 parts of the error. Set `degree` to 0
and the squares themselves are bent.

```json input
{"samples":[0,1,4,9,16,35,36,49,64],"half":2,"degree":2}
```

## teaching

Fit a line to three samples on paper, once with numbers and once with letters. The letters show that the
value in the middle is the mean, whatever the numbers. Do the same with a parabola and five samples and the
weights of the 1964 table appear. The Lean file has them for every window.

## accessibility

The IDE shows the trace as a table, one row per sample with the start of its window, its value and by how
much it was moved, and the weights as a list, so nothing depends on colour. The Step slider moves through
the samples with the arrow keys.

## objective.fit-is-a-sum

Explain why a least-squares fit in a moving window is one fixed weighted sum.

## objective.window-for-a-peak

Choose a window and a degree for a peak of a known width.

## objective.noise-from-weights

Read off the weights how much noise they leave.

## misconception.one-polynomial

The polynomial is not laid through the whole signal; every sample has its own, and only one value of it is used.

## misconception.three-beats-two

A degree of three gives the same middle values as two; the odd powers add nothing at the middle.

## misconception.ends-as-good

The ends are not smoothed as well as the rest; there the window lies to one side.
