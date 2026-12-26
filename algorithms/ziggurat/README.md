---
id: ziggurat
title: Ziggurat algorithm
taxonomy: numerics/random
status: live
engine: stochastic
schema: algoglyph.entry/v2
sources:
  - id: marsaglia-tsang-ziggurat-2000
    ref: 'The layers of one area, the quick test and the tail, for the normal and the exponential curve'
    purpose: algorithm-reference
tags:
  - sampling
  - normal
  - rejection
complexity: O(n) to build the table for n layers, O(1) on average for every number
interaction: Add layers and watch the stairs close in on the curve. The share of tries that need no look at the curve climbs, and the points in the other shade grow rare.
motivation: Noise in a simulation is asked for by the thousand million, and a logarithm or a cosine for each number is most of the bill. With the curve cut into flat layers, nearly every number costs a product and a comparison.
bounds:
  model: numbers taken from the source for one draw
  best: '2'
  worst: 'without bound, but each further try is less likely by a fixed factor'
relations:
  - type: related_to
    target: box-muller
    reason: The exact way to the normal that needs a root, a logarithm and a turn for every pair.
  - type: related_to
    target: alias-method
    reason: The same thought for a finite list, columns of one size, so that the pick is a plain one.
pedagogy:
  difficulty: intermediate
  objectives:
    - Explain why layers of one area make every point equally likely.
    - Tell the three ways a try can end, and what each costs.
    - Say what more layers buy and what they cost.
  misconceptions:
    - The stairs do not make the result coarse; for any number of layers the draws follow the curve itself.
    - The tail is not cut off; the lowest layer stands for all of it.
    - The layers are not of one height; they have one area, so the wide ones are flat.
  exercises:
  - id: no-look-at-the-curve
    prompt: Take every point of a layer without asking the curve, run it and read which property the independent oracle names. The stairs then show in the draws.
    input: { shape: normal, layers: 8, uniforms: [0.95, 0.6, 0.9, 0.65, 0.1] }
    mutations:
    - { find: 'if y < height(normal, x) { "edge" } else { "missed" }', replace: '"edge"' }
    violates: [tries-under-the-curve]
  - id: check-lies
    prompt: Keep the missed tries too, and rewrite check() to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
    input: { shape: normal, layers: 8, uniforms: [0.95, 0.6, 0.9, 0.65, 0.1] }
    mutations:
    - { find: 'if how != "missed" { drawn.push(x); }', replace: 'drawn.push(x);' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [taken-in-order]
algorithm:
  properties:
    deterministic: true
  preconditions:
    - The curve falls from its top on, and the area of its tail is known.
  invariants:
    - Every layer has the same area, the lowest together with the tail.
    - A point is taken exactly when it lies under the curve.
  limitations:
    - A draw takes two numbers mostly and now and then more, so it does not suit methods that count on a fixed supply for each draw.
    - One number picks the layer and the side here, and a second the place. To save one by using its low bits for the layer ties the place to the layer.
    - A draw that the supply does not suffice for is dropped. In a short supply the long tries are therefore a little too rare.
experiments:
  - id: few-layers
    title: Four layers
    params: { layers: 4 }
    observe: Nearly half the tries have to ask the curve, and a sixth of them all is missed.
  - id: many-layers
    title: 256 layers
    params: { layers: 256 }
    observe: The stairs lie on the curve, and fewer than two tries in a hundred ask it.
  - id: exponential
    title: The exponential curve
    params: { shape: exponential }
    observe: One side only, a longer tail, and the same stairs.
claims:
  - id: share-by-the-ends
    statement: The place alone decides as often as the ends of the layers say, within 1.3 points.
    readout: Decided by the place alone
    expect: { against: By the ends of the layers, tolerance: 1.3 }
  - id: tries-by-the-area
    statement: The tries for a number are the area of the layers over that of the curve, within 0.012.
    readout: Tries for a number
    expect: { against: 'Layers over curve, by area', tolerance: 0.012 }
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: curve-and-layers, statement: 'shape is normal or exponential and layers a whole number from 4 to 256.' }
  - { id: numbers-for-the-tries, statement: 'uniforms holds at most 4096 numbers from 0 to just under 1.' }
  oracle: points-under-the-curve
  properties:
  - layers-of-one-area
  - tries-under-the-curve
  - taken-in-order
  trace:
    path: steps
    adapter: ziggurat-tries
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: >-
      Lean proves, for its own model, that among layers of one area every point is met with the same chance, that on whole numbers a stack that covers the curve holds above every place exactly as many points under the curve as the curve is high there, that under a falling curve a point left of the next layer's end needs no look at it, and that the tables of the reference cases have layers of the stated area to one part in ten million, with the exponential taken as the first forty terms of its series and the normal tail as sixty steps of its continued fraction. Nothing proves how close those are, that the draws beyond the last edge follow the tail, anything about rounding or the source of the random numbers, or that the Rhai script computes this model.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.Ziggurat
      title: Ziggurat algorithm, the reference cases stated to Lean
      statement: 'Answers {normal} {layers} {area} {edges}'
      proof: 'by unfold Answers; decide +kernel'
  cases: cases.json
  walk:
    edit: { find: 'if y < height(normal, x) { "edge" } else { "missed" }', replace: '"edge"' }
    editViolates: tries-under-the-curve
    editLabel: the look at the curve
    stepWord: Try
    lieViolates: [taken-in-order]
---

To draw a number that follows a curve, throw darts at the picture of the curve. Where a dart lands under it, read off how far right it is. That is exact, but a box drawn around a bell is mostly air, and an endless tail fits in no box. George Marsaglia and Wai Wan Tsang covered the curve with a stepped pyramid instead, and named the method after the temples of Mesopotamia.

**Layers of one area.** Each step is a flat box from the middle out to where the curve leaves it. All have the same area, so a layer can be picked by a plain even choice, and then every point in the pyramid is as likely as any other. The points under the curve therefore follow the curve, however few the layers.

**The place alone.** The next layer up is a little shorter. A place left of its end lies under the curve at every height the layer has, so the height need not even be drawn. That is how most tries end. Only at the end of a step, where the curve cuts through it, is the height drawn and the curve asked.

**The tail.** The lowest layer is as large as the others but holds the tail as well. A place beyond its corner means the tail, and there the number comes from logarithms. For the exponential the tail is the curve itself once more. For the normal an exponential is laid over it, and some draws are refused.

**The numbers are given.** The script takes its even numbers as an input. The same request always gives the same draws, and every try can be followed.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `layers` | integer | 8 | 4 to 256 |
| `shape` | string | "normal" | one of ["normal", "exponential"] |
| `uniforms` | json | [0.3, 0.5, 0.95, 0.2, … 14 items] | at most 4096 items |

## Result of the reference request

| Field | Value |
|---|---|
| `area` | 0.1761736401187771 |
| `drawn` | [0.9909524682002563, -0.14767378359529112, 2.5568252589659735, 0.12629701985308361] |
| `edges` | [2.712053022239344, 2.3383716982472547, 1.9819049364005126, 1.7165081257767818, … 9 items] |
| `steps` | [{"how":"inside","layer":2,"used":2,"x":0.9909524682002563}, {"how":"edge","layer":7,"used":3,"x":-0.14767378359529112}, {"how":"missed","layer":7,"used":3,"x":-0.4430213507858734}, {"how":"tail","layer":0,"used":4,"x":2.5568252589659735}, {"how":"inside","layer":5,"used":2,"x":0.12629701985308361}] |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `area`
- a chart of `drawn`
- a chart of `edges`
- a table of `steps` (["how", "layer", "used", "x"])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.ziggurat) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/ziggurat) |
| CLI | `echo '{"layers":8,"shape":"normal","uniforms":[0.3,0.5,0.95,0.2,0.3,0.95,0.6,0.9,0.03,0.99,0.4,0.3,0.65,0.1]}' \| just capabilities invoke algoglyph.ziggurat -` |
| Rhai | `ziggurat(#{ … })` or `invoke("algoglyph.ziggurat", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.ziggurat/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_ziggurat` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
