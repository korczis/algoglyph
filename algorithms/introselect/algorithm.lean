import algorithms.«median-of-medians».algorithm

/-!
# Introselect

Proved:
- `within_budget` bounds all quick scans admitted by the remaining-credit rule.
- `check_sound` certifies the rank after either quick or deterministic selection.

Not proved:
- That algorithm.rhai implements the credit rule or produces a valid split. The model
  does not measure work inside the fallback.
-/

namespace Algoglyph.Introselect
open Algoglyph.MedianOfMedians

def spent : Nat → List Nat → Nat
  | _, [] => 0
  | credit, cost :: rest =>
    if cost ≤ credit then cost + spent (credit - cost) rest else 0

theorem within_budget (credit : Nat) (scans : List Nat) : spent credit scans ≤ credit := by
  induction scans generalizing credit with
  | nil => simp [spent]
  | cons n rest ih =>
    rw [spent]
    split
    · have := ih (credit - n)
      omega
    · exact Nat.zero_le _

theorem check_sound {xs l r : List Int} {v : Int} {k : Nat}
    (rank : l.length = k) (h : Split xs l r v) : (ordered xs)[k]? = some v := by
  rw [← rank]
  exact MedianOfMedians.check_sound h

end Algoglyph.Introselect
