---
schema: algoglyph.i18n/v1
id: ca-cfar
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

Whoever listens for signals hears noise most of the time, and never knows beforehand how loud it will be. A
fixed threshold needs somebody to keep setting it. This one sets itself, at every frequency and in every
moment, from what is heard right beside.

## steps

1. For a cell, leave out the guard cells to either side.
2. Average the powers of the neighbours beyond them.
3. Multiply by the factor for their count and for the rate of false alarms wanted.
4. The cell is a hit when its power is above that.

## complexity-interpretation

The script adds up every cell's neighbours anew, which costs their count each time but lets no rounding pile up.
With a running sum of all the powers each mean is a difference, and the count of neighbours costs nothing.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/ca-cfar) and run the request below. The
fifth cell stands at 40 over a threshold of 6.69 and is the only hit. The cell of 3 beside it is none. Set
`guard` to 0: the target is still found, but the noise around its neighbours now reads 11 and more.

```json input
{"powers":[1,2,1,1,40,3,1,2,1,1],"guard":1,"train":2,"false_alarm":0.05}
```

## teaching

Give the class a printed row of numbers with one large one, and two such rows from places of different noise.
Ask for one level that finds both. There is none; then ask what each could use instead.

## accessibility

The IDE shows the trace as a table, one row per cell with the noise, the count of neighbours, the threshold and
whether it is a hit, so nothing depends on colour. The Step slider moves through the cells with the arrow keys.

## objective.a-multiple

Explain why the threshold is a multiple of the noise and not a level.

## objective.what-the-guard-is-for

Say what the guard cells are for.

## objective.how-many-neighbours

Tell how the count of neighbours trades a calm threshold for a sharp eye.

## misconception.not-zero

A constant rate of false alarms is not a rate of zero; it is chosen, and the hits hold it.

## misconception.targets-found

The rate of targets found is not constant; it falls with their strength.

## misconception.more-neighbours

More neighbours do not always help; where the noise changes they tell of another place.
