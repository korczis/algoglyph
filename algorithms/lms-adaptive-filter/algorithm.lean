/-!
# The LMS adaptive filter, in Lean 4

What `algorithm.rhai` rests on, over fractions, in Lean 4 core (no Mathlib). The filter answers with the
weighted sum of the last samples, sees by how much it was wrong, and moves every weight by that error times
the sample it stood at, times a small step.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `error_after`: asked again at once, the filter is wrong by the old error times `1 - step · power`, where
  the power is the sum of the squared samples it holds.
- `distance_after`: when the wanted signal is itself such a sum with weights `h`, the squared distance from
  the weights to `h` falls by `step · (2 - step · power)` times the squared error.
- `never_further`: so for a step from 0 with `step · power` up to 2 no sample takes the weights further away.
- The reference cases (`cases.lean`): every error and the last weights, exactly.

Not proved:
- How fast the weights arrive, what noise does to them, anything about rounding, or that `algorithm.rhai`
  computes this model.
-/

namespace Algoglyph.LmsAdaptiveFilter

/-- The weighted sum. -/
def dot : List Rat → List Rat → Rat
  | w :: ws, x :: xs => w * x + dot ws xs
  | _, _ => 0

/-- Every weight moved by `g` times its sample. -/
def move (g : Rat) : List Rat → List Rat → List Rat
  | w :: ws, x :: xs => (w + g * x) :: move g ws xs
  | _, _ => []

/-- The squared distance of two sets of weights. -/
def apart : List Rat → List Rat → Rat
  | h :: hs, w :: ws => (h - w) * (h - w) + apart hs ws
  | _, _ => 0

theorem dot_move (g : Rat) (w x : List Rat) (n : w.length = x.length) :
    dot (move g w x) x = dot w x + g * dot x x := by
  induction w generalizing x with
  | nil => cases x with
    | nil => simp only [move, dot]; grind
    | cons => simp at n
  | cons a w ih => cases x with
    | nil => simp at n
    | cons b x => simp only [move, dot]; rw [ih x (by simpa using n)]; grind

theorem error_after (step d : Rat) (w x : List Rat) (n : w.length = x.length) :
    d - dot (move (step * (d - dot w x)) w x) x = (1 - step * dot x x) * (d - dot w x) := by
  rw [dot_move _ _ _ n]; grind

theorem apart_move (g : Rat) (h w x : List Rat) (m : h.length = w.length) (n : w.length = x.length) :
    apart h (move g w x) = apart h w - 2 * g * (dot h x - dot w x) + g * g * dot x x := by
  induction h generalizing w x with
  | nil => cases w with
    | nil => cases x with
      | nil => simp only [dot, apart]; grind
      | cons => simp at n
    | cons => simp at m
  | cons c h ih => cases w with
    | nil => simp at m
    | cons a w => cases x with
      | nil => simp at n
      | cons b x =>
        simp only [move, dot, apart]
        rw [ih w x (by simpa using m) (by simpa using n)]; grind

theorem distance_after (step : Rat) (h w x : List Rat) (m : h.length = w.length) (n : w.length = x.length) :
    let e := dot h x - dot w x
    apart h (move (step * e) w x) = apart h w - step * (2 - step * dot x x) * (e * e) := by
  intro e; rw [apart_move _ _ _ _ m n]; grind

theorem never_further (step : Rat) (h w x : List Rat) (m : h.length = w.length) (n : w.length = x.length)
    (low : 0 ≤ step) (high : step * dot x x ≤ 2) :
    apart h (move (step * (dot h x - dot w x)) w x) ≤ apart h w := by
  have e := distance_after step h w x m n
  simp only at e
  rw [e]
  have square : 0 ≤ (dot h x - dot w x) * (dot h x - dot w x) := by
    by_cases s : 0 ≤ dot h x - dot w x
    · exact Rat.mul_nonneg s s
    · have t : 0 ≤ -(dot h x - dot w x) := by grind
      have := Rat.mul_nonneg t t; grind
  have := Rat.mul_nonneg (Rat.mul_nonneg low (by grind : 0 ≤ 2 - step * dot x x)) square
  grind

/-! ## The reference cases -/

/-- The run: the samples held, newest first, the weights, and the errors so far, newest first. -/
def run (step : Rat) : List Rat → List Rat → List Rat → List (Int × Int) → List Rat × List Rat
  | _, w, es, [] => (es.reverse, w)
  | held, w, es, (x, d) :: rest =>
    let now := ((x : Rat) :: held).take w.length
    let e := (d : Rat) - dot w now
    run step now (move (step * e) w now) (e :: es) rest

def fractions (nums dens : List Int) : List Rat := List.zipWith (fun (n d : Int) => (n : Rat) / (d : Rat)) nums dens

/-- What a case states: whole samples and wanted values, a step as a fraction, every error and the last weights. -/
def Answers (taps : Nat) (step input wanted errNums errDens wNums wDens : List Int) : Prop :=
  let zeros := List.replicate taps (0 : Rat)
  run (((step.getD 0 0 : Int) : Rat) / ((step.getD 1 1 : Int) : Rat)) zeros zeros [] (input.zip wanted)
    = (fractions errNums errDens, fractions wNums wDens)

example : Answers 1 [1, 2] [1, 1] [2, 2] [2, 1] [1, 1] [3] [2] := by unfold Answers; decide +kernel

end Algoglyph.LmsAdaptiveFilter
