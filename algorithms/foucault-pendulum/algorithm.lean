/-!
# The Foucault pendulum's Runge–Kutta step, in Lean 4

What one step of `algorithm.rhai` does to the swing's energy and to `J`, over exact rationals, in
Lean 4 core (no Mathlib). The model takes the same four derivatives in the same order.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `step_is_taylor`: the four stages add up to the Taylor polynomial of degree 4 of the linear
  equations, the form in which the package's check and the oracle take the step.
- `energy_step`, `j_step`: one step changes the energy by exactly `-h^6/72` times the energy of the
  third derivative plus `h^8/576` times that of the fourth, and `J` by the same two terms of `J`.
- `energy_never_grows`: for every request the package accepts, its bounds read as the doubles they
  are, a step of it never adds energy.
- `loss_le`: and it takes away at most the share `(h l)^6 / 72`, where `l` is at least the fastest
  rate of turning in the equations. This says something only for `h l` below about 2.
- `run_near`, `miss_le`: if each state misses one exact step from the state before it by at most a
  given amount in each coordinate, which is what the oracle checks, the last state is within the sum
  of those misses of the exact run, measured by the root of the energy: errors add up and are not
  magnified.
- `run_scale`, `run_mirror`, `run_line`: a swing `c` times as wide runs `c` times as wide, so its
  plane turns alike; the southern hemisphere mirrors the northern; with no turning about the
  vertical a swing along a line through the middle stays on it.
- The reference cases (`cases.lean`): the exact run ends within the stated tolerance of each case.

Not proved:
- That `algorithm.rhai` computes these steps. It rounds every operation to a 64-bit float; the oracle
  judges each of its steps against the exact one, and `run_near` takes what it finds as a hypothesis.
- How much rounding can do to a step. The oracle allows 19 roundings and a small term for numbers near
  the smallest double; a test counts the 19 through the step's operations, and no theorem does.
- How near the exact run is to the pendulum's own motion in continuous time, and so the plane's rate
  of turning, the time between turning points, the cusps and the plate's measured limits.
- That the script lists the states in order, their times, its count and its turning points.
-/

namespace Algoglyph.FoucaultPendulum

/-- The bob's place and velocity on the floor. -/
structure State where
  x : Rat
  y : Rat
  vx : Rat
  vy : Rat
deriving DecidableEq

@[ext] theorem State.ext' {a b : State} (h1 : a.x = b.x) (h2 : a.y = b.y) (h3 : a.vx = b.vx)
    (h4 : a.vy = b.vy) : a = b := by cases a; cases b; simp_all

/-- The time derivative of a state: `w` the swing's rate, `z` the turning about the vertical. -/
def derivative (w z : Rat) (s : State) : State :=
  ⟨s.vx, s.vy, -w * w * s.x + 2 * z * s.vy, -w * w * s.y - 2 * z * s.vx⟩

/-- `a + b t`, coordinate by coordinate. -/
def moved (a b : State) (t : Rat) : State :=
  ⟨a.x + b.x * t, a.y + b.y * t, a.vx + b.vx * t, a.vy + b.vy * t⟩

/-- The sum of the four stages, weighted 1, 2, 2, 1. -/
def stages (a b c d : State) : State :=
  ⟨a.x + 2 * b.x + 2 * c.x + d.x, a.y + 2 * b.y + 2 * c.y + d.y,
    a.vx + 2 * b.vx + 2 * c.vx + d.vx, a.vy + 2 * b.vy + 2 * c.vy + d.vy⟩

/-- One step of the classical Runge–Kutta method, as the script takes it. -/
def step (w z h : Rat) (s : State) : State :=
  let k1 := derivative w z s
  let k2 := derivative w z (moved s k1 (h / 2))
  let k3 := derivative w z (moved s k2 (h / 2))
  let k4 := derivative w z (moved s k3 h)
  moved s (stages k1 k2 k3 k4) (h / 6)

/-- The state after `n` steps. -/
def run (w z h : Rat) (s : State) : Nat → State
  | 0 => s
  | n + 1 => step w z h (run w z h s n)

def energy (w : Rat) (s : State) : Rat :=
  (s.vx * s.vx + s.vy * s.vy) / 2 + w * w * (s.x * s.x + s.y * s.y) / 2

def J (z : Rat) (s : State) : Rat := s.x * s.vy - s.y * s.vx + z * (s.x * s.x + s.y * s.y)

/-- The `n`-th derivative of a state along the equations. -/
def nth (w z : Rat) (s : State) : Nat → State
  | 0 => s
  | n + 1 => derivative w z (nth w z s n)

/-- The Taylor polynomial of degree 4, from the inside out. -/
def taylor (w z h : Rat) (s : State) : State :=
  let d := derivative w z
  moved s (d (moved s (d (moved s (d (moved s (d s) (h / 4))) (h / 3))) (h / 2))) h

/-- For these linear equations the four stages are the Taylor polynomial. -/
theorem step_is_taylor (w z h : Rat) (s : State) : step w z h s = taylor w z h s := by
  apply State.ext' <;> simp only [step, taylor, derivative, moved, stages] <;> grind

/-! ## A symmetric form that the equations keep -/

/-- The energy's bilinear form: `pair s s` is twice the energy. -/
def pair (w : Rat) (a b : State) : Rat :=
  a.vx * b.vx + a.vy * b.vy + w * w * (a.x * b.x + a.y * b.y)

/-- `J`'s bilinear form: `pairJ s s` is twice `J`. -/
def pairJ (z : Rat) (a b : State) : Rat :=
  a.x * b.vy + b.x * a.vy - a.y * b.vx - b.y * a.vx + 2 * z * (a.x * b.x + a.y * b.y)

/-- `s + h s1 + h^2/2 s2 + h^3/6 s3 + h^4/24 s4`. -/
def series (h : Rat) (s s1 s2 s3 s4 : State) : State :=
  ⟨s.x + h * s1.x + h * h / 2 * s2.x + h * h * h / 6 * s3.x + h * h * h * h / 24 * s4.x,
    s.y + h * s1.y + h * h / 2 * s2.y + h * h * h / 6 * s3.y + h * h * h * h / 24 * s4.y,
    s.vx + h * s1.vx + h * h / 2 * s2.vx + h * h * h / 6 * s3.vx + h * h * h * h / 24 * s4.vx,
    s.vy + h * s1.vy + h * h / 2 * s2.vy + h * h * h / 6 * s3.vy + h * h * h * h / 24 * s4.vy⟩

theorem step_is_series (w z h : Rat) (s : State) : step w z h s =
    series h s (nth w z s 1) (nth w z s 2) (nth w z s 3) (nth w z s 4) := by
  rw [step_is_taylor]
  apply State.ext' <;> simp only [taylor, series, nth, derivative, moved] <;> grind

theorem pair_series (w h : Rat) (a b c d e : State) :
    pair w (series h a b c d e) (series h a b c d e) =
      pair w a a + h * h * pair w b b + h * h * h * h / 4 * pair w c c
      + h * h * h * h * h * h / 36 * pair w d d + h * h * h * h * h * h * h * h / 576 * pair w e e
      + 2 * h * pair w a b + h * h * pair w a c + h * h * h / 3 * pair w a d
      + h * h * h * h / 12 * pair w a e + h * h * h * pair w b c + h * h * h * h / 3 * pair w b d
      + h * h * h * h * h / 12 * pair w b e + h * h * h * h * h / 6 * pair w c d
      + h * h * h * h * h * h / 24 * pair w c e + h * h * h * h * h * h * h / 72 * pair w d e := by
  simp only [pair, series]; grind

theorem pairJ_series (z h : Rat) (a b c d e : State) :
    pairJ z (series h a b c d e) (series h a b c d e) =
      pairJ z a a + h * h * pairJ z b b + h * h * h * h / 4 * pairJ z c c
      + h * h * h * h * h * h / 36 * pairJ z d d + h * h * h * h * h * h * h * h / 576 * pairJ z e e
      + 2 * h * pairJ z a b + h * h * pairJ z a c + h * h * h / 3 * pairJ z a d
      + h * h * h * h / 12 * pairJ z a e + h * h * h * pairJ z b c + h * h * h * h / 3 * pairJ z b d
      + h * h * h * h * h / 12 * pairJ z b e + h * h * h * h * h / 6 * pairJ z c d
      + h * h * h * h * h * h / 24 * pairJ z c e + h * h * h * h * h * h * h / 72 * pairJ z d e := by
  simp only [pairJ, series]; grind

theorem pair_comm (w : Rat) (a b : State) : pair w a b = pair w b a := by unfold pair; grind
theorem pairJ_comm (z : Rat) (a b : State) : pairJ z a b = pairJ z b a := by unfold pairJ; grind

/-- The equations are skew for the energy's form: the turning force does no work. -/
theorem pair_skew (w z : Rat) (a b : State) :
    pair w a (derivative w z b) = -pair w (derivative w z a) b := by
  simp only [pair, derivative]; grind

theorem pairJ_skew (w z : Rat) (a b : State) :
    pairJ z a (derivative w z b) = -pairJ z (derivative w z a) b := by
  simp only [pairJ, derivative]; grind

/-- One step changes the energy by exactly these two terms, for every rate, turning and step. -/
theorem energy_step (w z h : Rat) (s : State) : energy w (step w z h s) = energy w s
    - h ^ 6 / 72 * energy w (nth w z s 3) + h ^ 8 / 576 * energy w (nth w z s 4) := by
  have half : ∀ a, energy w a = pair w a a / 2 := fun a => by unfold energy pair; grind
  rw [half, half s, half (nth w z s 3), half (nth w z s 4), step_is_series, pair_series]
  have k := pair_skew w z
  have c := pair_comm w
  have h01 := k s s
  have h02 := k s (nth w z s 1)
  have h03 := k s (nth w z s 2)
  have h04 := k s (nth w z s 3)
  have h12 := k (nth w z s 1) (nth w z s 1)
  have h13 := k (nth w z s 1) (nth w z s 2)
  have h14 := k (nth w z s 1) (nth w z s 3)
  have h23 := k (nth w z s 2) (nth w z s 2)
  have h24 := k (nth w z s 2) (nth w z s 3)
  have h34 := k (nth w z s 3) (nth w z s 3)
  have c01 := c s (nth w z s 1)
  have c12 := c (nth w z s 1) (nth w z s 2)
  have c23 := c (nth w z s 2) (nth w z s 3)
  have c34 := c (nth w z s 3) (nth w z s 4)
  simp only [show derivative w z s = nth w z s 1 from rfl,
    show derivative w z (nth w z s 1) = nth w z s 2 from rfl,
    show derivative w z (nth w z s 2) = nth w z s 3 from rfl,
    show derivative w z (nth w z s 3) = nth w z s 4 from rfl] at *
  grind

/-- And `J` by the same two terms of `J`. -/
theorem j_step (w z h : Rat) (s : State) : J z (step w z h s) = J z s
    - h ^ 6 / 72 * J z (nth w z s 3) + h ^ 8 / 576 * J z (nth w z s 4) := by
  have half : ∀ a, J z a = pairJ z a a / 2 := fun a => by unfold J pairJ; grind
  rw [half, half s, half (nth w z s 3), half (nth w z s 4), step_is_series, pairJ_series]
  have k := pairJ_skew w z
  have c := pairJ_comm z
  have h01 := k s s
  have h02 := k s (nth w z s 1)
  have h03 := k s (nth w z s 2)
  have h04 := k s (nth w z s 3)
  have h12 := k (nth w z s 1) (nth w z s 1)
  have h13 := k (nth w z s 1) (nth w z s 2)
  have h14 := k (nth w z s 1) (nth w z s 3)
  have h23 := k (nth w z s 2) (nth w z s 2)
  have h24 := k (nth w z s 2) (nth w z s 3)
  have h34 := k (nth w z s 3) (nth w z s 3)
  have c01 := c s (nth w z s 1)
  have c12 := c (nth w z s 1) (nth w z s 2)
  have c23 := c (nth w z s 2) (nth w z s 3)
  have c34 := c (nth w z s 3) (nth w z s 4)
  simp only [show derivative w z s = nth w z s 1 from rfl,
    show derivative w z (nth w z s 1) = nth w z s 2 from rfl,
    show derivative w z (nth w z s 2) = nth w z s 3 from rfl,
    show derivative w z (nth w z s 3) = nth w z s 4 from rfl] at *
  grind

/-! ## The energy can only fall -/

theorem square_nonneg (a : Rat) : 0 ≤ a * a := by
  rcases Rat.le_total (a := 0) (b := a) with h | h
  · exact Rat.mul_nonneg h h
  · have := Rat.mul_nonneg (show 0 ≤ -a by grind) (show 0 ≤ -a by grind); grind

theorem energy_nonneg (w : Rat) (s : State) : 0 ≤ energy w s := by
  have a := square_nonneg s.vx
  have b := square_nonneg s.vy
  have c := square_nonneg (w * s.x)
  have d := square_nonneg (w * s.y)
  unfold energy; grind

/-- `l` is at least the fastest rate in the equations, `|z| + sqrt (w^2 + z^2)`, said without a root. -/
def Covers (l w z : Rat) : Prop := 0 < l ∧ 2 * z * l ≤ l * l - w * w ∧ -(2 * z * l) ≤ l * l - w * w

/-- Taking the derivative multiplies the energy by at most `l^2`. -/
theorem energy_derivative_le {l w z : Rat} (c : Covers l w z) (s : State) :
    energy w (derivative w z s) ≤ l * l * energy w s := by
  obtain ⟨hl, h1, h2⟩ := c
  generalize hA : l * l - w * w = A at h1 h2
  have hA0 : 0 ≤ A := by grind
  -- `2 (l^2 E(s) - E(s'))` is this form
  have key : 2 * (l * l * energy w s - energy w (derivative w z s)) =
      A * (w * w) * (s.x * s.x + s.y * s.y) + (A - 4 * z * z) * (s.vx * s.vx + s.vy * s.vy)
      + 4 * (w * w) * z * (s.x * s.vy - s.y * s.vx) := by
    simp only [energy, derivative]; grind
  have p : 0 ≤ (A - 2 * z * l) * (A + 2 * z * l) := Rat.mul_nonneg (by grind) (by grind)
  have q : 0 ≤ (A - 2 * z * l) * (A + 2 * z * l) * (s.vx * s.vx + s.vy * s.vy) :=
    Rat.mul_nonneg p (by have := square_nonneg s.vx; have := square_nonneg s.vy; grind)
  have r1 := square_nonneg (w * (A * s.x + 2 * z * s.vy))
  have r2 := square_nonneg (w * (A * s.y - 2 * z * s.vx))
  rcases Rat.le_iff_lt_or_eq.1 hA0 with pos | zero
  · have square : A * (A * (w * w) * (s.x * s.x + s.y * s.y)
        + (A - 4 * z * z) * (s.vx * s.vx + s.vy * s.vy) + 4 * (w * w) * z * (s.x * s.vy - s.y * s.vx)) =
        w * (A * s.x + 2 * z * s.vy) * (w * (A * s.x + 2 * z * s.vy))
        + w * (A * s.y - 2 * z * s.vx) * (w * (A * s.y - 2 * z * s.vx))
        + (A - 2 * z * l) * (A + 2 * z * l) * (s.vx * s.vx + s.vy * s.vy) := by
      rw [← hA]; grind
    have prod : 0 ≤ A * (2 * (l * l * energy w s - energy w (derivative w z s))) := by
      rw [key, square]; exact Rat.add_nonneg (Rat.add_nonneg r1 r2) q
    refine Rat.not_lt.1 fun bad => ?_
    have := Rat.mul_pos pos (show 0 < 2 * (energy w (derivative w z s) - l * l * energy w s) by grind)
    grind
  · have hz : z = 0 := by
      have a : z * l = 0 := by grind
      rcases Rat.mul_eq_zero.1 a with h | h <;> grind
    subst hz
    rw [← zero] at key
    grind

theorem energy_nth_le {l w z : Rat} (c : Covers l w z) (s : State) (n : Nat) :
    energy w (nth w z s (n + 1)) ≤ l * l * energy w (nth w z s n) := energy_derivative_le c _

/-- When the step is short against the fastest rate, `(h l)^2 ≤ 8`, no step adds energy. -/
theorem energy_step_le {l w z h : Rat} (c : Covers l w z) (short : h * l * (h * l) ≤ 8) (s : State) :
    energy w (step w z h s) ≤ energy w s := by
  rw [energy_step]
  have a := energy_nth_le c s 3
  have e3 := energy_nonneg w (nth w z s 3)
  have b : h * h * energy w (nth w z s 4) ≤ h * h * (l * l * energy w (nth w z s 3)) :=
    Rat.mul_le_mul_of_nonneg_left a (square_nonneg h)
  have d : h * l * (h * l) * energy w (nth w z s 3) ≤ 8 * energy w (nth w z s 3) :=
    Rat.mul_le_mul_of_nonneg_right short e3
  have f : 0 ≤ h * h * h * (h * h * h) * (8 * energy w (nth w z s 3) - h * h * energy w (nth w z s 4)) :=
    Rat.mul_nonneg (square_nonneg _) (by grind)
  grind

/-- Every request the package accepts is one of these. The package's bound for `h` is the double
nearest `0.1`, which is a little more than `1/10`, so the bound here is a wider one. -/
def Accepted (w z h : Rat) : Prop :=
  0 ≤ w ∧ w ≤ 10 ∧ -10 ≤ z ∧ z ≤ 10 ∧ 0 ≤ h ∧ h ≤ 101 / 1000

/-- The request at its bounds, read as the doubles they are: `0.1` is `3602879701896397 / 2^55`. -/
theorem accepted_at_the_bounds : Accepted 10 (-10) (3602879701896397 / 2 ^ 55) ∧
    (1 : Rat) / 10 < 3602879701896397 / 2 ^ 55 := by unfold Accepted; decide +kernel

theorem covers_of_accepted {w z h : Rat} (a : Accepted w z h) : Covers 25 w z := by
  obtain ⟨a1, a2, a3, a4, _, _⟩ := a
  have : w * w ≤ 10 * 10 := Rat.le_trans (Rat.mul_le_mul_of_nonneg_left a2 (by grind))
    (Rat.mul_le_mul_of_nonneg_right a2 (by grind))
  refine ⟨by decide, ?_, ?_⟩ <;> grind

theorem short_of_accepted {w z h : Rat} (a : Accepted w z h) : h * 25 * (h * 25) ≤ 8 := by
  obtain ⟨_, _, _, _, a5, a6⟩ := a
  have : h * h ≤ 101 / 1000 * (101 / 1000) := Rat.le_trans (Rat.mul_le_mul_of_nonneg_left a6 (by grind))
    (Rat.mul_le_mul_of_nonneg_right a6 (by grind))
  grind

/-- For every accepted request, no step of the exact run adds energy. -/
theorem energy_never_grows {w z h : Rat} (a : Accepted w z h) (s : State) (n : Nat) :
    energy w (run w z h s (n + 1)) ≤ energy w (run w z h s n) :=
  energy_step_le (covers_of_accepted a) (short_of_accepted a) _

/-- And a step takes at most the share `(h l)^6 / 72` of it. -/
theorem loss_le {l w z h : Rat} (c : Covers l w z) (s : State) :
    energy w s - energy w (step w z h s) ≤ (h * l) ^ 6 / 72 * energy w s := by
  rw [energy_step]
  have ll := square_nonneg l
  have a := energy_nth_le c s 0
  have three : energy w (nth w z s 3) ≤ l * l * (l * l) * (l * l) * energy w s := by
    have e1 := energy_nth_le c s 2
    have e2 := Rat.mul_le_mul_of_nonneg_left (energy_nth_le c s 1) ll
    have e3 := Rat.mul_le_mul_of_nonneg_left a (Rat.mul_nonneg ll ll)
    simp only [show nth w z s 0 = s from rfl] at e3
    grind
  have p : 0 ≤ h * h * h * (h * h * h) := square_nonneg _
  have q := Rat.mul_le_mul_of_nonneg_left three p
  have r : 0 ≤ h * h * h * h * (h * h * h * h) * energy w (nth w z s 4) :=
    Rat.mul_nonneg (square_nonneg _) (energy_nonneg _ _)
  grind

/-! ## Errors of single steps add up and are not magnified -/

def plus (a b : State) : State := ⟨a.x + b.x, a.y + b.y, a.vx + b.vx, a.vy + b.vy⟩
def minus (a b : State) : State := ⟨a.x - b.x, a.y - b.y, a.vx - b.vx, a.vy - b.vy⟩

theorem step_minus (w z h : Rat) (a b : State) :
    step w z h (minus a b) = minus (step w z h a) (step w z h b) := by
  simp only [step_is_taylor]
  apply State.ext' <;> simp only [taylor, derivative, moved, minus] <;> grind

/-- The triangle inequality for the root of the energy, said without roots. -/
theorem energy_plus_le {w p q : Rat} {a b : State} (hp : 0 < p) (hq : 0 < q)
    (ha : energy w a ≤ p * p) (hb : energy w b ≤ q * q) :
    energy w (plus a b) ≤ (p + q) * (p + q) := by
  have mixed := energy_nonneg w ⟨q * a.x - p * b.x, q * a.y - p * b.y, q * a.vx - p * b.vx, q * a.vy - p * b.vy⟩
  have open1 : energy w ⟨q * a.x - p * b.x, q * a.y - p * b.y, q * a.vx - p * b.vx, q * a.vy - p * b.vy⟩ =
      q * q * energy w a + p * p * energy w b - p * q * pair w a b := by
    simp only [energy, pair]; grind
  have open2 : energy w (plus a b) = energy w a + energy w b + pair w a b := by
    simp only [energy, pair, plus]; grind
  have u := Rat.mul_le_mul_of_nonneg_left ha (square_nonneg q)
  have v := Rat.mul_le_mul_of_nonneg_left hb (square_nonneg p)
  have small : pair w a b ≤ 2 * (p * q) := by
    refine Rat.not_lt.1 fun bad => ?_
    have := Rat.mul_pos (Rat.mul_pos hp hq) (show 0 < pair w a b - 2 * (p * q) by grind)
    grind
  grind

/-- What the oracle checks, a miss of at most `a, b, c, d` in the four coordinates, as an energy. -/
theorem miss_le {w a b c d : Rat} {s : State} (hx : -a ≤ s.x ∧ s.x ≤ a) (hy : -b ≤ s.y ∧ s.y ≤ b)
    (hvx : -c ≤ s.vx ∧ s.vx ≤ c) (hvy : -d ≤ s.vy ∧ s.vy ≤ d) :
    energy w s ≤ (c * c + d * d) / 2 + w * w * (a * a + b * b) / 2 := by
  have sq : ∀ {t m : Rat}, -m ≤ t ∧ t ≤ m → t * t ≤ m * m := fun {t m} ⟨p, q⟩ => by
    have := Rat.mul_nonneg (show 0 ≤ m - t by grind) (show 0 ≤ m + t by grind)
    grind
  have p := Rat.mul_le_mul_of_nonneg_left
    (show s.x * s.x + s.y * s.y ≤ a * a + b * b by have := sq hx; have := sq hy; grind) (square_nonneg w)
  have := sq hvx
  have := sq hvy
  unfold energy; grind

/-- `d 0 + d 1 + ... + d (n - 1)`. -/
def upTo (d : Nat → Rat) : Nat → Rat
  | 0 => 0
  | n + 1 => upTo d n + d n

theorem upTo_pos {d : Nat → Rat} : ∀ {n : Nat}, (∀ k, k < n + 1 → 0 < d k) → 0 < upTo d (n + 1)
  | 0, pos => by have := pos 0 (by omega); simp only [upTo]; grind
  | n + 1, pos => by
    have := upTo_pos (n := n) fun k hk => pos k (by omega)
    have := pos (n + 1) (by omega)
    rw [upTo]; grind

/-- If state `k + 1` misses one exact step from state `k` by an energy of at most `(d k)^2`, for the
`n` steps of a run, its last state is within an energy of `(d 0 + ... + d (n - 1))^2` of the exact
run: this is what a certificate for single steps says about a whole run. -/
theorem run_near {w z h : Rat} (a : Accepted w z h) (d : Nat → Rat) (states : Nat → State) (n : Nat)
    (pos : ∀ k, k < n → 0 < d k)
    (each : ∀ k, k < n → energy w (minus (states (k + 1)) (step w z h (states k))) ≤ d k * d k) :
    energy w (minus (states n) (run w z h (states 0) n)) ≤ upTo d n * upTo d n := by
  induction n with
  | zero => simp only [run, minus, energy, upTo]; grind
  | succ n ih =>
    have before := ih (fun k hk => pos k (by omega)) (fun k hk => each k (by omega))
    have now := each n (by omega)
    have hd := pos n (by omega)
    have split : minus (states (n + 1)) (run w z h (states 0) (n + 1)) =
        plus (step w z h (minus (states n) (run w z h (states 0) n)))
          (minus (states (n + 1)) (step w z h (states n))) := by
      rw [step_minus]
      apply State.ext' <;> simp only [run, plus, minus] <;> grind
    have carried := Rat.le_trans
      (energy_step_le (covers_of_accepted a) (short_of_accepted a) (minus (states n) (run w z h (states 0) n))) before
    cases n with
    | zero =>
      have same : minus (states (0 + 1)) (run w z h (states 0) (0 + 1)) =
          minus (states (0 + 1)) (step w z h (states 0)) := rfl
      rw [same]
      simp only [upTo]
      grind
    | succ m =>
      rw [split]
      exact energy_plus_le (upTo_pos fun k hk => pos k (by omega)) hd carried now

/-! ## What the turning of the plane does not depend on -/

def scaled (c : Rat) (s : State) : State := ⟨c * s.x, c * s.y, c * s.vx, c * s.vy⟩
def mirrored (s : State) : State := ⟨s.x, -s.y, s.vx, -s.vy⟩

/-- A swing `c` times as wide runs `c` times as wide, so its plane turns alike. -/
theorem run_scale (w z h c : Rat) (s : State) (n : Nat) :
    run w z h (scaled c s) n = scaled c (run w z h s n) := by
  induction n with
  | zero => rfl
  | succ n ih =>
    simp only [run, ih, step_is_taylor]
    apply State.ext' <;> simp only [taylor, derivative, moved, scaled] <;> grind

/-- At the opposite latitude the run is the mirror image: the plane turns the other way. -/
theorem run_mirror (w z h : Rat) (s : State) (n : Nat) :
    run w (-z) h (mirrored s) n = mirrored (run w z h s n) := by
  induction n with
  | zero => rfl
  | succ n ih =>
    simp only [run, ih, step_is_taylor]
    apply State.ext' <;> simp only [taylor, derivative, moved, mirrored] <;> grind

/-- The place and the velocity lie along the direction `(a, b)`. -/
def Along (a b : Rat) (s : State) : Prop := a * s.y = b * s.x ∧ a * s.vy = b * s.vx

/-- With no turning about the vertical, as on the equator, the plane of swing does not turn. -/
theorem run_line (w h a b : Rat) (s : State) (on : Along a b s) (n : Nat) :
    Along a b (run w 0 h s n) := by
  induction n with
  | zero => exact on
  | succ n ih =>
    obtain ⟨p, q⟩ := ih
    simp only [run, step_is_taylor]
    constructor <;> simp only [taylor, derivative, moved] <;> grind

/-! ## The reference cases -/

/-- A state from the list `[x, y, x', y']` a request gives. -/
def State.of : List Rat → State
  | [x, y, vx, vy] => ⟨x, y, vx, vy⟩
  | _ => ⟨0, 0, 0, 0⟩

/-- `run`, one step after another from the front, for the kernel to compute. -/
def ahead (w z h : Rat) (s : State) : Nat → State
  | 0 => s
  | n + 1 => ahead w z h (step w z h s) n

theorem ahead_step (w z h : Rat) (s : State) (n : Nat) :
    ahead w z h (step w z h s) n = step w z h (ahead w z h s n) := by
  induction n generalizing s with
  | zero => rfl
  | succ n ih => exact ih _

theorem ahead_is_run (w z h : Rat) (s : State) (n : Nat) : ahead w z h s n = run w z h s n := by
  induction n with
  | zero => rfl
  | succ n ih => rw [run, ← ih, ← ahead_step]; rfl

def close (a b t : Rat) : Prop := a - b ≤ t ∧ b - a ≤ t

/-- The exact run of the request ends within `t` of `last` in every coordinate. -/
def Ends (start : List Rat) (w z h : Rat) (n : Nat) (last : List Rat) (t : Rat) : Prop :=
  let a := run w z h (State.of start) n
  let b := State.of last
  close a.x b.x t ∧ close a.y b.y t ∧ close a.vx b.vx t ∧ close a.vy b.vy t

def ends (start : List Rat) (w z h : Rat) (n : Nat) (last : List Rat) (t : Rat) : Bool :=
  let a := ahead w z h (State.of start) n
  let b := State.of last
  let near := fun p q : Rat => decide (p - q ≤ t) && decide (q - p ≤ t)
  near a.x b.x && near a.y b.y && near a.vx b.vx && near a.vy b.vy

theorem ends_sound {start : List Rat} {w z h : Rat} {n : Nat} {last : List Rat} {t : Rat}
    (e : ends start w z h n last t = true) : Ends start w z h n last t := by
  simp only [ends, ahead_is_run, Bool.and_eq_true, decide_eq_true_eq] at e
  exact ⟨e.1.1.1, e.1.1.2, e.1.2, e.2⟩

end Algoglyph.FoucaultPendulum
