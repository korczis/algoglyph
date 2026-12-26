---
id: tornado-sensitivity
title: Tornado sensitivity
taxonomy: inference/attribution
status: live
engine: stochastic
sources:
  - id: practice-decisions
tags:
  - sensitivity
  - one at a time
complexity: "2d + 1 model evaluations for d inputs, 11d for the spider plot, plus the Monte Carlo runs"
interaction: 'First each input moves alone from its low to its high value, and the widest swing goes on top. The Joint Monte Carlo runs slider then sets how many draws, with every input moving at once, fill the histogram; it leaves the bars of the tornado as they are.'
related:
  - sobol-indices
motivation: Decisions made under uncertainty, and checked afterwards, rest on it.
schema: algoglyph.entry/v2
pedagogy:
  difficulty: introductory
  objectives:
  - Swing each input from low to high, the others at the base case, and sort the bars widest first.
  - Explain why one at a time is cheap and readable but blind to interactions.
  - Read the joint Monte Carlo P10–P90 spread as what the swings add up to in combination.
bounds:
  model: model evaluations
  best: 13d + 1 + n for d inputs and n Monte Carlo runs
  worst: 13d + 1 + n for d inputs and n Monte Carlo runs
data:
  - id: ranges
    title: Your ranges of the five inputs
    kind: table
    accepts: [csv, json]
    columns:
      - { key: low, unit: "the row's input in its own unit", min: -1.0e9, max: 1.0e9 }
      - { key: base, unit: "the row's input in its own unit", min: -1.0e9, max: 1.0e9 }
      - { key: high, unit: "the row's input in its own unit", min: -1.0e9, max: 1.0e9 }
    rows: { min: 5, max: 5 }
    bytes: 65536
    replaces: ranges
    ignores: []
    url_bytes: 1800
    note: Five rows, one for each input of the margin model in its order, volume, price, unit cost, loss rate (a fraction) and fixed cost, each with its low, base and high value; a row's three values are sorted, so they may come in any order. The plate swings each of your inputs alone and runs the joint Monte Carlo on triangular distributions over your ranges. The model stays the plate's own; only its inputs are yours.
---

Each input swung from low to high alone, sorted into a tornado.

The model is a generic margin, volume × (price − unit cost) × (1 − loss rate) − fixed cost, around a seeded base case. Each input in turn is set to its low and then its high value with the others held at the base, and the bars are sorted widest first; colour shows whether the output rises or falls as the input goes up.

One at a time is cheap and readable but blind to interactions: price and unit cost multiply volume, so their swings depend on where volume is held. The joint Monte Carlo run below draws all inputs together from triangular distributions on the same ranges, and its P10–P90 spread is what the swings add up to in combination.
