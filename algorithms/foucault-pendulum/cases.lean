import algorithms.«foucault-pendulum».algorithm

/-!
# The Foucault pendulum, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/foucault-pendulum/cases.json: never edited.
Each reference case is stated to Lean. `ends_sound` of algorithm.lean reduces it to a condition that is
decided by computation, which the kernel checks for that one input.

Proved (by `lake build`, with no `sorry`):
- `case_reference_request`: Ends [0.2, 0, 0, 0] 2.6 (0.165) 0.1 40 [-0.092452288738313, 0.058274704606828, 0.34402742955367, -0.266945204233909] 1e-12
- `case_one_step_by_hand`: Ends [1, 0, 0, 0] 1 (0) 0.1 1 [0.995004166666667, 0, -0.099833333333333, 0] 1e-12
- `case_circle_against_the_turning`: Ends [1, 0, 0, 2] 4 (3) 0.1 1 [0.980066666666667, 0.198666666666667, -0.397333333333333, 1.960133333333333] 1e-12
- `case_circle_with_the_turning`: Ends [1, 0, 0, -8] 4 (3) 0.1 1 [0.697066666666667, -0.714666666666667, -5.717333333333334, -5.576533333333333] 1e-12
- `case_standing_still`: Ends [0, 0, 0, 0] 2.6 (0.165) 0.1 5 [0, 0, 0, 0] 1e-12
- `case_equator`: Ends [0.2, 0.1, 0, 0] 2.6 (0) 0.1 25 [0.195317526252867, 0.097658763126433, -0.111733768462795, -0.055866884231397] 1e-12
- `case_southern_hemisphere`: Ends [0.2, 0, 0, 0] 2.6 (-0.165) 0.1 40 [-0.092452288738313, -0.058274704606828, 0.34402742955367, 0.266945204233909] 1e-12
- `case_pushed_off_sideways`: Ends [0.2, 0, 0, -0.033] 2.6 (0.165) 0.05 50 [0.17840465663042, -0.078069990220259, -0.121646173311617, 0.018159080564934] 1e-12
- `case_fastest_and_coarsest`: Ends [1, 1, 10, 10] 10 (10) 0.1 12 [0.789977031218802, -1.039986146949514, 4.30591364942292, 3.27581295844184] 1e-12
- `case_shortest_step`: Ends [-1, 0.5, 0, -10] 0.1 (-10) 0.0001 20 [-0.999600033202499, 0.480005323307966, 0.399913531174102, -9.992010464076587] 1e-12

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.FoucaultPendulum

theorem case_reference_request : Ends [0.2, 0, 0, 0] 2.6 (0.165) 0.1 40 [-0.092452288738313, 0.058274704606828, 0.34402742955367, -0.266945204233909] 1e-12 := ends_sound (by decide +kernel)

theorem case_one_step_by_hand : Ends [1, 0, 0, 0] 1 (0) 0.1 1 [0.995004166666667, 0, -0.099833333333333, 0] 1e-12 := ends_sound (by decide +kernel)

theorem case_circle_against_the_turning : Ends [1, 0, 0, 2] 4 (3) 0.1 1 [0.980066666666667, 0.198666666666667, -0.397333333333333, 1.960133333333333] 1e-12 := ends_sound (by decide +kernel)

theorem case_circle_with_the_turning : Ends [1, 0, 0, -8] 4 (3) 0.1 1 [0.697066666666667, -0.714666666666667, -5.717333333333334, -5.576533333333333] 1e-12 := ends_sound (by decide +kernel)

theorem case_standing_still : Ends [0, 0, 0, 0] 2.6 (0.165) 0.1 5 [0, 0, 0, 0] 1e-12 := ends_sound (by decide +kernel)

theorem case_equator : Ends [0.2, 0.1, 0, 0] 2.6 (0) 0.1 25 [0.195317526252867, 0.097658763126433, -0.111733768462795, -0.055866884231397] 1e-12 := ends_sound (by decide +kernel)

theorem case_southern_hemisphere : Ends [0.2, 0, 0, 0] 2.6 (-0.165) 0.1 40 [-0.092452288738313, -0.058274704606828, 0.34402742955367, 0.266945204233909] 1e-12 := ends_sound (by decide +kernel)

theorem case_pushed_off_sideways : Ends [0.2, 0, 0, -0.033] 2.6 (0.165) 0.05 50 [0.17840465663042, -0.078069990220259, -0.121646173311617, 0.018159080564934] 1e-12 := ends_sound (by decide +kernel)

theorem case_fastest_and_coarsest : Ends [1, 1, 10, 10] 10 (10) 0.1 12 [0.789977031218802, -1.039986146949514, 4.30591364942292, 3.27581295844184] 1e-12 := ends_sound (by decide +kernel)

theorem case_shortest_step : Ends [-1, 0.5, 0, -10] 0.1 (-10) 0.0001 20 [-0.999600033202499, 0.480005323307966, 0.399913531174102, -9.992010464076587] 1e-12 := ends_sound (by decide +kernel)

end Algoglyph.FoucaultPendulum
