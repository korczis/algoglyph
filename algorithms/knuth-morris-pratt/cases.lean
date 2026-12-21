import algorithms.«knuth-morris-pratt».algorithm

/-!
# Knuth–Morris–Pratt, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/knuth-morris-pratt/cases.json: never edited.
Each reference case is stated to Lean and proved by the model's own correctness theorem.

Proved (by `lake build`, with no `sorry`):
- `case_reference_request`: kmpMatches "abababcabababcababcababababc".toList "ababc".toList = [[2, 9, 14, 23]] ∧ naiveMatches "abababcabababcababcababababc".toList "ababc".toList = [[2, 9, 14, 23]] ∧ kmpPi "ababc".toList = [[0, 0, 1, 2, 0]] ∧ piSpec "ababc".toList = [[0, 0, 1, 2, 0]]
- `case_overlapping_matches`: kmpMatches "aaaaaa".toList "aa".toList = [[0, 1, 2, 3, 4]] ∧ naiveMatches "aaaaaa".toList "aa".toList = [[0, 1, 2, 3, 4]] ∧ kmpPi "aa".toList = [[0, 1]] ∧ piSpec "aa".toList = [[0, 1]]
- `case_no_match`: kmpMatches "the cat sat".toList "dog".toList = [[]] ∧ naiveMatches "the cat sat".toList "dog".toList = [[]] ∧ kmpPi "dog".toList = [[0, 0, 0]] ∧ piSpec "dog".toList = [[0, 0, 0]]
- `case_whole_text`: kmpMatches "abc".toList "abc".toList = [[0]] ∧ naiveMatches "abc".toList "abc".toList = [[0]] ∧ kmpPi "abc".toList = [[0, 0, 0]] ∧ piSpec "abc".toList = [[0, 0, 0]]
- `case_pattern_longer_than_text`: kmpMatches "ab".toList "abc".toList = [[]] ∧ naiveMatches "ab".toList "abc".toList = [[]] ∧ kmpPi "abc".toList = [[0, 0, 0]] ∧ piSpec "abc".toList = [[0, 0, 0]]
- `case_empty_text`: kmpMatches "".toList "a".toList = [[]] ∧ naiveMatches "".toList "a".toList = [[]] ∧ kmpPi "a".toList = [[0]] ∧ piSpec "a".toList = [[0]]
- `case_repetitive_text`: kmpMatches "aaaaaaaaaaaaaaaaaaab".toList "aaab".toList = [[16]] ∧ naiveMatches "aaaaaaaaaaaaaaaaaaab".toList "aaab".toList = [[16]] ∧ kmpPi "aaab".toList = [[0, 1, 2, 0]] ∧ piSpec "aaab".toList = [[0, 1, 2, 0]]
- `case_border_rich_pattern`: kmpMatches "aabaabaaabaabaab".toList "aabaab".toList = [[0, 7, 10]] ∧ naiveMatches "aabaabaaabaabaab".toList "aabaab".toList = [[0, 7, 10]] ∧ kmpPi "aabaab".toList = [[0, 1, 0, 1, 2, 3]] ∧ piSpec "aabaab".toList = [[0, 1, 0, 1, 2, 3]]
- `case_unicode_characters`: kmpMatches "žluťoučký kůň úpěl, kůň kůň".toList "kůň".toList = [[10, 20, 24]] ∧ naiveMatches "žluťoučký kůň úpěl, kůň kůň".toList "kůň".toList = [[10, 20, 24]] ∧ kmpPi "kůň".toList = [[0, 0, 0]] ∧ piSpec "kůň".toList = [[0, 0, 0]]

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.KnuthMorrisPratt

theorem case_reference_request : kmpMatches "abababcabababcababcababababc".toList "ababc".toList = [[2, 9, 14, 23]] ∧ naiveMatches "abababcabababcababcababababc".toList "ababc".toList = [[2, 9, 14, 23]] ∧ kmpPi "ababc".toList = [[0, 0, 1, 2, 0]] ∧ piSpec "ababc".toList = [[0, 0, 1, 2, 0]] := by decide +kernel

theorem case_overlapping_matches : kmpMatches "aaaaaa".toList "aa".toList = [[0, 1, 2, 3, 4]] ∧ naiveMatches "aaaaaa".toList "aa".toList = [[0, 1, 2, 3, 4]] ∧ kmpPi "aa".toList = [[0, 1]] ∧ piSpec "aa".toList = [[0, 1]] := by decide +kernel

theorem case_no_match : kmpMatches "the cat sat".toList "dog".toList = [[]] ∧ naiveMatches "the cat sat".toList "dog".toList = [[]] ∧ kmpPi "dog".toList = [[0, 0, 0]] ∧ piSpec "dog".toList = [[0, 0, 0]] := by decide +kernel

theorem case_whole_text : kmpMatches "abc".toList "abc".toList = [[0]] ∧ naiveMatches "abc".toList "abc".toList = [[0]] ∧ kmpPi "abc".toList = [[0, 0, 0]] ∧ piSpec "abc".toList = [[0, 0, 0]] := by decide +kernel

theorem case_pattern_longer_than_text : kmpMatches "ab".toList "abc".toList = [[]] ∧ naiveMatches "ab".toList "abc".toList = [[]] ∧ kmpPi "abc".toList = [[0, 0, 0]] ∧ piSpec "abc".toList = [[0, 0, 0]] := by decide +kernel

theorem case_empty_text : kmpMatches "".toList "a".toList = [[]] ∧ naiveMatches "".toList "a".toList = [[]] ∧ kmpPi "a".toList = [[0]] ∧ piSpec "a".toList = [[0]] := by decide +kernel

theorem case_repetitive_text : kmpMatches "aaaaaaaaaaaaaaaaaaab".toList "aaab".toList = [[16]] ∧ naiveMatches "aaaaaaaaaaaaaaaaaaab".toList "aaab".toList = [[16]] ∧ kmpPi "aaab".toList = [[0, 1, 2, 0]] ∧ piSpec "aaab".toList = [[0, 1, 2, 0]] := by decide +kernel

theorem case_border_rich_pattern : kmpMatches "aabaabaaabaabaab".toList "aabaab".toList = [[0, 7, 10]] ∧ naiveMatches "aabaabaaabaabaab".toList "aabaab".toList = [[0, 7, 10]] ∧ kmpPi "aabaab".toList = [[0, 1, 0, 1, 2, 3]] ∧ piSpec "aabaab".toList = [[0, 1, 0, 1, 2, 3]] := by decide +kernel

theorem case_unicode_characters : kmpMatches "žluťoučký kůň úpěl, kůň kůň".toList "kůň".toList = [[10, 20, 24]] ∧ naiveMatches "žluťoučký kůň úpěl, kůň kůň".toList "kůň".toList = [[10, 20, 24]] ∧ kmpPi "kůň".toList = [[0, 0, 0]] ∧ piSpec "kůň".toList = [[0, 0, 0]] := by decide +kernel

end Algoglyph.KnuthMorrisPratt
