/-!
# Overlap-add convolution, in Lean 4

What `algorithm.rhai` rests on, over whole numbers, in Lean 4 core (no Mathlib). The signal is cut into blocks;
each block is convolved by itself, and what sticks out past its end is added to what follows.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `conv_append`: the convolution of two pieces put together is that of the first and that of the second,
  moved by the length of the first, added up.
- `blocks_are_whole`: so for every filter and every way to cut a signal, into blocks of equal length or not,
  the added blocks are the convolution of the whole signal.
- The reference cases (`cases.lean`): every value, exactly, from blocks of the stated length.

Not proved:
- That the FFT gives the convolution of a block, that a transform of the stated length has room for it, how many
  products are saved, anything about rounding, or that `algorithm.rhai` computes this model.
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

/-! ## The reference cases -/

/-- A signal cut into blocks of `hop`; `fuel` bounds their number. -/
def cut (hop : Nat) : Nat → List Int → List (List Int)
  | 0, _ => []
  | _, [] => []
  | fuel + 1, xs => xs.take hop :: cut hop fuel (xs.drop hop)

/-- What a case states: the length of the transform, the filter, the samples and every value. A block is as
    long as the transform has room for. -/
def Answers (size : Nat) (taps samples values : List Int) : Prop :=
  blocks taps (cut (size + 1 - taps.length) samples.length samples) = values

example : Answers 4 [1, 2] [1, 0, 3, 4] [1, 2, 3, 10, 8] := by unfold Answers; decide +kernel

end Algoglyph.OverlapAddConvolution
