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
- `run_account`: over a whole signal of such sums the loop itself brings the squared distance down by exactly
  `step · (2 - step · power) · error²`, added up over the errors it gives; `windows_at` says which samples a power is
  of: the last `taps` ones, newest first.
- `run_never_further`: so for a step from 0 with every `step · power` up to 2 the loop ends no further from `h`
  than it began.
- `never_further`: for a step from 0 with `step · power` up to 2 one sample takes the weights no further away.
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

/-! ## The loop -/

/-- The run over pairs of a sample and what is wanted: every error, and the last weights. Held are the last samples,
newest first. -/
def run (step : Rat) : List Rat → List Rat → List (Rat × Rat) → List Rat × List Rat
  | _, w, [] => ([], w)
  | held, w, (x, d) :: rest =>
    let now := (x :: held).take w.length
    let e := d - dot w now
    let r := run step now (move (step * e) w now) rest
    (e :: r.1, r.2)

/-- What the filter holds at every sample. -/
def windows (taps : Nat) : List Rat → List Rat → List (List Rat)
  | _, [] => []
  | held, x :: xs => (x :: held).take taps :: windows taps ((x :: held).take taps) xs

theorem take_again (t : Nat) (a b : List Rat) : (a ++ b.take t).take t = (a ++ b).take t := by
  simp only [List.take_append, List.take_take]
  congr 2; omega

theorem windows_at (taps : Nat) (xs held : List Rat) (n : Nat) (h : n < xs.length) :
    (windows taps held xs).getD n [] = ((xs.take (n + 1)).reverse ++ held).take taps := by
  induction xs generalizing held n with
  | nil => simp at h
  | cons x xs ih =>
    cases n with
    | zero => simp [windows]
    | succ n =>
      rw [windows, List.getD_cons_succ, ih _ n (by simpa using h), take_again, List.take_succ_cons, List.reverse_cons,
        List.append_assoc]
      rfl

theorem move_length (g : Rat) (w x : List Rat) (n : w.length = x.length) : (move g w x).length = w.length := by
  induction w generalizing x with
  | nil => cases x <;> simp [move]
  | cons a w ih => cases x with
    | nil => simp at n
    | cons b x => simp [move, ih x (by simpa using n)]

/-- What an error of the size `e` over the samples `x` brings the weights nearer. -/
def gained (step : Rat) (x : List Rat) (e : Rat) : Rat := step * (2 - step * dot x x) * (e * e)

theorem run_account (step : Rat) (h xs held w : List Rat) (m : h.length = w.length) (n : held.length = w.length) :
    let ws := windows w.length held xs
    let r := run step held w (xs.zip (ws.map (dot h)))
    apart h r.2 + (List.zipWith (gained step) ws r.1).sum = apart h w := by
  induction xs generalizing held w with
  | nil => simp only [windows, List.map_nil, List.zip_nil_right, run, List.zipWith_nil_left, List.sum_nil]; grind
  | cons x xs ih =>
    have len : ((x :: held).take w.length).length = w.length := by simp; omega
    have ml := move_length (step * (dot h ((x :: held).take w.length) - dot w ((x :: held).take w.length))) w _ len.symm
    have one := distance_after step h w ((x :: held).take w.length) m len.symm
    have rest := ih ((x :: held).take w.length) _ (m.trans ml.symm) (len.trans ml.symm)
    simp only [ml] at rest
    simp only at one
    rw [one] at rest
    simp only [windows, List.map_cons, List.zip_cons_cons, run, List.zipWith_cons_cons, List.sum_cons]
    unfold gained at *
    grind

theorem square_nonneg (v : Rat) : 0 ≤ v * v := by
  by_cases s : 0 ≤ v
  · exact Rat.mul_nonneg s s
  · have t : 0 ≤ -v := by grind
    have := Rat.mul_nonneg t t; grind

theorem gains_nonneg (step : Rat) (low : 0 ≤ step) (ws : List (List Rat)) (es : List Rat)
    (high : ∀ x ∈ ws, step * dot x x ≤ 2) : 0 ≤ (List.zipWith (gained step) ws es).sum := by
  induction ws generalizing es with
  | nil => simp
  | cons x ws ih => cases es with
    | nil => simp
    | cons e es =>
      have a := ih es fun x m => high x (List.mem_cons_of_mem _ m)
      have p := high x List.mem_cons_self
      have b := Rat.mul_nonneg (Rat.mul_nonneg low (show 0 ≤ 2 - step * dot x x by grind)) (square_nonneg e)
      rw [List.zipWith_cons_cons, List.sum_cons]; unfold gained at *; grind

theorem run_never_further (step : Rat) (h xs held w : List Rat) (m : h.length = w.length) (n : held.length = w.length)
    (low : 0 ≤ step) (high : ∀ x ∈ windows w.length held xs, step * dot x x ≤ 2) :
    apart h (run step held w (xs.zip ((windows w.length held xs).map (dot h)))).2 ≤ apart h w := by
  have a := run_account step h xs held w m n
  have b := gains_nonneg step low (windows w.length held xs) (run step held w (xs.zip ((windows w.length held xs).map (dot h)))).1 high
  simp only at a
  grind

/-! ## The reference cases -/

def fractions (nums dens : List Int) : List Rat := List.zipWith (fun (n d : Int) => (n : Rat) / (d : Rat)) nums dens

/-- Numerators and as many denominators, all above zero. -/
def Proper (nums dens : List Int) : Prop := nums.length = dens.length ∧ ∀ d ∈ dens, 0 < d

instance (nums dens : List Int) : Decidable (Proper nums dens) := inferInstanceAs (Decidable (_ ∧ _))

/-- What a case states: as many whole samples as wanted values, a step not below zero as a fraction, every error and the
last weights. -/
def Answers (taps : Nat) (step input wanted errNums errDens wNums wDens : List Int) : Prop :=
  let zeros := List.replicate taps (0 : Rat)
  (0 < taps ∧ step.length = 2 ∧ 0 ≤ step.getD 0 0 ∧ 0 < step.getD 1 0 ∧ input.length = wanted.length) ∧
  (Proper errNums errDens ∧ Proper wNums wDens) ∧
  run (((step.getD 0 0 : Int) : Rat) / ((step.getD 1 1 : Int) : Rat)) zeros zeros
    ((input.zip wanted).map fun p => ((p.1 : Rat), (p.2 : Rat)))
    = (fractions errNums errDens, fractions wNums wDens)

example : Answers 1 [1, 2] [1, 1] [2, 2] [2, 1] [1, 1] [3] [2] := by unfold Answers; decide +kernel

end Algoglyph.LmsAdaptiveFilter
