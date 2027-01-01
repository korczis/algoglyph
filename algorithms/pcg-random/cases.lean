import algorithms.«pcg-random».algorithm

/-!
# PCG random number generator, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/pcg-random/cases.json: never edited.
Each reference case is stated to Lean and decided by computation, which the kernel checks for
that one input.

Proved (by `lake build`, with no `sorry`):
- `case_demo`: draw 42 54 0 0 6 = [2707161783, 2068313097, 3122475824, 2211639955, 3215226955, 3421331566]
- `case_demo_rolls`: draw 42 54 71 6 12 = [2, 3, 0, 0, 1, 1, 2, 1, 3, 2, 1, 3]
- `case_all_zero`: draw 0 0 0 0 4 = [3837872008, 932996374, 1548399547, 1612522464]
- `case_next_stream`: draw 42 55 0 0 4 = [2916272015, 861791403, 3040754364, 1734582715]
- `case_skip_one`: draw 42 54 1 0 5 = [2068313097, 3122475824, 2211639955, 3215226955, 3421331566]
- `case_skip_a_billion`: draw 42 54 1000000000 0 4 = [805245995, 3770405138, 307756046, 3531386791]
- `case_every_top`: draw 9007199254740991 9007199254740991 9007199254740991 0 4 = [2146459648, 1278443768, 74371477, 3322007682]
- `case_bound_one`: draw 42 54 0 1 3 = [0, 0, 0]
- `case_bound_two_thirds`: draw 7 1 0 2863311531 6 = [2215483850, 1954657312, 1332242100, 1808639637, 1770728691, 1695204567]
- `case_largest_bound`: draw 3 9 0 4294967295 4 = [4046551126, 2608580995, 266576670, 1032202130]
- `case_coins`: draw 42 54 6 2 16 = [1, 1, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 1]
- `case_word_at_the_threshold`: draw 42 54 1 2226654199 1 = [2068313097]
- `case_word_below_the_threshold`: draw 42 54 1 2226654198 1 = [895821626]

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.PcgRandom

theorem case_demo : draw 42 54 0 0 6 = [2707161783, 2068313097, 3122475824, 2211639955, 3215226955, 3421331566] := by decide +kernel

theorem case_demo_rolls : draw 42 54 71 6 12 = [2, 3, 0, 0, 1, 1, 2, 1, 3, 2, 1, 3] := by decide +kernel

theorem case_all_zero : draw 0 0 0 0 4 = [3837872008, 932996374, 1548399547, 1612522464] := by decide +kernel

theorem case_next_stream : draw 42 55 0 0 4 = [2916272015, 861791403, 3040754364, 1734582715] := by decide +kernel

theorem case_skip_one : draw 42 54 1 0 5 = [2068313097, 3122475824, 2211639955, 3215226955, 3421331566] := by decide +kernel

theorem case_skip_a_billion : draw 42 54 1000000000 0 4 = [805245995, 3770405138, 307756046, 3531386791] := by decide +kernel

theorem case_every_top : draw 9007199254740991 9007199254740991 9007199254740991 0 4 = [2146459648, 1278443768, 74371477, 3322007682] := by decide +kernel

theorem case_bound_one : draw 42 54 0 1 3 = [0, 0, 0] := by decide +kernel

theorem case_bound_two_thirds : draw 7 1 0 2863311531 6 = [2215483850, 1954657312, 1332242100, 1808639637, 1770728691, 1695204567] := by decide +kernel

theorem case_largest_bound : draw 3 9 0 4294967295 4 = [4046551126, 2608580995, 266576670, 1032202130] := by decide +kernel

theorem case_coins : draw 42 54 6 2 16 = [1, 1, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 1] := by decide +kernel

theorem case_word_at_the_threshold : draw 42 54 1 2226654199 1 = [2068313097] := by decide +kernel

theorem case_word_below_the_threshold : draw 42 54 1 2226654198 1 = [895821626] := by decide +kernel

end Algoglyph.PcgRandom
