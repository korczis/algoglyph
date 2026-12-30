---
schema: algoglyph.i18n/v1
id: polyphase-resampler
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

A radio's converter runs at millions of samples a second, a sound card at 48,000. The step from one to the
other must not let in what lies above half of the new rate, so a filter goes with it, and a filter at a
high rate is dear. The trick of the phases makes it as cheap as a filter at the low rate, with the same
answer.

## steps

1. Output `m` lies at the place `m · down` of the rate that is `up` times faster.
2. Divide the place by `up`: the quotient is the `newest` sample, the remainder the `phase`.
3. Multiply that sample by the coefficient number `phase`, the sample before it by the one `up` further, and so on back.
4. The sum is the output; move on by `down` places.
5. The `gains` of the phases tell whether a constant stays constant.

```math
n = \left\lfloor \frac{mM}{L} \right\rfloor, \qquad \varphi = mM \bmod L, \qquad y_m = \sum_j h_{\varphi + jL}\,x_{n-j}
```

With L for `up` and M for `down`, the place of the output m gives the newest sample n as a quotient and
the phase φ as a remainder. The output adds up every L-th coefficient from φ on, times the samples from
n back.

## complexity-interpretation

An output costs the filter's length divided by `up`, not multiplied by anything. A longer filter is needed
when the ratio is large, because it is counted in samples of the slower rate; so a receiver that comes
down from millions of samples does it in stages, the cheapest first, and leaves the odd ratio for last.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/polyphase-resampler) and run the
request below. Read `phase` down the table: 0, 2, 1 and again, for every output moves two places on in
threes. All three `gains` are 3, so this filter makes a constant three times as large; divide its
coefficients by 3 and the outputs keep the size of the samples.

```json input
{"samples":[0,3,6,3,0,-3,-6,-3],"up":3,"down":2,"filter":[1,2,3,2,1]}
```

## teaching

Have learners write the zeros out on paper once, for up three and down two, and cross out every product
with a zero and every output that is thrown away. What is left is the algorithm. The broken exercise
starts each output at the first coefficient; ask why a slow signal hides it. Say aloud that the Lean file
proves the structure for every filter, good or bad, and says nothing about which filter is good.

## accessibility

The IDE shows the trace as a table, one row per output with its newest sample, its phase and its value, so
the order of the phases reads as numbers. `multiplications` and `stuffed` are single values a screen reader
announces. The Step slider moves through the outputs with the arrow keys.

## objective.place-of-an-output

Find the newest sample and the phase of any output from its number and the ratio alone.

## objective.where-copies-come-from

Explain where the copies of a tone come from and why the filter must cut at half of the slower rate.

## objective.count-the-products

Count the multiplications an output costs, with the zeros and without.

## misconception.approximation

The polyphase form is no approximation; it leaves out only products with a zero.

## misconception.larger-up-costs

A larger L does not cost more an output; each phase is as short as the filter is long in samples of the slower rate.

## misconception.just-skip

Leaving samples out without a filter does not merely lose detail; tones above half of the new rate come back as false ones.
