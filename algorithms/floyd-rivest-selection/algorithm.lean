import algorithms.«median-of-medians».algorithm

/-!
# Floyd–Rivest selection

Proved:
- `sample_contains` shows that clamping the window keeps the desired index in the sample.
- `check_sound` certifies a rank in the full list independently of the sample pivot.

Not proved:
- The model does not prove that algorithm.rhai computes the partition or any expected
  cost for this sampling rule.
-/

namespace Algoglyph.FloydRivestSelection
open Algoglyph.MedianOfMedians

def first (lo k size offset : Nat) := max lo (k - min (size - 1) offset)

theorem sample_contains (lo hi k size offset : Nat) (lower : lo ≤ k) (upper : k ≤ hi)
    (positive : 0 < size) :
    first lo k size offset ≤ k ∧ k ≤ min hi (first lo k size offset + size - 1) := by
  unfold first
  omega

theorem check_sound {xs l r : List Int} {v : Int} {k : Nat}
    (rank : l.length = k) (h : Split xs l r v) : (ordered xs)[k]? = some v := by
  rw [← rank]
  exact MedianOfMedians.check_sound h

end Algoglyph.FloydRivestSelection
