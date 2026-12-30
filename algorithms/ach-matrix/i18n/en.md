---
schema: algoglyph.i18n/v1
id: ach-matrix
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

A payment is missing: theft, a mistake or a delay at the bank? Whoever likes one explanation finds
evidence for it, and most of that evidence fits the others too. Richards Heuer, who taught analysts at
the CIA, turned the question around: write every explanation down, rate all the evidence against each,
and keep the one with the least against it.

## steps

1. Write the rival hypotheses across the top and the items of evidence down the side.
2. Give each item a weight for how credible and relevant it is.
3. Rate each item against each hypothesis, from very inconsistent (II) to very consistent (CC).
4. For each hypothesis add the weight of every I and twice the weight of every II. Add nothing for the rest.
5. Rank the hypotheses from the lowest score. Equal scores share a place.
6. Look for the items the ranking hangs on, and for evidence that would refute the leader.

```math
S_h = \sum_{e:\,\mathrm{I}} w_e + 2 \sum_{e:\,\mathrm{II}} w_e
```

The score S of the hypothesis h is the weight w of every item rated I against it, and twice the weight
of every item rated II.

## complexity-interpretation

Every cell is read once, so the work is the size of the matrix, and ranking a dozen hypotheses costs
nothing beside it. The expensive part is human: a matrix of ten items and four hypotheses asks for
forty honest judgements.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/ach-matrix) and run the request
below. Hypothesis 1 has three items very much in its favour and one against it, and it ends last. Now
change the last row to `[-2,-2,-2]`: every score rises by 2 and the leader stays, but hypothesis 1 now
shares its place, because that item no longer tells anybody apart.

```json input
{"weights":[1,1,1,1],"cells":[[0,2,0],[0,2,0],[0,2,-1],[0,-2,0]]}
```

## teaching

Give a class a short case and let each group defend one explanation, then fill one matrix together.
Rows where all ratings agree are the lesson: they feel like proof and decide nothing. The first broken
exercise counts evidence in favour and turns the ranking around; the second only reverses ties, which
matters as soon as somebody reads the first of two equal hypotheses as the winner.

## accessibility

The trace is a table with one row per item: its diagnosticity, the leader after it and the lead. Every
cell of the plate is a button with its rating written as II, I, N, C or CC, so colour is never the only
sign, and the keyboard reaches all of them.

## objective.rank-by-contradiction

Rank rival hypotheses by the weighted evidence that contradicts each, not by the evidence that fits it.

## objective.no-diagnostic-value

Recognise an item rated alike for every hypothesis as evidence with no diagnostic value.

## objective.candidate-and-ties

Read the least contradicted hypothesis as a candidate to test further, and report equal scores as a tie.

## misconception.most-support-wins

The hypothesis with the most evidence in its favour wins; evidence that fits it may fit its rivals as well, so only what contradicts a hypothesis counts.

## misconception.every-item-helps

Every item of evidence helps; one that is rated alike for every hypothesis changes no place, however credible it is.

## misconception.leader-is-the-truth

The leader is the truth; it is the hypothesis least contradicted so far, and one missing or misleading item can change it.
