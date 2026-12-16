/-!
# Longest common subsequence, in Lean 4

`lcs a b` is a longest common subsequence of two lists of characters by the recurrence the table
of `algorithm.rhai` fills: when both lists start with the same character it is taken, otherwise
the longer of the two answers that drop one first character is kept. It recurses directly instead
of filling a table, so it takes exponential time; the table is a schedule for the same recurrence,
and it changes the cost, not the length. `fuel` bounds the recursion by the two lengths, so the
kernel can evaluate it.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `lcs_sublist_left` and `lcs_sublist_right`: the result is a subsequence (`List.Sublist`) of each
  list: it is common to both, the property the script's `fn check` tests first.
- `lcs_longest`: no common subsequence of the two lists is longer than the result. With the two
  above, `lcs a b` is a longest common subsequence, for every pair of lists.
- `lcs_length_le_left` and `lcs_length_le_right`: its length is at most each list's length.
- The reference cases of `cases.json`, stated in the derived `cases.lean`: on each of them the
  model's longest common subsequence has the expected length.

Not proved:
- That `algorithm.rhai` computes this length: the script fills a table of 64-bit integers over the
  prefixes and reads one witness back by a traceback; no proof connects it to this recursion. The
  package tests and the independent oracle compare it with a reference programme, a brute force and
  a replay of every cell instead.
- Which witness: when several longest common subsequences exist, the script's traceback picks one
  by its tie rule (up on a tie) and this model may pick another; only the length is compared.
- The table itself, the traceback path and the counts `cells` and `matching_cells`.
-/

namespace Algoglyph.LongestCommonSubsequence

open scoped List

/-- The characters of a string, as the script's `to_chars()` reads them. -/
def chars (s : String) : List Char := s.toList

/-- The longer of two lists, the first on a tie. -/
def longer (u v : List Char) : List Char := if v.length ≤ u.length then u else v

/-- The recurrence of the table with `fuel` steps left. -/
def lcsF : Nat → List Char → List Char → List Char
  | 0, _, _ => []
  | _ + 1, [], _ => []
  | _ + 1, _ :: _, [] => []
  | k + 1, x :: xs, y :: ys =>
    if x = y then x :: lcsF k xs ys else longer (lcsF k xs (y :: ys)) (lcsF k (x :: xs) ys)

/-- A longest common subsequence of `a` and `b`. -/
def lcs (a b : List Char) : List Char := lcsF (a.length + b.length) a b

theorem longer_cases (u v : List Char) : longer u v = u ∨ longer u v = v := by
  unfold longer; split <;> simp

theorem le_longer_left (u v : List Char) : u.length ≤ (longer u v).length := by
  unfold longer; split <;> omega

theorem le_longer_right (u v : List Char) : v.length ≤ (longer u v).length := by
  unfold longer; split <;> omega

theorem lcsF_sublist (k : Nat) (a b : List Char) : lcsF k a b <+ a ∧ lcsF k a b <+ b := by
  induction k generalizing a b with
  | zero => simp [lcsF]
  | succ k ih =>
    match a, b with
    | [], _ => simp [lcsF]
    | _ :: _, [] => simp [lcsF]
    | x :: xs, y :: ys =>
      simp only [lcsF]
      split
      · next h =>
        subst h
        exact ⟨(ih xs ys).1.cons_cons x, (ih xs ys).2.cons_cons x⟩
      · rcases longer_cases (lcsF k xs (y :: ys)) (lcsF k (x :: xs) ys) with e | e <;> rw [e]
        · exact ⟨(ih xs (y :: ys)).1.cons x, (ih xs (y :: ys)).2⟩
        · exact ⟨(ih (x :: xs) ys).1, (ih (x :: xs) ys).2.cons y⟩

theorem lcs_sublist_left (a b : List Char) : lcs a b <+ a := (lcsF_sublist _ a b).1

theorem lcs_sublist_right (a b : List Char) : lcs a b <+ b := (lcsF_sublist _ a b).2

theorem lcs_length_le_left (a b : List Char) : (lcs a b).length ≤ a.length :=
  (lcs_sublist_left a b).length_le

theorem lcs_length_le_right (a b : List Char) : (lcs a b).length ≤ b.length :=
  (lcs_sublist_right a b).length_le

/-- A list that starts with `z` and is a subsequence of `x :: xs` with `z ≠ x` lies in `xs`. -/
theorem sublist_tail_of_ne {z x : Char} {zs xs : List Char} (h : z :: zs <+ x :: xs) (hne : z ≠ x) :
    z :: zs <+ xs := by
  cases h with
  | cons _ h => exact h
  | cons_cons _ _ => exact absurd rfl hne

/-- The tail of a subsequence that starts with a character is a subsequence of the tail. -/
theorem sublist_tails {z x : Char} {zs xs : List Char} (h : z :: zs <+ x :: xs) : zs <+ xs := by
  cases h with
  | cons _ h => exact (List.sublist_cons_self z zs).trans h
  | cons_cons _ h => exact h

theorem lcsF_longest (k : Nat) (a b : List Char) (hk : a.length + b.length ≤ k) (s : List Char)
    (ha : s <+ a) (hb : s <+ b) : s.length ≤ (lcsF k a b).length := by
  induction k generalizing a b s with
  | zero =>
    have : a = [] := List.eq_nil_of_length_eq_zero (by omega)
    subst this
    simp [List.sublist_nil.mp ha]
  | succ k ih =>
    match a, b, s with
    | [], _, s => simp [List.sublist_nil.mp ha]
    | _ :: _, [], s => simp [List.sublist_nil.mp hb]
    | _, _, [] => simp
    | x :: xs, y :: ys, z :: zs =>
      simp only [List.length_cons] at hk
      simp only [lcsF]
      split
      · next hxy =>
        subst hxy
        have := ih xs ys (by omega) zs (sublist_tails ha) (sublist_tails hb)
        simp only [List.length_cons]
        omega
      · next hxy =>
        by_cases hzx : z = x
        · subst hzx
          have hzy : z ≠ y := hxy
          have := ih (z :: xs) ys (by simp; omega) (z :: zs) ha (sublist_tail_of_ne hb hzy)
          exact Nat.le_trans this (le_longer_right _ _)
        · have := ih xs (y :: ys) (by simp; omega) (z :: zs) (sublist_tail_of_ne ha hzx) hb
          exact Nat.le_trans this (le_longer_left _ _)

/-- No common subsequence of `a` and `b` is longer than `lcs a b`. -/
theorem lcs_longest (a b s : List Char) (ha : s <+ a) (hb : s <+ b) : s.length ≤ (lcs a b).length :=
  lcsF_longest _ a b (Nat.le_refl _) s ha hb

end Algoglyph.LongestCommonSubsequence
