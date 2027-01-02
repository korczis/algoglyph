import algorithms.«interval-cover».algorithm

/-!
# Does a union of intervals cover a window, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/interval-cover/cases.json: never edited.
Each reference case is stated to Lean and decided by computation, which the kernel checks for
that one input.

Proved (by `lake build`, with no `sorry`):
- `case_out_of_order`: answers (0) (10) (pairs [[6, 9], [0, 3], [2, 6], [8, 10]]) = [false, false, false, true] ∧ (run (0) (pairs [[6, 9], [0, 3], [2, 6], [8, 10]])).1 = (10)
- `case_touching`: answers (0) (10) (pairs [[5, 10], [0, 5]]) = [false, true] ∧ (run (0) (pairs [[5, 10], [0, 5]])).1 = (10)
- `case_gap`: answers (0) (10) (pairs [[0, 4], [5, 10], [-3, 2], [9, 12]]) = [false, false, false, false] ∧ (run (0) (pairs [[0, 4], [5, 10], [-3, 2], [9, 12]])).1 = (4)
- `case_at_once`: answers (-5) (5) (pairs [[-10, 10], [0, 1], [20, 30]]) = [true, true, true] ∧ (run (-5) (pairs [[-10, 10], [0, 1], [20, 30]])).1 = (10)
- `case_cascade`: answers (0) (8) (pairs [[7, 8], [5, 7], [3, 5], [1, 3], [0, 1]]) = [false, false, false, false, true] ∧ (run (0) (pairs [[7, 8], [5, 7], [3, 5], [1, 3], [0, 1]])).1 = (8)
- `case_nothing_yet`: answers (3) (4) (pairs []) = [] ∧ (run (3) (pairs [])).1 = (3)
- `case_point_intervals`: answers (0) (2) (pairs [[0, 0], [1, 1], [2, 2], [0, 1], [1, 2]]) = [false, false, false, false, true] ∧ (run (0) (pairs [[0, 0], [1, 1], [2, 2], [0, 1], [1, 2]])).1 = (2)
- `case_same_start`: answers (0) (9) (pairs [[4, 5], [4, 9], [0, 4]]) = [false, false, true] ∧ (run (0) (pairs [[4, 5], [4, 9], [0, 4]])).1 = (9)
- `case_negative_window`: answers (-20) (-10) (pairs [[-15, -10], [-30, -16], [-16, -15]]) = [false, false, true] ∧ (run (-20) (pairs [[-15, -10], [-30, -16], [-16, -15]])).1 = (-10)
- `case_past_hi`: answers (0) (10) (pairs [[12, 15], [0, 13]]) = [false, true] ∧ (run (0) (pairs [[12, 15], [0, 13]])).1 = (15)
- `case_missing_start`: answers (0) (6) (pairs [[1, 6], [0, 0], [-2, 1]]) = [false, false, true] ∧ (run (0) (pairs [[1, 6], [0, 0], [-2, 1]])).1 = (6)
- `case_far_ends`: answers (-1000000000000) (1000000000000) (pairs [[0, 1000000000000], [-1000000000000, -1], [-1, 0]]) = [false, false, true] ∧ (run (-1000000000000) (pairs [[0, 1000000000000], [-1000000000000, -1], [-1, 0]])).1 = (1000000000000)

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.IntervalCover

theorem case_out_of_order : answers (0) (10) (pairs [[6, 9], [0, 3], [2, 6], [8, 10]]) = [false, false, false, true] ∧ (run (0) (pairs [[6, 9], [0, 3], [2, 6], [8, 10]])).1 = (10) := by decide

theorem case_touching : answers (0) (10) (pairs [[5, 10], [0, 5]]) = [false, true] ∧ (run (0) (pairs [[5, 10], [0, 5]])).1 = (10) := by decide

theorem case_gap : answers (0) (10) (pairs [[0, 4], [5, 10], [-3, 2], [9, 12]]) = [false, false, false, false] ∧ (run (0) (pairs [[0, 4], [5, 10], [-3, 2], [9, 12]])).1 = (4) := by decide

theorem case_at_once : answers (-5) (5) (pairs [[-10, 10], [0, 1], [20, 30]]) = [true, true, true] ∧ (run (-5) (pairs [[-10, 10], [0, 1], [20, 30]])).1 = (10) := by decide

theorem case_cascade : answers (0) (8) (pairs [[7, 8], [5, 7], [3, 5], [1, 3], [0, 1]]) = [false, false, false, false, true] ∧ (run (0) (pairs [[7, 8], [5, 7], [3, 5], [1, 3], [0, 1]])).1 = (8) := by decide

theorem case_nothing_yet : answers (3) (4) (pairs []) = [] ∧ (run (3) (pairs [])).1 = (3) := by decide

theorem case_point_intervals : answers (0) (2) (pairs [[0, 0], [1, 1], [2, 2], [0, 1], [1, 2]]) = [false, false, false, false, true] ∧ (run (0) (pairs [[0, 0], [1, 1], [2, 2], [0, 1], [1, 2]])).1 = (2) := by decide

theorem case_same_start : answers (0) (9) (pairs [[4, 5], [4, 9], [0, 4]]) = [false, false, true] ∧ (run (0) (pairs [[4, 5], [4, 9], [0, 4]])).1 = (9) := by decide

theorem case_negative_window : answers (-20) (-10) (pairs [[-15, -10], [-30, -16], [-16, -15]]) = [false, false, true] ∧ (run (-20) (pairs [[-15, -10], [-30, -16], [-16, -15]])).1 = (-10) := by decide

theorem case_past_hi : answers (0) (10) (pairs [[12, 15], [0, 13]]) = [false, true] ∧ (run (0) (pairs [[12, 15], [0, 13]])).1 = (15) := by decide

theorem case_missing_start : answers (0) (6) (pairs [[1, 6], [0, 0], [-2, 1]]) = [false, false, true] ∧ (run (0) (pairs [[1, 6], [0, 0], [-2, 1]])).1 = (6) := by decide

theorem case_far_ends : answers (-1000000000000) (1000000000000) (pairs [[0, 1000000000000], [-1000000000000, -1], [-1, 0]]) = [false, false, true] ∧ (run (-1000000000000) (pairs [[0, 1000000000000], [-1000000000000, -1], [-1, 0]])).1 = (1000000000000) := by decide

end Algoglyph.IntervalCover
