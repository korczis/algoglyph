import algorithms.«horner-evaluation».algorithm

/-!
# Horner's rule, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/horner-evaluation/cases.json: never edited.
Each reference case is stated to Lean and decided by computation, which the kernel checks for
that one input.

Proved (by `lake build`, with no `sorry`):
- `case_constant`: ([-3, 0, 5] : List Int).map (fun x => (hornerLoop x ([7] : List Int).dropLast (([7] : List Int).getLastD 0)).1) = [7, 7, 7]
- `case_line`: ([-1, 0, 4] : List Int).map (fun x => (hornerLoop x ([2, 3] : List Int).dropLast (([2, 3] : List Int).getLastD 0)).1) = [-1, 2, 14]
- `case_roots`: ([0, 1, 2, 3, 4] : List Int).map (fun x => (hornerLoop x ([-6, 11, -6, 1] : List Int).dropLast (([-6, 11, -6, 1] : List Int).getLastD 0)).1) = [-6, 0, 0, 0, 6]
- `case_zero_leading`: ([-2, 2] : List Int).map (fun x => (hornerLoop x ([5, 1, 0] : List Int).dropLast (([5, 1, 0] : List Int).getLastD 0)).1) = [3, 7]
- `case_all_zero`: ([-9, 9] : List Int).map (fun x => (hornerLoop x ([0, 0, 0] : List Int).dropLast (([0, 0, 0] : List Int).getLastD 0)).1) = [0, 0]
- `case_only_the_top`: ([-3, 2, 10] : List Int).map (fun x => (hornerLoop x ([0, 0, 0, 0, 0, 1] : List Int).dropLast (([0, 0, 0, 0, 0, 1] : List Int).getLastD 0)).1) = [-243, 32, 100000]
- `case_geometric`: ([-1, 1, 2] : List Int).map (fun x => (hornerLoop x ([1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] : List Int).dropLast (([1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] : List Int).getLastD 0)).1) = [1, 17, 131071]
- `case_negative_point`: ([-7] : List Int).map (fun x => (hornerLoop x ([3, -1, 4, -1, 5] : List Int).dropLast (([3, -1, 4, -1, 5] : List Int).getLastD 0)).1) = [12554]

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.HornerEvaluation

theorem case_constant : ([-3, 0, 5] : List Int).map (fun x => (hornerLoop x ([7] : List Int).dropLast (([7] : List Int).getLastD 0)).1) = [7, 7, 7] := by decide

theorem case_line : ([-1, 0, 4] : List Int).map (fun x => (hornerLoop x ([2, 3] : List Int).dropLast (([2, 3] : List Int).getLastD 0)).1) = [-1, 2, 14] := by decide

theorem case_roots : ([0, 1, 2, 3, 4] : List Int).map (fun x => (hornerLoop x ([-6, 11, -6, 1] : List Int).dropLast (([-6, 11, -6, 1] : List Int).getLastD 0)).1) = [-6, 0, 0, 0, 6] := by decide

theorem case_zero_leading : ([-2, 2] : List Int).map (fun x => (hornerLoop x ([5, 1, 0] : List Int).dropLast (([5, 1, 0] : List Int).getLastD 0)).1) = [3, 7] := by decide

theorem case_all_zero : ([-9, 9] : List Int).map (fun x => (hornerLoop x ([0, 0, 0] : List Int).dropLast (([0, 0, 0] : List Int).getLastD 0)).1) = [0, 0] := by decide

theorem case_only_the_top : ([-3, 2, 10] : List Int).map (fun x => (hornerLoop x ([0, 0, 0, 0, 0, 1] : List Int).dropLast (([0, 0, 0, 0, 0, 1] : List Int).getLastD 0)).1) = [-243, 32, 100000] := by decide

theorem case_geometric : ([-1, 1, 2] : List Int).map (fun x => (hornerLoop x ([1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] : List Int).dropLast (([1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] : List Int).getLastD 0)).1) = [1, 17, 131071] := by decide

theorem case_negative_point : ([-7] : List Int).map (fun x => (hornerLoop x ([3, -1, 4, -1, 5] : List Int).dropLast (([3, -1, 4, -1, 5] : List Int).getLastD 0)).1) = [12554] := by decide

end Algoglyph.HornerEvaluation
