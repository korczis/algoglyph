/-!
# Overlap-add convolution, in Lean 4

What `algorithm.rhai` rests on, over whole numbers, in Lean 4 core (no Mathlib). The signal is cut into blocks;
each block is convolved by itself, and what sticks out past its end is added to what follows.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `conv_at`: every value of the convolution is the sum of all samples, each times the filter's value at the distance
  between the two places. `conv_length`: there are as many values as samples and taps, less one.
- `conv_append`: the convolution of two pieces put together is that of the first and that of the second,
  moved by the length of the first, added up.
- `blocks_are_whole`: so for every filter and every way to cut a signal, into blocks of equal length or not,
  the added blocks are the convolution of the whole signal.
- `run_whole`: with room for at least one sample a block, the cutting the script does leaves nothing out, so its
  result is the convolution of the whole signal. `block_fits`: and no block's convolution is longer than the
  transform, so none of it wraps round.
- The reference cases (`cases.lean`): every value, exactly, from blocks of the stated length.

Not proved:
- That the FFT gives the convolution of a block, how many products are saved, anything about rounding, or that `algorithm.rhai` computes this model.
-/

namespace Algoglyph.OverlapAddConvolution

/-- Two signals added place by place; the longer one goes on alone. -/
def add : List Int → List Int → List Int
  | [], b => b
  | a, [] => a
  | x :: a, y :: b => (x + y) :: add a b

theorem add_nil (a : List Int) : add a [] = a := by cases a <;> rfl

theorem add_assoc (a b c : List Int) : add (add a b) c = add a (add b c) := by
  induction a generalizing b c with
  | nil => simp only [add]
  | cons x a ih =>
    cases b with
    | nil => simp only [add]
    | cons y b =>
      cases c with
      | nil => simp only [add]
      | cons z c => simp only [add, ih, Int.add_assoc]

/-- The convolution: every sample starts the filter anew, one place later. -/
def conv (h : List Int) : List Int → List Int
  | [] => []
  | x :: xs => add (h.map (x * ·)) (0 :: conv h xs)

/-- A signal that starts `n` places later. -/
def later (n : Nat) (a : List Int) : List Int := List.replicate n 0 ++ a

theorem add_later (a b : List Int) (n : Nat) : add (0 :: a) (later (n + 1) b) = 0 :: add a (later n b) := by
  simp only [later, List.replicate_succ, List.cons_append, add, Int.add_zero]

theorem conv_append (h a b : List Int) : conv h (a ++ b) = add (conv h a) (later a.length (conv h b)) := by
  induction a with
  | nil => simp only [List.nil_append, conv, add, later, List.length_nil, List.replicate_zero]
  | cons x a ih =>
    simp only [List.cons_append, conv, List.length_cons, add_assoc, add_later, ih]

/-- Every block by itself, and what sticks out added to what follows. -/
def blocks (h : List Int) : List (List Int) → List Int
  | [] => []
  | b :: bs => add (conv h b) (later b.length (blocks h bs))

theorem blocks_are_whole (h : List Int) (bs : List (List Int)) : blocks h bs = conv h bs.flatten := by
  induction bs with
  | nil => rfl
  | cons b bs ih => simp only [blocks, List.flatten_cons, conv_append, ih]

/-! ## What a convolution is -/

theorem add_getD (a b : List Int) (n : Nat) : (add a b).getD n 0 = a.getD n 0 + b.getD n 0 := by
  induction a generalizing b n with
  | nil => simp [add]
  | cons x a ih => cases b with
    | nil => simp [add]
    | cons y b => cases n with
      | zero => rfl
      | succ n => simp only [add, List.getD_cons_succ]; exact ih b n

theorem scaled_getD (x : Int) (h : List Int) (n : Nat) : (h.map (x * ·)).getD n 0 = x * h.getD n 0 := by
  simp only [List.getD_eq_getElem?_getD, List.getElem?_map]
  cases h[n]? <;> simp

/-- The value at place `n` written down: every sample times the filter at the distance from it, nothing before it. -/
def meet (h xs : List Int) (n : Nat) : Int :=
  ((List.range xs.length).map fun k => if k ≤ n then xs.getD k 0 * h.getD (n - k) 0 else 0).sum

theorem conv_at (h xs : List Int) (n : Nat) : (conv h xs).getD n 0 = meet h xs n := by
  induction xs generalizing n with
  | nil => simp [conv, meet]
  | cons x xs ih =>
    rw [conv, add_getD, scaled_getD, meet, List.length_cons, List.range_succ_eq_map, List.map_cons, List.sum_cons,
      List.map_map]
    congr 1
    cases n with
    | zero =>
      have z : (List.range xs.length).map ((fun k => if k ≤ 0 then (x :: xs).getD k 0 * h.getD (0 - k) 0 else 0) ∘ Nat.succ) =
          (List.range xs.length).map fun _ => 0 := List.map_congr_left fun k _ => by simp
      rw [z]
      generalize List.range xs.length = l
      induction l with
      | nil => rfl
      | cons _ l ih => simpa using ih
    | succ n =>
      rw [List.getD_cons_succ, ih, meet]
      congr 1
      refine List.map_congr_left fun k _ => ?_
      simp only [Function.comp, Nat.succ_eq_add_one, List.getD_cons_succ, Nat.add_le_add_iff_right, Nat.add_sub_add_right]

theorem add_length (a b : List Int) : (add a b).length = max a.length b.length := by
  induction a generalizing b with
  | nil => simp [add]
  | cons x a ih => cases b with
    | nil => simp [add]
    | cons y b => simp only [add, List.length_cons, ih]; omega

theorem conv_length (h xs : List Int) (some : 0 < h.length) (more : 0 < xs.length) :
    (conv h xs).length = xs.length + h.length - 1 := by
  induction xs with
  | nil => simp at more
  | cons x xs ih =>
    rw [conv, add_length, List.length_map, List.length_cons, List.length_cons]
    cases xs with
    | nil => simp [conv]; omega
    | cons y xs => rw [ih (by simp)]; simp only [List.length_cons]; omega

/-! ## The cutting -/


/-- A signal cut into blocks of `hop`; `fuel` bounds their number. -/
def cut (hop : Nat) : Nat → List Int → List (List Int)
  | 0, _ => []
  | _, [] => []
  | fuel + 1, xs => xs.take hop :: cut hop fuel (xs.drop hop)

/-- The whole run: blocks as long as a transform of `size` has room for. -/
def run (size : Nat) (taps samples : List Int) : List Int :=
  blocks taps (cut (size + 1 - taps.length) samples.length samples)

theorem cut_whole (hop : Nat) (some : 0 < hop) (fuel : Nat) (xs : List Int) (enough : xs.length ≤ fuel) :
    (cut hop fuel xs).flatten = xs := by
  induction fuel generalizing xs with
  | zero => cases xs with
    | nil => rfl
    | cons => simp at enough
  | succ fuel ih => cases xs with
    | nil => rfl
    | cons x xs =>
      rw [cut, List.flatten_cons, ih _ (by rw [List.length_drop]; simp only [List.length_cons] at *; omega),
        List.take_append_drop]
      simp

theorem run_whole (size : Nat) (taps samples : List Int) (room : taps.length ≤ size) :
    run size taps samples = conv taps samples := by
  rw [run, blocks_are_whole, cut_whole _ (by omega) _ _ (Nat.le_refl _)]

theorem cut_short (hop fuel : Nat) (xs : List Int) : ∀ b ∈ cut hop fuel xs, b.length ≤ hop := by
  induction fuel generalizing xs with
  | zero => simp [cut]
  | succ fuel ih => cases xs with
    | nil => simp [cut]
    | cons x xs =>
      intro b m
      rcases List.mem_cons.1 m with rfl | m
      · rw [List.length_take]; omega
      · exact ih _ b m

theorem block_fits (size : Nat) (taps samples : List Int) (some : 0 < taps.length) (room : taps.length ≤ size) :
    ∀ b ∈ cut (size + 1 - taps.length) samples.length samples, (conv taps b).length ≤ size := by
  intro b m
  have short := cut_short _ _ _ b m
  cases b with
  | nil => simp [conv]
  | cons x b => rw [conv_length taps _ some (by simp)]; omega

/-! ## The reference cases -/

/-- What a case states: the length of the transform, the filter, which it has room for, the samples and every value. -/
def Answers (size : Nat) (taps samples values : List Int) : Prop :=
  (0 < taps.length ∧ taps.length ≤ size) ∧ run size taps samples = values

example : Answers 4 [1, 2] [1, 0, 3, 4] [1, 2, 3, 10, 8] := by unfold Answers; decide +kernel

end Algoglyph.OverlapAddConvolution
