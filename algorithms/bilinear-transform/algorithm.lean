/-!
# The bilinear transform, in Lean 4

What `algorithm.rhai` rests on, over fractions, in Lean 4 core (no Mathlib). A filter of an analog circuit is one
polynomial in `s` over another. `s` becomes `(1 - q) / (pull · (1 + q))`, where `q` stands for a delay of one
sample. Polynomials are lists of coefficients, the constant first.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `same_value`: for every polynomial, every pull but nothing and every `q` but -1, the transformed polynomial at `q` is the
  first one at that `s`, times `(pull · (1 + q))` to its degree. The factor is the same above and below, so it
  cancels: the digital filter is the analog one at another place.
- `left_goes_inside`: a point of the `s` plane to the left of the axis goes into the unit circle, and
  `axis_goes_to_circle`: the axis goes onto it. So a filter that settles stays one that settles, and what was
  true of the frequencies stays true of the frequencies.
- `one_degree`: the transformed list has as many coefficients as the first.
- The reference cases (`cases.lean`): every coefficient, exactly.

Not proved:
- That `pull` is the tangent of the wanted frequency's angle, or how the other frequencies are squeezed;
  anything about rounding, or that `algorithm.rhai` computes this model.
-/

namespace Algoglyph.BilinearTransform

/-- The value of a polynomial, the constant coefficient first. -/
def value : List Rat → Rat → Rat
  | [], _ => 0
  | a :: as, q => a + q * value as q

def scale (c : Rat) (p : List Rat) : List Rat := p.map (c * ·)

/-- The sum of polynomials; the longer one keeps its tail. -/
def add : List Rat → List Rat → List Rat
  | [], b => b
  | a, [] => a
  | a :: as, b :: bs => (a + b) :: add as bs

/-- A polynomial times `1 + c · q`. -/
def widen (c : Rat) (p : List Rat) : List Rat := add p (0 :: scale c p)

theorem value_scale (c : Rat) (p : List Rat) (q : Rat) : value (scale c p) q = c * value p q := by
  induction p with
  | nil => simp only [scale, List.map_nil, value]; grind
  | cons a as ih => simp only [scale, List.map_cons, value] at *; grind

theorem value_add (a b : List Rat) (q : Rat) : value (add a b) q = value a q + value b q := by
  induction a generalizing b with
  | nil => simp only [add, value]; grind
  | cons a as ih =>
    cases b with
    | nil => simp only [add, value]; grind
    | cons b bs => simp only [add, value, ih]; grind

theorem value_widen (c : Rat) (p : List Rat) (q : Rat) : value (widen c p) q = (1 + c * q) * value p q := by
  simp only [widen, value_add, value, value_scale]; grind

theorem add_length (a b : List Rat) (h : a.length ≤ b.length) : (add a b).length = b.length := by
  induction a generalizing b with
  | nil => simp only [add]
  | cons a as ih =>
    cases b with
    | nil => simp only [List.length_cons, List.length_nil] at h; omega
    | cons b bs => simp only [List.length_cons] at h; simp only [add, List.length_cons, ih bs (by omega)]

theorem widen_length (c : Rat) (p : List Rat) : (widen c p).length = p.length + 1 := by
  simp only [widen]
  rw [add_length] <;> simp only [scale, List.length_cons, List.length_map]; omega

/-- `(pull · (1 + q)) ^ n`, written out. -/
def power (g : Rat) : Nat → List Rat
  | 0 => [1]
  | n + 1 => scale g (widen 1 (power g n))

/-- The transform: the highest coefficient first taken, then one degree at a time. The list left to take is
`rest`, highest first; `n` powers are done. -/
def go (g : Rat) : Nat → List Rat → List Rat → List Rat
  | _, done, [] => done
  | n, done, a :: rest => go g (n + 1) (add (widen (-1) done) (scale a (power g (n + 1)))) rest

/-- What a list, highest first, is worth at `s`, on top of `v`. -/
def climb (s : Rat) : Rat → List Rat → Rat
  | v, [] => v
  | v, a :: rest => climb s (v * s + a) rest

def transform (g : Rat) : List Rat → List Rat
  | [] => []
  | a :: rest => go g 0 [a] rest

theorem power_value (g : Rat) (n : Nat) (q : Rat) : value (power g n) q = (g * (1 + q)) ^ n := by
  induction n with
  | zero => simp only [power, value, Rat.pow_zero]; grind
  | succ n ih => simp only [power, value_scale, value_widen, ih, Rat.pow_succ]; grind

theorem power_length (g : Rat) (n : Nat) : (power g n).length = n + 1 := by
  induction n with
  | zero => rfl
  | succ n ih => simp only [power, scale, List.length_map, widen_length, ih]

theorem go_value (g q s : Rat) (hs : s * (g * (1 + q)) = 1 - q) (n : Nat) (done rest : List Rat) (v : Rat)
    (h : value done q = v * (g * (1 + q)) ^ n) :
    value (go g n done rest) q = climb s v rest * (g * (1 + q)) ^ (n + rest.length) := by
  induction rest generalizing n done v with
  | nil => simp only [go, climb, List.length_nil, Nat.add_zero, h]
  | cons a rest ih =>
    have step : value (add (widen (-1) done) (scale a (power g (n + 1)))) q = (v * s + a) * (g * (1 + q)) ^ (n + 1) := by
      simp only [value_add, value_widen, value_scale, power_value, h, Rat.pow_succ]
      generalize (g * (1 + q)) ^ n = t
      generalize g * (1 + q) = u at *
      have e : (1 : Rat) + -1 * q = s * u := by grind
      rw [e]; grind
    have r := ih (n + 1) _ _ step
    simp only [go, climb, List.length_cons, r]
    rw [show n + 1 + rest.length = n + (rest.length + 1) by omega]

/-- `s` is the place that belongs to `q`. The list is written highest coefficient first. -/
theorem same_value (g q : Rat) (hg : g ≠ 0) (hq : 1 + q ≠ 0) (a : Rat) (rest : List Rat) :
    value (transform g (a :: rest)) q
      = climb ((1 - q) / (g * (1 + q))) a rest * (g * (1 + q)) ^ rest.length := by
  have nz : g * (1 + q) ≠ 0 := fun h => by rcases Rat.mul_eq_zero.mp h with h | h <;> contradiction
  have r := go_value g q ((1 - q) / (g * (1 + q))) (Rat.div_mul_cancel nz) 0 [a] rest a
    (by simp only [value, Rat.pow_zero]; grind)
  simpa only [transform, Nat.zero_add] using r

theorem one_degree (g : Rat) (n : Nat) (done rest : List Rat) (h : done.length = n + 1) :
    (go g n done rest).length = n + 1 + rest.length := by
  induction rest generalizing n done with
  | nil => simp only [go, h, List.length_nil, Nat.add_zero]
  | cons a rest ih =>
    have : (add (widen (-1) done) (scale a (power g (n + 1)))).length = n + 1 + 1 := by
      rw [add_length] <;> simp only [scale, List.length_map, power_length, widen_length, h]; omega
    simp only [go, ih (n + 1) _ this, List.length_cons]; omega

/-- With `pull · s = x + y i` the place is `z = (1 + x + y i) / (1 - x - y i)`; over and under are the squared
sizes of the two. To the left of the axis `x` is below zero. -/
theorem left_goes_inside (x y : Rat) (left : x < 0) :
    (1 + x) * (1 + x) + y * y < (1 - x) * (1 - x) + y * y := by grind

theorem axis_goes_to_circle (y : Rat) : (1 + 0) * (1 + 0) + y * y = (1 - 0) * (1 - 0) + y * y := by grind

/-! ## The reference cases -/

def whole (v : List Int) : List Rat := v.map fun (n : Int) => (n : Rat)

/-- All over the first coefficient of `low`. -/
def over (p low : List Rat) : List Rat := p.map (· / low.headD 1)

/-- What a case states: the pull as a fraction, both polynomials as whole coefficients with the constant first
and of one length, and the coefficients of the digital filter as fractions over one number each. -/
def Answers (pull above below top topDen low lowDen : List Int) : Prop :=
  let g := ((pull.getD 0 0 : Int) : Rat) / ((pull.getD 1 1 : Int) : Rat)
  let t := transform g (whole above).reverse
  let l := transform g (whole below).reverse
  over t l = List.zipWith (· / ·) (whole top) (whole topDen)
    ∧ over l l = List.zipWith (· / ·) (whole low) (whole lowDen)

example : Answers [1, 1] [1, 0] [1, 1] [1, 1] [2, 2] [1, 0] [1, 1] := by unfold Answers; decide +kernel

end Algoglyph.BilinearTransform
