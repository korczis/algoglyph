---
# Derived by `node scripts/i18n.mjs --write` from algorithms/rabin-karp (i18n/*.md, algorithm.rhai, contract.json), algorithms/rabin-karp/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: rabin-karp
locale: en
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Rabin–Karp

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/rabin-karp?file=algorithms%2Frabin-karp%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.5); not yet reviewed by a person.

Find every occurrence of a pattern in a text by fingerprints: read each window of m characters as a number in base R modulo q, roll it one position in constant work, and compare characters only where a window's hash equals the pattern's.

## Motivation

Rabin–Karp turns string matching into arithmetic: a window of m characters is read as one number,
and the number of the next window follows from the last in constant work. Comparing two numbers is
cheaper than comparing m characters, so the characters are compared only where the numbers agree.
It is the clearest place to learn what a fingerprint is: equal strings always have equal
fingerprints, unequal strings usually do not, and the rare exception, the spurious hit, is paid for
by a check, never by a wrong answer. The same rolling hash finds duplicate passages in documents and
chunks files for deduplication.

## How it works

A hash hit is not a match: the characters are always compared before one is reported, so the radix and the modulus move the collisions but never the matches. Each row of `hits` is one window whose hash equals the pattern's, with the comparisons that confirmed or refuted it; `spurious` counts the refuted ones, which a small modulus such as 13 makes common. The pattern and the first window take m hash updates each and every slide one more, so a text of n characters costs n + m updates at any radix. `window_hashes` is the hash of every window, from position 0; a character's value is its Unicode code point.

### Step by step

1. Read the pattern as a base-R number modulo q, one character at a time by Horner's rule: m hash updates.
2. Hash the first window of the text the same way: m more updates.
3. If the window's hash equals the pattern's, compare its characters one by one until the first mismatch; report a match only if all m agree, otherwise count a spurious hit.
4. Roll the hash one position: subtract the leaving character times R^(m−1), multiply by R and add the entering character, all modulo q: one update.
5. Repeat steps 3 and 4 until the last window; n + m updates in all.

```math
g = (h - t_s R^{m-1}) \bmod q, \qquad h \leftarrow (g\,R + t_{s+m}) \bmod q
```

The leaving character t at the place s goes with its power of the radix R. What is left, g, moves up one
digit, and the entering character is added.

## Assumptions

- text has at most 2048 characters, pattern 1 to 64, radix is an integer from 2 to 1024 and modulus an integer from 2 to 1000003, the package's declared limits.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `modulus` | integer | `13` | from 2, to 1000003 | a prime spreads the hashes best |
| `pattern` | text | `"been"` |  | the pattern, 1 to 64 characters |
| `radix` | integer | `256` | from 2, to 1024 |  |
| `text` | text | `"it has not been easy,  but it has been worth it: we have been here before"` |  | the text to search, at most 2048 characters |

## Output

| Field | Type |
|---|---|
| `comparisons` | integer |
| `count` | integer |
| `hash_hits` | integer |
| `hash_updates` | integer |
| `hits` | list of records (at, comparisons, hash, matched) |
| `m` | integer |
| `matches` | list of integers |
| `n` | integer |
| `pattern_hash` | integer |
| `spurious` | integer |
| `window_hashes` | list of integers |

## Complexity

**O(n + m) expected; O(n m) when every window collides**

The bound counts character comparisons and hash updates. The updates are exactly n + m whatever
the radix and the modulus: m for the pattern, m for the first window and one per slide. The
comparisons depend on the hits: every match costs m comparisons, and every spurious hit costs as
many as it takes to find the first mismatch. With a large prime modulus spurious hits are rare and
the expected work is O(n + m); with a tiny modulus such as 2 many windows collide, and when every
window collides with a pattern that almost matches, the work grows to O(n m).

## Learning objectives

- Read each window as a base-R number (radix 256 by default) modulo a prime q and roll it one position in constant work.
- Compare characters only when the window's hash equals the pattern's, so no match is reported falsely.
- See a small modulus such as 13 produce spurious hash hits and the comparisons they cost.

## Common misconceptions

- A hash match is not a match; the characters are always compared before one is reported.

## Exercises

- **count-the-spurious-hits** · Before you run it, predict how many of the windows that hash like "been" modulo 13 are real matches; then run it and read every hit row, its comparisons and whether it matched.
- **trust-the-hash** · Break the confirmation so every hash hit is reported as a match without comparing its characters, then run it and read which properties the independent oracle names.
- **roll-the-wrong-character** · Break the roll so the entering character's value is counted one too high. Run it and read which property names the window hashes; then check whether a match was lost.
- **forget-a-slide-update** · Leave the slide's hash update out of the count. The matches are still right; run it and read which count the oracle refuses.
- **check-lies** · The same unconfirmed hits with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/rabin-karp), choose **Step**
and run the reference request below, then read each hit: the window, its hash, the characters
compared and whether it matched. Then raise the modulus to 1000003 and run it again: the spurious
hit disappears and the three matches stay. Finally set the radix to 2 and check that the matches
are still the same three.

```json input
{"text":"it has not been easy, but it has been worth it: we have been here before","pattern":"been","radix":256,"modulus":13}
```

## What the independent oracle checks

- `rabin-karp-matches-naive`: the matches are exactly the shifts a naive scan of every position finds, overlaps included
- `rabin-karp-hashes-are-horner`: the pattern's hash and every window's hash equal the base-R number of its characters modulo q, recomputed by Horner's rule without rolling
- `rabin-karp-hits-replay`: one typed row per window whose hash equals the pattern's, in order, each replayed against the text (match or spurious, characters compared), and the rows sum to the totals
- `rabin-karp-updates-are-n-plus-m`: the pattern and the first window take m hash updates each and every slide one more: n + m in all, m when the pattern is longer than the text

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves, for its own model over code points, that the hash with a reduction at every step is the window's value reduced once and that the hits confirmed character by character are exactly the matches of a naive scan, and states each reference case to Lean, rolled hashes included; nothing proves that algorithm.rhai computes that model, that rolling is correct in general, or its counts.

## Teaching notes

Ask learners to predict, before running it, whether a smaller modulus can ever lose a match; the
answer is no, because equal windows hash equally, and the Lean file proves exactly that for its
model. The broken exercises are chosen to separate the two halves of the idea: trusting the hash
without comparing reports false matches, while a wrong roll damages the hashes and can lose real
matches. Say aloud what the Lean file proves: that in its own model the hits confirmed character by
character are exactly the naive matches, not that this Rhai computes that model; the Rhai is
conformance-tested by the oracle and the reference cases.

## Accessibility

The picture draws one row per hash hit: a thin grey line for the text and a bar over the window that
hit, green when its characters matched and amber when the hit was spurious. Nothing is said by colour
alone, as the caption under the picture gives the hit's number, its window, its hash, the comparisons
and whether it was a match or spurious in words and numbers. The result's `hits` hold the same rows
as data, so a screen reader can follow the search hit by hit. The Step slider moves with the arrow
keys.

## Run it

The reference request, as the package runs it:

```json input
{"modulus":13,"pattern":"been","radix":256,"text":"it has not been easy, but it has been worth it: we have been here before"}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.rabin-karp) · [its plate](https://korczis.github.io/algoglyph/#/p/rabin-karp) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/rabin-karp?file=algorithms%2Frabin-karp%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"modulus":13,"pattern":"been","radix":256,"text":"it has not been easy, but it has been worth it: we have been here before"}' \| just capabilities invoke algoglyph.rabin-karp -` |
| HTTP | `POST /capabilities/algoglyph.rabin-karp/invoke` (`just capabilities http`) |
| MCP | `algoglyph_rabin-karp` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:6f8b87aa2bd859cb7a1a47e1a152e68eb5c1d371a73a83cb89c928f8d207548b` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/rabin-karp/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:714f04f660d69672bc8acb45010045c6f3a23668e1b153b4b82afe65c0a9c228` |
| The prose of this document | Draft: written by agent (Claude Opus 5.5) |
