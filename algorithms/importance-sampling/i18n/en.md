---
schema: algoglyph.i18n/v1
id: importance-sampling
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

Rare faults in a radio link, light that finds a small window in a dark room, the losses of a bad year: what
matters hardly ever happens. A computer can make it happen often, as long as it writes down by how much.

## steps

1. Choose a proposal that can give all that the target can, and often gives what matters.
2. Draw an entry by the proposal.
3. Weigh it: its chance in the target over its chance in the proposal.
4. Average weight times value over all draws.
5. Look at the effective number of draws before you believe the result.

```math
w(x) = \frac{p(x)}{q(x)}, \qquad \hat{\mu} = \frac{1}{n} \sum_{k=1}^{n} w(x_k)\,f(x_k)
```

The weight w of an entry is its chance p in the target over its chance q in the proposal. The estimate
is the mean of weight times value f over the n draws.

## complexity-interpretation

A draw costs what the proposal costs, plus one division. The gain is in the number of draws: for a chance of
three in a hundred thousand, one well placed draw is worth about seven thousand plain ones.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/importance-sampling) and run the
request below. The last entry has 2 chances in 100, but every entry is drawn alike. In eight draws it comes
twice, with a weight of 0.08 each, and the estimate is 0.02: exact by luck, since every entry came twice. The
eight draws are worth 5.36 of equal weight.

```json input
{"values":[0,0,0,1],"target":[50,30,18,2],"proposal":[1,1,1,1],"uniforms":[0.1,0.4,0.6,0.8,0.9,0.2,0.7,0.3]}
```

## teaching

Ask a class for the share of left-handers in a school by asking only one club full of them. Let the pupils
find what they must know about the club to mend the answer, and what no mending helps against: a group that is
not in the club at all.

## accessibility

The IDE shows the trace as a table, one row per draw with the entry, its value, its weight and the estimate so
far, so nothing depends on colour. The Step slider moves through the draws with the arrow keys.

## objective.why-the-ratio

Explain why the weight is the chance asked about over the chance drawn with.

## objective.choose-a-proposal

Choose a distribution to draw from for a rare event.

## objective.effective-number

Read the effective number of draws and say when it warns.

## misconception.wrong-means-biased

Drawing from the wrong distribution does not bias the answer; the weights take it back exactly.

## misconception.best-is-the-target

The best distribution to draw from is not the one asked about.

## misconception.small-error-is-proof

A small standard error is no proof; when the heavy draws have not come yet, the error does not know of them.
