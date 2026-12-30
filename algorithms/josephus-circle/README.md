---
id: josephus-circle
title: Josephus problem
taxonomy: foundations/structures
status: live
engine: custom
sources:
  - id: sedgewick-aic
    ref: "Part 2: Data Structures"
tags:
  - linked list
  - circular
complexity: '(N − 1)(M − 1) link steps and N − 1 removals'
interaction: 'The People (N) slider sets how many stand in the circle, and the Every M-th leaves slider how far the count runs before someone leaves, which moves the survivor. The lines join the people in the order they left.'
schema: algoglyph.entry/v2
pedagogy:
  difficulty: introductory
  objectives:
  - Remove every M-th person from a circular linked list with one relink each.
  - Check the simulation against the closed form for M = 2.
  misconceptions:
  - The survivor is always near the end of the circle; for M = 2 and a power of two it is the first person.
  - Finding the survivor needs the whole elimination; a recurrence on the number of people gives it in N - 1 steps.
  exercises:
  - id: count-one-more
    prompt: Follow one link more before each removal, so that every (M + 1)-th person leaves, then run it and read which properties the independent oracle names.
    input: { people: 9, every: 5 }
    mutations:
    - { find: 'for k in 1..input.every {', replace: 'for k in 1..=input.every {' }
    violates: [josephus-survivor-by-recurrence, josephus-order-replays, josephus-work-counted]
  - id: check-lies
    prompt: The same miscount with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
    input: { people: 9, every: 5 }
    mutations:
    - { find: 'for k in 1..input.every {', replace: 'for k in 1..=input.every {' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [josephus-survivor-by-recurrence, josephus-order-replays, josephus-work-counted]
bounds:
  model: links followed
  worst: (N − 1)(M − 1) links and N − 1 removals
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: circle-in-range, statement: 'people and every are integers from 1 to 200, the package''s declared bounds.' }
  oracle: josephus-circle-reference
  properties:
  - josephus-survivor-by-recurrence
  - josephus-order-replays
  - josephus-everyone-once
  - josephus-work-counted
  trace:
    path: order
    adapter: josephus-order
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: Lean proves that the elimination on a list ends, that the person it leaves is the one the recurrence of the check names, for every circle and every count, and the closed form for M = 2, and states each reference case to Lean; nothing proves that algorithm.rhai computes that model.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.JosephusCircle
      title: Josephus problem, the reference cases stated to Lean
      statement: survivor {people} {every} = {survivor}
      proof: by rw [survivor_eq (by decide)]; decide +kernel
  cases: cases.json
  walk:
    edit: { find: 'for k in 1..input.every {', replace: 'for k in 1..=input.every {' }
    editViolates: josephus-order-replays
    editLabel: the order they leave
    stepWord: Person
    lieViolates: [josephus-survivor-by-recurrence, josephus-order-replays, josephus-work-counted]
---

People in a circle, every M-th one leaves, on a circular linked list until one is left.

The people are nodes of a circular singly linked list kept in an array of next indices. Counting follows M − 1 links; removing the M-th person is one relink of its predecessor, so the whole elimination follows (N − 1)(M − 1) links and makes N − 1 removals.

Chords join each person removed to the next one removed, coloured from first to last, and the ring marks the person the count stands on. For M = 2 the survivor has a closed form: write N = 2ᵃ + L with L < 2ᵃ, and person 2L + 1 survives. The tests check the simulation against that formula and, for other M, against a brute-force array simulation.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `every` | integer | 5 | 1 to 200 |
| `people` | integer | 9 | 1 to 200 |

## Result of the reference request

| Field | Value |
|---|---|
| `links` | 32 |
| `order` | [5, 1, 7, 4, … 8 items] |
| `removals` | 8 |
| `survivor` | 8 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `links`, `removals`, `survivor`
- a chart of `order`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.josephus-circle) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/josephus-circle) |
| CLI | `echo '{"every":5,"people":9}' \| just capabilities invoke algoglyph.josephus-circle -` |
| Rhai | `josephus_circle(#{ … })` or `invoke("algoglyph.josephus-circle", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.josephus-circle/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_josephus-circle` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
