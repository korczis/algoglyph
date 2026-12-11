/-!
# Quicksort, in Lean 4

`quicksort` is the recursion `algorithm.rhai` runs, as lists: take the rightmost key of the list as
the pivot, send the other keys smaller than it to the left side and the rest to the right side,
put the pivot between the two sides, and sort each side the same way.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `quicksort` terminates on every list: Lean accepts its definition by well-founded recursion on
  the length, which each side (at most the list without its pivot) decreases.
- `quicksort_perm`: the output is a permutation of the input, `(quicksort l).Perm l`.
- `quicksort_sorted`: the output is ascending, `(quicksort l).Pairwise (· ≤ ·)`, for every list.
- `quicksort_count`: every key comes out exactly as often as it went in, which is what the
  script's `fn check` tallies key by key.
- `quicksort_length`: the output has the input's length.
- `sorted_perm_unique`: two ascending lists that are permutations of each other are equal. So
  the sorted order of a list is unique.
- `check_sound`: an output that `fn check` accepts (ascending, and every key as often as in the
  input) equals `quicksort` of the input. Whatever order the script's partitions take, an
  accepted answer is this function's answer.

Not proved:
- That `algorithm.rhai` computes `quicksort`: the script partitions an array in place over
  64-bit integers with two scans that cross (keys equal to the pivot may land on either side),
  keeps the pending subarrays on a stack, and no proof connects it to this list definition. The
  package tests run its `fn check`, and `check_sound` says what an accepted output must be.
- That the script's `fn check` tests exactly `Sorted` and equal counts; `check_sound` takes that
  reading of it as its hypothesis.
- The counts in the result (`comparisons`, `exchanges`, `steps`, `max_pending`): the
  (n − 1)(n + 4)/2 comparisons on sorted input, or the bound of about lg n on `max_pending`.
-/

namespace Algoglyph.Quicksort

/-- The list is ascending. -/
def Sorted (l : List Int) : Prop := l.Pairwise (· ≤ ·)

/-- Quicksort with the rightmost key as the pivot: the smaller keys left, the others right. -/
def quicksort : List Int → List Int
  | [] => []
  | x :: xs =>
    let p := (x :: xs).getLast (List.cons_ne_nil x xs)
    let rest := (x :: xs).dropLast
    quicksort (rest.filter (fun y => decide (y < p))) ++
      p :: quicksort (rest.filter (fun y => !decide (y < p)))
termination_by l => l.length
decreasing_by
  all_goals
    apply Nat.lt_of_le_of_lt (List.length_filter_le _ _)
    simp

theorem quicksort_perm (l : List Int) : (quicksort l).Perm l := by
  induction l using quicksort.induct with
  | case1 => simp [quicksort]
  | case2 x xs p rest ihl ihr =>
    rw [quicksort]
    have hsplit : (rest.filter (fun y => decide (y < p)) ++
        rest.filter (fun y => !decide (y < p))).Perm rest :=
      List.filter_append_perm _ _
    have hwhole : (rest ++ [p]) = x :: xs := List.dropLast_concat_getLast _
    refine ((ihl.append (ihr.cons p)).trans ?_)
    refine List.perm_middle.trans ?_
    refine (hsplit.cons p).trans ?_
    rw [← hwhole]
    exact (List.perm_append_singleton p rest).symm

theorem quicksort_sorted (l : List Int) : Sorted (quicksort l) := by
  induction l using quicksort.induct with
  | case1 => simp [quicksort, Sorted]
  | case2 x xs p rest ihl ihr =>
    rw [quicksort]
    unfold Sorted at ihl ihr ⊢
    rw [List.pairwise_append, List.pairwise_cons]
    have hl : ∀ a ∈ quicksort (rest.filter (fun y => decide (y < p))), a < p := by
      intro a ha
      have := (quicksort_perm _).mem_iff.mp ha
      simpa using (List.mem_filter.mp this).2
    have hr : ∀ b ∈ quicksort (rest.filter (fun y => !decide (y < p))), p ≤ b := by
      intro b hb
      have := (quicksort_perm _).mem_iff.mp hb
      have h2 := (List.mem_filter.mp this).2
      simp at h2
      omega
    refine ⟨ihl, ⟨hr, ihr⟩, fun a ha b hb => ?_⟩
    rcases List.mem_cons.mp hb with rfl | hb
    · exact Int.le_of_lt (hl a ha)
    · exact Int.le_trans (Int.le_of_lt (hl a ha)) (hr b hb)

/-- What `fn check` asserts second: every key comes out exactly as often as it went in. -/
theorem quicksort_count (l : List Int) (x : Int) : (quicksort l).count x = l.count x :=
  (quicksort_perm l).count_eq x

theorem quicksort_length (l : List Int) : (quicksort l).length = l.length :=
  (quicksort_perm l).length_eq

/-- Two ascending lists holding the same keys are the same list. -/
theorem sorted_perm_unique : ∀ {a b : List Int}, Sorted a → Sorted b → a.Perm b → a = b
  | [], [], _, _, _ => rfl
  | [], _ :: _, _, _, h => absurd h.length_eq (by simp)
  | _ :: _, [], _, _, h => absurd h.length_eq (by simp)
  | x :: as, y :: bs, ha, hb, h => by
    unfold Sorted at ha hb
    rw [List.pairwise_cons] at ha hb
    have hy : y ∈ x :: as := h.mem_iff.mpr List.mem_cons_self
    have hx : x ∈ y :: bs := h.mem_iff.mp List.mem_cons_self
    have hxy : x = y := by
      rcases List.mem_cons.mp hy with rfl | hy
      · rfl
      · rcases List.mem_cons.mp hx with rfl | hx
        · rfl
        · have := ha.1 y hy
          have := hb.1 x hx
          omega
    subst hxy
    rw [sorted_perm_unique ha.2 hb.2 (List.perm_cons x |>.mp h)]

/-- An output `fn check` accepts (ascending, every key as often as in the input) is the answer. -/
theorem check_sound {l out : List Int} (hs : Sorted out) (hc : ∀ x, out.count x = l.count x) :
    out = quicksort l :=
  sorted_perm_unique hs (quicksort_sorted l)
    ((List.perm_iff_count.mpr hc).trans (quicksort_perm l).symm)

end Algoglyph.Quicksort
