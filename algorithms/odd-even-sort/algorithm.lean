/-!
# Odd-even transposition sort

A functional model of `algorithm.rhai` on lists of natural numbers, in Lean 4 core (no Mathlib),
and the two properties its `fn check` asserts of every result: the keys come out ascending
(`oddEvenSort_sorted`), and each key comes out exactly as often as it went in
(`oddEvenSort_count`).

A round compare-exchanges disjoint neighbouring pairs: the odd round the pairs (1, 2), (3, 4), …,
the even round (0, 1), (2, 3), …. The kernel stops after an odd and an even round without an
exchange; the model runs n pairs of rounds, which covers the n rounds that always suffice
(Habermann 1972). The proof counts, for any bound, the keys at least that high from each position on:
a round moves each count one place, so after n pairs of rounds the high keys fill the last places.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `oddEvenSort_perm`: the result is a permutation of the input.
- `oddEvenSort_count`: every key comes out exactly as often as it went in, the property
  `fn check` tests by tallying.
- `reached_step`: one pair of rounds brings every count of high keys one step nearer its place.
- `oddEvenSort_sorted`: the result is ascending, for every input; the property `fn check` tests by
  comparing neighbours.
- The reference cases (`cases.lean`): the model returns the keys `cases.json` states.

Not proved:
- That n single rounds are enough (Habermann 1972): the model runs n pairs, twice as many, and the
  script stops after a pair without an exchange, which no theorem here covers.
- That `algorithm.rhai` computes this model: the script sorts integer keys in an array, the model
  is a function on lists of natural numbers, and no proof connects the two.
  `test/rhai-sorting-batch-01.test.ts` holds the script to its plate's kernel and its own
  `fn check` instead.
- The counts the result reports (`comparisons`, `exchanges`, `last_exchange_round`, `rounds`,
  `writes`): no theorem here states them.
-/

namespace OddEvenSort

/-- Ascending: every key is at most every key after it. -/
def Sorted (l : List Nat) : Prop := l.Pairwise (· ≤ ·)

/-- The pairs (0, 1), (2, 3), … of the list, each put in order. -/
def evenRound : List Nat → List Nat
  | x :: y :: rest => min x y :: max x y :: evenRound rest
  | l => l

/-- The pairs (1, 2), (3, 4), … of the list: the first key stays, the rest is an even round. -/
def oddRound : List Nat → List Nat
  | [] => []
  | x :: rest => x :: evenRound rest

/-- n times an odd round and then an even one. -/
def oddEvenSort (l : List Nat) : List Nat :=
  (List.range l.length).foldl (fun a _ => evenRound (oddRound a)) l

theorem evenRound_perm (l : List Nat) : (evenRound l).Perm l := by
  induction l using evenRound.induct with
  | case1 x y rest ih =>
    rw [evenRound]
    refine (ih.cons _ |>.cons _).trans ?_
    by_cases h : x ≤ y
    · rw [Nat.min_eq_left h, Nat.max_eq_right h]
    · rw [Nat.min_eq_right (by omega), Nat.max_eq_left (by omega)]
      exact List.Perm.swap x y rest
  | case2 l h =>
    rw [evenRound]
    exact h

theorem oddRound_perm (l : List Nat) : (oddRound l).Perm l := by
  cases l with
  | nil => exact List.Perm.refl _
  | cons x rest => exact (evenRound_perm rest).cons x

/-- The result is a rearrangement of the input. -/
theorem oddEvenSort_perm (l : List Nat) : (oddEvenSort l).Perm l := by
  unfold oddEvenSort
  generalize List.range l.length = rs
  induction rs generalizing l with
  | nil => exact List.Perm.refl _
  | cons r rs ih =>
    simp only [List.foldl]
    exact (ih _).trans ((evenRound_perm _).trans (oddRound_perm l))

/-- How many keys from position `i` on are at least `θ`. -/
def high (θ : Nat) (l : List Nat) (i : Nat) : Nat := (l.drop i).countP fun x => decide (θ ≤ x)

theorem high_perm {θ : Nat} {l m : List Nat} (h : l.Perm m) : high θ l 0 = high θ m 0 := by
  simpa [high] using h.countP_eq _

theorem evenRound_drop : ∀ (j : Nat) (l : List Nat),
    (evenRound l).drop (2 * j) = evenRound (l.drop (2 * j))
  | 0, l => by simp
  | j + 1, [] => by simp [evenRound]
  | j + 1, [x] => by
    have : 2 * (j + 1) = (2 * j + 1) + 1 := by omega
    simp [this, evenRound]
  | j + 1, x :: y :: r => by
    have : 2 * (j + 1) = (2 * j + 1) + 1 := by omega
    rw [evenRound, this]
    simpa using evenRound_drop j r

/-- An even round leaves the count from an even position on as it is. -/
theorem high_even_stays (θ j : Nat) (l : List Nat) :
    high θ (evenRound l) (2 * j) = high θ l (2 * j) := by
  unfold high
  rw [evenRound_drop]
  exact (evenRound_perm _).countP_eq _

/-- From an odd position on, an even round leaves the count one place earlier, or one more than the
count one place later. -/
theorem high_even_moves (θ j : Nat) (l : List Nat) (h : 2 * j + 1 < l.length) :
    high θ l (2 * j) ≤ high θ (evenRound l) (2 * j + 1) ∨
      high θ l (2 * j + 2) + 1 ≤ high θ (evenRound l) (2 * j + 1) := by
  unfold high
  rw [← List.drop_drop (i := 1), ← List.drop_drop (i := 2), evenRound_drop]
  have hl : 2 ≤ (l.drop (2 * j)).length := by rw [List.length_drop]; omega
  match hm : l.drop (2 * j), hl with
  | x :: y :: r, _ =>
    simp only [evenRound, List.drop_succ_cons, List.drop_zero, List.countP_cons,
      (evenRound_perm r).countP_eq]
    have hmax : θ ≤ max x y ↔ θ ≤ x ∨ θ ≤ y := by omega
    by_cases hx : θ ≤ x <;> by_cases hy : θ ≤ y <;> simp [hmax, hx, hy]

theorem high_odd_stays (θ j : Nat) (l : List Nat) :
    high θ (oddRound l) (2 * j + 1) = high θ l (2 * j + 1) := by
  cases l with
  | nil => simp [oddRound]
  | cons x r => simpa [high, oddRound] using high_even_stays θ j r

theorem high_odd_moves (θ j : Nat) (l : List Nat) (h : 2 * j + 2 < l.length) :
    high θ l (2 * j + 1) ≤ high θ (oddRound l) (2 * j + 2) ∨
      high θ l (2 * j + 3) + 1 ≤ high θ (oddRound l) (2 * j + 2) := by
  cases l with
  | nil => simp at h
  | cons x r => simpa [high, oddRound] using high_even_moves θ j r (by rw [List.length_cons] at h; omega)

/-- After `t` double rounds, the keys from `i` on hold every high key, or are all high, or are on
their way: the count grows by one with each double round, half a place behind for each position. -/
def Reached (θ t : Nat) (l : List Nat) : Prop :=
  ∀ i, i ≤ l.length → high θ l 0 ≤ high θ l i ∨ l.length - i ≤ high θ l i ∨
    2 * t ≤ 2 * high θ l i + i + (if i % 2 = 0 then 1 else 0)

theorem reached_step {θ t : Nat} {l : List Nat} (h : Reached θ t l) :
    Reached θ (t + 1) (evenRound (oddRound l)) := by
  have n1 : (oddRound l).length = l.length := (oddRound_perm l).length_eq
  have n2 : (evenRound (oddRound l)).length = l.length := (evenRound_perm _).length_eq.trans n1
  have k1 : high θ (oddRound l) 0 = high θ l 0 := high_perm (oddRound_perm l)
  have k2 : high θ (evenRound (oddRound l)) 0 = high θ l 0 := (high_perm (evenRound_perm _)).trans k1
  -- the even positions, moved by the odd round
  have even : ∀ j, 2 * j ≤ l.length → high θ l 0 ≤ high θ (oddRound l) (2 * j) ∨
      l.length - 2 * j ≤ high θ (oddRound l) (2 * j) ∨
      2 * (t + 1) ≤ 2 * high θ (oddRound l) (2 * j) + 2 * j + 1 := by
    intro j hj
    match j, hj with
    | 0, _ => left; simp [k1]
    | j + 1, hj =>
      have e : 2 * (j + 1) = 2 * j + 2 := by omega
      rw [e] at hj ⊢
      by_cases last : 2 * j + 2 = l.length
      · right; left; omega
      · have a := h (2 * j + 1) (by omega)
        have b := h (2 * j + 3) (by omega)
        have m1 : (2 * j + 1) % 2 = 1 := by omega
        have m3 : (2 * j + 3) % 2 = 1 := by omega
        simp only [m1, m3, Nat.one_ne_zero, ↓reduceIte] at a b
        rcases high_odd_moves θ j l (by omega) with m | m <;> omega
  intro i hi
  rw [n2] at hi ⊢
  rw [k2]
  rcases Nat.mod_two_eq_zero_or_one i with p | p
  · obtain ⟨j, rfl⟩ : ∃ j, i = 2 * j := ⟨i / 2, by omega⟩
    rw [high_even_stays]
    simp only [p, ↓reduceIte]
    exact even j hi
  · obtain ⟨j, rfl⟩ : ∃ j, i = 2 * j + 1 := ⟨i / 2, by omega⟩
    simp only [p, Nat.one_ne_zero, ↓reduceIte]
    by_cases last : 2 * j + 1 = l.length
    · right; left; omega
    · have a := even j (by omega)
      have b := even (j + 1) (by omega)
      have e : 2 * (j + 1) = 2 * j + 2 := by omega
      rw [e] at b
      rcases high_even_moves θ j (oddRound l) (by omega) with m | m <;> omega

/-- When, for every bound, the last places hold all the keys at least that high, the keys ascend. -/
theorem sorted_of_high {l : List Nat}
    (h : ∀ θ, high θ l 0 ≤ high θ l (l.length - high θ l 0)) : Sorted l := by
  refine List.pairwise_iff_getElem.2 fun i j hi hj hij => ?_
  refine Nat.le_of_not_lt fun lt => ?_
  have hk := h l[i]
  generalize hc : l.length - high l[i] l 0 = c at hk
  have split : high l[i] l 0 = (l.take c).countP (fun x => decide (l[i] ≤ x)) + high l[i] l c := by
    unfold high
    rw [List.drop_zero, ← List.countP_append, List.take_append_drop]
  have before : ∀ x ∈ l.take c, ¬ l[i] ≤ x := by
    have : (l.take c).countP (fun x => decide (l[i] ≤ x)) = 0 := by omega
    simpa [List.countP_eq_zero] using this
  have full : ∀ x ∈ l.drop c, l[i] ≤ x := by
    have le : high l[i] l c ≤ (l.drop c).length := List.countP_le_length
    have : (l.drop c).countP (fun x => decide (l[i] ≤ x)) = (l.drop c).length := by
      unfold high at *
      rw [List.length_drop] at *
      omega
    simpa using List.countP_eq_length.1 this
  have ic : c ≤ i := by
    refine Nat.le_of_not_lt fun g => before l[i] ?_ (Nat.le_refl _)
    exact List.mem_take_iff_getElem.2 ⟨i, by omega, rfl⟩
  have : l[i] ≤ l[j] := full l[j] (List.mem_drop_iff_getElem.2 ⟨j - c, by omega, by
    congr 1; omega⟩)
  omega

/-- What `fn check` asserts first: the result is ascending. The model runs n double rounds, twice as
many as Habermann's theorem (1972) needs, and this proof uses them. -/
theorem oddEvenSort_sorted (l : List Nat) : Sorted (oddEvenSort l) := by
  have run : ∀ (t : Nat) (θ : Nat), Reached θ t
      ((List.range t).foldl (fun a _ => evenRound (oddRound a)) l) := by
    intro t θ
    induction t with
    | zero => intro i _; right; right; omega
    | succ t ih =>
      rw [List.range_succ, List.foldl_append]
      exact reached_step ih
  have len := (oddEvenSort_perm l).length_eq
  refine sorted_of_high fun θ => ?_
  have r := run l.length θ
  change Reached θ l.length (oddEvenSort l) at r
  have le : high θ (oddEvenSort l) 0 ≤ (oddEvenSort l).length := by
    simpa [high] using List.countP_le_length (l := oddEvenSort l) (p := fun x => decide (θ ≤ x))
  have := r ((oddEvenSort l).length - high θ (oddEvenSort l) 0) (by omega)
  by_cases z : (oddEvenSort l).length - high θ (oddEvenSort l) 0 = 0
  · rw [z]; exact Nat.le_refl _
  · split at this <;> omega

/-- What `fn check` asserts second: every key comes out exactly as often as it went in. -/
theorem oddEvenSort_count (l : List Nat) (x : Nat) : (oddEvenSort l).count x = l.count x :=
  (oddEvenSort_perm l).count_eq x

end OddEvenSort
