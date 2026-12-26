/-!
# Circle sort

A functional model of `algorithm.rhai` on arrays of natural numbers, in Lean 4 core (no Mathlib),
and the two properties its `fn check` asserts of every result: the keys come out ascending
(`circleSort_sorted`), and each key comes out exactly as often as it went in
(`circleSort_count`).

A sweep compare-exchanges the first key with the last, the second with the second last and so
on round the circle (an odd middle key against its right neighbour), then sweeps both halves the
same way; sweeps repeat until one exchanges nothing.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `circle_zero`: a sweep that exchanges nothing finds every key at most its right neighbour. The
  two keys in the middle of a range meet in its circle; the halves see to the rest.
- `circle_weight`: each exchange adds at least one to the sum of the keys weighted by their
  positions. That sum never passes the number of keys times their sum, so the sweeps end.
- `circleSort_sorted` and `circleSort_perm`: so the result is the keys in ascending order, and
  `circleSort_eq`: the only such arrangement.
- `circleSort_count`: every key comes out exactly as often as it went in, the property
  `fn check` tests by tallying.
- The reference cases (`cases.lean`): each list `cases.json` states is the model's result.

Not proved:
- That `algorithm.rhai` computes this model: the script sorts integer keys in an array, the model
  is a function on lists of natural numbers, and no proof connects the two.
  `test/rhai-sorting-batch-01.test.ts` holds the script to its plate's kernel and its own
  `fn check` instead.
- How few sweeps suffice. The bound here depends on the keys and is far above what is seen.
- The counts the result reports (`comparisons`, `exchanges`, `sweeps`, `writes`): no theorem here
  states them.
-/

namespace CircleSort

/-- Ascending: every key is at most every key after it. -/
def Sorted (l : List Nat) : Prop := l.Pairwise (· ≤ ·)

/-- Compare-exchange positions `i` < `j`: exchange when the key at `j` is smaller; the second
component counts the exchange. -/
def cx (a : Array Nat) (i j : Nat) : Array Nat × Nat :=
  if h : i < a.size ∧ j < a.size then
    if a[j] < a[i] then (a.swap i j h.1 h.2, 1) else (a, 0)
  else (a, 0)

/-- The circle of [l, h] inside a range ending at `hi`: the outer pair, then the pair inside it;
an odd middle key against its right neighbour. -/
def ring (hi : Nat) (a : Array Nat) (l h : Nat) : Array Nat × Nat :=
  if l < h then
    ((ring hi (cx a l h).1 (l + 1) (h - 1)).1,
      (cx a l h).2 + (ring hi (cx a l h).1 (l + 1) (h - 1)).2)
  else if l = h ∧ h + 1 ≤ hi then cx a l (h + 1)
  else (a, 0)
termination_by h - l

/-- One sweep of [lo, hi]: its circle, then both halves; with the number of exchanges. -/
def circle (a : Array Nat) (lo hi : Nat) : Array Nat × Nat :=
  if lo < hi then
    let r := ring hi a lo hi
    let mid := lo + (hi - lo) / 2
    let s := circle r.1 lo mid
    let t := circle s.1 (mid + 1) hi
    (t.1, r.2 + s.2 + t.2)
  else (a, 0)
termination_by hi - lo

/-- Sweeps until one exchanges nothing, at most `fuel` of them. -/
def sweeps : Nat → Array Nat → Array Nat
  | 0, a => a
  | fuel + 1, a =>
    if (circle a 0 (a.size - 1)).2 = 0 then (circle a 0 (a.size - 1)).1
    else sweeps fuel (circle a 0 (a.size - 1)).1

/-- Circle sort of a list. The fuel is more than the exchanges there can be (`circle_weight`), so it
never stops the loop: the last sweep is one that exchanged nothing. -/
def circleSort (l : List Nat) : List Nat := (sweeps (l.length * l.sum + 1) l.toArray).toList

theorem cx_perm (a : Array Nat) (i j : Nat) : (cx a i j).1.Perm a := by
  unfold cx
  split
  · split
    · exact Array.swap_perm _ _
    · exact Array.Perm.refl a
  · exact Array.Perm.refl a

theorem ring_perm (hi : Nat) (a : Array Nat) (l h : Nat) : (ring hi a l h).1.Perm a := by
  induction a, l, h using ring.induct hi with
  | case1 a l h hlt ih =>
    rw [ring]; simp only [hlt, ↓reduceIte]
    exact ih.trans (cx_perm a l h)
  | case2 a l h hlt hmid =>
    rw [ring]; simp only [hlt, ↓reduceIte]; simp only [hmid, and_self, ↓reduceIte]
    exact cx_perm _ _ _
  | case3 a l h hlt hmid =>
    rw [ring]; simp only [hlt, hmid, ↓reduceIte]
    exact Array.Perm.refl a

theorem circle_perm (a : Array Nat) (lo hi : Nat) : (circle a lo hi).1.Perm a := by
  induction a, lo, hi using circle.induct with
  | case1 a lo hi hlt r mid s t ih1 ih2 =>
    rw [circle]; simp only [hlt, ↓reduceIte]
    exact ih2.trans (ih1.trans (ring_perm hi a lo hi))
  | case2 a lo hi hlt =>
    rw [circle]; simp only [hlt, ↓reduceIte]
    exact Array.Perm.refl a

theorem sweeps_perm (fuel : Nat) (a : Array Nat) : (sweeps fuel a).Perm a := by
  induction fuel generalizing a with
  | zero => exact Array.Perm.refl a
  | succ fuel ih =>
    simp only [sweeps]
    split
    · exact circle_perm _ _ _
    · exact (ih _).trans (circle_perm _ _ _)

/-- The result is a rearrangement of the input. -/
theorem circleSort_perm (l : List Nat) : (circleSort l).Perm l := by
  unfold circleSort
  simpa using (sweeps_perm (l.length * l.sum + 1) l.toArray).toList

/-! ## Every exchange adds to the weighted sum of the keys, which is bounded -/

/-- The keys weighted by their positions, the first at position `k`. -/
def weight : Nat → List Nat → Nat
  | _, [] => 0
  | k, x :: l => k * x + weight (k + 1) l

theorem weight_set (l : List Nat) : ∀ (k i v : Nat) (h : i < l.length),
    weight k (l.set i v) + (k + i) * l[i] = weight k l + (k + i) * v := by
  induction l with
  | nil => intro k i v h; simp at h
  | cons x l ih =>
    intro k i v h
    cases i with
    | zero => simp [weight]; omega
    | succ i =>
      have := ih (k + 1) i v (by simpa using h)
      have e : k + 1 + i = k + (i + 1) := by omega
      rw [e] at this
      simp only [List.set_cons_succ, weight, List.getElem_cons_succ]
      omega

theorem weight_le (l : List Nat) : ∀ k, weight k l ≤ (k + l.length) * l.sum := by
  induction l with
  | nil => intro k; simp [weight]
  | cons x l ih =>
    intro k
    have h := ih (k + 1)
    have e : k + 1 + l.length = k + (l.length + 1) := by omega
    rw [e] at h
    have := Nat.mul_le_mul_right x (show k ≤ k + (l.length + 1) by omega)
    simp only [weight, List.sum_cons, List.length_cons, Nat.mul_add]
    omega

theorem cx_weight (a : Array Nat) {i j : Nat} (hij : i < j) :
    weight 0 a.toList + (cx a i j).2 ≤ weight 0 (cx a i j).1.toList := by
  unfold cx
  split
  · rename_i h
    split
    · rename_i lt
      have h1 := weight_set a.toList 0 i a[j] (by simpa using h.1)
      have h2 := weight_set (a.toList.set i a[j]) 0 j a[i] (by simpa using h.2)
      rw [List.getElem_set_ne (by omega)] at h2
      simp only [Array.getElem_toList, Nat.zero_add] at h1 h2
      have e : (a.swap i j h.1 h.2).toList = (a.toList.set i a[j]).set j a[i] := by
        simp [Array.swap]
      simp only [e]
      obtain ⟨d, hd⟩ : ∃ d, a[i] = a[j] + 1 + d := ⟨a[i] - a[j] - 1, by omega⟩
      obtain ⟨m, hm⟩ : ∃ m, j = i + 1 + m := ⟨j - i - 1, by omega⟩
      have k1 : i * a[i] = i * a[j] + i * (1 + d) := by rw [hd, Nat.add_assoc, Nat.mul_add]
      have k2 : j * a[i] = j * a[j] + j * (1 + d) := by rw [hd, Nat.add_assoc, Nat.mul_add]
      have k3 : i * (1 + d) + 1 ≤ j * (1 + d) := by
        have := Nat.mul_le_mul_right (1 + d) (show i + 1 ≤ j by omega)
        rw [Nat.add_mul] at this; omega
      omega
    · simp
  · simp

theorem ring_weight (hi : Nat) (a : Array Nat) (l h : Nat) :
    weight 0 a.toList + (ring hi a l h).2 ≤ weight 0 (ring hi a l h).1.toList := by
  induction a, l, h using ring.induct hi with
  | case1 a l h hlt ih =>
    rw [ring]; simp only [hlt, ↓reduceIte]
    have := cx_weight a hlt
    omega
  | case2 a l h hlt hmid =>
    rw [ring]; simp only [hlt, ↓reduceIte]; simp only [hmid, and_self, ↓reduceIte]
    exact cx_weight a (by omega)
  | case3 a l h hlt hmid =>
    rw [ring]; simp only [hlt, hmid, ↓reduceIte]
    simp

/-- A sweep adds at least one to the weighted sum for each exchange it makes. -/
theorem circle_weight (a : Array Nat) (lo hi : Nat) :
    weight 0 a.toList + (circle a lo hi).2 ≤ weight 0 (circle a lo hi).1.toList := by
  induction a, lo, hi using circle.induct with
  | case1 a lo hi hlt r mid s t ih1 ih2 =>
    rw [circle]; simp only [hlt, ↓reduceIte]
    have h0 := ring_weight hi a lo hi
    have h1 : weight 0 (ring hi a lo hi).1.toList + (circle (ring hi a lo hi).1 lo (lo + (hi - lo) / 2)).2 ≤
      weight 0 (circle (ring hi a lo hi).1 lo (lo + (hi - lo) / 2)).1.toList := ih1
    have h2 := Nat.add_le_add_right h1 (circle (circle (ring hi a lo hi).1 lo (lo + (hi - lo) / 2)).1
      (lo + (hi - lo) / 2 + 1) hi).2
    have h3 := Nat.le_trans h2 ih2
    have h4 := Nat.add_le_add_right h0 ((circle (ring hi a lo hi).1 lo (lo + (hi - lo) / 2)).2 +
      (circle (circle (ring hi a lo hi).1 lo (lo + (hi - lo) / 2)).1 (lo + (hi - lo) / 2 + 1) hi).2)
    refine Nat.le_trans ?_ h3
    omega
  | case2 a lo hi hlt =>
    rw [circle]; simp only [hlt, ↓reduceIte]
    simp

/-! ## A sweep that exchanges nothing finds the keys sorted -/

/-- The key at `i` is at most the next one, where both are in the array. -/
def Step (a : Array Nat) (i : Nat) : Prop := ∀ h : i + 1 < a.size, a[i] ≤ a[i + 1]

theorem cx_zero {a : Array Nat} {i j : Nat} (h : (cx a i j).2 = 0) :
    (cx a i j).1 = a ∧ ∀ (hi : i < a.size) (hj : j < a.size), a[i] ≤ a[j] := by
  unfold cx at h ⊢
  split
  · rename_i b
    split
    · rename_i lt; simp [b, lt] at h
    · rename_i lt; exact ⟨rfl, fun _ _ => by omega⟩
  · rename_i b; exact ⟨rfl, fun p q => absurd ⟨p, q⟩ b⟩

theorem ring_zero (hi : Nat) (a : Array Nat) (l h : Nat) (z : (ring hi a l h).2 = 0) :
    (ring hi a l h).1 = a ∧ (h ≤ hi → l ≤ h → l < h ∨ h + 1 ≤ hi → Step a ((l + h) / 2)) := by
  induction a, l, h using ring.induct hi with
  | case1 a l h hlt ih =>
    rw [ring] at z ⊢; simp only [hlt, ↓reduceIte] at z ⊢
    have c := cx_zero (a := a) (i := l) (j := h) (by omega)
    have r := ih (by omega)
    rw [c.1] at r ⊢
    refine ⟨r.1, fun h1 _ _ => ?_⟩
    by_cases near : h = l + 1
    · subst near
      rw [show (l + (l + 1)) / 2 = l by omega]
      exact fun b => c.2 (by omega) b
    · have := r.2 (by omega) (by omega) (by omega)
      rwa [show (l + 1 + (h - 1)) / 2 = (l + h) / 2 by omega] at this
  | case2 a l h hlt hmid =>
    rw [ring] at z ⊢; simp only [hlt, ↓reduceIte] at z ⊢; simp only [hmid, and_self, ↓reduceIte] at z ⊢
    have c := cx_zero z
    refine ⟨c.1, fun _ _ _ => ?_⟩
    rw [show (h + h) / 2 = h by omega]
    exact fun b => c.2 (by omega) b
  | case3 a l h hlt hmid =>
    rw [ring]; simp only [hlt, hmid, ↓reduceIte]
    refine ⟨trivial, fun _ p q => absurd ⟨Nat.le_antisymm p (Nat.not_lt.1 hlt), ?_⟩ hmid⟩
    exact q.resolve_left (by simp)

/-- A sweep without an exchange leaves the array alone, and every key is at most the next. -/
theorem circle_zero (a : Array Nat) (lo hi : Nat) (z : (circle a lo hi).2 = 0) :
    (circle a lo hi).1 = a ∧ ∀ i, lo ≤ i → i < hi → Step a i := by
  induction a, lo, hi using circle.induct with
  | case1 a lo hi hlt r mid s t ih1 ih2 =>
    rw [circle] at z ⊢; simp only [hlt, ↓reduceIte] at z ⊢
    have h0 := ring_zero hi a lo hi (by omega)
    simp only [s, r, mid] at ih1 ih2
    have h1 := ih1 (by omega)
    have h2 := ih2 (by omega)
    have e1 := h1.1.trans h0.1
    refine ⟨h2.1.trans e1, fun i hl hh => ?_⟩
    rcases Nat.lt_trichotomy i (lo + (hi - lo) / 2) with c | c | c
    · have := h1.2 i hl c; rwa [h0.1] at this
    · have := h0.2 (Nat.le_refl _) (by omega) (.inl hlt)
      rwa [show (lo + hi) / 2 = i by omega] at this
    · have := h2.2 i (by omega) hh; rwa [e1] at this
  | case2 a lo hi hlt => rw [circle]; simp only [hlt, ↓reduceIte]; exact ⟨trivial, fun i _ _ => by omega⟩

theorem sorted_of_steps {a : Array Nat} (h : ∀ i, Step a i) : Sorted a.toList := by
  have far : ∀ d i (b : i + d < a.size), a[i] ≤ a[i + d] := by
    intro d
    induction d with
    | zero => intro i b; exact Nat.le_refl _
    | succ d ih => intro i b; exact Nat.le_trans (ih i (by omega)) (h (i + d) b)
  refine List.pairwise_iff_getElem.2 fun i j hi hj lt => ?_
  have := far (j - i) i (by simp at hj; omega)
  simpa [show i + (j - i) = j by omega] using this

/-- With more fuel than the weighted sum can still grow, the sweeps end sorted. -/
theorem sweeps_sorted (fuel : Nat) (a : Array Nat)
    (enough : a.toList.length * a.toList.sum < fuel + weight 0 a.toList) :
    Sorted (sweeps fuel a).toList := by
  induction fuel generalizing a with
  | zero => have := weight_le a.toList 0; simp only [Nat.zero_add] at this enough; omega
  | succ fuel ih =>
    simp only [sweeps]
    split
    · rename_i z
      have c := circle_zero _ _ _ z
      rw [c.1]
      exact sorted_of_steps fun i b => c.2 i (by omega) (by omega) b
    · have p := (circle_perm a 0 (a.size - 1)).toList
      have w := circle_weight a 0 (a.size - 1)
      apply ih
      rw [p.length_eq, p.sum_nat]
      omega

/-- What `fn check` asserts first: the result is ascending. -/
theorem circleSort_sorted (l : List Nat) : Sorted (circleSort l) :=
  sweeps_sorted _ _ (by dsimp only; omega)

/-- What `fn check` asserts second: every key comes out exactly as often as it went in. -/
theorem circleSort_count (l : List Nat) (x : Nat) : (circleSort l).count x = l.count x :=
  (circleSort_perm l).count_eq x

/-- The ascending arrangement of the keys is the result: there is only one. -/
theorem circleSort_eq {l e : List Nat} (h : e.Pairwise (· ≤ ·) ∧ e.Perm l) : circleSort l = e :=
  ((circleSort_perm l).trans h.2.symm).eq_of_pairwise (fun _ _ _ _ => Nat.le_antisymm)
    (circleSort_sorted l) h.1

end CircleSort
