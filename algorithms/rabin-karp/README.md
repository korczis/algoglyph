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
  exercises:
  - id: count-the-spurious-hits
    prompt: Before you run it, predict how many of the windows that hash like "been" modulo 13 are real matches; then run it and read every hit row, its comparisons and whether it matched.
    input: { text: 'it has not been easy, but it has been worth it: we have been here before', pattern: been, radix: 256, modulus: 13 }
  - id: trust-the-hash
    prompt: Break the confirmation so every hash hit is reported as a match without comparing its characters, then run it and read which properties the independent oracle names.
    input: { text: 'it has not been easy, but it has been worth it: we have been here before', pattern: been, radix: 256, modulus: 13 }
    mutations:
    - { find: "for j in 0..m {\n                    c += 1;", replace: "for j in 0..0 {\n                    c += 1;" }
    violates: [rabin-karp-matches-naive, rabin-karp-hits-replay]
  - id: roll-the-wrong-character
    prompt: Break the roll so the entering character's value is counted one too high. Run it and read which property names the window hashes; then check whether a match was lost.
    input: { text: 'it has not been easy, but it has been worth it: we have been here before', pattern: been, radix: 256, modulus: 1000003 }
    mutations:
    - { find: 'ht = (ht * r + t[s + m - 1].to_int()) % q;', replace: 'ht = (ht * r + t[s + m - 1].to_int() + 1) % q;' }
    violates: [rabin-karp-hashes-are-horner, rabin-karp-matches-naive]
  - id: forget-a-slide-update
    prompt: Leave the slide's hash update out of the count. The matches are still right; run it and read which count the oracle refuses.
    input: { text: abracadabra, pattern: abra, radix: 256, modulus: 101 }
    mutations:
    - { find: "                updates += 1;\n            }\n            windows.push(ht);", replace: "            }\n            windows.push(ht);" }
    violates: [rabin-karp-updates-are-n-plus-m]
  - id: check-lies
    prompt: The same unconfirmed hits with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
    input: { text: 'it has not been easy, but it has been worth it: we have been here before', pattern: been, radix: 256, modulus: 13 }
    mutations:
    - { find: "for j in 0..m {\n                    c += 1;", replace: "for j in 0..0 {\n                    c += 1;" }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [rabin-karp-matches-naive, rabin-karp-hits-replay]
interaction: Choose the input and how long the text and the pattern are, and the radix R; every window's hash rolls one position at a time, and a window whose hash equals the pattern's is compared character by character, counting the hash updates, the hits and the spurious ones.
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: rabin-karp-request, statement: 'text has at most 2048 characters, pattern 1 to 64, radix is an integer from 2 to 1024 and modulus an integer from 2 to 1000003, the package''s declared limits.' }
  oracle: rabin-karp-reference
  properties:
  - rabin-karp-matches-naive
  - rabin-karp-hashes-are-horner
  - rabin-karp-hits-replay
  - rabin-karp-updates-are-n-plus-m
  trace:
    path: hits
    adapter: rabin-karp-hits
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: Lean proves, for its own model over code points, that the hash with a reduction at every step is the window's value reduced once and that the hits confirmed character by character are exactly the matches of a naive scan, and states each reference case to Lean, rolled hashes included; nothing proves that algorithm.rhai computes that model, that rolling is correct in general, or its counts.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.RabinKarp
      title: Rabin–Karp, the reference cases stated to Lean
      statement: 'rkMatches {radix} {modulus} (codes "{text}") (codes "{pattern}") = [{matches}] ∧ (rkHits {radix} {modulus} (codes "{text}") (codes "{pattern}")).length = {hash_hits} ∧ rollHashes {radix} {modulus} (codes "{text}") (codes "{pattern}").length = windowHashes {radix} {modulus} (codes "{text}") (codes "{pattern}").length'
      proof: by decide +kernel
  cases: cases.json
  walk:
    edit: { find: 'ht = (ht * r + t[s + m - 1].to_int()) % q;', replace: 'ht = (ht * r + t[s + m - 1].to_int() + 1) % q;' }
    editViolates: rabin-karp-hashes-are-horner
    editLabel: the window hashes
    stepWord: Hit
    lieViolates: [rabin-karp-matches-naive, rabin-karp-hits-replay]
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
