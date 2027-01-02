---
schema: algoglyph.i18n/v1
id: bilinear-transform
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

The best filters were found long before there were computers to run them. This is the bridge: a rule that turns
a drawing of coils and capacitors into a handful of numbers, and keeps what made the filter good.

## steps

1. Choose the frequency that must stay in its place and take the tangent of its angle, the pull.
2. Start with the coefficients of the highest power, above and below.
3. Multiply what is there by 1 - q and add the next coefficient with one more factor of pull (1 + q) than before.
4. When all powers are taken, divide everything by the first coefficient below.

```math
T_0 = a_N, \qquad T_j = (1 - q)\,T_{j-1} + a_{N-j}\,\bigl( k\,(1 + q) \bigr)^j
```

Start with the coefficient of the highest power N. At every step multiply what is there by one minus q,
and add the next coefficient times as many factors of the pull k and of one plus q as there have been
steps.

## complexity-interpretation

The work is done once, when the filter is made. Running it costs two multiplications for every power and sample,
and those do not depend on where the edge lies.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/bilinear-transform) and run the request
below, one resistor and one capacitor matched at a quarter of the rate. The answer is half of this sample plus
half of the last, with nothing fed back: the simplest filter there is. Set `pull` to 0.5 and a third of the last
value is fed back.

```json input
{"above":[1],"below":[1,1],"pull":1}
```

## teaching

Let the class add up a short row of numbers in trapezia by hand, then write the same as a rule with the sum
before. That rule is the transform of one over s.

## accessibility

The IDE shows the trace as a table, one row per coefficient with its power, its place and both values, so
nothing depends on colour. The Step slider moves through the coefficients with the arrow keys.

## objective.trapezia

Say what becomes of an integral when it is added up in trapezia.

## objective.still-settles

Explain why a filter that settles still settles after the transform.

## objective.choose-the-pull

Choose the pull so that one frequency stays where it was.

## misconception.moves-not-errs

The transform does not add an error to the strength; it moves the frequencies, and each keeps the strength it had.

## misconception.one-match

Only one frequency can be matched, not the whole curve.

## misconception.higher-rate

A higher rate does not remove the squeeze; it moves it up, out of the way.
