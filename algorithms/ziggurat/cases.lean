import algorithms.«ziggurat».algorithm

/-!
# Ziggurat algorithm, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/ziggurat/cases.json: never edited.
Each reference case is stated to Lean and proved by the model's own correctness theorem.

Proved (by `lake build`, with no `sorry`):
- `case_four_layers`: Answers 1 4 375675842 [2350073251, 1914928264, 1437158831, 982009022, 0]
- `case_normal_eight`: Answers 1 8 176173640 [2712053022, 2338371698, 1981904936, 1716508126, 1485358676, 1262970199, 1027386372, 738368918, 0]
- `case_exponential_four`: Answers 0 4 340203772 [3259910142, 2259910142, 1366889891, 685600871, 0]
- `case_exponential_eight`: Answers 0 8 152738318 [4348967663, 3348967663, 2516667648, 1956029067, 1516381241, 1138714776, 788859887, 433892987, 0]
- `case_tail_refused`: Answers 1 8 176173640 [2712053022, 2338371698, 1981904936, 1716508126, 1485358676, 1262970199, 1027386372, 738368918, 0]
- `case_numbers_run_out`: Answers 1 8 176173640 [2712053022, 2338371698, 1981904936, 1716508126, 1485358676, 1262970199, 1027386372, 738368918, 0]
- `case_no_numbers`: Answers 0 12 96639845 [4932638107, 3932638107, 3119806485, 2588376356, 2184997348, 1853378432, 1566141957, 1307279675, 1065720877, 832042196, 595462611, 337431029, 0]

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.Ziggurat

theorem case_four_layers : Answers 1 4 375675842 [2350073251, 1914928264, 1437158831, 982009022, 0] := by unfold Answers; decide +kernel

theorem case_normal_eight : Answers 1 8 176173640 [2712053022, 2338371698, 1981904936, 1716508126, 1485358676, 1262970199, 1027386372, 738368918, 0] := by unfold Answers; decide +kernel

theorem case_exponential_four : Answers 0 4 340203772 [3259910142, 2259910142, 1366889891, 685600871, 0] := by unfold Answers; decide +kernel

theorem case_exponential_eight : Answers 0 8 152738318 [4348967663, 3348967663, 2516667648, 1956029067, 1516381241, 1138714776, 788859887, 433892987, 0] := by unfold Answers; decide +kernel

theorem case_tail_refused : Answers 1 8 176173640 [2712053022, 2338371698, 1981904936, 1716508126, 1485358676, 1262970199, 1027386372, 738368918, 0] := by unfold Answers; decide +kernel

theorem case_numbers_run_out : Answers 1 8 176173640 [2712053022, 2338371698, 1981904936, 1716508126, 1485358676, 1262970199, 1027386372, 738368918, 0] := by unfold Answers; decide +kernel

theorem case_no_numbers : Answers 0 12 96639845 [4932638107, 3932638107, 3119806485, 2588376356, 2184997348, 1853378432, 1566141957, 1307279675, 1065720877, 832042196, 595462611, 337431029, 0] := by unfold Answers; decide +kernel

end Algoglyph.Ziggurat
