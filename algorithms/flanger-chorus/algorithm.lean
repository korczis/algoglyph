/-!
# The flanger and the chorus, in Lean 4

What `algorithm.rhai` rests on, over fractions, in Lean 4 core (no Mathlib). A line of delay is read at a place
that moves up and down in a triangle; between two samples the reading is their weighted mean.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `delay_between`: the delay never leaves the stretch from `delay` to `delay + sweep`.
- `mean_between`: a reading between two samples is as small as they are.
- `bounded`: if every sample is at most `m` in size and `m ≤ (1 - a) · b`, with the gain fed back at most `a` in
  size, then every value that goes out is at most `m + c · b`, with `c` the size of the mix. This holds for every
  signal and every sweep: the moving delay cannot make the loop run away.
- The reference cases (`cases.lean`): every value, exactly.

Not proved:
- Where the notches stand, what the moving reading does to the pitch, anything about rounding, or that
  `algorithm.rhai` computes this model.
-/

namespace Algoglyph.FlangerChorus

/-- The triangle: 0 at the start of a period, 1 in its middle. -/
def tri (n period : Nat) : Rat :=
  let p := n % period
  if 2 * p ≤ period then (2 * p : Rat) / period else (2 * (period - p : Nat) : Rat) / period

/-- The delay at sample `n`. -/
def late (delay sweep : Rat) (period n : Nat) : Rat := delay + sweep * tri n period

/-- The weighted mean of two neighbours. -/
def mean (f a b : Rat) : Rat := (1 - f) * a + f * b

/-- What the line, newest first, held `d` samples ago; `d` is at least 1. -/
def tap (line : List Rat) (d : Rat) : Rat :=
  let k := d.floor.toNat
  mean (d - d.floor) (line.getD (k - 1) 0) (line.getD k 0)

/-- The filter from sample `n` on: the values that go out. -/
def run (delay sweep mix back : Rat) (period : Nat) : Nat → List Rat → List Rat → List Rat
  | _, _, [] => []
  | n, line, x :: xs =>
    let t := tap line (late delay sweep period n)
    (x + mix * t) :: run delay sweep mix back period (n + 1) ((x + back * t) :: line) xs

/-- `v` is at most `b` in size. -/
def Small (b v : Rat) : Prop := -b ≤ v ∧ v ≤ b

theorem tri_between (n period : Nat) (h : 0 < period) : 0 ≤ tri n period ∧ tri n period ≤ 1 := by
  have hp : (0 : Rat) < (period : Rat) := by exact_mod_cast h
  have lt := Nat.mod_lt n h
  have key : ∀ q : Nat, q ≤ period → 0 ≤ (q : Rat) / period ∧ (q : Rat) / period ≤ 1 := by
    intro q hq
    have hq' : (q : Rat) ≤ (period : Rat) := by exact_mod_cast hq
    have q0 : (0 : Rat) ≤ (q : Rat) := by exact_mod_cast Nat.zero_le q
    have i0 : 0 ≤ (period : Rat)⁻¹ := Rat.le_of_lt (Rat.inv_pos.mpr hp)
    have one : (period : Rat) * (period : Rat)⁻¹ = 1 := Rat.mul_inv_cancel _ (by grind)
    have h1 := Rat.mul_nonneg q0 i0
    have h2 := Rat.mul_nonneg (show 0 ≤ (period : Rat) - q by grind) i0
    rw [Rat.div_def]
    constructor <;> grind
  unfold tri
  simp only
  split
  · rename_i c
    have := key (2 * (n % period)) c
    simpa using this
  · rename_i c
    have := key (2 * (period - n % period)) (by omega)
    simpa using this

theorem delay_between (delay sweep : Rat) (period n : Nat) (h : 0 < period) (s : 0 ≤ sweep) :
    delay ≤ late delay sweep period n ∧ late delay sweep period n ≤ delay + sweep := by
  have ⟨lo, hi⟩ := tri_between n period h
  have a := Rat.mul_nonneg s lo
  have b := Rat.mul_nonneg s (show 0 ≤ 1 - tri n period by grind)
  unfold late
  constructor <;> grind

theorem mean_between (f a b m : Rat) (f0 : 0 ≤ f) (f1 : f ≤ 1) (ha : Small m a) (hb : Small m b) :
    Small m (mean f a b) := by
  have g : 0 ≤ 1 - f := by grind
  have h1 := Rat.mul_nonneg g (show 0 ≤ m - a by grind [Small])
  have h2 := Rat.mul_nonneg g (show 0 ≤ a + m by grind [Small])
  have h3 := Rat.mul_nonneg f0 (show 0 ≤ m - b by grind [Small])
  have h4 := Rat.mul_nonneg f0 (show 0 ≤ b + m by grind [Small])
  unfold Small mean
  constructor <;> grind

theorem small_mul (g a v b : Rat) (hg : Small a g) (hv : Small b v) :
    Small (a * b) (g * v) := by
  have h1 := Rat.mul_nonneg (show 0 ≤ a - g by grind [Small]) (show 0 ≤ b + v by grind [Small])
  have h2 := Rat.mul_nonneg (show 0 ≤ a + g by grind [Small]) (show 0 ≤ b - v by grind [Small])
  have h3 := Rat.mul_nonneg (show 0 ≤ a - g by grind [Small]) (show 0 ≤ b - v by grind [Small])
  have h4 := Rat.mul_nonneg (show 0 ≤ a + g by grind [Small]) (show 0 ≤ b + v by grind [Small])
  unfold Small
  constructor <;> grind

theorem getD_small (b : Rat) (b0 : 0 ≤ b) (line : List Rat) (h : ∀ v ∈ line, Small b v) (k : Nat) :
    Small b (line.getD k 0) := by
  rw [List.getD_eq_getElem?_getD]
  cases e : line[k]? with
  | none => simp only [Option.getD_none]; unfold Small; constructor <;> grind
  | some v => simp only [Option.getD_some]; exact h v (List.mem_of_getElem? e)

theorem tap_small (b d : Rat) (b0 : 0 ≤ b) (line : List Rat) (h : ∀ v ∈ line, Small b v) :
    Small b (tap line d) := by
  have lo : (d.floor : Rat) ≤ d := Rat.floor_le d
  have hi : d < (d.floor : Rat) + 1 := by have := Rat.lt_floor_add_one d; grind
  exact mean_between _ _ _ b (by grind) (by grind) (getD_small b b0 line h _) (getD_small b b0 line h _)

theorem bounded (delay sweep mix back m a b c : Rat) (period : Nat) (b0 : 0 ≤ b)
    (hb : Small a back) (hm : Small c mix) (room : m ≤ (1 - a) * b) (xs : List Rat) (hx : ∀ x ∈ xs, Small m x)
    (n : Nat) (line : List Rat) (hl : ∀ v ∈ line, Small b v) :
    ∀ y ∈ run delay sweep mix back period n line xs, Small (m + c * b) y := by
  induction xs generalizing n line with
  | nil => intro y hy; simp [run] at hy
  | cons x xs ih =>
    have t := tap_small b (late delay sweep period n) b0 line hl
    have sx := hx x (by simp)
    have sm := small_mul mix c _ b hm t
    have sb := small_mul back a _ b hb t
    intro y hy
    simp only [run, List.mem_cons] at hy
    rcases hy with rfl | hy
    · unfold Small at *; constructor <;> grind
    · refine ih (fun v hv => hx v (by simp [hv])) (n + 1) _ ?_ y hy
      intro v hv
      simp only [List.mem_cons] at hv
      rcases hv with rfl | hv
      · unfold Small at *; constructor <;> grind
      · exact hl v hv

/-! ## The reference cases -/

/-- A fraction written as a pair. -/
def frac (p : List Int) : Rat := ((p.getD 0 0 : Int) : Rat) / ((p.getD 1 1 : Int) : Rat)

/-- What a case states: the period, delay, sweep, mix and feedback as fractions, whole samples, and every value. -/
def Answers (period : Nat) (delay sweep mix back samples nums dens : List Int) : Prop :=
  run (frac delay) (frac sweep) (frac mix) (frac back) period 0 [] (samples.map fun (v : Int) => (v : Rat)) =
    List.zipWith (fun (n d : Int) => (n : Rat) / (d : Rat)) nums dens

example : Answers 4 [1, 1] [0, 1] [1, 2] [0, 1] [4, 0, 0] [4, 2, 0] [1, 1, 1] := by unfold Answers; decide +kernel

end Algoglyph.FlangerChorus
