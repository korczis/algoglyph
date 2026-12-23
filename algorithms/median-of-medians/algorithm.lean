import algorithms.«insertion-sort».algorithm

/-!
# Median of medians and the selection certificate

Proved:
- `ordered_sorted` and `ordered_perm` give an independent reference ordering.
- `check_sound` proves that a permutation split around a pivot gives the correct rank,
  even with ties. It applies also to the recursive selection among the group medians.
- `group_rank` proves that selecting the lower median of a nonempty list of medians
  yields the reference middle key when the split passes the certificate.

Not proved:
- The model checks the answer. It does not show that algorithm.rhai establishes the split,
  or bound its running time.
-/

namespace Algoglyph.MedianOfMedians

def ordered (xs : List Int) := InsertionSort.isort xs

theorem ordered_sorted (xs : List Int) : (ordered xs).Pairwise (· ≤ ·) :=
  InsertionSort.isort_sorted xs

theorem ordered_perm (xs : List Int) : (ordered xs).Perm xs :=
  InsertionSort.isort_perm xs

def Split (xs l r : List Int) (v : Int) : Prop :=
  (l ++ v :: r).Perm xs ∧ (∀ a ∈ l, a ≤ v) ∧ (∀ b ∈ r, v ≤ b)

theorem check_sound {xs l r : List Int} {v : Int} (h : Split xs l r v) :
    (ordered xs)[l.length]? = some v := by
  obtain ⟨perm, left, right⟩ := h
  have pl := ordered_perm l
  have pr := ordered_perm r
  have hs : (ordered l ++ v :: ordered r).Pairwise (· ≤ ·) := by
    refine List.pairwise_append.mpr ⟨ordered_sorted l, List.pairwise_cons.mpr
      ⟨fun b hb => right b (pr.mem_iff.mp hb), ordered_sorted r⟩, ?_⟩
    intro a ha b hb
    have le := left a (pl.mem_iff.mp ha)
    rcases List.mem_cons.mp hb with rfl | hb
    · exact le
    · exact Int.le_trans le (right b (pr.mem_iff.mp hb))
  have eq := List.Perm.eq_of_pairwise (fun a b _ _ => Int.le_antisymm)
    hs (ordered_sorted xs) (((pl.append (pr.cons v)).trans perm).trans (ordered_perm xs).symm)
  rw [← eq, List.getElem?_append_right (by simp [pl.length_eq]), pl.length_eq]
  simp

theorem group_rank {medians l r : List Int} {v : Int}
    (h : Split medians l r v) (mid : l.length = (medians.length - 1) / 2) :
    (ordered medians)[(medians.length - 1) / 2]? = some v := by
  rw [← mid]
  exact check_sound h

end Algoglyph.MedianOfMedians
