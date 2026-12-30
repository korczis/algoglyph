---
# Derived by `node scripts/i18n.mjs --write` from algorithms/knuth-morris-pratt (i18n/*.md, algorithm.rhai, contract.json), algorithms/knuth-morris-pratt/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: knuth-morris-pratt
locale: en
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Knuth–Morris–Pratt

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/knuth-morris-pratt?file=algorithms%2Fknuth-morris-pratt%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.5); not yet reviewed by a person.

Find every occurrence of a pattern in a text without ever moving back in the text: match the pattern against itself first to fill its prefix function, then after a mismatch slide the pattern so that the characters already known to match still do.

## Motivation

Knuth–Morris–Pratt is the string search that never reads a character of the text twice in vain:
after a mismatch, brute force moves the pattern one place and starts over, while KMP already knows
which of the characters it matched can still be the start of an occurrence. That knowledge is the
prefix function, computed once from the pattern alone by matching the pattern against itself. It is
the clearest place to learn what a border is, and the first linear-time string matcher; the same
automaton idea runs through Aho–Corasick, regular expressions and stream filters.

## How it works

`pi[q]` is the length of the longest proper prefix of `pattern[0..=q]` that is also its suffix. Each row of `slides` is one slide after a mismatch in the search: the text position, the characters matched before it and the `pi` characters kept. The prefix function takes at most 2m character comparisons and the search at most 2n: every text character is compared at least once, and each extra comparison is paid for by a slide, which can undo no more matched characters than were matched. Brute force can take n·m on repetitive text. `matches` are the start positions, counted from 0.

### Step by step

1. Fill the prefix function: for each position q of the pattern, pi[q] is the longest proper prefix of pattern[0..=q] that is also its suffix, found by extending the previous border or falling back to a shorter one.
2. Read the text from left to right, keeping q, the number of pattern characters matched so far.
3. Compare the next text character with pattern[q]: on a match, q grows by one.
4. On a mismatch with q > 0, slide the pattern so that pi[q − 1] characters stay matched and compare the same text character again; with q = 0, move on to the next text character.
5. When q reaches m, report a match at the current position minus m + 1 and keep pi[m − 1] characters matched, so overlapping occurrences are found.

```math
u_k = p_0 \ldots p_{k-1}, \qquad v_k = p_{q-k+1} \ldots p_q, \qquad \pi_q = \max \{ k \le q : u_k = v_k \}
```

The prefix function at q is the largest k for which u, the first k characters of the pattern p, is also
v, the last k of the part that ends at q.

## Assumptions

- text has at most 2048 characters and pattern 1 to 64, the package's declared limits.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `pattern` | text | `"ababc"` |  | the pattern, 1 to 64 characters |
| `text` | text | `"abababcabababcababcababababc"` |  | the text to search, at most 2048 characters |

## Output

| Field | Type |
|---|---|
| `comparisons` | integer |
| `count` | integer |
| `m` | integer |
| `matches` | list of integers |
| `n` | integer |
| `pi` | list of integers |
| `prefix_comparisons` | integer |
| `search_comparisons` | integer |
| `slides` | list of records (at, kept, matched) |

## Complexity

**O(n + m) comparisons: at most 2n in the search and 2m in the prefix function**

The bound counts character comparisons, the prefix function's included. Each text character is
compared at least once, and every further comparison of the same character follows a slide that
gives back matched characters; no more can be given back than were matched, so the search makes
between n and 2n comparisons. The prefix function is the same argument on the pattern: at most 2m.
Brute force can compare n·m times on repetitive text such as a run of a's with a pattern a…ab; KMP
stays below 2n + 2m on every input.

## Learning objectives

- Fill the prefix function by matching the pattern against itself, pi[q] being the longest proper prefix of pattern[0..q] that is also its suffix.
- Slide the pattern after a mismatch so that pi[q − 1] characters still match, never moving back in the text.
- See the count stay linear on Repetitive input, where brute force's grows as n².

## Common misconceptions

## Exercises

- **predict-the-prefix-function** · Before you run it, write down pi for the pattern aabaab, the longest proper border of each prefix; then run it and compare, and read every slide of the search.
- **restart-after-a-mismatch** · Break the slide so a mismatch throws away every matched character, as brute force would, but without moving back in the text. Run it and read which properties the independent oracle names.
- **forget-the-borders** · Break the prefix function so it records no border at all, then run it and read which property names pi, and whether the matches survive.
- **check-lies** · The same restart after a mismatch with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/knuth-morris-pratt), choose
**Step** and run the reference request below, then read each slide: the text position of the
mismatch, the characters matched before it and the characters kept. Then change the pattern to
aabaab and check pi against the borders you find by hand. Finally search a run of a's ending in b
for aaab and check that the search compares fewer than 2n times.

```json input
{"text":"abababcabababcababcababababc","pattern":"ababc"}
```

## What the independent oracle checks

- `kmp-matches-naive`: the matches are exactly the shifts a naive scan of every position finds, overlaps included
- `kmp-prefix-function-is-borders`: each pi[q] is the length of the longest proper prefix of pattern[0..=q] that is also its suffix, found by trying every length
- `kmp-slides-replay`: one typed row per slide, in order: after matched characters that do match the text a mismatch at that text position, keeping pi of them; the rows are those of a reference search
- `kmp-comparisons-match-reference`: the comparisons of the prefix function and of the search equal those of a reference KMP written apart from the package, and sum to the total
- `kmp-comparisons-within-bounds`: the search compares between n and 2n times and the prefix function at most 2m times: O(n + m)

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves that its longest-border definition gives a proper border no shorter than any other, and states each reference case to Lean, where its KMP model's matches equal a naive scan's and its prefix function equals the definition; nothing proves that algorithm.rhai computes that model, that the model is correct beyond those cases, or its counts.

## Teaching notes

Ask learners to write down the prefix function of a short pattern by hand before running it; the
longest border of each prefix is the whole idea. The broken exercises are chosen so that the output
can look plausible: restarting from nothing after a mismatch still finds some matches but misses
those that overlap a partial match, and a prefix function with no borders shows how the matches
depend on it. Say aloud what the Lean file proves: that its border definition gives the longest
proper border, and that on the reference cases its KMP model agrees with a naive scan and with that
definition, not that this Rhai computes that model; the Rhai is conformance-tested by the oracle and
the reference cases.

## Accessibility

The picture draws one row per slide: a grey span over the characters matched before the mismatch,
a green span over the part the prefix function keeps, and an amber mark at the text position of the
mismatch. Nothing is said by colour alone, as the caption under the picture gives the slide's number,
the text position, the characters matched and the characters kept in words and numbers. The result's
`slides` hold the same rows as data, so a screen reader can follow the search slide by slide. The
Step slider moves with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"pattern":"ababc","text":"abababcabababcababcababababc"}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.knuth-morris-pratt) · [its plate](https://korczis.github.io/algoglyph/#/p/knuth-morris-pratt) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/knuth-morris-pratt?file=algorithms%2Fknuth-morris-pratt%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"pattern":"ababc","text":"abababcabababcababcababababc"}' \| just capabilities invoke algoglyph.knuth-morris-pratt -` |
| HTTP | `POST /capabilities/algoglyph.knuth-morris-pratt/invoke` (`just capabilities http`) |
| MCP | `algoglyph_knuth-morris-pratt` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:96b0a17f0522c37b938d1f491227dce6b03e50b2d1f860af4943334b3a8d0e9b` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/knuth-morris-pratt/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:2b81ac63ea030f11916d76506e3224f780904021c1523eaa531574e12daef157` |
| The prose of this document | Draft: written by agent (Claude Opus 5.5) |
