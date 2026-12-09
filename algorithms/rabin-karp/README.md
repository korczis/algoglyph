---
# Derived by `just algorithms readme` from algorithm.rhai: edit the script, never this file.
check: true
contract_digest: sha256:e16a926da1a4c8b653582dbec21061eab90275f61a1e89ae38f82d4d0e964848
contract_version: 1
digest: sha256:d0855e441e1230eba0b395f25d41e006b03273a24cfe360cbd7c28dc753df897
entry: rabin-karp
id: algoglyph.rabin-karp
params:
- modulus
- pattern
- radix
- text
source: algorithm.rhai
summary: 'Find every occurrence of a pattern in a text by fingerprints: read each window of m characters as a number in base R modulo q, roll it one position in constant work, and compare characters only where a window''s hash equals the pattern''s.'
title: Rabin–Karp
views:
- readouts
- table
- chart
- chart
---

# Rabin–Karp

Find every occurrence of a pattern in a text by fingerprints: read each window of m characters as a number in base R modulo q, roll it one position in constant work, and compare characters only where a window's hash equals the pattern's.

A hash hit is not a match: the characters are always compared before one is reported, so the radix and the modulus move the collisions but never the matches. Each row of `hits` is one window whose hash equals the pattern's, with the comparisons that confirmed or refuted it; `spurious` counts the refuted ones, which a small modulus such as 13 makes common. The pattern and the first window take m hash updates each and every slide one more, so a text of n characters costs n + m updates at any radix. `window_hashes` is the hash of every window, from position 0; a character's value is its Unicode code point.

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `modulus` | integer | 13 | 2 to 1000003 |
| `pattern` | string | "been" |  |
| `radix` | integer | 256 | 2 to 1024 |
| `text` | string | "it has not been easy, but it has been worth it: we have been here before" |  |

## Result of the reference request

| Field | Value |
|---|---|
| `comparisons` | 13 |
| `count` | 3 |
| `hash_hits` | 4 |
| `hash_updates` | 76 |
| `hits` | [{"at":11,"comparisons":4,"hash":3,"matched":true}, {"at":14,"comparisons":1,"hash":3,"matched":false}, {"at":33,"comparisons":4,"hash":3,"matched":true}, {"at":56,"comparisons":4,"hash":3,"matched":true}] |
| `m` | 4 |
| `matches` | [11, 33, 56] |
| `n` | 72 |
| `pattern_hash` | 3 |
| `spurious` | 1 |
| `window_hashes` | [0, 10, 6, 6, … 69 items] |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `comparisons`, `count`, `hash_hits`, `hash_updates`, `m`, `n`, `pattern_hash`, `spurious`
- a table of `hits` (["at", "comparisons", "hash", "matched"])
- a chart of `matches`
- a chart of `window_hashes`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.rabin-karp) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/rabin-karp) |
| CLI | `echo '{"modulus":13,"pattern":"been","radix":256,"text":"it has not been easy, but it has been worth it: we have been here before"}' \| just capabilities invoke algoglyph.rabin-karp -` |
| Rhai | `rabin_karp(#{ … })` or `invoke("algoglyph.rabin-karp", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.rabin-karp/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_rabin-karp` of `algoglyph capabilities mcp` |
