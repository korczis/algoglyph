---
schema: algoglyph.i18n/v1
id: bayes-update
locale: en
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
---

## motivation

Decisions made under uncertainty are revised as evidence arrives: a failure rate, a click rate, the
chance that a coin is fair. Bayes' rule says how: multiply what you believed by how likely the new
observation was under each belief, then renormalise. Doing it on a grid of possible rates needs no
calculus, and the closed form of the conjugate prior gives an independent answer to check it against.

## steps

1. Choose the prior `Beta(a, b)` and lay a grid of `cells` rates from 0 to 1.
2. Give every cell its prior weight and renormalise so the weights sum to one.
3. For each observation, multiply every cell by its likelihood: the rate for a 1, one minus the rate for a 0.
4. Renormalise, and record the posterior mean, the weighted mean of the rates.
5. After the last observation the mean should equal the closed form, up to the grid's resolution.

```math
w_i \leftarrow \frac{w_i L_i}{\sum_j w_j L_j}, \qquad L_i = x_i \text{ or } 1 - x_i
```

The weight w of the rate x takes the likelihood L of the observation, the rate for a 1 and one minus the
rate for a 0, and is divided by the new sum.

```math
\operatorname{E}[x] = \frac{a + s}{a + b + n}
```

After n observations with s events the closed form gives this mean for the prior with the parameters a
and b.

## complexity-interpretation

The cost is one pass over the grid per observation, so n observations on m cells take n·m
multiplications. The grid's accuracy is not free: the posterior mean agrees with the closed form to
within two cells' width, 2/cells, which is why the contract declares that tolerance instead of
asking for equality.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/bayes-update), choose **Step**
and run the reference request below, then watch the posterior mean move with each observation. Then
set the prior to a=20, b=5 and feed three misses: a strong prior moves slowly. Finally lengthen the
observations and see every prior end near the same curve.

```json input
{"a":2,"b":2,"cells":101,"observations":[1,0,0,1,0,0,0,1,0,0,1,0,0,0,0,1,0,0,1,0]}
```

## teaching

Ask learners to predict whether the mean rises or falls with each observation before they step.
The first broken exercise gives a miss the likelihood of a hit: the posterior is still a proper
distribution, so only the independent comparison with the conjugate closed form exposes it. Say aloud
that the Lean file proves, for its own exact model, that the order of the observations does not
matter, while the script is only conformance-tested against the closed form with a declared
tolerance, which is a weaker claim than a proof.

## accessibility

The picture is one polyline of the posterior mean after each observation, scaled from 0 to 1, and a
caption under it states the observation number and the mean as a number with four decimals. Nothing
is said by colour alone. The result's `mean_by_step` holds the same values as data, so a screen reader
can follow the belief observation by observation. The Step slider moves with the arrow keys.

## objective.bayes-rule

Apply Bayes' rule on a grid, multiplying every cell by the likelihood of what was seen and renormalising.

## objective.closed-form

Check a grid posterior against the closed-form Beta(a + events, b + non-events).

## objective.prior-fades

See the prior's pull fade as evidence accumulates, every prior ending near the same curve, its width shrinking like 1/√n.

## misconception.prior-is-fact

A prior is a fact about the data; it is a belief that the observations outweigh as they accumulate.

## misconception.miss-changes-nothing

A miss does not change the belief; it multiplies every rate by one minus itself, so low rates gain weight.

## misconception.grid-is-exact

A grid posterior is exact; it is the closed form only up to the grid's resolution.
