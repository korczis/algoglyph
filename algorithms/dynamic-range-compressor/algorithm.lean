/-!
# The dynamic range compressor, in Lean 4

What `algorithm.rhai` rests on, over fractions, in Lean 4 core (no Mathlib): a curve that says how far a level
above a threshold is turned down, and a follower that goes there at one pace up and another down.
Levels are in decibels.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `quiet_untouched`: a level at or below the threshold is not turned down.
- `ratio_kept`: above it, `ratio` decibels more coming in are one more going out.
- `order_kept`: what comes in louder never goes out softer, for a ratio of one or more.
- `between`: the follower never leaves the range between where it was and where it is going, for a share from
  0 to 1, so it cannot overshoot.
- `gap_shrinks`: after `n` samples of one level the follower's distance from its goal is the first distance
  times the share it keeps to the power `n`.
- The reference cases (`cases.lean`): the reduction at every sample, exactly.

Not proved:
- That a level in decibels is what the script's logarithm gives, how the times relate to the shares, or that
  `algorithm.rhai` computes this model.
-/

namespace Algoglyph.DynamicRangeCompressor

/-- By how much a level is turned down: nothing up to the threshold, then all but one part in `ratio`. -/
def reduction (threshold ratio level : Rat) : Rat :=
  if level ≤ threshold then 0 else (level - threshold) * (1 - 1 / ratio)

/-- What goes out. -/
def out (threshold ratio level : Rat) : Rat := level - reduction threshold ratio level

theorem quiet_untouched (t r l : Rat) (h : l ≤ t) : out t r l = l := by
  unfold out reduction; rw [ite_eq_left h]; grind

theorem ratio_kept (t r l : Rat) (hr : r ≠ 0) (h : t < l) : out t r (l + r) = out t r l + 1 ∨ r < 0 := by
  by_cases n : r < 0
  · exact Or.inr n
  · left
    have a : ¬ l ≤ t := by grind
    have b : ¬ l + r ≤ t := by grind
    unfold out reduction; rw [ite_eq_right a, ite_eq_right b]
    have : r * (1 / r) = 1 := by grind
    grind

theorem order_kept (t r l m : Rat) (hr : 1 ≤ r) (h : l ≤ m) : out t r l ≤ out t r m := by
  have pos : 0 < 1 / r := by
    have : 0 < r := by grind
    rw [Rat.div_def]; have := Rat.inv_pos.mpr this; grind
  unfold out reduction
  by_cases a : l ≤ t
  · by_cases b : m ≤ t
    · rw [ite_eq_left a, ite_eq_left b]; grind
    · rw [ite_eq_left a, ite_eq_right b]
      have : 0 ≤ (m - t) * (1 / r) := Rat.mul_nonneg (by grind) (by grind)
      grind
  · have b : ¬ m ≤ t := by grind
    rw [ite_eq_right a, ite_eq_right b]
    have : 0 ≤ (m - l) * (1 / r) := Rat.mul_nonneg (by grind) (by grind)
    grind

/-- One sample of the follower: it keeps the share `k` of where it was. -/
def follow (k was goal : Rat) : Rat := k * was + (1 - k) * goal

theorem between (k was goal : Rat) (h0 : 0 ≤ k) (h1 : k ≤ 1) :
    min was goal ≤ follow k was goal ∧ follow k was goal ≤ max was goal := by
  unfold follow
  by_cases c : was ≤ goal
  · have a : 0 ≤ (1 - k) * (goal - was) := Rat.mul_nonneg (by grind) (by grind)
    have b : 0 ≤ k * (goal - was) := Rat.mul_nonneg h0 (by grind)
    constructor <;> grind
  · have a : 0 ≤ (1 - k) * (was - goal) := Rat.mul_nonneg (by grind) (by grind)
    have b : 0 ≤ k * (was - goal) := Rat.mul_nonneg h0 (by grind)
    constructor <;> grind

/-- `n` samples with one goal. -/
def held (k was goal : Rat) : Nat → Rat
  | 0 => was
  | n + 1 => follow k (held k was goal n) goal

theorem gap_shrinks (k was goal : Rat) (n : Nat) : held k was goal n - goal = k ^ n * (was - goal) := by
  induction n with
  | zero => simp [held]
  | succ n ih => simp only [held, follow, Rat.pow_succ]; grind

/-! ## The reference cases -/

/-- The reduction after each level, from none: one share kept on the way down, another on the way back. -/
def run (threshold ratio attack release : Rat) : Rat → List Rat → List Rat
  | _, [] => []
  | was, l :: ls =>
    let goal := reduction threshold ratio l
    let now := follow (if was < goal then attack else release) was goal
    now :: run threshold ratio attack release now ls

/-- What a case states: whole levels, a threshold, a ratio and the two shares as fractions, and every
reduction as a fraction. -/
def Answers (threshold : Int) (ratio attack release : List Int) (levels nums dens : List Int) : Prop :=
  let f := fun (l : List Int) => ((l.getD 0 0 : Int) : Rat) / ((l.getD 1 1 : Int) : Rat)
  run threshold (f ratio) (f attack) (f release) 0 (levels.map fun (l : Int) => (l : Rat))
    = List.zipWith (fun (n d : Int) => (n : Rat) / (d : Rat)) nums dens

example : Answers (-20) [4, 1] [1, 2] [3, 4] [0, 0, -40] [15, 45, 135] [2, 4, 16] := by
  unfold Answers; decide +kernel

end Algoglyph.DynamicRangeCompressor
