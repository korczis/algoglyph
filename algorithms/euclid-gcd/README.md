---
# Derived by `just algorithms readme` from algorithm.rhai: edit the script, never this file.
check: true
contract_digest: sha256:5470c4b55eb36e6dd52df4ec5a1ff91e7fa918995c0ae79ff958e4000de87e1c
contract_version: 1
digest: sha256:c858c070dca1990dd5e662a063e70540d79ba1371255e1e70fe93c735b480629
entry: euclid-gcd
id: algoglyph.euclid-gcd
params:
- a
- b
source: algorithm.rhai
summary: 'The greatest common divisor of two positive integers by repeated remainder: replace the pair (a, b) with (b, a mod b) until the remainder is zero; the last divisor is the answer.'
title: Euclid's algorithm
views:
- readouts
- table
---

# Euclid's algorithm

The greatest common divisor of two positive integers by repeated remainder: replace the pair (a, b) with (b, a mod b) until the remainder is zero; the last divisor is the answer.

Each row of `steps` is one division, a = q·b + r. The count of divisions grows with the number of digits, not with the numbers: consecutive Fibonacci numbers are the slowest pairs (Lamé).

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `a` | integer | 1071 | 1 to 1000000000000 |
| `b` | integer | 462 | 1 to 1000000000000 |

## Result of the reference request

| Field | Value |
|---|---|
| `divisions` | 3 |
| `gcd` | 21 |
| `steps` | [{"a":1071,"b":462,"q":2,"r":147}, {"a":462,"b":147,"q":3,"r":21}, {"a":147,"b":21,"q":7,"r":0}] |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `divisions`, `gcd`
- a table of `steps` (["a", "b", "q", "r"])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.euclid-gcd) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/euclid-gcd) |
| CLI | `echo '{"a":1071,"b":462}' \| just capabilities invoke algoglyph.euclid-gcd -` |
| Rhai | `euclid_gcd(#{ … })` or `invoke("algoglyph.euclid-gcd", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.euclid-gcd/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_euclid-gcd` of `algoglyph capabilities mcp` |
