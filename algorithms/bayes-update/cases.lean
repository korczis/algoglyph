import algorithms.«bayes-update».algorithm

/-!
# Bayesian updating on a grid, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/bayes-update/cases.json: never edited.
Each reference case is stated to Lean. `accepts_sound` of algorithm.lean reduces it to a condition that is
decided by computation, which the kernel checks for that one input.

Proved (by `lake build`, with no `sorry`):
- `case_prior_only`: Answers 2 3 101 [] 0 0.4 0.019801980198019802
- `case_flat_prior_one_hit`: Answers 1 1 201 [1] 1 0.6666666666666666 0.009950248756218905
- `case_example`: Answers 2 2 101 [1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0] 6 0.3333333333333333 0.019801980198019802
- `case_all_misses`: Answers 1 1 201 [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] 0 0.08333333333333333 0.009950248756218905
- `case_strong_prior`: Answers 20 5 301 [0, 0, 0] 0 0.7142857142857143 0.006644518272425249
- `case_long_run`: Answers 1 1 401 [0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1] 100 0.5 0.004987531172069825

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.BayesUpdate

theorem case_prior_only : Answers 2 3 101 [] 0 0.4 0.019801980198019802 := accepts_sound (by decide +kernel)

theorem case_flat_prior_one_hit : Answers 1 1 201 [1] 1 0.6666666666666666 0.009950248756218905 := accepts_sound (by decide +kernel)

theorem case_example : Answers 2 2 101 [1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0] 6 0.3333333333333333 0.019801980198019802 := accepts_sound (by decide +kernel)

theorem case_all_misses : Answers 1 1 201 [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] 0 0.08333333333333333 0.009950248756218905 := accepts_sound (by decide +kernel)

theorem case_strong_prior : Answers 20 5 301 [0, 0, 0] 0 0.7142857142857143 0.006644518272425249 := accepts_sound (by decide +kernel)

theorem case_long_run : Answers 1 1 401 [0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1] 100 0.5 0.004987531172069825 := accepts_sound (by decide +kernel)

end Algoglyph.BayesUpdate
