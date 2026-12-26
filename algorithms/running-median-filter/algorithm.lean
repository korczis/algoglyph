/-!
# The running median, in Lean 4

What `algorithm.rhai` rests on, over whole numbers, in Lean 4 core (no Mathlib). `m` is the median of
`2 h + 1` numbers when it is one of them, at most `h` are below it and at most `h` are above it.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `only_one`: a window has no two medians, so any way of finding one finds the same.
- `outvoted`: where at most `h` of the `2 h + 1` values lie outside a range, the median lies in it, however
  far out they are. A click shorter than half the window leaves no trace.
- `follows_a_curve`: the median of values and of their images under a rising function correspond, so
  loudness curves and units change nothing.
- `slope_kept`: in a window that only rises, the median is the middle value: ramps and edges stay.
- `slide`: taking the oldest value out of a window and the newest in changes how many lie below any
  bound by those two alone, which is why one step costs so little.
- The reference cases (`cases.lean`): the median of every window.

Not proved:
- That the script's sorted window always holds the values it should, or that `algorithm.rhai` computes
  this model.
-/

namespace Algoglyph.RunningMedianFilter

/-- How many lie below `m`, and how many above. -/
def below (m : Int) (l : List Int) : Nat := l.countP (· < m)
def above (m : Int) (l : List Int) : Nat := l.countP (m < ·)

/-- `m` is the median of the `2 h + 1` numbers in `l`. -/
def IsMedian (h : Nat) (l : List Int) (m : Int) : Prop :=
  l.length = 2 * h + 1 ∧ m ∈ l ∧ below m l ≤ h ∧ above m l ≤ h

theorem both_sides (m : Int) (l : List Int) : l.countP (· ≤ m) + above m l = l.length := by
  unfold above
  induction l with
  | nil => rfl
  | cons a l ih => simp only [List.countP_cons, List.length_cons]; simp only [decide_eq_true_eq]; split <;> split <;> omega

theorem only_one (h : Nat) (l : List Int) (m n : Int) (hm : IsMedian h l m) (hn : IsMedian h l n) : m = n := by
  have key : ∀ a b, IsMedian h l a → IsMedian h l b → ¬ a < b := by
    intro a b ha hb lt
    have s := both_sides a l
    have le : l.countP (· ≤ a) ≤ below b l := by
      unfold below
      apply List.countP_mono_left
      intro x _ hx
      simp only [decide_eq_true_eq] at *
      omega
    have := ha.1; have := ha.2.2.2; have := hb.2.2.1
    omega
  have := key m n hm hn; have := key n m hn hm; omega

theorem outvoted (h : Nat) (l : List Int) (m a b : Int) (hm : IsMedian h l m)
    (few : l.countP (fun x => decide (x < a ∨ b < x)) ≤ h) : a ≤ m ∧ m ≤ b := by
  have s := both_sides m l
  have t : below m l + l.countP (m ≤ ·) = l.length := by
    unfold below
    clear hm few s
    induction l with
    | nil => rfl
    | cons x l ih => simp only [List.countP_cons, List.length_cons]; simp only [decide_eq_true_eq]; split <;> split <;> omega
  constructor
  · apply Decidable.byContradiction; intro c
    have : l.countP (· ≤ m) ≤ l.countP (fun x => decide (x < a ∨ b < x)) := by
      apply List.countP_mono_left; intro x _ hx; simp only [decide_eq_true_eq] at *; omega
    have := hm.1; have := hm.2.2.2; omega
  · apply Decidable.byContradiction; intro c
    have : l.countP (m ≤ ·) ≤ l.countP (fun x => decide (x < a ∨ b < x)) := by
      apply List.countP_mono_left; intro x _ hx; simp only [decide_eq_true_eq] at *; omega
    have := hm.1; have := hm.2.2.1; omega

theorem follows_a_curve (h : Nat) (l : List Int) (m : Int) (f : Int → Int) (rises : ∀ x y, x < y → f x < f y)
    (hm : IsMedian h l m) : IsMedian h (l.map f) (f m) := by
  have back : ∀ x y, f x < f y → x < y := by
    intro x y lt
    apply Decidable.byContradiction; intro c
    rcases Int.lt_or_eq_of_le (Int.not_lt.mp c) with g | g
    · have := rises y x g; omega
    · subst g; omega
  refine ⟨by simpa using hm.1, List.mem_map_of_mem hm.2.1, ?_, ?_⟩
  · refine Nat.le_trans ?_ hm.2.2.1
    unfold below; rw [List.countP_map]
    apply List.countP_mono_left; intro x _ hx
    simp only [Function.comp, decide_eq_true_eq] at *; exact back _ _ hx
  · refine Nat.le_trans ?_ hm.2.2.2
    unfold above; rw [List.countP_map]
    apply List.countP_mono_left; intro x _ hx
    simp only [Function.comp, decide_eq_true_eq] at *; exact back _ _ hx

theorem slope_kept (before after : List Int) (m : Int) (same : before.length = after.length)
    (low : ∀ x ∈ before, x ≤ m) (high : ∀ x ∈ after, m ≤ x) :
    IsMedian before.length (before ++ m :: after) m := by
  have none_above : before.countP (m < ·) = 0 := by
    rw [List.countP_eq_zero]; intro x hx; have := low x hx; simp only [decide_eq_true_eq]; omega
  have none_below : after.countP (· < m) = 0 := by
    rw [List.countP_eq_zero]; intro x hx; have := high x hx; simp only [decide_eq_true_eq]; omega
  have p : before.countP (· < m) ≤ before.length := List.countP_le_length
  have q : after.countP (m < ·) ≤ after.length := List.countP_le_length
  refine ⟨by simp; omega, by simp, ?_, ?_⟩
  · unfold below; simp only [List.countP_append, List.countP_cons]; simp; omega
  · unfold above; simp only [List.countP_append, List.countP_cons]; simp; omega

theorem slide (old new m : Int) (l : List Int) :
    below m (l ++ [new]) + (if old < m then 1 else 0) = below m (old :: l) + (if new < m then 1 else 0) := by
  unfold below; simp only [List.countP_append, List.countP_cons, List.countP_nil, decide_eq_true_eq]; omega

/-! ## The reference cases -/

/-- The window of `2 h + 1` samples around the `n`-th, the first and the last repeated beyond the ends. -/
def window (samples : List Int) (h n : Nat) : List Int :=
  (List.range (2 * h + 1)).map fun i => samples.getD (min (n + i - h) (samples.length - 1)) 0

/-- What a case states: every value is the median of its window. -/
def Answers (h : Nat) (samples values : List Int) : Prop :=
  values.length = samples.length ∧ ∀ n, n < values.length → IsMedian h (window samples h n) (values.getD n 0)

instance (h : Nat) (l : List Int) (m : Int) : Decidable (IsMedian h l m) := by unfold IsMedian; infer_instance

example : Answers 1 [1, 9, 2, 3] [1, 2, 3, 3] := by unfold Answers; decide +kernel

end Algoglyph.RunningMedianFilter
