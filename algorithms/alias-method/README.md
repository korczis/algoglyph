---
id: alias-method
title: Alias method
taxonomy: numerics/random
status: live
engine: stochastic
schema: algoglyph.entry/v2
sources:
  - id: walker-alias-1977
    ref: 'The table of cutoffs and aliases, made by pairing the poorest entry with the richest'
    purpose: history
  - id: vose-alias-1991
    ref: 'The construction in linear time with two stacks, which is the one used here'
    purpose: algorithm-reference
tags:
  - sampling
  - discrete
  - table
complexity: O(n) to build the table for n entries, O(1) for every draw
interaction: Change the number of sides and the weights and look how the columns are cut. No column ever holds more than two shades, and the bars settle on the ticks as the throws add up.
motivation: A simulation throws a loaded die a thousand million times. Walking along the running sums of the weights costs more the more sides there are. With one table, made once, a throw costs one look and one comparison, for six sides as for a million.
bounds:
  model: comparisons for one draw from n entries, the table at hand
  best: '1'
  worst: '1'
relations:
  - type: related_to
    target: box-muller
    reason: The other way to turn even numbers into a wanted distribution, for a continuous one.
pedagogy:
  difficulty: intermediate
  objectives:
    - Explain why a column never needs more than a pair of entries.
    - Build the table for a few weights by hand.
    - Say when a table is worth its building, and when a search along the sums is.
  misconceptions:
    - The table is not an approximation; but for rounding every entry has exactly its share.
    - The table is not unique; another order of pairing gives other columns and the same shares.
    - One number is enough for a draw; its whole part picks the column and the rest decides within it.
  exercises:
  - id: debt-forgotten
    prompt: Let the rich entry pay nothing for the column it tops up, run it and read which property the independent oracle names. The rich entry is then drawn too often.
    input: { weights: [1, 2, 3, 4], uniforms: [0.05, 0.3, 0.95] }
    mutations:
    - { find: 'left[l] -= 1.0 - left[s];', replace: '' }
    violates: [shares-of-the-weights]
  - id: check-lies
    prompt: Turn the comparison of a draw round, and rewrite check() to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
    input: { weights: [1, 2, 3, 4], uniforms: [0.05, 0.3, 0.95] }
    mutations:
    - { find: 'if (place - column - keep[column]).sign() < 0 { column }', replace: 'if (place - column - keep[column]).sign() >= 0 { column }' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [draws-by-the-table]
algorithm:
  properties:
    deterministic: true
  preconditions:
    - The weights are not negative, and at least one is above zero.
  invariants:
    - What the table holds of an entry and what the entry has left add up to its weight.
    - The entries not yet placed have 1 left each on average.
  limitations:
    - A weight that changes means a new table.
    - A number of 53 bits is split between the column and the decision, so with very many columns the decision gets coarse.
    - Neighbouring numbers do not give neighbouring entries, so it does not suit evenly spread or paired draws.
experiments:
  - id: rank
    title: One over the rank
    params: { shape: rank, sides: 24 }
    observe: The first shade stands on top of many columns; the heaviest side pays for the poor ones.
  - id: two-sides
    title: Two sides
    params: { shape: chance, sides: 2 }
    observe: One column has two shades and the other one; a loaded coin needs no more.
  - id: more-throws
    title: More throws
    params: { throws: 50000 }
    observe: The largest gap falls as the root of the number of throws, along the standard error.
claims:
  - id: throws-fit-the-weights
    statement: After 20000 throws the chi-square per degree of freedom is near 1, as chance alone would have it.
    readout: Chi-square per degree of freedom
    expect: { value: 1, tolerance: 1 }
  - id: walk-costs-six
    statement: For the sum of two dice a walk along the running sums makes six comparisons a throw on average, the table one.
    readout: By a walk along the running sums
    expect: { value: 6, tolerance: 0.1 }
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: weights-of-a-die, statement: 'weights holds 1 to 1024 numbers from 0 to 1e9 and not all of them are 0.' }
  - { id: uniforms-below-one, statement: 'uniforms holds at most 4096 numbers from 0 to just under 1.' }
  oracle: lengths-on-the-line
  properties:
  - shares-of-the-weights
  - every-column-once
  - draws-by-the-table
  trace:
    path: steps
    adapter: filled-columns
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: >-
      Lean proves, for its own model over fractions that fills the columns from two stacks and draws as the script does, for any weights from 0 on that are not all 0: that a round of the loop makes no weight and loses none, that the loop never gets stuck and ends within as many rounds as there are entries, that the finished table has exactly one column for every entry, each with a part of its own from 0 to 1 and an entry of the list on top, and gives every entry exactly its scaled weight; that a number from 0 to 1 falls in one column and gives its own entry on the first part of it and the other on the rest; that the lengths that give an entry add up to its share of the weights, so that an entry without weight is never drawn; and that in every reference case each entry has exactly its share of the table. The tables of the cases were written apart and may pair the entries in another way. Nothing proves anything about rounding, that the numbers given are even and independent, or that the Rhai script computes this model.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.AliasMethod
      title: Alias method, the reference cases stated to Lean
      statement: 'Answers {weights} {keeps} {others}'
      proof: 'by unfold Answers; decide +kernel'
  cases: cases.json
  walk:
    edit: { find: 'left[l] -= 1.0 - left[s];', replace: '' }
    editViolates: shares-of-the-weights
    editLabel: what the rich entry pays
    stepWord: Column
    lieViolates: [draws-by-the-table]
---

A wheel of fortune has fields as wide as the prizes are likely. To find the field from an angle one goes along the edges until the angle is passed. Alastair Walker found in the 1970s that the fields can be cut up and laid out again, so that no search is left.

**Two to a column.** Make as many columns as there are entries, all of the same width and height, so that together they hold all the weight. An entry with less than a column's worth goes into one, and the gap above it is filled from an entry that has more than enough. That column is full and done. One entry and one column fewer remain, and those left have again a column's worth each on average. So the same step works again, down to the last one.

**The draw.** Take a number from 0 to 1 and multiply it by the count of columns. The whole part is a column. The rest says how high in it: below the cut it is the column's own entry, above it the alias.

**The price.** The table costs one step for every entry, and has to be made anew when a weight changes. For a few draws a walk along the sums is cheaper. For millions from weights that stand still nothing is faster.

**The numbers are given.** This package takes the even numbers as an input and does not make them. The same request therefore always gives the same draws, and what comes out can be checked number by number.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `uniforms` | json | [0.05, 0.2, 0.3, 0.55, 0.7, 0.95] | at most 4096 items |
| `weights` | json | [1.0, 2.0, 3.0, 4.0] | at most 1024 items |

## Result of the reference request

| Field | Value |
|---|---|
| `alias` | [3, 3, 2, 2] |
| `drawn` | [0, 3, 1, 2, 2, 3] |
| `keep` | [0.4, 0.8, 1.0, 0.8000000000000002] |
| `steps` | [{"alias":3,"column":1,"keep":0.8,"left":1.4000000000000001}, {"alias":3,"column":0,"keep":0.4,"left":0.8000000000000002}, {"alias":2,"column":3,"keep":0.8000000000000002,"left":1.0}, {"alias":2,"column":2,"keep":1.0,"left":0.0}] |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- a chart of `alias`
- a chart of `drawn`
- a chart of `keep`
- a table of `steps` (["alias", "column", "keep", "left"])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.alias-method) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/alias-method) |
| CLI | `echo '{"uniforms":[0.05,0.2,0.3,0.55,0.7,0.95],"weights":[1.0,2.0,3.0,4.0]}' \| just capabilities invoke algoglyph.alias-method -` |
| Rhai | `alias_method(#{ … })` or `invoke("algoglyph.alias-method", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.alias-method/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_alias-method` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
