import algorithms.«huffman-coding».algorithm

/-!
# Huffman coding, the encoded lengths of the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/huffman-coding/cases.json: never edited.
Each reference case is stated to Lean and decided by computation, which the kernel checks for
that one input.

Proved (by `lake build`, with no `sorry`):
- `case_two_symbols`: mergeSum (List.foldr (insertBy id) [] [3, 5]) = 8
- `case_one_symbol`: mergeSum (List.foldr (insertBy id) [] [7]) = 0
- `case_equal_weights`: mergeSum (List.foldr (insertBy id) [] [5, 5, 5, 5, 5, 5, 5, 5]) = 120
- `case_fibonacci`: mergeSum (List.foldr (insertBy id) [] [1, 1, 2, 3, 5, 8, 13, 21]) = 132
- `case_ties_of_two_shapes`: mergeSum (List.foldr (insertBy id) [] [1, 1, 1, 2]) = 10
- `case_one_heavy_symbol`: mergeSum (List.foldr (insertBy id) [] [100, 1, 2, 3, 4]) = 129
- `case_largest_weights`: mergeSum (List.foldr (insertBy id) [] [10000000000000, 10000000000000, 9999999999999]) = 49999999999998
- `case_fourteen_symbols`: mergeSum (List.foldr (insertBy id) [] [125, 200, 71, 111, 91, 1000, 250, 100, 500, 83, 77, 333, 167, 143]) = 10704

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.Huffman

theorem case_two_symbols : mergeSum (List.foldr (insertBy id) [] [3, 5]) = 8 := by decide +kernel

theorem case_one_symbol : mergeSum (List.foldr (insertBy id) [] [7]) = 0 := by decide +kernel

theorem case_equal_weights : mergeSum (List.foldr (insertBy id) [] [5, 5, 5, 5, 5, 5, 5, 5]) = 120 := by decide +kernel

theorem case_fibonacci : mergeSum (List.foldr (insertBy id) [] [1, 1, 2, 3, 5, 8, 13, 21]) = 132 := by decide +kernel

theorem case_ties_of_two_shapes : mergeSum (List.foldr (insertBy id) [] [1, 1, 1, 2]) = 10 := by decide +kernel

theorem case_one_heavy_symbol : mergeSum (List.foldr (insertBy id) [] [100, 1, 2, 3, 4]) = 129 := by decide +kernel

theorem case_largest_weights : mergeSum (List.foldr (insertBy id) [] [10000000000000, 10000000000000, 9999999999999]) = 49999999999998 := by decide +kernel

theorem case_fourteen_symbols : mergeSum (List.foldr (insertBy id) [] [125, 200, 71, 111, 91, 1000, 250, 100, 500, 83, 77, 333, 167, 143]) = 10704 := by decide +kernel

end Algoglyph.Huffman
