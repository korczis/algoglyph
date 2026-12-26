/-!
# The allpass filter, in Lean 4

What `algorithm.rhai` rests on, over fractions, in Lean 4 core (no Mathlib). One line of delay is fed with the
input and a part of its own end; what goes out is that end, less the same part of what was just fed in.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `lossless_step`: for one sample, the energy that came in less the energy that went out is `1 - gain²` times
  what the delay line gained.
- `lossless`: so for every signal, gain and delay the energy that went in is the energy that came out and
  `1 - gain²` times what the line still holds. Nothing is lost and nothing is made.
- `obeys`: the output is the recursion it is known by: `y = -gain · x + (x + gain · y)` of `delay` samples ago.
- The reference cases (`cases.lean`): every value, exactly.

Not proved:
- That every single frequency passes unchanged, which is what losing nothing amounts to once the line has run
  empty; anything about rounding, or that `algorithm.rhai` computes this model.
-/

namespace Algoglyph.AllpassFilter

/-- The energy of a list of values. -/
def energy : List Rat → Rat
  | [] => 0
  | v :: vs => v * v + energy vs

theorem energy_append (a b : List Rat) : energy (a ++ b) = energy a + energy b := by
  induction a with
  | nil => simp only [List.nil_append, energy]; grind
  | cons v a ih => simp only [List.cons_append, energy, ih]; grind

/-- One sample: the end of the line, what is fed in, what goes out. -/
def feed (g x last : Rat) : Rat := x + g * last
def out (g x last : Rat) : Rat := last - g * feed g x last

theorem lossless_step (g x last : Rat) :
    x * x - out g x last * out g x last = (1 - g * g) * (feed g x last * feed g x last - last * last) := by
  unfold out feed; grind

/-- The filter over a signal; the line is kept with its end first. -/
def run (g : Rat) : List Rat → List Rat → List Rat × List Rat
  | line, [] => ([], line)
  | [], x :: xs => let r := run g [] xs; (x :: r.1, r.2)
  | last :: line, x :: xs => let r := run g (line ++ [feed g x last]) xs; (out g x last :: r.1, r.2)

theorem lossless (g : Rat) (xs line : List Rat) :
    energy xs + (1 - g * g) * energy line = energy (run g line xs).1 + (1 - g * g) * energy (run g line xs).2 := by
  induction xs generalizing line with
  | nil => simp only [run, energy]
  | cons x xs ih =>
    cases line with
    | nil => have := ih []; simp only [run, energy] at *; grind
    | cons last line =>
      have h := ih (line ++ [feed g x last])
      have s := lossless_step g x last
      simp only [run, energy, energy_append] at *
      grind

/-- With `ago` what was fed in one length of the line ago, which is the end of the line now. -/
theorem obeys (g x ago xAgo yAgo older : Rat) (fedAgo : ago = feed g xAgo older)
    (outAgo : yAgo = out g xAgo older) :
    out g x ago = -g * x + xAgo + g * yAgo := by
  unfold out feed at *; grind

/-! ## The reference cases -/

/-- What a case states: whole samples, a gain as a fraction, a delay, and every value as a fraction. -/
def Answers (delay : Nat) (gain samples nums dens : List Int) : Prop :=
  (run (((gain.getD 0 0 : Int) : Rat) / ((gain.getD 1 1 : Int) : Rat)) (List.replicate delay 0)
    (samples.map fun (v : Int) => (v : Rat))).1 = List.zipWith (fun (n d : Int) => (n : Rat) / (d : Rat)) nums dens

example : Answers 1 [1, 2] [4, 0, 0] [-2, 3, 3] [1, 1, 2] := by unfold Answers; decide +kernel

end Algoglyph.AllpassFilter
