---
id: shapley-values
title: Shapley values by sampling
taxonomy: inference/attribution
status: live
engine: stochastic
sources:
  - id: practice-decisions
tags:
  - shapley
  - attribution
complexity: "2ᵈ + m(d + 1) model evaluations: the 2ᵈ exact values, then d + 1 per sampled ordering"
interaction: 'The Inputs slider sets how many bars share the credit, and the Pairwise interactions slider how many terms join two inputs; at 0 every ordering gives the same shares. The Sampled orderings slider sets how long the estimates have to settle on the ticks of the exact values.'
related:
  - sobol-indices
  - tornado-sensitivity
motivation: Decisions made under uncertainty, and checked afterwards, rest on it.
schema: algoglyph.entry/v2
pedagogy:
  difficulty: intermediate
  objectives:
  - Value a coalition as the model's output with its inputs at the instance, the rest at a baseline.
  - See why sampled orderings' contributions telescope, so the estimates add up to v(all) − v(none).
  - Watch the largest error against the exact values fall like one over the square root of m.
algorithm:
  paradigm: randomized
bounds:
  model: model evaluations
  best: 2ᵈ + m(d + 1)
  worst: 2ᵈ + m(d + 1)
data:
  - id: game
    title: Your coalition values v(S)
    kind: series
    accepts: [csv, json]
    columns:
      - { key: v, unit: '1', min: -1.0e12, max: 1.0e12 }
    rows: { min: 4, max: 64 }
    bytes: 65536
    replaces: game
    ignores: [d, pairs]
    url_bytes: 1800
    note: Your series is a cooperative game, the value v(S) of every coalition S in bit-mask order, so row k + 1 is the coalition of the players whose bits are set in k (the first row is the empty coalition, the second player 1 alone, the fourth players 1 and 2). With 2^d values, up to 64, there are d players; of any other count the first 2^d are used, and the plate says so. The exact values walk every ordering of your players, and the sampled ones converge on them.
claims:
  - id: error-small-at-600-orderings
    statement: >-
      With 600 sampled orderings of seed 4242's five inputs the largest error against the exact
      values is below three standard errors of the least certain input, 3σ/√600 = 0.0195, where
      σ = 0.159 is that input's exact spread of marginal contributions over all 120 orderings.
    readout: Largest error
    expect: { below: 0.0195 }
  - id: error-falls-like-one-over-root-m
    statement: >-
      With 4,000 sampled orderings of the same model the largest error falls below
      3σ/√4000 = 0.00756, the same three standard errors shrunk by √(600/4000).
    readout: Largest error
    expect: { below: 0.00756 }
    setup:
      params: { m: 4000 }
  - id: estimates-add-up-exactly
    statement: >-
      The sampled contributions telescope, so the estimates add up to v(all) − v(none) exactly at
      every step: the two agree to the six decimals the readout prints.
    readout: Sum of estimates
    expect: { against: Sum of estimates, against_number: 2, tolerance: 0.000001 }
  - id: additive-model-has-no-error
    statement: >-
      With no pairwise interactions the model is additive, so in every ordering input i adds
      exactly aᵢ (xᵢ − bᵢ) and every sampled estimate equals the exact value: the largest error is
      zero, up to float rounding of order 10⁻¹⁶, far below the 0.0000 the readout prints.
    readout: Largest error
    expect: { value: 0, tolerance: 0 }
    setup:
      params: { pairs: 0 }
  - id: estimates-add-up-without-interactions
    statement: >-
      The telescoping does not depend on the model: with no interactions the estimates still add
      up to v(all) − v(none) to the six decimals the readout prints.
    readout: Sum of estimates
    expect: { against: Sum of estimates, against_number: 2, tolerance: 0.000001 }
    setup:
      params: { pairs: 0 }
  - id: estimates-add-up-with-four-interactions
    statement: >-
      With four pairwise interactions, each split as ½ β (xᵢ − bᵢ)(xⱼ + bⱼ) to input i, the
      estimates add up to v(all) − v(none) to the six decimals the readout prints.
    readout: Sum of estimates
    expect: { against: Sum of estimates, against_number: 2, tolerance: 0.000001 }
    setup:
      params: { pairs: 4 }
---

Each input's average marginal contribution over random orderings.

The game's value of a coalition is the model's output with the coalition's inputs at the instance and the others at a baseline. In each sampled ordering every input's marginal contribution is recorded; the averages are unbiased estimates, and because each ordering's contributions telescope to v(all) − v(none), the estimates add up to it exactly at every step.

With at most six inputs every ordering can be walked, so the exact values are drawn as ticks and the largest error is measured against them; it falls like one over the square root of the orderings sampled. The model has two pairwise interactions by default (their number is a control), whose credit the Shapley value splits evenly between the pair.
