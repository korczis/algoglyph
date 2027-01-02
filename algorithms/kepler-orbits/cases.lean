import algorithms.«kepler-orbits».algorithm

/-!
# The equation of Kepler, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/kepler-orbits/cases.json: never edited.
Each reference case is stated to Lean. `answers_of_residual` of algorithm.lean reduces it to a condition that is
decided by computation, which the kernel checks for that one input.

Proved (by `lake build`, with no `sorry`):
- `case_circle`: Answers 0 3 3 1e-9
- `case_perihelion`: Answers 0.5 0 0 1e-9
- `case_aphelion`: Answers 0.5 3.141592653589793 3.141592653589793 1e-9
- `case_example`: Answers 0.5 1.25 1.7426359350739808 1e-9
- `case_earth`: Answers 0.0167 1.5707963267948966 1.587493998766706 1e-9
- `case_halley`: Answers 0.967 0.1 0.7802277443640644 1e-9
- `case_nearly_parabolic_full_turn`: Answers 0.99 6.283185307179586 6.283185307179586 1e-9

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.KeplerOrbits

theorem case_circle : Answers 0 3 3 1e-9 := answers_of_residual (by decide +kernel)

theorem case_perihelion : Answers 0.5 0 0 1e-9 := answers_of_residual (by decide +kernel)

theorem case_aphelion : Answers 0.5 3.141592653589793 3.141592653589793 1e-9 := answers_of_residual (by decide +kernel)

theorem case_example : Answers 0.5 1.25 1.7426359350739808 1e-9 := answers_of_residual (by decide +kernel)

theorem case_earth : Answers 0.0167 1.5707963267948966 1.587493998766706 1e-9 := answers_of_residual (by decide +kernel)

theorem case_halley : Answers 0.967 0.1 0.7802277443640644 1e-9 := answers_of_residual (by decide +kernel)

theorem case_nearly_parabolic_full_turn : Answers 0.99 6.283185307179586 6.283185307179586 1e-9 := answers_of_residual (by decide +kernel)

end Algoglyph.KeplerOrbits
