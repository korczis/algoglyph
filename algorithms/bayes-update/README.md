---
# Derived by `just algorithms readme` from algorithm.rhai: edit the script, never this file.
check: true
contract_digest: sha256:7adb325cc42b2672751bc29c51c7d98825403626911cc7206befd49a35ad4d21
contract_version: 1
digest: sha256:3600bf42e93098ed2662dbdf4aba8b917985b7c9ecfa48b71727100a3e994468
entry: bayes-update
id: algoglyph.bayes-update
params:
- a
- b
- cells
- observations
source: algorithm.rhai
summary: 'The rate of an event, learnt from what was seen: start from a Beta(a, b) prior over a grid of rates, multiply every cell by the likelihood of each observation (the rate for a 1, one minus it for a 0) and renormalise.'
title: Bayesian updating on a grid
views:
- readouts
- chart
- chart
---

# Bayesian updating on a grid

The rate of an event, learnt from what was seen: start from a Beta(a, b) prior over a grid of rates, multiply every cell by the likelihood of each observation (the rate for a 1, one minus it for a 0) and renormalise.

The grid's posterior mean is checked against the closed form of the conjugate prior, (a + events) / (a + b + observations). Only the four arithmetic operations are used, and IEEE 754 rounds each of them correctly, so the numbers are the same on every machine; no transcendental function is called. `mean_by_step` is the posterior mean after each observation.

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `a` | integer | 2 | 1 to 50 |
| `b` | integer | 2 | 1 to 50 |
| `cells` | integer | 101 | 3 to 1001 |
| `observations` | json | [1, 0, 0, 1, … 20 items] | at most 2000 items |

## Result of the reference request

| Field | Value |
|---|---|
| `closed_form_mean` | 0.3333333333333333 |
| `events` | 6 |
| `mean` | 0.3333333333328037 |
| `mean_by_step` | [0.5999600000000003, 0.49999999999999983, 0.4285714428557145, 0.4999999999999999, … 20 items] |
| `posterior` | [0.0, 3.373589216775302e-10, 3.708219094977517e-8, 5.432366694429363e-7, … 101 items] |
| `seen` | 20 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `closed_form_mean`, `events`, `mean`, `seen`
- a chart of `mean_by_step`
- a chart of `posterior`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.bayes-update) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/bayes-update) |
| CLI | `echo '{"a":2,"b":2,"cells":101,"observations":[1,0,0,1,0,0,0,1,0,0,1,0,0,0,0,1,0,0,1,0]}' \| just capabilities invoke algoglyph.bayes-update -` |
| Rhai | `bayes_update(#{ … })` or `invoke("algoglyph.bayes-update", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.bayes-update/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_bayes-update` of `algoglyph capabilities mcp` |
