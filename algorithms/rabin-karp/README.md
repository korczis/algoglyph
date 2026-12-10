---
id: rabin-karp
title: Rabin–Karp
taxonomy: strings/search
status: live
engine: string
labs:
  - string-search
sources:
  - id: sedgewick-aic-1990
    ref: String Processing
tags:
  - string search
  - rolling hash
  - fingerprints
complexity: "O(n + m) expected; O(n m) when every window collides"
schema: algoglyph.entry/v2
pedagogy:
  difficulty: intermediate
  objectives:
  - Read each window as a base-R number (radix 256 by default) modulo a prime q and roll it one position in constant work.
  - Compare characters only when the window's hash equals the pattern's, so no match is reported falsely.
  - See a small modulus such as 13 produce spurious hash hits and the comparisons they cost.
  misconceptions:
  - A hash match is not a match; the characters are always compared before one is reported.
algorithm:
  paradigm: search
bounds:
  model: character comparisons and hash updates
  average: O(n + m) expected
  worst: O(n m) when every window collides
claims:
  - id: radix-two-finds-every-match
    statement: >-
      A match is reported only after its characters are compared, so the radix moves the hash
      collisions but never the matches: at radix 2 the plate still finds the one occurrence of
      the pattern "been" that indexOf finds in the seeded text (n = 96).
    readout: Matches
    expect: { value: 1 }
    setup:
      params: { R: '2' }
  - id: hash-updates-independent-of-radix
    statement: >-
      The pattern and the first window take m hash steps each and every slide one more, so a
      text of n characters costs 2m + (n − m) = n + m updates at any radix: 96 + 4 = 100 at
      radix 31, exactly.
    readout: Hash updates
    expect: { value: 100 }
    setup:
      params: { R: '31' }
  - id: pattern-32-hash-updates-identity
    statement: >-
      With the pattern length fixed at 32 on DNA of n = 512 characters, the pattern and the first
      window take m hash steps each and each of the n − m slides one more: 2m + (n − m) = 544
      updates, exactly.
    readout: Hash updates
    expect: { value: 544 }
    setup:
      params: { shape: dna, n: 512, m: '32' }
  - id: pattern-8-hash-updates-identity
    statement: >-
      With the pattern length fixed at 8 on DNA of n = 96 characters, the count is 2m + (n − m) =
      16 + 88 = 104 updates, exactly.
    readout: Hash updates
    expect: { value: 104 }
    setup:
      params: { shape: dna, n: 96, m: '8' }
  - id: pattern-4-dna-matches-indexof
    statement: >-
      With a pattern of 4 DNA letters in n = 512 the search finds 3 matches, the count
      String.prototype.indexOf finds in the same seeded text, whatever spurious hits the hash
      makes.
    readout: Matches
    expect: { value: 3 }
    setup:
      params: { shape: dna, n: 512, m: '4' }

---

Compare rolling hashes of each window with the pattern's, characters only on a match.

Each window of the text is read as a base-R number modulo a prime q, the radix R 256 unless the control changes it. Sliding by one position subtracts the leaving character's weight and appends the entering one, a constant number of operations counted as hash updates. Only when the window's hash equals the pattern's are characters compared, so a match is always verified and never reported falsely.

Choose the modulus 13: many windows now share the pattern's hash by chance. The spurious hash hits readout counts those windows, and the readout beside it counts the character comparisons they cost before each mismatch.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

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

<!-- algorithms readme: end -->
