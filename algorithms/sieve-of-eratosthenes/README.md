---
# Derived by `just algorithms readme` from algorithm.rhai: edit the script, never this file.
check: true
contract_digest: sha256:690acb345a5cf3f2c879fbaed47203ef976740c511f1fc962fba555a5e0373db
contract_version: 1
digest: sha256:16eaf3a7e05d5e7140b167bfe6c5dfe25cd52ceeb0d66b9de0061f8017def931
entry: sieve-of-eratosthenes
id: algoglyph.sieve-of-eratosthenes
params:
- n
source: algorithm.rhai
summary: 'Every prime up to n: walk the numbers from 2, and for each one not yet crossed out, cross out its multiples from its square on. What is left standing is prime.'
title: Sieve of Eratosthenes
views:
- readouts
- table
- chart
- chart
---

# Sieve of Eratosthenes

Every prime up to n: walk the numbers from 2, and for each one not yet crossed out, cross out its multiples from its square on. What is left standing is prime.

`crossings` counts every cross-out, a number crossed again by a second prime included; it grows like n·ln ln n. `pi` is the prime-counting function, π(x) at every x from 0 to n.

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `n` | integer | 100 | 2 to 200000 |

## Result of the reference request

| Field | Value |
|---|---|
| `by_prime` | [{"crossed":49,"prime":2}, {"crossed":31,"prime":3}, {"crossed":16,"prime":5}, {"crossed":8,"prime":7}] |
| `count` | 25 |
| `crossings` | 104 |
| `pi` | [0, 0, 1, 2, … 101 items] |
| `primes` | [2, 3, 5, 7, … 25 items] |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `count`, `crossings`
- a table of `by_prime` (["crossed", "prime"])
- a chart of `pi`
- a chart of `primes`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.sieve-of-eratosthenes) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/sieve-of-eratosthenes) |
| CLI | `echo '{"n":100}' \| just capabilities invoke algoglyph.sieve-of-eratosthenes -` |
| Rhai | `sieve_of_eratosthenes(#{ … })` or `invoke("algoglyph.sieve-of-eratosthenes", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.sieve-of-eratosthenes/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_sieve-of-eratosthenes` of `algoglyph capabilities mcp` |
