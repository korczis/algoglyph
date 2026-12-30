---
schema: algoglyph.i18n/v1
id: rabin-karp
locale: en
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
---

## motivation

Rabin–Karp turns string matching into arithmetic: a window of m characters is read as one number,
and the number of the next window follows from the last in constant work. Comparing two numbers is
cheaper than comparing m characters, so the characters are compared only where the numbers agree.
It is the clearest place to learn what a fingerprint is: equal strings always have equal
fingerprints, unequal strings usually do not, and the rare exception, the spurious hit, is paid for
by a check, never by a wrong answer. The same rolling hash finds duplicate passages in documents and
chunks files for deduplication.

## steps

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

## complexity-interpretation

The bound counts character comparisons and hash updates. The updates are exactly n + m whatever
the radix and the modulus: m for the pattern, m for the first window and one per slide. The
comparisons depend on the hits: every match costs m comparisons, and every spurious hit costs as
many as it takes to find the first mismatch. With a large prime modulus spurious hits are rare and
the expected work is O(n + m); with a tiny modulus such as 2 many windows collide, and when every
window collides with a pattern that almost matches, the work grows to O(n m).

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/rabin-karp), choose **Step**
and run the reference request below, then read each hit: the window, its hash, the characters
compared and whether it matched. Then raise the modulus to 1000003 and run it again: the spurious
hit disappears and the three matches stay. Finally set the radix to 2 and check that the matches
are still the same three.

```json input
{"text":"it has not been easy, but it has been worth it: we have been here before","pattern":"been","radix":256,"modulus":13}
```

## teaching

Ask learners to predict, before running it, whether a smaller modulus can ever lose a match; the
answer is no, because equal windows hash equally, and the Lean file proves exactly that for its
model. The broken exercises are chosen to separate the two halves of the idea: trusting the hash
without comparing reports false matches, while a wrong roll damages the hashes and can lose real
matches. Say aloud what the Lean file proves: that in its own model the hits confirmed character by
character are exactly the naive matches, not that this Rhai computes that model; the Rhai is
conformance-tested by the oracle and the reference cases.

## accessibility

The picture draws one row per hash hit: a thin grey line for the text and a bar over the window that
hit, green when its characters matched and amber when the hit was spurious. Nothing is said by colour
alone, as the caption under the picture gives the hit's number, its window, its hash, the comparisons
and whether it was a match or spurious in words and numbers. The result's `hits` hold the same rows
as data, so a screen reader can follow the search hit by hit. The Step slider moves with the arrow
keys.

## objective.roll-the-window

Read each window as a base-R number (radix 256 by default) modulo a prime q and roll it one position in constant work.

## objective.compare-on-a-hit

Compare characters only when the window's hash equals the pattern's, so no match is reported falsely.

## objective.small-modulus

See a small modulus such as 13 produce spurious hash hits and the comparisons they cost.

## misconception.hash-is-a-match

A hash match is not a match; the characters are always compared before one is reported.
