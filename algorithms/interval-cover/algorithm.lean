/-!
# Does a union of intervals cover a window, in Lean 4

The online prefix `algorithm.rhai` runs, modelled over the integers: closed intervals `(a, b)`
arrive one at a time; `reach` is the end of the covered prefix `[lo, reach]`; an arriving interval
joins the waiting list, and `drain` absorbs, one at a time, any waiting interval that starts at or
before the reach, moving the reach to its end, until none is left that does. The model searches its
waiting list (`List.find?`) where the Rhai keeps it ordered by start and binary-searches it.

Coverage is stated on the half-integer grid: `cov S lo r` says every point `p / 2` of `[lo, r]`
lies in an interval of `S` (doubling every end, every integer `p` from `2·lo` to `2·r`). With
integer ends, the open stretch between two integers is covered exactly when its midpoint is.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `covers_iff`: for `lo < hi` and every list of intervals, in any order, the model's answer
  `covers lo hi L` is true exactly when every half-integer point of `[lo, hi]` lies in one of them.
  Soundness rests on the invariant that `[lo, reach]` is covered once the reach has moved;
  completeness on the point just past the reach, `2·reach + 1`, which no seen interval holds: each
  either ends within the reach or waits, starting past it (`Inv`, kept by `inv_add`).
- `reach_mono`: one more interval never moves the reach back, so the answer, once true, stays
  true.
- `drain_done`: after an arrival no waiting interval starts at or before the reach.

Not proved:
- That `algorithm.rhai` computes this model: its ordered array, binary search and the merging of
  two waiting intervals with one start are checked by the package tests and the oracle's replay.
- That the half-integer grid is coverage of the real segment `[lo, hi]` (Lean's core has no real
  numbers); the oracle decides by elementary segments instead, and the tests compare the two.
- That each interval is absorbed once; the oracle's `absorbed-once` property checks every trace.
-/

namespace Algoglyph.IntervalCover

/-- A closed interval `[a, b]` with integer ends. -/
abbrev Iv := Int × Int

def drain : Nat → Int → List Iv → Int × List Iv
  | 0, r, w => (r, w)
  | n + 1, r, w =>
    match w.find? (fun x => decide (x.1 ≤ r)) with
    | none => (r, w)
    | some iv => drain n (max r iv.2) (w.erase iv)

theorem drain_mono (n : Nat) (r : Int) (w : List Iv) : r ≤ (drain n r w).1 := by
  induction n generalizing r w with
  | zero => simp [drain]
  | succ n ih =>
    simp only [drain]
    split
    · exact Int.le_refl r
    · exact Int.le_trans (Int.le_max_left _ _) (ih _ _)

theorem drain_sub (n : Nat) (r : Int) (w : List Iv) : ∀ x ∈ (drain n r w).2, x ∈ w := by
  induction n generalizing r w with
  | zero => simp [drain]
  | succ n ih =>
    simp only [drain]
    split
    · exact fun x h => h
    · intro x hx; exact List.mem_of_mem_erase (ih _ _ x hx)

theorem drain_done (n : Nat) (r : Int) (w : List Iv) (hn : w.length ≤ n) :
    ∀ x ∈ (drain n r w).2, (drain n r w).1 < x.1 := by
  induction n generalizing r w with
  | zero =>
    intro x hx
    simp [drain] at hx
    have : w = [] := List.eq_nil_of_length_eq_zero (by omega)
    subst this; simp at hx
  | succ n ih =>
    simp only [drain]
    split
    · rename_i h
      intro x hx
      have := List.find?_eq_none.mp h x hx
      simp at this; omega
    · rename_i iv h
      have hm := List.mem_of_find?_eq_some h
      have hl := List.length_erase_of_mem hm
      exact ih _ _ (by omega)

theorem drain_keeps (n : Nat) (r : Int) (w : List Iv) (S : List Iv)
    (hi : ∀ x ∈ S, x.2 ≤ r ∨ x ∈ w) :
    ∀ x ∈ S, x.2 ≤ (drain n r w).1 ∨ x ∈ (drain n r w).2 := by
  induction n generalizing r w with
  | zero => simpa [drain] using hi
  | succ n ih =>
    simp only [drain]
    split
    · exact hi
    · rename_i iv h
      apply ih
      intro x hx
      rcases hi x hx with h1 | h1
      · left; omega
      · by_cases hxe : x = iv
        · left; subst hxe; omega
        · right; exact (List.mem_erase_of_ne hxe).mpr h1

/-- every half-integer point of [lo, r] lies in an interval of S -/
def cov (S : List Iv) (lo r : Int) : Prop :=
  ∀ p : Int, 2 * lo ≤ p → p ≤ 2 * r → ∃ x ∈ S, 2 * x.1 ≤ p ∧ p ≤ 2 * x.2

theorem drain_sound (n : Nat) (r lo : Int) (w S : List Iv) (hw : ∀ x ∈ w, x ∈ S)
    (hr : lo ≤ r) (hc : r = lo ∨ cov S lo r) :
    (drain n r w).1 = lo ∨ cov S lo (drain n r w).1 := by
  induction n generalizing r w with
  | zero => simpa [drain] using hc
  | succ n ih =>
    simp only [drain]
    split
    · exact hc
    · rename_i iv h
      have hm := List.mem_of_find?_eq_some h
      have hp := List.find?_some h
      simp at hp
      apply ih
      · intro x hx; exact hw x (List.mem_of_mem_erase hx)
      · omega
      · by_cases hle : iv.2 ≤ r
        · rw [Int.max_eq_left hle]; exact hc
        · right
          rw [Int.max_eq_right (by omega)]
          intro p h1 h2
          by_cases hpr : p ≤ 2 * r
          · rcases hc with hc | hc
            · exact ⟨iv, hw iv hm, by omega, by omega⟩
            · exact hc p h1 hpr
          · exact ⟨iv, hw iv hm, by omega, by omega⟩

/-- One interval arrives: it joins the waiting list, and the prefix absorbs what it reaches. -/
def add (st : Int × List Iv) (iv : Iv) : Int × List Iv :=
  drain (iv :: st.2).length st.1 (iv :: st.2)

/-- The state after a sequence: the end of the covered prefix and the waiting intervals. -/
def run (lo : Int) (L : List Iv) : Int × List Iv := L.foldl add (lo, [])

/-- The answer after a sequence: the prefix reaches hi. -/
def covers (lo hi : Int) (L : List Iv) : Bool := decide (hi ≤ (run lo L).1)

structure Inv (lo : Int) (S : List Iv) (st : Int × List Iv) : Prop where
  ge : lo ≤ st.1
  sub : ∀ x ∈ st.2, x ∈ S
  sound : st.1 = lo ∨ cov S lo st.1
  keeps : ∀ x ∈ S, x.2 ≤ st.1 ∨ x ∈ st.2
  done : ∀ x ∈ st.2, st.1 < x.1

theorem cov_mono {S T : List Iv} {lo r : Int} (h : ∀ x ∈ S, x ∈ T) (hc : cov S lo r) :
    cov T lo r := by
  intro p h1 h2
  obtain ⟨x, hx, hb⟩ := hc p h1 h2
  exact ⟨x, h x hx, hb⟩

theorem inv_add (lo : Int) (S : List Iv) (st : Int × List Iv) (iv : Iv) (h : Inv lo S st) :
    Inv lo (S ++ [iv]) (add st iv) := by
  have hsub : ∀ x ∈ S, x ∈ S ++ [iv] := fun x hx => List.mem_append_left _ hx
  refine ⟨?_, ?_, ?_, ?_, ?_⟩
  · exact Int.le_trans h.ge (drain_mono _ _ _)
  · intro x hx
    have := drain_sub _ _ _ x hx
    rcases List.mem_cons.mp this with e | e
    · subst e; exact List.mem_append_right _ (List.mem_singleton_self _)
    · exact hsub x (h.sub x e)
  · have hw : ∀ x ∈ iv :: st.2, x ∈ S ++ [iv] := by
      intro x hx
      rcases List.mem_cons.mp hx with e | e
      · subst e; exact List.mem_append_right _ (List.mem_singleton_self _)
      · exact hsub x (h.sub x e)
    have hc : st.1 = lo ∨ cov (S ++ [iv]) lo st.1 := by
      rcases h.sound with e | e
      · exact Or.inl e
      · exact Or.inr (cov_mono hsub e)
    exact drain_sound _ _ _ _ _ hw h.ge hc
  · apply drain_keeps
    intro x hx
    rcases List.mem_append.mp hx with e | e
    · rcases h.keeps x e with k | k
      · exact Or.inl k
      · exact Or.inr (List.mem_cons_of_mem _ k)
    · rw [List.mem_singleton.mp e]; exact Or.inr (List.mem_cons_self ..)
  · exact drain_done _ _ _ (Nat.le_refl _)

theorem inv_run (lo : Int) (L : List Iv) : Inv lo L (run lo L) := by
  unfold run
  rw [← List.reverse_reverse L]
  induction L.reverse with
  | nil => exact ⟨Int.le_refl _, by simp, Or.inl rfl, by simp, by simp⟩
  | cons x t ih =>
    rw [List.reverse_cons, List.foldl_append]
    simpa using inv_add lo t.reverse _ x ih

/-- The answer after any sequence of closed intervals with integer ends is whether every
half-integer point of [lo, hi] lies in one of them. -/
theorem covers_iff (lo hi : Int) (L : List Iv) (hlt : lo < hi) :
    covers lo hi L = true ↔ cov L lo hi := by
  have h := inv_run lo L
  unfold covers
  simp only [decide_eq_true_eq]
  constructor
  · intro hr
    rcases h.sound with e | e
    · omega
    · intro p h1 h2; exact e p h1 (by omega)
  · intro hc
    apply Classical.byContradiction
    intro hn
    have hn : (run lo L).1 < hi := by omega
    obtain ⟨x, hx, hb⟩ := hc (2 * (run lo L).1 + 1) (by have := h.ge; omega) (by omega)
    rcases h.keeps x hx with k | k
    · omega
    · have := h.done x k; omega

/-- Once covered, a later interval never uncovers: the prefix never shrinks. -/
theorem reach_mono (lo : Int) (L : List Iv) (iv : Iv) :
    (run lo L).1 ≤ (run lo (L ++ [iv])).1 := by
  unfold run; rw [List.foldl_append]; exact drain_mono _ _ _

/-- The request's `[[a, b], ...]` as pairs; a list that is no pair is `(0, -1)`, which holds no
point (the precondition refuses it before the model is asked). -/
def pairs (L : List (List Int)) : List Iv :=
  L.map fun x => match x with
    | [a, b] => (a, b)
    | _ => (0, -1)

/-- The answer after each arrival, as the package reports it. -/
def answers (lo hi : Int) (L : List Iv) : List Bool :=
  (List.range L.length).map fun k => covers lo hi (L.take (k + 1))

end Algoglyph.IntervalCover
