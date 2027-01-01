import algorithms.«poisson-grid».algorithm

/-!
# Poisson's equation on a grid, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/poisson-grid/cases.json: never edited.
Each reference case is stated to Lean. `accepts_sound` of algorithm.lean reduces it to a condition that is
decided by computation, which the kernel checks for that one input.

Proved (by `lake build`, with no `sorry`):
- `case_one_free_node`: Answers 2 [(1, 1, 1.5)] [] [(1, 1, 0.375)] 1e-12
- `case_four_free_nodes`: Answers 3 [(1, 1, 1)] [] [(1, 1, 0.2916666666666667), (2, 1, 0.08333333333333333), (1, 2, 0.08333333333333333), (2, 2, 0.041666666666666664)] 1e-9
- `case_no_source`: Answers 4 [] [] [(2, 2, 0), (1, 3, 0)] 0
- `case_held_everywhere`: Answers 2 [] [(1, 1, 1, 1, 0.5)] [(1, 1, 0.5)] 0
- `case_example`: Answers 8 [(3, 4, 1.5)] [(6, 2, 6, 6, 0.25)] [(3, 4, 0.7697897448733004), (6, 4, 0.25), (1, 1, 0.038062426122655486), (7, 7, 0.051684182621175113)] 1e-8
- `case_fine_grid_charge`: Answers 16 [(8, 8, 1)] [] [(8, 8, 0.6000932646592325), (4, 8, 0.12240034662041457), (8, 2, 0.05428715631719433)] 1e-8

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.PoissonGrid

theorem case_one_free_node : Answers 2 [(1, 1, 1.5)] [] [(1, 1, 0.375)] 1e-12 := accepts_sound (24 * 10 ^ 13) 70 (by decide +kernel)

theorem case_four_free_nodes : Answers 3 [(1, 1, 1)] [] [(1, 1, 0.2916666666666667), (2, 1, 0.08333333333333333), (1, 2, 0.08333333333333333), (2, 2, 0.041666666666666664)] 1e-9 := accepts_sound (24 * 10 ^ 13) 70 (by decide +kernel)

theorem case_no_source : Answers 4 [] [] [(2, 2, 0), (1, 3, 0)] 0 := accepts_sound (24 * 10 ^ 13) 70 (by decide +kernel)

theorem case_held_everywhere : Answers 2 [] [(1, 1, 1, 1, 0.5)] [(1, 1, 0.5)] 0 := accepts_sound (24 * 10 ^ 13) 70 (by decide +kernel)

theorem case_example : Answers 8 [(3, 4, 1.5)] [(6, 2, 6, 6, 0.25)] [(3, 4, 0.7697897448733004), (6, 4, 0.25), (1, 1, 0.038062426122655486), (7, 7, 0.051684182621175113)] 1e-8 := accepts_sound (24 * 10 ^ 13) 70 (by decide +kernel)

theorem case_fine_grid_charge : Answers 16 [(8, 8, 1)] [] [(8, 8, 0.6000932646592325), (4, 8, 0.12240034662041457), (8, 2, 0.05428715631719433)] 1e-8 := accepts_sound (24 * 10 ^ 13) 70 (by decide +kernel)

end Algoglyph.PoissonGrid
