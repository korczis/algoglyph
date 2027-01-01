import algorithms.«damerau-levenshtein».algorithm

/-!
# Damerau–Levenshtein distance, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/damerau-levenshtein/cases.json: never edited.
Each reference case is stated to Lean and decided by computation, which the kernel checks for
that one input.

Proved (by `lake build`, with no `sorry`):
- `case_ie_and_ei`: distance "unrestricted" "recieve" "receive" = 1
- `case_both_empty`: distance "unrestricted" "" "" = 0
- `case_from_empty`: distance "restricted" "" "word" = 4
- `case_to_empty`: distance "unrestricted" "word" "" = 4
- `case_equal`: distance "restricted" "podpis" "podpis" = 0
- `case_one_letter_off`: distance "unrestricted" "cat" "cut" = 1
- `case_one_letter_less`: distance "restricted" "kernel" "kernl" = 1
- `case_one_letter_more`: distance "unrestricted" "graf" "graph" = 2
- `case_edited_between`: distance "unrestricted" "ca" "abc" = 2
- `case_not_edited_twice`: distance "restricted" "ca" "abc" = 3
- `case_deleted_between`: distance "unrestricted" "abc" "ca" = 2
- `case_edited_on_both_sides`: distance "unrestricted" "axxb" "byya" = 4
- `case_two_swaps`: distance "restricted" "badc" "abcd" = 2
- `case_last_place_counts`: distance "unrestricted" "abab" "baba" = 2
- `case_accent`: distance "unrestricted" "podpís" "popdis" = 2
- `case_beyond_one_unit`: distance "restricted" "a😀b" "a b😀" = 2
- `case_nothing_shared`: distance "unrestricted" "abc" "uvwxy" = 5
- `case_novinar`: distance "restricted" "novniar" "novinar" = 1

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.DamerauLevenshtein

theorem case_ie_and_ei : distance "unrestricted" "recieve" "receive" = 1 := by decide +kernel

theorem case_both_empty : distance "unrestricted" "" "" = 0 := by decide +kernel

theorem case_from_empty : distance "restricted" "" "word" = 4 := by decide +kernel

theorem case_to_empty : distance "unrestricted" "word" "" = 4 := by decide +kernel

theorem case_equal : distance "restricted" "podpis" "podpis" = 0 := by decide +kernel

theorem case_one_letter_off : distance "unrestricted" "cat" "cut" = 1 := by decide +kernel

theorem case_one_letter_less : distance "restricted" "kernel" "kernl" = 1 := by decide +kernel

theorem case_one_letter_more : distance "unrestricted" "graf" "graph" = 2 := by decide +kernel

theorem case_edited_between : distance "unrestricted" "ca" "abc" = 2 := by decide +kernel

theorem case_not_edited_twice : distance "restricted" "ca" "abc" = 3 := by decide +kernel

theorem case_deleted_between : distance "unrestricted" "abc" "ca" = 2 := by decide +kernel

theorem case_edited_on_both_sides : distance "unrestricted" "axxb" "byya" = 4 := by decide +kernel

theorem case_two_swaps : distance "restricted" "badc" "abcd" = 2 := by decide +kernel

theorem case_last_place_counts : distance "unrestricted" "abab" "baba" = 2 := by decide +kernel

theorem case_accent : distance "unrestricted" "podpís" "popdis" = 2 := by decide +kernel

theorem case_beyond_one_unit : distance "restricted" "a😀b" "a b😀" = 2 := by decide +kernel

theorem case_nothing_shared : distance "unrestricted" "abc" "uvwxy" = 5 := by decide +kernel

theorem case_novinar : distance "restricted" "novniar" "novinar" = 1 := by decide +kernel

end Algoglyph.DamerauLevenshtein
