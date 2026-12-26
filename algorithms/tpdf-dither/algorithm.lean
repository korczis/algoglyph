/-!
# Dither before rounding, in Lean 4

What `algorithm.rhai` rests on, in whole numbers and in Lean 4 core (no Mathlib). A step is cut into `m` equal
parts, and a sample lies `k` parts above a level. The random numbers are spread evenly: each takes the middle of
every one of the `m` parts once, so a sum over them stands for the mean. Errors are counted in parts.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `middles`: with the numbers in the middles of their parts, rounding is a plain division of whole numbers.
- `bare_error`: without dither a sample below the middle always has the error `-k`: it is the signal itself.
- `even_mean`: with the even dither the errors add up to nought, wherever the sample lies.
- `even_power`: but their squares add up to `m k (m - k)`: nothing on a level, most half-way between two.
- `triangle_mean`: with the triangular dither, `m = 2 r + 1` and all pairs, the errors add up to nought.
- `triangle_power`: and their squares to `m² r (r + 1)`, whatever `k`: a quarter of a step squared, less the
  share `1 / m²`, which goes as the parts get finer. The power no longer follows the signal.
- The reference cases (`cases.lean`): every level, the mean and the power, exactly.

Not proved:
- The passage from evenly spread numbers to random ones, that the third power follows the signal still (it does),
  anything about rounding of floats, or that `algorithm.rhai` computes this model.
-/

namespace Algoglyph.TpdfDither

def sumTo : Nat → (Nat → Int) → Int
  | 0, _ => 0
  | n + 1, f => sumTo n f + f n

theorem sumTo_congr (n : Nat) (f g : Nat → Int) (h : ∀ i, i < n → f i = g i) : sumTo n f = sumTo n g := by
  induction n with
  | zero => rfl
  | succ n ih => simp only [sumTo, ih fun i hi => h i (by omega), h n (by omega)]

theorem sumTo_add (n : Nat) (f g : Nat → Int) : sumTo n (fun i => f i + g i) = sumTo n f + sumTo n g := by
  induction n with
  | zero => rfl
  | succ n ih => simp only [sumTo, ih]; omega

theorem sumTo_mul (n : Nat) (c : Int) (f : Nat → Int) : sumTo n (fun i => c * f i) = c * sumTo n f := by
  induction n with
  | zero => simp only [sumTo, Int.mul_zero]
  | succ n ih => simp only [sumTo, ih, Int.mul_add]

theorem sumTo_const (n : Nat) (c : Int) : sumTo n (fun _ => c) = n * c := by
  induction n with
  | zero => simp only [sumTo]; omega
  | succ n ih => simp only [sumTo, ih]; grind

theorem sumTo_shift (n : Nat) (f : Nat → Int) : sumTo n (fun i => f (i + 1)) = sumTo n f + f n - f 0 := by
  induction n with
  | zero => simp only [sumTo]; omega
  | succ n ih => simp only [sumTo, ih]; omega

theorem middles (a m : Int) (h : 0 < m) : (2 * a + 1) / (2 * m) = a / m := by
  have l := Int.ediv_mul_le a (show m ≠ 0 by omega)
  have u := Int.lt_ediv_add_one_mul_self a h
  rw [Int.ediv_eq_iff_of_pos (by omega)]
  have e : a / m * (2 * m) = 2 * (a / m * m) := by grind
  have f : (a / m + 1) * m = a / m * m + m := by grind
  rw [e]; omega

/-- The levels reached from `t` parts, over all `m` middles, and their squares. -/
def levels (m : Nat) (t : Int) : Int := sumTo m fun i => (t + i) / m
def squares (m : Nat) (t : Int) : Int := sumTo m fun i => ((t + i) / m) * ((t + i) / m)

theorem over_one (m : Nat) (h : 0 < m) (t : Int) : (t + m) / m = t / m + 1 := by
  have := Int.add_mul_ediv_right t 1 (show (m : Int) ≠ 0 by omega)
  simpa only [Int.one_mul] using this

theorem levels_next (m : Nat) (h : 0 < m) (t : Int) : levels m (t + 1) = levels m t + 1 := by
  have s := sumTo_shift m fun i => (t + (i : Int)) / m
  have c : levels m (t + 1) = sumTo m fun i => (t + ((i + 1 : Nat) : Int)) / m :=
    sumTo_congr _ _ _ fun i _ => by congr 1; omega
  have o := over_one m h t
  simp only [Int.natCast_zero, Int.add_zero] at s
  rw [c, s, o]; simp only [levels]; omega

theorem squares_next (m : Nat) (h : 0 < m) (t : Int) : squares m (t + 1) = squares m t + (2 * (t / m) + 1) := by
  have s := sumTo_shift m fun i => ((t + (i : Int)) / m) * ((t + (i : Int)) / m)
  have c : squares m (t + 1) = sumTo m fun i => ((t + ((i + 1 : Nat) : Int)) / m) * ((t + ((i + 1 : Nat) : Int)) / m) :=
    sumTo_congr _ _ _ fun i _ => by
      have e : t + 1 + (i : Int) = t + ((i + 1 : Nat) : Int) := by omega
      rw [e]
  have o := over_one m h t
  simp only [Int.natCast_zero, Int.add_zero] at s
  rw [c, s, o]; simp only [squares]; grind

theorem levels_up (m : Nat) (h : 0 < m) (t : Int) (n : Nat) : levels m (t + n) = levels m t + n := by
  induction n with
  | zero => simp only [Int.natCast_zero, Int.add_zero]
  | succ n ih =>
    have e : t + ((n + 1 : Nat) : Int) = t + n + 1 := by omega
    rw [e, levels_next m h, ih]; omega

theorem levels_is (m : Nat) (h : 0 < m) (t : Int) : levels m t = t := by
  have z : levels m 0 = 0 := by
    have := sumTo_congr m (fun i => (0 + (i : Int)) / m) (fun _ => 0) fun i hi => Int.ediv_eq_zero_of_lt (by omega) (by omega)
    simp only [levels, this, sumTo_const, Int.mul_zero]
  by_cases p : 0 ≤ t
  · have := levels_up m h 0 t.toNat
    have e : (0 : Int) + t.toNat = t := by omega
    rw [e, z] at this; omega
  · have := levels_up m h t (-t).toNat
    have e : t + (-t).toNat = 0 := by omega
    rw [e, z] at this; omega

theorem squares_above (m : Nat) (h : 0 < m) (n : Nat) (le : n ≤ m) : squares m n = n := by
  induction n with
  | zero =>
    have := sumTo_congr m (fun i => ((((0 : Nat) : Int) + i) / m) * ((((0 : Nat) : Int) + i) / m)) (fun _ => 0) fun i hi => by
      have q : (((0 : Nat) : Int) + i) / m = 0 := Int.ediv_eq_zero_of_lt (by omega) (by omega)
      simp only [q, Int.mul_zero]
    simp only [squares, this, sumTo_const, Int.mul_zero]; omega
  | succ n ih =>
    have q : (n : Int) / m = 0 := Int.ediv_eq_zero_of_lt (by omega) (by omega)
    have e : ((n + 1 : Nat) : Int) = n + 1 := by omega
    rw [e, squares_next m h, ih (by omega), q]; omega

theorem squares_below (m : Nat) (h : 0 < m) (n : Nat) (le : n ≤ m) : squares m (-n) = n := by
  induction n with
  | zero => have := squares_above m h 0 (by omega); simpa using this
  | succ n ih =>
    have q : (-((n + 1 : Nat) : Int)) / m = -1 := by
      rw [Int.ediv_eq_iff_of_pos (by omega)]; omega
    have s := squares_next m h (-((n + 1 : Nat) : Int))
    have e : -((n + 1 : Nat) : Int) + 1 = -n := by omega
    rw [e, ih (by omega), q] at s; omega

/-- The error in parts: what the level stands for, less the `k` parts of the sample. -/
def error (m : Nat) (k level : Int) : Int := m * level - k

theorem bare_error (m : Nat) (k : Int) (lo : 0 ≤ k) (hi : 2 * k < m) : error m k ((2 * k + m) / (2 * m)) = -k := by
  have q : (2 * k + m) / (2 * (m : Int)) = 0 := Int.ediv_eq_zero_of_lt (by omega) (by omega)
  simp only [error, q, Int.mul_zero]; omega

theorem even_mean (m : Nat) (h : 0 < m) (k : Int) : sumTo m (fun i => error m k ((k + i) / m)) = 0 := by
  have a := sumTo_add m (fun i => (m : Int) * ((k + i) / m)) fun _ => -k
  have l := levels_is m h k
  simp only [levels] at l
  simp only [error, Int.sub_eq_add_neg, a, sumTo_mul, sumTo_const, l]; grind

theorem power_of (n m : Nat) (k : Int) (f : Nat → Int) :
    sumTo n (fun i => error m k (f i) * error m k (f i))
      = m * m * sumTo n (fun i => f i * f i) + -(2 * m * k) * sumTo n f + n * (k * k) := by
  have e := sumTo_congr n (fun i => error m k (f i) * error m k (f i))
    (fun i => (m * m * (f i * f i) + -(2 * m * k) * f i) + k * k) fun i _ => by simp only [error]; grind
  rw [e, sumTo_add, sumTo_add, sumTo_mul, sumTo_mul, sumTo_const]

theorem even_power (m : Nat) (h : 0 < m) (k : Nat) (le : k ≤ m) :
    sumTo m (fun i => error m k ((k + i) / m) * error m k ((k + i) / m)) = m * k * (m - k) := by
  have s := squares_above m h k le
  have l := levels_is m h k
  simp only [levels] at l
  simp only [squares] at s
  rw [power_of, s, l]; grind

/-- The level with the triangular dither: both numbers in the middles of their parts, an odd count of them. -/
def triangle (r : Nat) (k : Int) (i j : Nat) : Int := (k + j - r + i) / ((2 * r + 1 : Nat) : Int)

theorem triangle_mean (r : Nat) (k : Int) :
    sumTo (2 * r + 1) (fun j => sumTo (2 * r + 1) fun i => error (2 * r + 1) k (triangle r k i j)) = 0 := by
  have one := sumTo_congr (2 * r + 1)
    (fun j => sumTo (2 * r + 1) fun i => error (2 * r + 1) k (triangle r k i j))
    (fun j => ((2 * r + 1 : Nat) : Int) * ((-r : Int) + j)) fun j _ => by
      have a := sumTo_add (2 * r + 1) (fun i => ((2 * r + 1 : Nat) : Int) * triangle r k i j) fun _ => -k
      have l := levels_is (2 * r + 1) (by omega) (k + j - r)
      simp only [levels] at l
      simp only [error, Int.sub_eq_add_neg, sumTo_mul, sumTo_const, triangle] at *
      rw [a, l]; grind
  rw [one, sumTo_mul]
  have z : sumTo (2 * r + 1) (fun j => (-r : Int) + j) = 0 := by
    have d : ∀ n : Nat, 2 * sumTo n (fun j => (-r : Int) + j) = n * (n - 1 - 2 * r) := by
      intro n
      induction n with
      | zero => simp only [sumTo]; omega
      | succ n ih => simp only [sumTo, Int.mul_add, ih]; grind
    have := d (2 * r + 1)
    have n : ((2 * r + 1 : Nat) : Int) - 1 - 2 * r = 0 := by omega
    rw [n, Int.mul_zero] at this; omega
  rw [z, Int.mul_zero]

/-- All squared levels over all pairs. -/
def pairs (r : Nat) (k : Int) : Int := sumTo (2 * r + 1) fun j => squares (2 * r + 1) (k + j - r)

theorem pairs_next (r : Nat) (k : Int) : pairs r (k + 1) = pairs r k + (2 * k + 1) := by
  have c := sumTo_congr (2 * r + 1) (fun j => squares (2 * r + 1) (k + 1 + j - r))
    (fun j => squares (2 * r + 1) (k + j - r) + (2 * ((k - r + j) / ((2 * r + 1 : Nat) : Int)) + 1)) fun j _ => by
      have e : k + 1 + (j : Int) - r = k + j - r + 1 := by omega
      have g : k + (j : Int) - r = k - r + j := by omega
      rw [e, squares_next _ (by omega), g]
  have l := levels_is (2 * r + 1) (by omega) (k - r)
  simp only [levels] at l
  simp only [pairs, c, sumTo_add, sumTo_mul, sumTo_const, l]; omega

theorem pairs_nought (r : Nat) : pairs r 0 = r * (r + 1) := by
  have c := sumTo_congr (2 * r + 1) (fun j => squares (2 * r + 1) (0 + j - r)) (fun j => ((((j : Int) - r).natAbs : Nat) : Int))
    fun j hj => by
      by_cases p : r ≤ j
      · have e : (0 : Int) + j - r = ((j - r : Nat) : Int) := by omega
        rw [e, squares_above _ (by omega) _ (by omega)]; omega
      · have e : (0 : Int) + j - r = -((r - j : Nat) : Int) := by omega
        rw [e, squares_below _ (by omega) _ (by omega)]; omega
  simp only [pairs, c]
  clear c
  induction r with
  | zero => decide
  | succ r ih =>
    have s := sumTo_shift (2 * r + 2) fun j => ((((j : Int) - (r + 1 : Nat)).natAbs : Nat) : Int)
    have g := sumTo_congr (2 * r + 2) (fun j => ((((((j + 1 : Nat) : Int) - (r + 1 : Nat)).natAbs : Nat) : Int)))
      (fun j => ((((j : Int) - r).natAbs : Nat) : Int)) fun j _ => by omega
    have two : 2 * (r + 1) + 1 = (2 * r + 2) + 1 := by omega
    have last : sumTo (2 * r + 2) (fun j => ((((j : Int) - r).natAbs : Nat) : Int)) = r * (r + 1) + (r + 1) := by
      have : sumTo (2 * r + 2) (fun j => ((((j : Int) - r).natAbs : Nat) : Int))
        = sumTo (2 * r + 1) (fun j => ((((j : Int) - r).natAbs : Nat) : Int)) + ((((2 * r + 1 : Nat) : Int) - r).natAbs : Nat) := rfl
      rw [this, ih]; omega
    rw [g, last] at s
    rw [two]
    simp only [sumTo]
    have first : ((((0 : Nat) : Int) - ((r + 1 : Nat) : Int)).natAbs : Int) = r + 1 := by omega
    rw [first] at s
    have q : ((r + 1 : Nat) : Int) * (((r + 1 : Nat) : Int) + 1) = r * (r + 1) + 2 * (r + 1) := by grind
    rw [q]
    simp only [sumTo] at s
    omega

theorem pairs_is (r : Nat) (k : Nat) : pairs r k = k * k + r * (r + 1) := by
  induction k with
  | zero => have := pairs_nought r; simp only [Int.natCast_zero, this]; omega
  | succ k ih =>
    have e : ((k + 1 : Nat) : Int) = k + 1 := by omega
    rw [e, pairs_next, ih]; grind

theorem triangle_power (r k : Nat) :
    sumTo (2 * r + 1) (fun j => sumTo (2 * r + 1) fun i =>
        error (2 * r + 1) k (triangle r k i j) * error (2 * r + 1) k (triangle r k i j))
      = (2 * r + 1) * (2 * r + 1) * (r * (r + 1)) := by
  have p := pairs_is r k
  have one := sumTo_congr (2 * r + 1)
    (fun j => sumTo (2 * r + 1) fun i => error (2 * r + 1) k (triangle r k i j) * error (2 * r + 1) k (triangle r k i j))
    (fun j => (((2 * r + 1 : Nat) : Int) * ((2 * r + 1 : Nat) : Int) * squares (2 * r + 1) ((k : Int) + j - r)
      + -(2 * ((2 * r + 1 : Nat) : Int) * k) * ((k : Int) - r + j)) + ((2 * r + 1 : Nat) : Int) * ((k : Int) * k)) fun j _ => by
      have l := levels_is (2 * r + 1) (by omega) ((k : Int) + j - r)
      simp only [levels] at l
      rw [power_of]
      simp only [triangle, squares, l]
      grind
  have s : sumTo (2 * r + 1) (fun j => (k : Int) - r + j) = ((2 * r + 1 : Nat) : Int) * k := by
    have d : ∀ n : Nat, 2 * sumTo n (fun j => (k : Int) - r + j) = n * (n - 1 - 2 * r) + 2 * (n * k) := by
      intro n
      induction n with
      | zero => simp only [sumTo]; grind
      | succ n ih => simp only [sumTo, Int.mul_add, ih]; grind
    have := d (2 * r + 1)
    have n : ((2 * r + 1 : Nat) : Int) - 1 - 2 * r = 0 := by omega
    rw [n, Int.mul_zero] at this; omega
  simp only [pairs] at p
  rw [one, sumTo_add, sumTo_add, sumTo_mul, sumTo_mul, sumTo_const, s, p]
  grind

/-! ## The reference cases -/

/-- The noise in steps: nothing, one number less a half, or two less one. -/
def noise (kind : Nat) (one two : Rat) : Rat :=
  match kind with
  | 0 => 0
  | 1 => one - 1 / 2
  | _ => one + two - 1

def rounded (kind : Nat) (step : Rat) : List Rat → List Rat → List Int
  | x :: xs, one :: two :: us => (x / step + noise kind one two + 1 / 2).floor :: rounded kind step xs us
  | _, _ => []

def total (xs : List Rat) : Rat := xs.foldr (· + ·) 0

/-- What a case states: the kind as 0, 1 or 2; the step, the samples and the numbers in whole parts of `over`; the
levels; and as two fractions the mean of the errors and that of their squares. -/
def Answers (kind over : Nat) (step : Int) (samples uniforms levels : List Int) (mean power : List Int) : Prop :=
  let part := fun (v : Int) => (v : Rat) / (over : Rat)
  let xs := samples.map part
  let ls := rounded kind (part step) xs (uniforms.map part)
  let es := List.zipWith (fun (l : Int) x => (l : Rat) * part step - x) ls xs
  ls = levels ∧ [total es / es.length] = [(mean.headD 0 : Rat) / (mean.getLastD 1 : Rat)]
    ∧ [total (es.map fun e => e * e) / es.length] = [(power.headD 0 : Rat) / (power.getLastD 1 : Rat)]

example : Answers 1 8 8 [2, 2, 2, 2] [1, 0, 3, 0, 5, 0, 7, 0] [0, 0, 0, 1] [0, 1] [3, 16] := by
  unfold Answers; decide +kernel

end Algoglyph.TpdfDither
