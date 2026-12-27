/-!
# Dither before rounding, in Lean 4

A model of `algorithm.rhai` over fractions, in Lean 4 core (no Mathlib): `level` is what it does with one sample and
`run` the whole of it with its refusals. A step is cut into `m` equal parts, and the random numbers are spread evenly:
each takes the `middle` of every part once, so a sum over them stands for the mean. The sample lies anywhere, on no
grid; `near` is the number of whole parts nearest to it. Errors are counted in steps.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `nearest`: the level taken is the one within half a step of the sample with its noise; half-way it is the upper one.
- `run_level`: `run` takes just this level for every sample, with its own two numbers.
- `bare_error`: without dither a sample within half a step of nought is lost: its error is the sample itself, turned over.
- `even_level`, `triangle_level`: with the numbers in the middles of their parts the level is a plain division of whole
  numbers; `triangle_level` needs an odd count of parts.
- `even_mean`, `even_power`: with the even dither the mean error is what `near` misses the sample by, less than a part,
  but the power is `y (1 - y)` and a share of that miss for a sample `y` steps above a level: it follows the sample.
- `triangle_mean`, `triangle_power`, `triangle_within`: with the triangular dither, over all pairs of `m = 2 r + 1`
  middles and wherever the sample lies, the mean error is at most half a part, and the power lies between
  `1/4 - 1/(4 m²)` and `1/4` of a step squared. The finer the parts, the less of the sample is left in either.
- The reference cases (`cases.lean`): every level, the mean and the power, exactly.

Not proved:
- The passage from evenly spread numbers to random ones, that the third power of the error follows the sample still
  (it does), the limits the script sets its input, anything about rounding of floats, or that `algorithm.rhai` computes
  this model.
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

theorem offsets (r : Nat) (k : Int) : sumTo (2 * r + 1) (fun j => k - r + j) = ((2 * r + 1 : Nat) : Int) * k := by
  have d : ∀ n : Nat, 2 * sumTo n (fun j => k - r + j) = n * (n - 1 - 2 * r) + 2 * (n * k) := by
    intro n
    induction n with
    | zero => simp only [sumTo]; grind
    | succ n ih => simp only [sumTo, Int.mul_add, ih]; grind
  have := d (2 * r + 1)
  have n : ((2 * r + 1 : Nat) : Int) - 1 - 2 * r = 0 := by omega
  rw [n, Int.mul_zero] at this; omega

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

theorem pairs_is (r : Nat) (k : Int) : pairs r k = k * k + r * (r + 1) := by
  have up : ∀ n : Nat, pairs r n = n * n + r * (r + 1) := by
    intro n
    induction n with
    | zero => have := pairs_nought r; simp only [Int.natCast_zero, this]; omega
    | succ n ih =>
      have e : ((n + 1 : Nat) : Int) = n + 1 := by omega
      rw [e, pairs_next, ih]; grind
  have down : ∀ n : Nat, pairs r (-n) = n * n + r * (r + 1) := by
    intro n
    induction n with
    | zero => have := pairs_nought r; simp only [Int.natCast_zero, Int.neg_zero, this]; omega
    | succ n ih =>
      have s := pairs_next r (-((n + 1 : Nat) : Int))
      have e : -((n + 1 : Nat) : Int) + 1 = -n := by omega
      rw [e, ih] at s
      have g : ((n + 1 : Nat) : Int) = n + 1 := by omega
      rw [g] at s ⊢; grind
  by_cases h : 0 ≤ k
  · have := up k.toNat
    rwa [Int.toNat_of_nonneg h] at this
  · have := down (-k).toNat
    rw [Int.toNat_of_nonneg (by omega)] at this
    rw [Int.neg_neg] at this; rw [this]; grind

/-! ## One sample -/

/-- The noise in steps: nothing, one number less a half, or two less one. -/
def noise (kind : Nat) (one two : Rat) : Rat :=
  match kind with
  | 0 => 0
  | 1 => one - 1 / 2
  | _ => one + two - 1

/-- The level the script takes for one sample. -/
def level (kind : Nat) (step x one two : Rat) : Int := (x / step + noise kind one two + 1 / 2).floor

theorem floor_is (a : Rat) (l : Int) : a.floor = l ↔ (l : Rat) ≤ a ∧ a < (l : Rat) + 1 := by
  have low := Rat.floor_le a
  have high := Rat.lt_floor_add_one a
  constructor
  · rintro rfl
    rw [Rat.intCast_add] at high
    exact ⟨low, by simpa using high⟩
  · rintro ⟨h, k⟩
    have a1 : l ≤ a.floor := Rat.le_floor_iff.mpr h
    have a2 : a.floor < l + 1 := Rat.floor_lt_iff.mpr (by rw [Rat.intCast_add]; simpa using k)
    omega

theorem nearest (kind : Nat) (step x one two : Rat) (l : Int) :
    level kind step x one two = l ↔
      (l : Rat) - 1 / 2 ≤ x / step + noise kind one two ∧ x / step + noise kind one two < (l : Rat) + 1 / 2 := by
  unfold level
  rw [floor_is]
  constructor <;> rintro ⟨h, k⟩ <;> constructor <;> grind

theorem bare_error (step x one two : Rat) (lo : -(1 / 2) ≤ x / step) (hi : x / step < 1 / 2) :
    level 0 step x one two = 0 ∧ (level 0 step x one two : Rat) * step - x = -x := by
  have z : level 0 step x one two = 0 := by
    rw [nearest]; simp only [noise, Rat.intCast_zero]; constructor <;> grind
  exact ⟨z, by rw [z, Rat.intCast_zero]; grind⟩

/-! ## Numbers spread evenly -/

/-- The middle of part `i` of `m`. -/
def middle (m i : Nat) : Rat := ((i : Rat) + 1 / 2) / (m : Rat)

/-- The number of whole parts nearest to `y` steps. -/
def near (m : Nat) (y : Rat) : Int := (y * (m : Rat) + 1 / 2).floor

theorem near_by (m : Nat) (y : Rat) :
    -(1 / 2) < (near m y : Rat) - (m : Rat) * y ∧ (near m y : Rat) - (m : Rat) * y ≤ 1 / 2 := by
  have h := (floor_is (y * (m : Rat) + 1 / 2) (near m y)).mp rfl
  obtain ⟨h, k⟩ := h
  constructor <;> grind

theorem floor_parts (y : Rat) (m : Nat) (h : 0 < m) (n : Int) :
    ((y + (n : Rat)) / (m : Rat)).floor = (y.floor + n) / (m : Int) := by
  have pos : (0 : Rat) < (m : Rat) := Rat.natCast_pos.mpr h
  have q : (y + (n : Rat)) / (m : Rat) * (m : Rat) = y + n := Rat.div_mul_cancel (by grind)
  have a := (floor_is y y.floor).mp rfl
  have l := Int.ediv_mul_le (y.floor + n) (show (m : Int) ≠ 0 by omega)
  have u := Int.lt_ediv_add_one_mul_self (y.floor + n) (show (0 : Int) < m by omega)
  generalize (y.floor + n) / (m : Int) = z at *
  rw [floor_is]
  have l' : ((z : Rat)) * (m : Rat) ≤ (y.floor : Rat) + n := by exact_mod_cast l
  have u' : (y.floor : Rat) + n + 1 ≤ ((z : Rat) + 1) * (m : Rat) := by
    have : y.floor + n + 1 ≤ (z + 1) * m := by omega
    exact_mod_cast this
  generalize (y + (n : Rat)) / (m : Rat) = v at *
  constructor
  · by_cases c : (z : Rat) ≤ v
    · exact c
    · have := Rat.mul_pos (show 0 < (z : Rat) - v by grind) pos
      grind
  · by_cases c : v < (z : Rat) + 1
    · exact c
    · have := Rat.mul_nonneg (show 0 ≤ v - ((z : Rat) + 1) by grind) (Rat.le_of_lt pos)
      grind

theorem even_level (m : Nat) (h : 0 < m) (step x two : Rat) (i : Nat) :
    level 1 step x (middle m i) two = (near m (x / step) + i) / (m : Int) := by
  have nz : (m : Rat) ≠ 0 := by have := Rat.natCast_pos.mpr h; grind
  have f := floor_parts (x / step * (m : Rat) + 1 / 2) m h i
  unfold level near
  rw [← f]; congr 1
  simp only [noise, middle, Rat.intCast_natCast]
  have := Rat.mul_inv_cancel _ nz
  rw [Rat.div_def (_ + _) (m : Rat), Rat.div_def (_ + _) (m : Rat)]
  grind

/-- The level with the triangular dither in whole numbers. -/
def triangle (r : Nat) (k : Int) (i j : Nat) : Int := (k + j - r + i) / ((2 * r + 1 : Nat) : Int)

theorem triangle_level (r : Nat) (step x : Rat) (i j : Nat) :
    level 2 step x (middle (2 * r + 1) i) (middle (2 * r + 1) j) = triangle r (near (2 * r + 1) (x / step)) i j := by
  have nz : ((2 * r + 1 : Nat) : Rat) ≠ 0 := by have := Rat.natCast_pos.mpr (show 0 < 2 * r + 1 by omega); grind
  have f := floor_parts (x / step * ((2 * r + 1 : Nat) : Rat) + 1 / 2) (2 * r + 1) (by omega) ((j : Int) - r + i)
  have g : near (2 * r + 1) (x / step) + (j : Int) - r + i = near (2 * r + 1) (x / step) + ((j : Int) - r + i) := by omega
  unfold triangle; rw [g]
  unfold level near
  rw [← f]; congr 1
  simp only [noise, middle, Rat.intCast_natCast, Rat.intCast_add, Rat.intCast_sub]
  have inv := Rat.mul_inv_cancel _ nz
  have two : ((2 * r + 1 : Nat) : Rat) = 2 * (r : Rat) + 1 := by push_cast; rfl
  rw [Rat.div_def (_ + _) ((2 * r + 1 : Nat) : Rat), Rat.div_def (_ + _) ((2 * r + 1 : Nat) : Rat),
    Rat.div_def (_ + _) ((2 * r + 1 : Nat) : Rat)]
  generalize ((2 * r + 1 : Nat) : Rat)⁻¹ = q at *
  rw [two] at *
  grind

/-- `f 0 + … + f (n - 1)` over fractions. -/
def sum : Nat → (Nat → Rat) → Rat
  | 0, _ => 0
  | n + 1, f => sum n f + f n

theorem sum_congr (n : Nat) (f g : Nat → Rat) (h : ∀ i, i < n → f i = g i) : sum n f = sum n g := by
  induction n with
  | zero => rfl
  | succ n ih => simp only [sum, ih fun i hi => h i (by omega), h n (by omega)]

/-- Whole numbers less `y`, added up, and their squares. -/
theorem sum_miss (n : Nat) (f : Nat → Int) (y : Rat) :
    sum n (fun i => (f i : Rat) - y) = (sumTo n f : Rat) - n * y := by
  induction n with
  | zero => simp only [sum, sumTo, Rat.intCast_zero]; grind
  | succ n ih => simp only [sum, sumTo, ih, Rat.intCast_add, Rat.natCast_add]; grind

theorem sum_square (n : Nat) (f : Nat → Int) (y : Rat) :
    sum n (fun i => ((f i : Rat) - y) * ((f i : Rat) - y))
      = (sumTo n (fun i => f i * f i) : Rat) - 2 * y * (sumTo n f : Rat) + n * (y * y) := by
  induction n with
  | zero => simp only [sum, sumTo, Rat.intCast_zero]; grind
  | succ n ih => simp only [sum, sumTo, ih, Rat.intCast_add, Rat.intCast_mul, Rat.natCast_add]; grind

theorem even_mean (m : Nat) (h : 0 < m) (step x two : Rat) :
    sum m (fun i => (level 1 step x (middle m i) two : Rat) - x / step)
      = (near m (x / step) : Rat) - (m : Rat) * (x / step) := by
  have l := levels_is m h (near m (x / step))
  simp only [levels] at l
  simp only [even_level m h, sum_miss, l]

theorem even_power (m : Nat) (h : 0 < m) (step x two : Rat) (lo : 0 ≤ x / step) (hi : x / step ≤ 1) :
    let y := x / step
    sum m (fun i => ((level 1 step x (middle m i) two : Rat) - y) * ((level 1 step x (middle m i) two : Rat) - y))
      = (m : Rat) * (y * (1 - y)) + ((near m y : Rat) - (m : Rat) * y) * (1 - 2 * y) := by
  intro y
  have pos : (0 : Rat) < (m : Rat) := Rat.natCast_pos.mpr h
  have l := levels_is m h (near m y)
  have a : 0 ≤ near m y := Rat.le_floor_iff.mpr (by
    have := Rat.mul_nonneg lo (Rat.le_of_lt pos); rw [Rat.intCast_zero]; grind)
  have b : near m y < (m : Int) + 1 := Rat.floor_lt_iff.mpr (by
    have := Rat.mul_nonneg (show 0 ≤ 1 - x / step by grind) (Rat.le_of_lt pos)
    rw [Rat.intCast_add, Rat.intCast_natCast]; simp only [y, Rat.intCast_one] at *; grind)
  have s := squares_above m h (near m y).toNat (by omega)
  rw [Int.toNat_of_nonneg a] at s
  simp only [levels, squares] at l s
  simp only [even_level m h]
  rw [sum_square]
  simp only [y] at *
  rw [l, s]; grind

theorem triangle_mean (r : Nat) (step x : Rat) :
    let m := 2 * r + 1
    sum m (fun j => sum m fun i => (level 2 step x (middle m i) (middle m j) : Rat) - x / step)
      = (m : Rat) * ((near m (x / step) : Rat) - (m : Rat) * (x / step)) := by
  intro m
  simp only [m, triangle_level, sum_miss]
  generalize near (2 * r + 1) (x / step) = k
  generalize x / step = y
  have row : ∀ j : Nat, sumTo (2 * r + 1) (fun i => triangle r k i j) = k - r + j := by
    intro j
    have l := levels_is (2 * r + 1) (by omega) (k + j - r)
    simp only [levels] at l
    simp only [triangle, l]; omega
  simp only [row]
  rw [offsets]; push_cast; grind

theorem triangle_power (r : Nat) (step x : Rat) :
    let m := 2 * r + 1
    let miss := (near m (x / step) : Rat) - (m : Rat) * (x / step)
    sum m (fun j => sum m fun i => ((level 2 step x (middle m i) (middle m j) : Rat) - x / step)
        * ((level 2 step x (middle m i) (middle m j) : Rat) - x / step))
      = (r : Rat) * (r + 1) + miss * miss := by
  intro m miss
  simp only [miss, m, triangle_level, sum_square]
  generalize near (2 * r + 1) (x / step) = k
  generalize x / step = y
  have row : ∀ j : Nat, sumTo (2 * r + 1) (fun i => triangle r k i j) = k - r + j := by
    intro j
    have l := levels_is (2 * r + 1) (by omega) (k + j - r)
    simp only [levels] at l
    simp only [triangle, l]; omega
  have p := pairs_is r k
  have q : ∀ (n : Nat) (f : Nat → Int) (g : Nat → Int) (c : Rat),
      sum n (fun j => (f j : Rat) - 2 * y * (g j : Rat) + c)
        = (sumTo n f : Rat) - 2 * y * (sumTo n g : Rat) + n * c := by
    intro n f g c
    induction n with
    | zero => simp only [sum, sumTo, Rat.intCast_zero]; grind
    | succ n ih => simp only [sum, sumTo, ih, Rat.intCast_add, Rat.natCast_add]; grind
  simp only [row, q]
  have t : sumTo (2 * r + 1) (fun j => sumTo (2 * r + 1) fun i => triangle r k i j * triangle r k i j) = pairs r k := rfl
  rw [t, p, offsets]; push_cast; grind

theorem triangle_within (r : Nat) (step x : Rat) :
    let m := 2 * r + 1
    let all := fun (f : Rat → Rat) => sum m fun j => sum m fun i => f ((level 2 step x (middle m i) (middle m j) : Rat) - x / step)
    (-(m : Rat) < 2 * all (fun e => e) ∧ 2 * all (fun e => e) ≤ m)
      ∧ (m : Rat) * m - 1 ≤ 4 * all (fun e => e * e) ∧ 4 * all (fun e => e * e) ≤ (m : Rat) * m := by
  intro m all
  have a : all (fun e => e) = _ := triangle_mean r step x
  have b : all (fun e => e * e) = _ := triangle_power r step x
  obtain ⟨lo, hi⟩ := near_by m (x / step)
  have pos : (0 : Rat) < (m : Rat) := Rat.natCast_pos.mpr (by omega)
  have two : (m : Rat) = 2 * (r : Rat) + 1 := by simp only [m]; push_cast; rfl
  rw [a, b]
  change (-(m : Rat) < 2 * ((m : Rat) * ((near m (x / step) : Rat) - (m : Rat) * (x / step))) ∧ _) ∧ _
  generalize (near m (x / step) : Rat) - (m : Rat) * (x / step) = d at *
  have p1 := Rat.mul_pos pos (show 0 < d + 1 / 2 by grind)
  have p2 := Rat.mul_nonneg (Rat.le_of_lt pos) (show 0 ≤ 1 / 2 - d by grind)
  have p3 := Rat.mul_nonneg (show 0 ≤ d + 1 / 2 by grind) (show 0 ≤ 1 / 2 - d by grind)
  have p4 : 0 ≤ d * d := by
    by_cases h : 0 ≤ d
    · exact Rat.mul_nonneg h h
    · have := Rat.mul_nonneg (show 0 ≤ -d by grind) (show 0 ≤ -d by grind); grind
  refine ⟨⟨by grind, by grind⟩, ?_, ?_⟩ <;> rw [two] at * <;> grind

/-! ## The whole run -/

def rounded (kind : Nat) (step : Rat) : List Rat → List Rat → List Int
  | x :: xs, one :: two :: us => level kind step x one two :: rounded kind step xs us
  | _, _ => []

def total (xs : List Rat) : Rat := xs.foldl (· + ·) 0

/-- The levels, the mean of the errors and that of their squares. -/
def run (kind : Nat) (step : Rat) (xs us : List Rat) : Option (List Int × Rat × Rat) :=
  if xs = [] ∨ step ≤ 0 ∨ us.length ≠ 2 * xs.length ∨ 2 < kind then none
  else
    let ls := rounded kind step xs us
    let es := List.zipWith (fun (l : Int) x => (l : Rat) * step - x) ls xs
    some (ls, total es / xs.length, total (es.map fun e => e * e) / xs.length)

theorem rounded_at (kind : Nat) (step : Rat) (xs us : List Rat) (h : us.length = 2 * xs.length) (n : Nat)
    (inside : n < xs.length) : (rounded kind step xs us)[n]?
      = some (level kind step (xs.getD n 0) (us.getD (2 * n) 0) (us.getD (2 * n + 1) 0)) := by
  induction xs generalizing us n with
  | nil => simp at inside
  | cons x xs ih =>
    match us, h with
    | one :: two :: us, h =>
      cases n with
      | zero => simp [rounded]
      | succ n =>
        have := ih us (by simp at h; omega) n (by simpa using inside)
        have e : 2 * (n + 1) = 2 * n + 1 + 1 := by omega
        simp only [rounded, List.getElem?_cons_succ, this, List.getD_cons_succ, e]
    | [], h => simp at h
    | [_], h => simp at h; omega

theorem run_level (kind : Nat) (step : Rat) (xs us : List Rat) (ls : List Int) (mean power : Rat)
    (h : run kind step xs us = some (ls, mean, power)) (n : Nat) (inside : n < xs.length) :
    ls[n]? = some (level kind step (xs.getD n 0) (us.getD (2 * n) 0) (us.getD (2 * n + 1) 0)) := by
  unfold run at h
  split at h
  · simp at h
  · rename_i fine
    simp only [Option.some.injEq, Prod.mk.injEq] at h
    rw [← h.1]
    exact rounded_at kind step xs us (by
      by_cases e : us.length = 2 * xs.length
      · exact e
      · exact absurd (Or.inr (Or.inr (Or.inl e))) fine) n inside

/-! ## The reference cases -/

/-- What a case states: the kind as 0, 1 or 2; the step, the samples and the numbers in whole parts of `over`; that
`run` answers with these levels; and as two fractions the mean of the errors and that of their squares. -/
def Answers (kind over : Nat) (step : Int) (samples uniforms levels : List Int) (mean power : List Int) : Prop :=
  let part := fun (v : Int) => (v : Rat) / (over : Rat)
  let fraction := fun (v : List Int) => ((v.getD 0 0 : Int) : Rat) / ((v.getD 1 0 : Int) : Rat)
  (0 < over ∧ 0 < mean.getD 1 0 ∧ 0 < power.getD 1 0) ∧
    run kind (part step) (samples.map part) (uniforms.map part) = some (levels, fraction mean, fraction power)

example : Answers 1 8 8 [2, 2, 2, 2] [1, 0, 3, 0, 5, 0, 7, 0] [0, 0, 0, 1] [0, 1] [3, 16] := by
  unfold Answers; decide +kernel

end Algoglyph.TpdfDither
