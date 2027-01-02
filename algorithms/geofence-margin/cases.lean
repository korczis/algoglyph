import algorithms.«geofence-margin».algorithm

/-!
# Geofence margin, the side of each reference case stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/geofence-margin/cases.json: never edited.
Each reference case is stated to Lean. `answersAt_sound` of algorithm.lean reduces it to a condition that is
decided by computation, which the kernel checks for that one input.

Proved (by `lake build`, with no `sorry`):
- `case_between_outline_and_hole`: Answers (222.39) 0.204 15 10 "inside"
- `case_in_the_hole`: Answers (-111.195) 0.118 15 10 "outside"
- `case_closing_point_ignored`: Answers (222.39) 0.204 15 10 "inside"
- `case_on_a_vertex`: Answers (0) 0.409 1 0 "unknown"
- `case_star_centre`: Answers (-171.804) 0.069 15 10 "outside"
- `case_far_north`: Answers (222.359) 0.171 15 10 "inside"
- `case_circle_within_the_band`: Answers (19.995) 0.001 15 10 "unknown"
- `case_circle_of_no_size`: Answers (0) 0.001 0 0 "unknown"
- `case_across_the_antimeridian`: Answers (-1223.902) 0.001 15 10 "outside"
- `case_along_the_corridor`: Answers (48.881) 0.565 5 5 "inside"
- `case_past_the_corridor_end`: Answers (-42.517) 1.377 5 5 "outside"
- `case_largest_band`: Answers (-11113838.379) 129355212.085 4294967295 4294967295 "unknown"

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.GeofenceMargin

theorem case_between_outline_and_hole : Answers (222.39) 0.204 15 10 "inside" := answersAt_sound (by decide +kernel)

theorem case_in_the_hole : Answers (-111.195) 0.118 15 10 "outside" := answersAt_sound (by decide +kernel)

theorem case_closing_point_ignored : Answers (222.39) 0.204 15 10 "inside" := answersAt_sound (by decide +kernel)

theorem case_on_a_vertex : Answers (0) 0.409 1 0 "unknown" := answersAt_sound (by decide +kernel)

theorem case_star_centre : Answers (-171.804) 0.069 15 10 "outside" := answersAt_sound (by decide +kernel)

theorem case_far_north : Answers (222.359) 0.171 15 10 "inside" := answersAt_sound (by decide +kernel)

theorem case_circle_within_the_band : Answers (19.995) 0.001 15 10 "unknown" := answersAt_sound (by decide +kernel)

theorem case_circle_of_no_size : Answers (0) 0.001 0 0 "unknown" := answersAt_sound (by decide +kernel)

theorem case_across_the_antimeridian : Answers (-1223.902) 0.001 15 10 "outside" := answersAt_sound (by decide +kernel)

theorem case_along_the_corridor : Answers (48.881) 0.565 5 5 "inside" := answersAt_sound (by decide +kernel)

theorem case_past_the_corridor_end : Answers (-42.517) 1.377 5 5 "outside" := answersAt_sound (by decide +kernel)

theorem case_largest_band : Answers (-11113838.379) 129355212.085 4294967295 4294967295 "unknown" := answersAt_sound (by decide +kernel)

end Algoglyph.GeofenceMargin
