import algorithms.«longest-common-subsequence».algorithm

/-!
# Longest common subsequence, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/longest-common-subsequence/cases.json: never edited.
Each reference case is stated to Lean and decided by computation, which the kernel checks for
that one input.

Proved (by `lake build`, with no `sorry`):
- `case_both_empty`: (lcs (chars "") (chars "")).length = 0
- `case_first_empty`: (lcs (chars "") (chars "ABC")).length = 0
- `case_disjoint_alphabets`: (lcs (chars "abc") (chars "xyz")).length = 0
- `case_identical`: (lcs (chars "banana") (chars "banana")).length = 6
- `case_clrs_example`: (lcs (chars "ABCBDAB") (chars "BDCABA")).length = 4
- `case_aggtab`: (lcs (chars "AGGTAB") (chars "GXTXAYB")).length = 4
- `case_one_character`: (lcs (chars "x") (chars "axb")).length = 1
- `case_reversed`: (lcs (chars "abcde") (chars "edcba")).length = 1
- `case_code_points`: (lcs (chars "příliš žluťoučký") (chars "kůň úpěl ďábelské ódy")).length = 5
- `case_dna_twenty`: (lcs (chars "AGAGCACATTCAATTACTTG") (chars "GACTGCCATACGAAAAGCGT")).length = 13
- `case_dna_at_the_limit`: (lcs (chars "CCACATTCGCAGGAGGCTGGTCGTAAAGAACAAGGAGAGCTACTTAAGGGGCCACAAGAAGCCC") (chars "ATGCTGAAACTACGTTCTAGTTAATCCGCCGATAAAGAGGAACCAGACCCACTGTGTCGACAAA")).length = 37

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.LongestCommonSubsequence

theorem case_both_empty : (lcs (chars "") (chars "")).length = 0 := by decide +kernel

theorem case_first_empty : (lcs (chars "") (chars "ABC")).length = 0 := by decide +kernel

theorem case_disjoint_alphabets : (lcs (chars "abc") (chars "xyz")).length = 0 := by decide +kernel

theorem case_identical : (lcs (chars "banana") (chars "banana")).length = 6 := by decide +kernel

theorem case_clrs_example : (lcs (chars "ABCBDAB") (chars "BDCABA")).length = 4 := by decide +kernel

theorem case_aggtab : (lcs (chars "AGGTAB") (chars "GXTXAYB")).length = 4 := by decide +kernel

theorem case_one_character : (lcs (chars "x") (chars "axb")).length = 1 := by decide +kernel

theorem case_reversed : (lcs (chars "abcde") (chars "edcba")).length = 1 := by decide +kernel

theorem case_code_points : (lcs (chars "příliš žluťoučký") (chars "kůň úpěl ďábelské ódy")).length = 5 := by decide +kernel

theorem case_dna_twenty : (lcs (chars "AGAGCACATTCAATTACTTG") (chars "GACTGCCATACGAAAAGCGT")).length = 13 := by decide +kernel

theorem case_dna_at_the_limit : (lcs (chars "CCACATTCGCAGGAGGCTGGTCGTAAAGAACAAGGAGAGCTACTTAAGGGGCCACAAGAAGCCC") (chars "ATGCTGAAACTACGTTCTAGTTAATCCGCCGATAAAGAGGAACCAGACCCACTGTGTCGACAAA")).length = 37 := by decide +kernel

end Algoglyph.LongestCommonSubsequence
