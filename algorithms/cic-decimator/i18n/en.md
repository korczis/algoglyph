---
schema: algoglyph.i18n/v1
id: cic-decimator
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

A software radio listens to a band two million samples wide to hear a station that needs fifty thousand.
Everything else has to go before it folds onto the station, and the filter that does it runs at the full
rate. Multiplications there are what a chip can least afford. This filter has none, and it does not even
mind that its registers overflow.

## steps

1. Add the sample to the first running sum, that sum to the second, and so on through all `stages`.
2. After every `down` samples keep the last running sum; forget the others that passed.
3. Take from the kept value the one `delay` kept values before it; do it once for every stage.
4. Let every register wrap round at its end; count it in `wraps`, but do not repair it.
5. Divide by the `gain` if the size of the samples is wanted.

```math
s_n = s_{n-1} + x_n, \qquad y_m = c_m - c_{m-M}
```

A running sum adds every sample to the sum before it. A difference takes from the kept value c the one
kept M places earlier, where M is `delay`.

## complexity-interpretation

Doubling the decimation costs no more additions and no more registers, only one more bit in each for
every stage. The price is paid elsewhere: the band droops and a filter with multiplications must level it,
but that one runs at the low rate, where there is time.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/cic-decimator) and run the request
below, a constant of one. The last values are 16, the `gain`, although the running `sum` went from 10 to
-28 on the way. Then set `bits` to 5: `fits` turns false, and the same constant comes out as -16.

```json input
{"samples":[1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],"down":4,"stages":2,"delay":1,"bits":6}
```

## teaching

A clock is the picture to use: from ten to two is four hours, although two is less than ten. A
register is such a clock, and a difference read off it is right as long as it is shorter than one turn. Let
learners find the width at which it fails by hand. Say aloud that the Lean file proves this for every
signal and every size of register, which no number of runs could.

## accessibility

The IDE shows the trace as a table, one row per output with the running sum and the value, so a sum that
changes its sign while the value stays can be read as numbers. `gain`, `needed`, `fits` and `wraps` are
single values a screen reader announces. The Step slider moves through the outputs with the arrow keys.

## objective.moving-sum

Explain why a running sum less its own past is a moving sum, and why the difference may be taken after decimation.

## objective.register-width

Work out the register's width from the decimation, the stages and the samples.

## objective.zeros

Find the frequencies the filter removes completely, and say why they are the right ones.

## misconception.overflow-is-a-fault

The running sums overflow all the time, and this is not a fault; only an answer too large for the register is.

## misconception.flat-band

The filter is not flat in its band; it droops, more with every stage.

## misconception.wider-differences

A wider register in the differences does not help where the running sums were narrower.
