import algorithms.«median-of-medians».algorithm

/-!
# Partial quicksort

Proved:
- `check_sound` shows that an ordered prefix of a permutation, bounded above by
  every remaining key, is exactly the same prefix of the fully sorted input.

Not proved:
- That the stack and exchanges in algorithm.rhai produce this certificate.
-/

namespace Algoglyph.PartialQuicksort
open Algoglyph.MedianOfMedians

def Prefix (xs front rest : List Int) : Prop :=
  (front ++ rest).Perm xs ∧ front.Pairwise (· ≤ ·) ∧ (∀ a ∈ front, ∀ b ∈ rest, a ≤ b)

theorem check_sound {xs front rest : List Int} (h : Prefix xs front rest) :
    (ordered xs).take front.length = front := by
  obtain ⟨perm, sorted, boundary⟩ := h
  have p := ordered_perm rest
  have hs : (front ++ ordered rest).Pairwise (· ≤ ·) :=
    List.pairwise_append.mpr ⟨sorted, ordered_sorted rest,
      fun a ha b hb => boundary a ha b (p.mem_iff.mp hb)⟩
  have hp := ((List.Perm.refl front).append p).trans perm
  have eq := List.Perm.eq_of_pairwise (fun a b _ _ => Int.le_antisymm)
    hs (ordered_sorted xs) (hp.trans (ordered_perm xs).symm)
  rw [← eq, List.take_left]

end Algoglyph.PartialQuicksort
