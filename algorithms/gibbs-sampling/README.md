---
id: gibbs-sampling
title: Gibbs sampling
taxonomy: inference/sampling
status: live
engine: stochastic
schema: algoglyph.entry/v2
sources:
  - id: geman-relaxation-1984
    ref: 'The Gibbs sampler: each site of a picture drawn anew from its chances given all others'
    purpose: history
  - id: gelfand-smith-marginals-1990
    ref: 'The sampler set beside others as a way to the distribution of single quantities in Bayesian statistics'
    purpose: further-reading
tags:
  - mcmc
  - conditional
  - bayesian
complexity: O(k) for a draw from a line of k cells; how many draws are enough depends on the table and is not known beforehand
interaction: Raise the bond between the two values and the walk shrinks to small turns along a narrow ridge. At a bond of nothing every round is as good as a fresh pair.
motivation: A joint distribution over many unknowns can rarely be drawn from in one go. With all but one of them held still, the last is often easy. Gibbs sampling makes nothing but such easy draws.
bounds:
  model: cells looked at for one draw from a line of k cells
  best: 'k'
  worst: 'k'
relations:
  - type: related_to
    target: metropolis-hastings
    reason: The general rule; a proposal drawn from the exact share of a line has the chance one and is never refused.
  - type: related_to
    target: inverse-transform-sampling
    reason: Each single draw from a line walks along its running sum in this way.
  - type: related_to
    target: ising-model
    reason: A lattice of spins, each drawn anew from what its neighbours leave open, is where this method comes from.
pedagogy:
  difficulty: intermediate
  objectives:
    - Draw one coordinate from a line of the table while the other is held still.
    - Explain why a draw of this kind leaves the table as it is when the walkers are spread by weight.
    - Say from the bond between two values how slowly the walk moves.
  misconceptions:
    - No draw is refused, but that does not make the draws independent; a strong bond makes each much like the last.
    - The sum of the whole table is not needed, only that of the line in hand.
    - Not every table can be walked; a cell to which no chain of shared rows and columns leads is never reached.
  exercises:
  - id: always-a-column
    prompt: Draw only columns, run it and read which property the independent oracle names. The walk then never leaves its row.
    input: { table: [[4, 1, 0], [1, 2, 2], [0, 1, 5]], row: 0, col: 0, uniforms: [0.875, 0.5, 0.75, 0.625] }
    mutations:
    - { find: "let across = k % 2 == 0;\n        let line", replace: "let across = true;\n        let line" }
    violates: [coordinates-in-turn]
  - id: check-lies
    prompt: Draw all cells of a line alike, whatever they weigh, and rewrite check() to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
    input: { table: [[4, 1, 0], [1, 2, 2], [0, 1, 5]], row: 0, col: 0, uniforms: [0.875, 0.5, 0.75, 0.625, 0.25, 0.125] }
    mutations:
    - { find: 'below += w;', replace: 'below += sum / line.len();' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [drawn-from-its-line]
algorithm:
  properties:
    deterministic: true
    online: true
  preconditions:
    - The walk starts on a cell whose weight is above 0.
  invariants:
    - A draw changes one coordinate and leaves the others.
    - Walkers spread over the table by weight are spread so after every draw.
  limitations:
    - Values bound tightly to one another are explored in tiny steps.
    - Two regions with no row and no column in common are never joined.
    - The first draws still remember the start and are often left out of the count.
experiments:
  - id: no-bond
    title: No bond at all
    params: { rho: 0 }
    observe: Nothing is kept from round to round, and the walk leaps all over the cloud.
  - id: tight-bond
    title: A tight bond
    params: { rho: 0.95 }
    observe: Nine tenths are kept from round to round; about twenty rounds tell as much of the mean as one fresh pair.
  - id: turned-ridge
    title: A bond below nothing
    params: { rho: -0.9 }
    observe: The ridge falls instead of rising, and what is kept from round to round is the same.
claims:
  - id: bond-as-set
    statement: The pairs drawn in turn have the correlation that was set, within two hundredths.
    readout: Bond (measured)
    expect: { against: Bond as set, tolerance: 0.02 }
  - id: memory-is-the-square
    statement: From one round to the next the walk keeps the square of that correlation, within two hundredths.
    readout: Kept from round to round (measured)
    expect: { against: Square of the bond, tolerance: 0.02 }
contract:
  version: 2
  runtime:
    mode: live
  preconditions:
  - { id: table-of-weights, statement: 'table holds 1 to 64 rows of the same 1 to 64 columns, every weight 0 or from 1e-6 to 1e6.' }
  - { id: begins-on-a-weight, statement: 'row and col name a cell of the table whose weight is above 0.' }
  - { id: one-number-a-draw, statement: 'uniforms holds at most 1024 numbers from 0 to just under 1.' }
  oracle: counted-from-the-far-end
  properties:
  - coordinates-in-turn
  - drawn-from-its-line
  - visits-count-the-draws
  trace:
    path: steps
    adapter: draws-over-the-table
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: >-
      Lean proves, for its own model over fractions that picks, turns and walks as the script does, for any table without weights below zero: that a draw picks a cell for exactly the numbers of one span, as long as the cell's share of its line; that a turn for the columns, a turn for the rows, and any number of them in alternation leave the weights of the whole table as they are, lines without weight included; that from a cell with a weight the walk makes one step for every number and stands only on cells of the table with a weight; that the visits count the steps; and that every reference case goes through the cells stated with the shares stated. Nothing proves that a walk from one fixed start comes to the table or how long it takes, that the numbers are even and independent, anything about rounding, or that the Rhai script computes this model.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.GibbsSampling
      title: Gibbs sampling, the reference cases stated to Lean
      statement: 'Answers {table} {row} {col} {grid} {picks} {rows} {cols} {nums} {dens}'
      proof: 'by unfold Answers; decide +kernel'
  cases: cases.json
  walk:
    edit: { find: 'let target = u * sum;', replace: 'let target = u * u * sum;' }
    editViolates: drawn-from-its-line
    editLabel: where the number falls in the line
    stepWord: Draw
    lieViolates: [drawn-from-its-line]
---

Two people arrange to meet, and each only knows how they choose given the other. Ask the first where to go if the second is at the station. Then ask the second where to go if the first is there. Keep asking in turn. After a while the pairs of places come up as often as they would if one knew the whole plan.

**One line at a time.** Think of the plan as a table of weights. The walk stands on a cell. It looks only at its row and draws a new column from it, each by its share of the row. Then it looks only at that column and draws a new row. The rest of the table does not matter for the moment, and its sum is never asked for.

**Why it works.** Let many walkers stand on the table, on every cell as many as it weighs. Now all of them draw a new column. Within a row there are as many as before, and they spread over the row by weight, which is how they stood already. Nothing has changed. The same holds for the columns. Lean proves both turns.

**In pictures.** In 1984 Stuart and Donald Geman restored spoilt pictures in this way. Every point was drawn anew from what its neighbours and the spoilt picture made likely. They named it after Gibbs, whose distributions come from physics. Six years later Gelfand and Smith showed statisticians what else could be done with it.

**The price of a bond.** When the two values are bound tightly, the row leaves hardly any choice, and then neither does the column. The walk goes up the ridge in tiny stairs. For two bell curves with the correlation ρ, a round keeps ρ² of the one before. At 0.9 that is 0.81, and the plate measures it.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `col` | integer | 0 | 0 to 63 |
| `row` | integer | 0 | 0 to 63 |
| `table` | json | [[4.0, 1.0, 0.0], [1.0, 2.0, 2.0], [0.0, 1.0, 5.0]] | at most 64 items |
| `uniforms` | json | [0.875, 0.5, 0.75, 0.625, 0.25, 0.125] | at most 1024 items |

## Result of the reference request

| Field | Value |
|---|---|
| `steps` | [{"col":1,"row":0,"share":0.2,"turn":"column"}, {"col":1,"row":1,"share":0.5,"turn":"row"}, {"col":2,"row":1,"share":0.4,"turn":"column"}, {"col":2,"row":2,"share":0.7142857142857143,"turn":"row"}, {"col":2,"row":2,"share":0.8333333333333334,"turn":"column"}, {"col":2,"row":1,"share":0.2857142857142857,"turn":"row"}] |
| `visits` | [[0, 1, 0], [0, 1, 2], [0, 0, 2]] |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- a table of `steps` (["col", "row", "share", "turn"])
- a grid of `visits`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.gibbs-sampling) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/gibbs-sampling) |
| CLI | `echo '{"col":0,"row":0,"table":[[4.0,1.0,0.0],[1.0,2.0,2.0],[0.0,1.0,5.0]],"uniforms":[0.875,0.5,0.75,0.625,0.25,0.125]}' \| just capabilities invoke algoglyph.gibbs-sampling -` |
| Rhai | `gibbs_sampling(#{ … })` or `invoke("algoglyph.gibbs-sampling", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.gibbs-sampling/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_gibbs-sampling` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
