/-!
# Key-indexed counting, in Lean 4

`csort r keys` is the result key-indexed counting writes for keys in `0..r − 1`: for every key
value `v` from `0` up to `r − 1`, as many copies of `v` as the count table holds for it, one run
after the other. `emit keys v k` writes the runs of the `k` values from `v` on; the count of a
value is `keys.count v`, the entry of the count table `algorithm.rhai` fills.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `emit_count` and `csort_count`: every key value below `r` comes out exactly as often as it occurs
  in the input, and no value at or above `r` comes out at all.
- `csort_sorted`: the output is ascending, `(csort r keys).Pairwise (· ≤ ·)`, for every input.
- `csort_perm`: when every key is below `r` (the package's precondition), the output is a
  permutation of the input, `(csort r keys).Perm keys`.
- `csort_length`: under the same precondition, the output has the input's length.
- The reference cases of `cases.json`, stated in the derived `cases.lean`: on each of them `csort`
  returns the expected sorted list.

Not proved:
- That `algorithm.rhai` computes `csort`: the script counts into an array, turns the counts into
  start positions and distributes the keys into an auxiliary array, over 64-bit integers, and no
  proof connects that to this list definition. The tests and the independent oracle compare it
  with a reference sort, a tally and a stable comparison sort instead.
- Stability and the placements: the model writes runs of equal values and cannot tell two equal
  keys apart, so the slot each input key is sent to (`placed`), the start positions and the write
  counts are checked by the oracle, not proved.
-/

namespace Algoglyph.CountingSort

/-- The list is ascending. -/
def Sorted (l : List Nat) : Prop := l.Pairwise (· ≤ ·)

/-- The runs of the `k` key values `v, v + 1, …, v + k − 1`, each as long as its count in `keys`. -/
def emit (keys : List Nat) : Nat → Nat → List Nat
  | _, 0 => []
  | v, k + 1 => List.replicate (keys.count v) v ++ emit keys (v + 1) k

/-- Key-indexed counting over the key range `0..r − 1`. -/
def csort (r : Nat) (keys : List Nat) : List Nat := emit keys 0 r

theorem emit_count (keys : List Nat) (v k x : Nat) :
    (emit keys v k).count x = if v ≤ x ∧ x < v + k then keys.count x else 0 := by
  induction k generalizing v with
  | zero => simp [emit]; omega
  | succ k ih =>
    simp only [emit, List.count_append, ih, List.count_replicate]
    by_cases h : v = x
    · subst h; simp; omega
    · have hb : (v == x) = false := by simp [h]
      simp only [hb, Bool.false_eq_true, ite_false, Nat.zero_add]
      split <;> split <;> omega

theorem csort_count (r : Nat) (keys : List Nat) (x : Nat) :
    (csort r keys).count x = if x < r then keys.count x else 0 := by
  simp only [csort, emit_count]
  split <;> split <;> omega

theorem emit_ge (keys : List Nat) (v k : Nat) : ∀ z ∈ emit keys v k, v ≤ z := by
  induction k generalizing v with
  | zero => simp [emit]
  | succ k ih =>
    intro z hz
    simp only [emit, List.mem_append, List.mem_replicate] at hz
    rcases hz with ⟨_, rfl⟩ | hz
    · exact Nat.le_refl _
    · exact Nat.le_of_succ_le (ih (v + 1) z hz)

theorem emit_sorted (keys : List Nat) (v k : Nat) : Sorted (emit keys v k) := by
  induction k generalizing v with
  | zero => exact List.Pairwise.nil
  | succ k ih =>
    unfold Sorted at ih ⊢
    simp only [emit]
    rw [List.pairwise_append]
    refine ⟨?_, ih (v + 1), fun a ha b hb => ?_⟩
    · exact List.pairwise_replicate.mpr (Or.inr (Nat.le_refl v))
    · rw [(List.mem_replicate.mp ha).2]
      exact Nat.le_of_succ_le (emit_ge keys (v + 1) k b hb)

theorem csort_sorted (r : Nat) (keys : List Nat) : Sorted (csort r keys) :=
  emit_sorted keys 0 r

/-- With every key below `r`, the output holds every key exactly as often as the input. -/
theorem csort_perm (r : Nat) (keys : List Nat) (h : ∀ k ∈ keys, k < r) :
    (csort r keys).Perm keys := by
  rw [List.perm_iff_count]
  intro x
  rw [csort_count]
  split
  · rfl
  · next hx =>
    symm
    exact List.count_eq_zero.mpr (fun hm => hx (h x hm))

theorem csort_length (r : Nat) (keys : List Nat) (h : ∀ k ∈ keys, k < r) :
    (csort r keys).length = keys.length :=
  (csort_perm r keys h).length_eq

end Algoglyph.CountingSort
