/-!
# The comb filter, in Lean 4

What `algorithm.rhai` rests on, over fractions, in Lean 4 core (no Mathlib). One line of delay; `back` of its end
is added to what is fed in, and `forward` of its end to what goes out.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `undo`: for every signal, both gains and every line, the comb with the gains exchanged and turned round gives
  the signal back, exactly, and its line ends as the first one's did.
- `run_length`: one value goes out for each that comes in.
- `obeys`: the output is the recursion it is known by: `y = x + forward · x' + back · y'`, where `x'` and `y'`
  are the input and the output one length of the line ago.
- The reference cases (`cases.lean`): every value, exactly.

Not proved:
- Where the teeth lie and how deep they are, that a `back` below one keeps the output bounded, anything about
  rounding, or that `algorithm.rhai` computes this model.
-/

namespace Algoglyph.CombFilter

/-- One sample: what is fed in and what goes out, from the end of the line. -/
def feed (back x last : Rat) : Rat := x + back * last
def out (forward back x last : Rat) : Rat := feed back x last + forward * last

/-- The filter over a signal; the line is kept with its end first. -/
def run (forward back : Rat) : List Rat → List Rat → List Rat × List Rat
  | line, [] => ([], line)
  | [], x :: xs => let r := run forward back [] xs; (x :: r.1, r.2)
  | last :: line, x :: xs =>
    let r := run forward back (line ++ [feed back x last]) xs
    (out forward back x last :: r.1, r.2)

theorem undo (f b : Rat) (xs line : List Rat) :
    run (-b) (-f) line (run f b line xs).1 = (xs, (run f b line xs).2) := by
  induction xs generalizing line with
  | nil => simp only [run]
  | cons x xs ih =>
    cases line with
    | nil => simp only [run, ih]
    | cons last line =>
      have fed : feed (-f) (out f b x last) last = feed b x last := by unfold out feed; grind
      have back : out (-b) (-f) (out f b x last) last = x := by unfold out feed; grind
      simp only [run, fed, back, ih]

theorem run_length (f b : Rat) (xs line : List Rat) : (run f b line xs).1.length = xs.length := by
  induction xs generalizing line with
  | nil => simp only [run, List.length_nil]
  | cons x xs ih => cases line <;> simp only [run, List.length_cons, ih]

/-- With `ago` what was fed in one length of the line ago, which is the end of the line now. -/
theorem obeys (f b x ago xAgo yAgo older : Rat) (fedAgo : ago = feed b xAgo older)
    (outAgo : yAgo = out f b xAgo older) : out f b x ago = x + f * xAgo + b * yAgo := by
  unfold out feed at *; grind

/-! ## The reference cases -/

/-- What a case states: a delay, both gains as fractions, whole samples, and every value as a fraction. -/
def Answers (delay : Nat) (forward back samples nums dens : List Int) : Prop :=
  (run (((forward.getD 0 0 : Int) : Rat) / ((forward.getD 1 1 : Int) : Rat))
    (((back.getD 0 0 : Int) : Rat) / ((back.getD 1 1 : Int) : Rat)) (List.replicate delay 0)
    (samples.map fun (v : Int) => (v : Rat))).1 = List.zipWith (fun (n d : Int) => (n : Rat) / (d : Rat)) nums dens

example : Answers 1 [0, 1] [1, 2] [4, 0, 0] [4, 2, 1] [1, 1, 1] := by unfold Answers; decide +kernel

end Algoglyph.CombFilter
