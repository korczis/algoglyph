/-!
# The normalised LMS filter, in Lean 4

What `algorithm.rhai` rests on, over fractions, in Lean 4 core (no Mathlib). The filter answers with the
weighted sum of the last samples, sees by how much it was wrong, and moves every weight by that error times
the sample it stood at, times the rate, over the power of all samples held and a small number beside it.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `same_at_every_level`: with every sample and every wanted value `c` times as large and the small number
  `c · c` times, the whole run ends at the same weights, and every error is `c` times as large. With no small
  number this is so for every `c` but 0.
- `error_after`: asked again at once, the filter is wrong by the old error times one less the share.
- `share_is_the_rate`: with no small number and a power that is not 0 the share is the rate.
- `share_low`, `share_high`: the share is never below 0 and never above the rate.
- `never_further`: when the wanted signal is itself such a sum with weights `h` and the rate is from 0 to 2,
  no sample takes the weights further away from `h`, however loud it is.
- The reference cases (`cases.lean`): every error and the last weights, exactly.

Not proved:
- How fast the weights arrive, what noise does to them, anything about rounding, the power below which the
  script does not move, or that `algorithm.rhai` computes this model.
-/

namespace Algoglyph.NlmsAdaptiveFilter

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

/-- Every number of a list `c` times as large. -/
def louder (c : Rat) (x : List Rat) : List Rat := x.map (c * ·)

/-- What the error is multiplied with. -/
def step (rate small power : Rat) : Rat := rate / (small + power)

/-- The part of the error that one move takes away. -/
def share (rate small power : Rat) : Rat := step rate small power * power

/-- The run: the samples held, newest first, the weights, and the errors so far, newest first. -/
def run (rate small : Rat) : List Rat → List Rat → List Rat → List (Rat × Rat) → List Rat × List Rat
  | _, w, es, [] => (es.reverse, w)
  | held, w, es, (x, d) :: rest =>
    let now := (x :: held).take w.length
    let e := d - dot w now
    run rate small now (move (step rate small (dot now now) * e) w now) (e :: es) rest

/-! ## One move -/

theorem dot_move (g : Rat) (w x : List Rat) (n : w.length = x.length) :
    dot (move g w x) x = dot w x + g * dot x x := by
  induction w generalizing x with
  | nil => cases x with
    | nil => simp only [move, dot]; grind
    | cons => simp at n
  | cons a w ih => cases x with
    | nil => simp at n
    | cons b x => simp only [move, dot]; rw [ih x (by simpa using n)]; grind

theorem error_after (rate small d : Rat) (w x : List Rat) (n : w.length = x.length) :
    d - dot (move (step rate small (dot x x) * (d - dot w x)) w x) x
      = (1 - share rate small (dot x x)) * (d - dot w x) := by
  rw [dot_move _ _ _ n]; unfold share; grind

theorem share_is_the_rate (rate power : Rat) (some : power ≠ 0) : share rate 0 power = rate := by
  unfold share step; rw [Rat.zero_add]; exact Rat.div_mul_cancel some

theorem square_nonneg (a : Rat) : 0 ≤ a * a := by
  by_cases s : 0 ≤ a
  · exact Rat.mul_nonneg s s
  · have t : 0 ≤ -a := by grind
    have := Rat.mul_nonneg t t; grind

theorem power_nonneg (x : List Rat) : 0 ≤ dot x x := by
  induction x with
  | nil => simp [dot]
  | cons a x ih => simp only [dot]; have := square_nonneg a; grind

theorem step_nonneg (rate small power : Rat) (r : 0 ≤ rate) (s : 0 ≤ small) (p : 0 ≤ power) :
    0 ≤ step rate small power := by
  unfold step; rw [Rat.div_def]
  refine Rat.mul_nonneg r ?_
  have inv := square_nonneg (small + power)⁻¹
  by_cases z : small + power = 0
  · rw [z, Rat.inv_zero]; grind
  · have one := Rat.mul_inv_cancel _ z
    have := Rat.mul_nonneg inv (by grind : 0 ≤ small + power)
    grind

theorem share_low (rate small power : Rat) (r : 0 ≤ rate) (s : 0 ≤ small) (p : 0 ≤ power) :
    0 ≤ share rate small power := Rat.mul_nonneg (step_nonneg rate small power r s p) p

theorem share_high (rate small power : Rat) (r : 0 ≤ rate) (s : 0 ≤ small) (p : 0 ≤ power) :
    share rate small power ≤ rate := by
  have low := step_nonneg rate small power r s p
  by_cases z : small + power = 0
  · have : power = 0 := by grind
    unfold share; rw [this]; grind
  · have whole : step rate small power * (small + power) = rate := by
      unfold step; exact Rat.div_mul_cancel z
    have := Rat.mul_nonneg low s
    unfold share; grind

/-! ## No sample leads away -/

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

theorem never_further (rate small : Rat) (h w x : List Rat) (m : h.length = w.length) (n : w.length = x.length)
    (low : 0 ≤ rate) (high : rate ≤ 2) (s : 0 ≤ small) :
    apart h (move (step rate small (dot x x) * (dot h x - dot w x)) w x) ≤ apart h w := by
  have p := power_nonneg x
  have g := step_nonneg rate small (dot x x) low s p
  have top := share_high rate small (dot x x) low s p
  unfold share at top
  rw [apart_move _ _ _ _ m n]
  have := Rat.mul_nonneg (Rat.mul_nonneg g (by grind : 0 ≤ 2 - step rate small (dot x x) * dot x x))
    (square_nonneg (dot h x - dot w x))
  grind

/-! ## The level is taken out -/

theorem dot_louder (c : Rat) (w x : List Rat) : dot w (louder c x) = c * dot w x := by
  induction w generalizing x with
  | nil => simp only [dot]; grind
  | cons a w ih => cases x with
    | nil => simp only [louder, List.map, dot]; grind
    | cons b x =>
      have := ih x
      simp only [louder, List.map, dot] at *
      rw [this]; grind

theorem power_louder (c : Rat) (x : List Rat) : dot (louder c x) (louder c x) = c * c * dot x x := by
  induction x with
  | nil => simp only [louder, List.map, dot]; grind
  | cons a x ih => simp only [louder, List.map, dot] at *; rw [ih]; grind

theorem move_louder (g c : Rat) (w x : List Rat) : move g w (louder c x) = move (g * c) w x := by
  induction w generalizing x with
  | nil => simp only [move]
  | cons a w ih => cases x with
    | nil => simp only [louder, List.map, move]
    | cons b x =>
      have := ih x
      simp only [louder, List.map, move] at *
      rw [this]; congr 1; grind

theorem step_louder (rate small power c e : Rat) (some : c ≠ 0) :
    step rate (c * c * small) (c * c * power) * (c * e) * c = step rate small power * e := by
  unfold step
  rw [← Rat.mul_add, Rat.div_def, Rat.div_def, Rat.inv_mul_rev, Rat.inv_mul_rev]
  have := Rat.mul_inv_cancel c some
  grind

theorem same_at_every_level (rate small c : Rat) (some : c ≠ 0) (held w es : List Rat) (signal : List (Rat × Rat)) :
    run rate (c * c * small) (louder c held) w (louder c es) (signal.map fun s => (c * s.1, c * s.2))
      = (louder c (run rate small held w es signal).1, (run rate small held w es signal).2) := by
  induction signal generalizing held w es with
  | nil => simp [run, louder]
  | cons s rest ih =>
    obtain ⟨x, d⟩ := s
    have front : (c * x :: louder c held).take w.length = louder c ((x :: held).take w.length) := by
      simp [louder, List.map_take]
    simp only [List.map, run]
    rw [front, power_louder, dot_louder, move_louder, ← ih]
    have e : c * d - c * dot w (List.take w.length (x :: held)) = c * (d - dot w (List.take w.length (x :: held))) := by grind
    rw [e, step_louder _ _ _ _ _ some]
    simp [louder]

/-! ## The reference cases -/

def fractions (nums dens : List Int) : List Rat := List.zipWith (fun (n d : Int) => (n : Rat) / (d : Rat)) nums dens

/-- What a case states: whole samples and wanted values, the rate and the small number as fractions, every error
and the last weights. -/
def Answers (taps : Nat) (rate small input wanted errNums errDens wNums wDens : List Int) : Prop :=
  let zeros := List.replicate taps (0 : Rat)
  let part := fun (v : List Int) => ((v.getD 0 0 : Int) : Rat) / ((v.getD 1 1 : Int) : Rat)
  run (part rate) (part small) zeros zeros [] ((input.zip wanted).map fun s => ((s.1 : Rat), (s.2 : Rat)))
    = (fractions errNums errDens, fractions wNums wDens)

example : Answers 1 [1, 2] [0, 1] [10, 10] [20, 20] [20, 10] [1, 1] [3] [2] := by unfold Answers; decide +kernel

end Algoglyph.NlmsAdaptiveFilter
