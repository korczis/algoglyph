---
schema: algoglyph.i18n/v1
id: knuth-morris-pratt
locale: en
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
---

## motivation

Knuth–Morris–Pratt is the string search that never reads a character of the text twice in vain:
after a mismatch, brute force moves the pattern one place and starts over, while KMP already knows
which of the characters it matched can still be the start of an occurrence. That knowledge is the
prefix function, computed once from the pattern alone by matching the pattern against itself. It is
the clearest place to learn what a border is, and the first linear-time string matcher; the same
automaton idea runs through Aho–Corasick, regular expressions and stream filters.

## steps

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

## complexity-interpretation

The bound counts character comparisons, the prefix function's included. Each text character is
compared at least once, and every further comparison of the same character follows a slide that
gives back matched characters; no more can be given back than were matched, so the search makes
between n and 2n comparisons. The prefix function is the same argument on the pattern: at most 2m.
Brute force can compare n·m times on repetitive text such as a run of a's with a pattern a…ab; KMP
stays below 2n + 2m on every input.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/knuth-morris-pratt), choose
**Step** and run the reference request below, then read each slide: the text position of the
mismatch, the characters matched before it and the characters kept. Then change the pattern to
aabaab and check pi against the borders you find by hand. Finally search a run of a's ending in b
for aaab and check that the search compares fewer than 2n times.

```json input
{"text":"abababcabababcababcababababc","pattern":"ababc"}
```

## teaching

Ask learners to write down the prefix function of a short pattern by hand before running it; the
longest border of each prefix is the whole idea. The broken exercises are chosen so that the output
can look plausible: restarting from nothing after a mismatch still finds some matches but misses
those that overlap a partial match, and a prefix function with no borders shows how the matches
depend on it. Say aloud what the Lean file proves: that its border definition gives the longest
proper border, and that on the reference cases its KMP model agrees with a naive scan and with that
definition, not that this Rhai computes that model; the Rhai is conformance-tested by the oracle and
the reference cases.

## accessibility

The picture draws one row per slide: a grey span over the characters matched before the mismatch,
a green span over the part the prefix function keeps, and an amber mark at the text position of the
mismatch. Nothing is said by colour alone, as the caption under the picture gives the slide's number,
the text position, the characters matched and the characters kept in words and numbers. The result's
`slides` hold the same rows as data, so a screen reader can follow the search slide by slide. The
Step slider moves with the arrow keys.

## objective.fill-the-prefix-function

Fill the prefix function by matching the pattern against itself, pi[q] being the longest proper prefix of pattern[0..q] that is also its suffix.

## objective.slide-never-back

Slide the pattern after a mismatch so that pi[q − 1] characters still match, never moving back in the text.

## objective.linear-on-repetitive

See the count stay linear on Repetitive input, where brute force's grows as n².
