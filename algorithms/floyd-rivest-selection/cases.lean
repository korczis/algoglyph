import algorithms.«floyd-rivest-selection».algorithm

/-!
# Floyd–Rivest selection reference cases

Derived by scripts/contract.mjs (npm run contract) from algorithms/floyd-rivest-selection/cases.json: never edited.
Each reference case is stated to Lean and proved by the model's own correctness theorem.

Proved (by `lake build`, with no `sorry`):
- `case_tied_middle`: (Algoglyph.MedianOfMedians.ordered [[19, 3, 5, 9, 1, 8, 7, 4, 12, 0, 3, 5, 2, 10, 4, 5, 6, 11]])[7]? = some (5)
- `case_singleton`: (Algoglyph.MedianOfMedians.ordered [[-5]])[0]? = some (-5)
- `case_minimum`: (Algoglyph.MedianOfMedians.ordered [[6, -7, 4, -7, 0]])[0]? = some (-7)
- `case_maximum`: (Algoglyph.MedianOfMedians.ordered [[5, 3, -2, 3]])[3]? = some (5)
- `case_ties`: (Algoglyph.MedianOfMedians.ordered [[8, 8, 8, 8]])[2]? = some (8)
- `case_ascending`: (Algoglyph.MedianOfMedians.ordered [[1, 2, 3, 4, 5, 6, 7, 8, 9, 10]])[4]? = some (5)

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.FloydRivestSelection

theorem case_tied_middle : (Algoglyph.MedianOfMedians.ordered [[19, 3, 5, 9, 1, 8, 7, 4, 12, 0, 3, 5, 2, 10, 4, 5, 6, 11]])[7]? = some (5) := by decide

theorem case_singleton : (Algoglyph.MedianOfMedians.ordered [[-5]])[0]? = some (-5) := by decide

theorem case_minimum : (Algoglyph.MedianOfMedians.ordered [[6, -7, 4, -7, 0]])[0]? = some (-7) := by decide

theorem case_maximum : (Algoglyph.MedianOfMedians.ordered [[5, 3, -2, 3]])[3]? = some (5) := by decide

theorem case_ties : (Algoglyph.MedianOfMedians.ordered [[8, 8, 8, 8]])[2]? = some (8) := by decide

theorem case_ascending : (Algoglyph.MedianOfMedians.ordered [[1, 2, 3, 4, 5, 6, 7, 8, 9, 10]])[4]? = some (5) := by decide

end Algoglyph.FloydRivestSelection
