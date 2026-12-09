---
# Derived by `just algorithms readme` from algorithm.rhai: edit the script, never this file.
check: true
contract_digest: sha256:5def94d132b43300139a7e1fb2a8b2ed1a4d90e4b7e911075495eef1b25ca1a8
contract_version: 1
digest: sha256:94a015733866b228fb5bcc8ab9d49c6748fa2d4b908dbb105af48d6fdd7ae314
entry: knuth-morris-pratt
id: algoglyph.knuth-morris-pratt
params:
- pattern
- text
source: algorithm.rhai
summary: 'Find every occurrence of a pattern in a text without ever moving back in the text: match the pattern against itself first to fill its prefix function, then after a mismatch slide the pattern so that the characters already known to match still do.'
title: Knuth–Morris–Pratt
views:
- readouts
- chart
- chart
- table
---

# Knuth–Morris–Pratt

Find every occurrence of a pattern in a text without ever moving back in the text: match the pattern against itself first to fill its prefix function, then after a mismatch slide the pattern so that the characters already known to match still do.

`pi[q]` is the length of the longest proper prefix of `pattern[0..=q]` that is also its suffix. Each row of `slides` is one slide after a mismatch in the search: the text position, the characters matched before it and the `pi` characters kept. The prefix function takes at most 2m character comparisons and the search at most 2n: every text character is compared at least once, and each extra comparison is paid for by a slide, which can undo no more matched characters than were matched. Brute force can take n·m on repetitive text. `matches` are the start positions, counted from 0.

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `pattern` | string | "ababc" |  |
| `text` | string | "abababcabababcababcababababc" |  |

## Result of the reference request

| Field | Value |
|---|---|
| `comparisons` | 37 |
| `count` | 4 |
| `m` | 5 |
| `matches` | [2, 9, 14, 23] |
| `n` | 28 |
| `pi` | [0, 0, 1, 2, 0] |
| `prefix_comparisons` | 5 |
| `search_comparisons` | 32 |
| `slides` | [{"at":4,"kept":2,"matched":4}, {"at":11,"kept":2,"matched":4}, {"at":23,"kept":2,"matched":4}, {"at":25,"kept":2,"matched":4}] |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `comparisons`, `count`, `m`, `n`, `prefix_comparisons`, `search_comparisons`
- a chart of `matches`
- a chart of `pi`
- a table of `slides` (["at", "kept", "matched"])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.knuth-morris-pratt) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/knuth-morris-pratt) |
| CLI | `echo '{"pattern":"ababc","text":"abababcabababcababcababababc"}' \| just capabilities invoke algoglyph.knuth-morris-pratt -` |
| Rhai | `knuth_morris_pratt(#{ … })` or `invoke("algoglyph.knuth-morris-pratt", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.knuth-morris-pratt/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_knuth-morris-pratt` of `algoglyph capabilities mcp` |
