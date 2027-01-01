/-!
# The Savitzky-Golay filter, in Lean 4

A model of `algorithm.rhai` over fractions, in Lean 4 core (no Mathlib): `turn` makes the polynomials as the script's
loop does, `row` its weights, `fit` a value at a place of a window and `run` every value of a signal. The first part
is about the closed weights of a parabola, over whole numbers.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `weights_level`, `weights_flat`: for every window `h` the weights `3 (3 h² + 3 h - 1 - 5 i²)` of the
  parabola add up to `(2 h - 1) (2 h + 1) (2 h + 3)`, and times `i²` they add up to zero.
- `cubic_kept`: so every polynomial up to the third degree comes out as it went in, though only a
  parabola was fitted.
- `additive`: the sum of two signals gives the sum of their outputs.
- `right_angles`: any two different polynomials the loop makes are at right angles over the window.
- `nothing_left`: what the values leave of a window is at right angles to every polynomial up to the degree. So `best`:
  no such polynomial misses the window by less, squares added up; and `only_best`: only one with the same values misses
  it by as little. For every window, degree and place in it, those near an end included.
- `kept`: a window that is such a polynomial comes out as it went in, at every place.
- `parabola`: in the middle the loop's weights for degree 2 give what the closed ones above do, over their sum.
- `answers_run`: polynomials that pass the test of a case have the values of `run`, so each case states the whole run.
- The reference cases (`cases.lean`): for windows and degrees of every kind, every value, exactly.

Not proved:
- How much noise is taken away, anything about rounding, or that `algorithm.rhai` computes this model.
-/

namespace Algoglyph.SavitzkyGolay

/-- The sum of `f` over `-h, …, h`. -/
def around (f : Int → Int) : Nat → Int
  | 0 => f 0
  | h + 1 => around f h + f (h + 1) + f (-(h + 1))

theorem around_add (f g : Int → Int) (h : Nat) : around (fun i => f i + g i) h = around f h + around g h := by
  induction h with
  | zero => rfl
  | succ h ih => simp only [around, ih]; omega

theorem around_scale (c : Int) (f : Int → Int) (h : Nat) : around (fun i => c * f i) h = c * around f h := by
  induction h with
  | zero => rfl
  | succ h ih => simp only [around, ih]; grind

/-- What changes its sign with `i` adds up to nothing. -/
theorem around_odd (f : Int → Int) (odd : ∀ i, f (-i) = -f i) (h : Nat) : around f h = 0 := by
  induction h with
  | zero => have := odd 0; simp only [around]; simp at this; omega
  | succ h ih => simp only [around, ih, odd]; omega

theorem ones (h : Nat) : around (fun _ => 1) h = 2 * h + 1 := by
  induction h with
  | zero => rfl
  | succ h ih => simp only [around, ih]; omega

theorem squares (h : Nat) : 3 * around (fun i => i ^ 2) h = h * (h + 1) * (2 * h + 1) := by
  induction h with
  | zero => rfl
  | succ h ih => simp only [around]; push_cast; grind

theorem fourths (h : Nat) : 15 * around (fun i => i ^ 4) h = h * (h + 1) * (2 * h + 1) * (3 * h ^ 2 + 3 * h - 1) := by
  induction h with
  | zero => rfl
  | succ h ih => simp only [around]; push_cast; grind

/-- The weight of the sample `i` places away, over `whole h`. -/
def weight (h : Nat) (i : Int) : Int := 3 * (3 * h ^ 2 + 3 * h - 1 - 5 * i ^ 2)
def whole (h : Nat) : Int := (2 * h - 1) * (2 * h + 1) * (2 * h + 3)

theorem weights_level (h : Nat) : around (weight h) h = whole h := by
  have e : around (weight h) h = around (fun i => 3 * (3 * h ^ 2 + 3 * h - 1) * 1 + -15 * i ^ 2) h := by
    congr 1; funext i; unfold weight; grind
  rw [e, around_add, around_scale, around_scale, ones]
  have := squares h; unfold whole; grind

theorem weights_flat (h : Nat) : around (fun i => weight h i * i ^ 2) h = 0 := by
  have e : around (fun i => weight h i * i ^ 2) h
      = around (fun i => 3 * (3 * h ^ 2 + 3 * h - 1) * i ^ 2 + -15 * i ^ 4) h := by
    congr 1; funext i; unfold weight; grind
  rw [e, around_add, around_scale, around_scale]
  have := squares h; have := fourths h; grind

/-- The filter's output before its division, at the place `n`. -/
def smooth (h : Nat) (x : Int → Int) (n : Int) : Int := around (fun i => weight h i * x (n + i)) h

theorem cubic_kept (h : Nat) (a b c d n : Int) :
    smooth h (fun t => a + b * t + c * t ^ 2 + d * t ^ 3) n = whole h * (a + b * n + c * n ^ 2 + d * n ^ 3) := by
  have e : smooth h (fun t => a + b * t + c * t ^ 2 + d * t ^ 3) n
      = around (fun i => ((a + b * n + c * n ^ 2 + d * n ^ 3) * weight h i + (c + 3 * d * n) * (weight h i * i ^ 2))
          + weight h i * ((b + 2 * c * n + 3 * d * n ^ 2) * i + d * i ^ 3)) h := by
    unfold smooth; congr 1; funext i; grind
  have odd : around (fun i => weight h i * ((b + 2 * c * n + 3 * d * n ^ 2) * i + d * i ^ 3)) h = 0 := by
    apply around_odd; intro i; unfold weight; grind
  rw [e, around_add, around_add, odd, around_scale, around_scale, weights_flat]
  have := weights_level h
  have f : around (fun i => weight h i) h = whole h := this
  rw [f]; grind

theorem additive (h : Nat) (x y : Int → Int) (n : Int) :
    smooth h (fun t => x t + y t) n = smooth h x n + smooth h y n := by
  unfold smooth; rw [← around_add]; congr 1; funext i; grind

/-! ## The script's own weights, for every window and degree -/

/-- `f 0 + … + f (n - 1)`. -/
def up : Nat → (Nat → Rat) → Rat
  | 0, _ => 0
  | n + 1, f => up n f + f n

theorem up_congr {f g : Nat → Rat} (n : Nat) (h : ∀ j, j < n → f j = g j) : up n f = up n g := by
  induction n with
  | zero => rfl
  | succ n ih => rw [up, up, ih fun j hj => h j (by omega), h n (by omega)]

theorem up_zero (n : Nat) : up n (fun _ => 0) = 0 := by
  induction n with
  | zero => rfl
  | succ n ih => rw [up, ih]; grind

theorem up_add (f g : Nat → Rat) (n : Nat) : up n (fun j => f j + g j) = up n f + up n g := by
  induction n with
  | zero => simp only [up]; grind
  | succ n ih => simp only [up, ih]; grind

theorem up_scale (c : Rat) (f : Nat → Rat) (n : Nat) : up n (fun j => c * f j) = c * up n f := by
  induction n with
  | zero => simp only [up]; grind
  | succ n ih => simp only [up, ih]; grind

theorem up_swap (f : Nat → Nat → Rat) (n m : Nat) :
    up n (fun i => up m (f i)) = up m (fun k => up n (fun i => f i k)) := by
  induction n with
  | zero => simp only [up]; rw [up_zero]
  | succ n ih => simp only [up, ih]; rw [up_add]

theorem up_first (f : Nat → Rat) (n : Nat) : up (n + 1) f = f 0 + up n (fun j => f (j + 1)) := by
  induction n with
  | zero => simp only [up]; grind
  | succ n ih => rw [up, ih, up]; grind

theorem up_turned (f : Nat → Rat) (n : Nat) : up n (fun j => f (n - 1 - j)) = up n f := by
  induction n with
  | zero => rfl
  | succ n ih =>
    rw [up_first, up, ← ih]
    have : up n (fun j => f (n + 1 - 1 - (j + 1))) = up n (fun j => f (n - 1 - j)) :=
      up_congr n fun j _ => by congr 1; omega
    rw [this]; simp only [Nat.add_sub_cancel, Nat.sub_zero]; grind

theorem up_single (f : Nat → Rat) (a n : Nat) (ha : a < n) (h : ∀ k, k < n → k ≠ a → f k = 0) : up n f = f a := by
  induction n with
  | zero => omega
  | succ n ih =>
    rw [up]
    by_cases e : a = n
    · subst e
      rw [up_congr a (g := fun _ => 0) fun j hj => h j (by omega) (by omega), up_zero]; grind
    · rw [ih (by omega) fun k hk => h k (by omega), h n (by omega) (by omega)]; grind

theorem square_nonneg (a : Rat) : 0 ≤ a * a := by
  rcases Rat.le_total (a := 0) (b := a) with h | h
  · exact Rat.mul_nonneg h h
  · have := Rat.mul_nonneg (a := -a) (b := -a) (by grind) (by grind); grind

theorem up_squares (f : Nat → Rat) (n : Nat) : 0 ≤ up n (fun j => f j * f j) := by
  induction n with
  | zero => simp only [up]; exact Rat.le_refl
  | succ n ih => simp only [up]; have := square_nonneg (f n); grind

theorem no_square (f : Nat → Rat) (n : Nat) (h : up n (fun j => f j * f j) = 0) : ∀ j, j < n → f j = 0 := by
  induction n with
  | zero => intro j hj; omega
  | succ n ih =>
    simp only [up] at h
    have a := up_squares f n; have b := square_nonneg (f n)
    intro j hj
    by_cases e : j = n
    · subst e
      have : f j * f j = 0 := by grind
      rcases Rat.mul_eq_zero.1 this with h | h <;> exact h
    · exact ih (by grind) j (by omega)

/-- What two rows of the window have in common. -/
def dot (n : Nat) (f g : Nat → Rat) : Rat := up n fun j => f j * g j

theorem dot_comm (n : Nat) (f g : Nat → Rat) : dot n f g = dot n g f := up_congr n fun j _ => by grind

/-- The loop of the script: the polynomial at hand and the one before it at every place, and that one's size. -/
structure State where
  now : Nat → Rat
  before : Nat → Rat
  size : Rat

def turn (h : Nat) : Nat → State
  | 0 => ⟨fun _ => 1, fun _ => 0, 1⟩
  | k + 1 =>
    let s := turn h k
    let size := dot (2 * h + 1) s.now s.now
    let share := if k = 0 then 0 else size / s.size
    ⟨fun j => ((j : Rat) - h) * s.now j - share * s.before j, s.now, size⟩

/-- The polynomial of turn `k`, and its size. -/
def poly (h k : Nat) : Nat → Rat := (turn h k).now
def size (h k : Nat) : Rat := dot (2 * h + 1) (poly h k) (poly h k)

/-- The weights the script makes: of the sample at `i` for the value at `t`. -/
def row (h degree t i : Nat) : Rat := up (degree + 1) fun k => poly h k t * poly h k i / size h k

/-- The value at the place `t` of a window. -/
def fit (h degree : Nat) (x : Nat → Rat) (t : Nat) : Rat := up (2 * h + 1) fun i => row h degree t i * x i

theorem poly_zero (h j : Nat) : poly h 0 j = 1 := rfl
theorem poly_one (h j : Nat) : poly h 1 j = ((j : Rat) - h) * poly h 0 j := by
  simp only [poly, turn, ite_true]; grind
theorem poly_next (h k j : Nat) :
    poly h (k + 2) j = ((j : Rat) - h) * poly h (k + 1) j - size h (k + 1) / size h k * poly h k j := by
  simp only [poly, size, turn]; simp

/-- Times its place, a polynomial is the next one and a share of the one before. -/
theorem moved (h k : Nat) : ∃ c : Rat, ∀ j : Nat,
    ((j : Rat) - h) * poly h k j = poly h (k + 1) j + c * poly h (k - 1) j := by
  cases k with
  | zero => exact ⟨0, fun j => by rw [poly_one]; grind⟩
  | succ k => exact ⟨size h (k + 1) / size h k, fun j => by rw [poly_next]; simp only [Nat.add_sub_cancel]; grind⟩

/-- Turned round the middle, a polynomial is itself or its negative. -/
theorem mirrored (h k : Nat) : ∀ j, j ≤ 2 * h → poly h k (2 * h - j) = (-1) ^ k * poly h k j := by
  have flip : ∀ j : Nat, j ≤ 2 * h → (((2 * h - j : Nat) : Rat) - h) = -((j : Rat) - h) := by
    intro j hj
    have : ((2 * h - j : Nat) : Rat) + (j : Rat) = 2 * (h : Rat) := by
      have : (2 * h - j) + j = 2 * h := by omega
      exact_mod_cast this
    grind
  suffices ∀ k, (∀ j, j ≤ 2 * h → poly h k (2 * h - j) = (-1) ^ k * poly h k j) ∧
      ∀ j, j ≤ 2 * h → poly h (k + 1) (2 * h - j) = (-1) ^ (k + 1) * poly h (k + 1) j from (this k).1
  intro k
  induction k with
  | zero =>
    refine ⟨fun j _ => by simp only [poly_zero]; grind, fun j hj => ?_⟩
    rw [poly_one, poly_one, flip j hj]; simp only [poly_zero]; grind
  | succ k ih =>
    refine ⟨ih.2, fun j hj => ?_⟩
    rw [poly_next, poly_next, flip j hj, ih.1 j hj, ih.2 j hj, Rat.pow_succ, Rat.pow_succ]; grind

theorem no_share_of_its_own (h k : Nat) : dot (2 * h + 1) (fun j => ((j : Rat) - h) * poly h k j) (poly h k) = 0 := by
  have t := up_turned (fun j => ((j : Rat) - h) * poly h k j * poly h k j) (2 * h + 1)
  have : up (2 * h + 1) (fun j => ((fun j : Nat => ((j : Rat) - h) * poly h k j * poly h k j) (2 * h + 1 - 1 - j)))
      = up (2 * h + 1) (fun j => -1 * (((j : Rat) - h) * poly h k j * poly h k j)) := by
    refine up_congr _ fun j hj => ?_
    have e : ((2 * h - j : Nat) : Rat) + (j : Rat) = 2 * (h : Rat) := by
      have : (2 * h - j) + j = 2 * h := by omega
      exact_mod_cast this
    have s : ((-1 : Rat) ^ k) * ((-1 : Rat) ^ k) = 1 := by
      clear t e; induction k with
      | zero => grind
      | succ k ih => rw [Rat.pow_succ]; grind
    simp only [Nat.add_sub_cancel, mirrored h k j (by omega)]
    grind
  rw [this, up_scale] at t
  unfold dot; grind

theorem gone (h k : Nat) (z : size h k = 0) : ∀ j, j < 2 * h + 1 → poly h k j = 0 := no_square _ _ z

theorem gone_next (h k : Nat) (z : size h k = 0) : size h (k + 1) = 0 := by
  have g := gone h k z
  have : ∀ j, j < 2 * h + 1 → poly h (k + 1) j = 0 := by
    intro j hj
    cases k with
    | zero => rw [poly_one, g j hj]; grind
    | succ k => rw [poly_next, g j hj, z]; grind
  unfold size dot
  rw [up_congr _ (g := fun _ => 0) fun j hj => by rw [this j hj]; grind, up_zero]

theorem dot_moved (h : Nat) (f g : Nat → Rat) :
    dot (2 * h + 1) (fun j => ((j : Rat) - h) * f j) g = dot (2 * h + 1) f (fun j => ((j : Rat) - h) * g j) :=
  up_congr _ fun j _ => by grind

theorem dot_split (n : Nat) (f a b : Nat → Rat) (c : Rat) (g : Nat → Rat) (h : ∀ j, g j = a j + c * b j) :
    dot n f g = dot n f a + c * dot n f b := by
  unfold dot
  rw [← up_scale, ← up_add]; exact up_congr n fun j _ => by rw [h]; grind

/-- Any two different polynomials of the loop are at right angles. -/
theorem right_angles (h k : Nat) : ∀ a b, a ≤ k → b < a → dot (2 * h + 1) (poly h a) (poly h b) = 0 := by
  induction k with
  | zero => intro a b ha hb; omega
  | succ k ih =>
    have any : ∀ a b, a ≤ k → b ≤ k → a ≠ b → dot (2 * h + 1) (poly h a) (poly h b) = 0 := by
      intro a b ha hb ne
      rcases Nat.lt_or_gt_of_ne ne with l | l
      · rw [dot_comm]; exact ih b a hb l
      · exact ih a b ha l
    intro a b ha hb
    by_cases e : a ≤ k
    · exact ih a b e hb
    obtain rfl : a = k + 1 := by omega
    cases k with
    | zero =>
      obtain rfl : b = 0 := by omega
      have := no_share_of_its_own h 0
      rw [← this]; exact up_congr _ fun j _ => by rw [poly_one]
    | succ m =>
      have split : dot (2 * h + 1) (poly h b) (poly h (m + 2)) =
          dot (2 * h + 1) (poly h b) (fun j => ((j : Rat) - h) * poly h (m + 1) j)
            + -(size h (m + 1) / size h m) * dot (2 * h + 1) (poly h b) (poly h m) :=
        dot_split _ _ _ _ _ _ fun j => by rw [poly_next]; grind
      rw [dot_comm, split]
      by_cases e1 : b = m + 1
      · subst e1
        have o := no_share_of_its_own h (m + 1)
        rw [dot_comm] at o
        rw [o, any (m + 1) m (by omega) (by omega) (by omega)]; grind
      obtain ⟨c, hc⟩ := moved h b
      have inner : dot (2 * h + 1) (poly h b) (fun j => ((j : Rat) - h) * poly h (m + 1) j) =
          dot (2 * h + 1) (poly h (m + 1)) (poly h (b + 1)) + c * dot (2 * h + 1) (poly h (m + 1)) (poly h (b - 1)) := by
        rw [← dot_moved, dot_comm]; exact dot_split _ _ _ _ _ _ hc
      rw [inner, any (m + 1) (b - 1) (by omega) (by omega) (by omega)]
      by_cases e2 : b = m
      · subst e2
        have s1 : dot (2 * h + 1) (poly h (b + 1)) (poly h (b + 1)) = size h (b + 1) := rfl
        have s0 : dot (2 * h + 1) (poly h b) (poly h b) = size h b := rfl
        rw [s1, s0]
        by_cases z : size h b = 0
        · rw [gone_next h b z]; grind
        · have := Rat.div_mul_cancel (a := size h (b + 1)) z; grind
      · rw [any (m + 1) (b + 1) (by omega) (by omega) (by omega), any b m (by omega) (by omega) e2]; grind

/-! ## The value is that of the best polynomial -/

/-- A polynomial of at most this degree, in the place within the window. -/
def Deg (degree : Nat) (f : Nat → Rat) : Prop :=
  ∃ c : Nat → Rat, ∀ j, f j = up (degree + 1) fun k => c k * (j : Rat) ^ k

theorem deg_add {d : Nat} {f g : Nat → Rat} (a : Deg d f) (b : Deg d g) : Deg d fun j => f j + g j := by
  obtain ⟨p, hp⟩ := a; obtain ⟨q, hq⟩ := b
  refine ⟨fun k => p k + q k, fun j => ?_⟩
  show f j + g j = _
  rw [hp, hq, ← up_add]; exact up_congr _ fun k _ => by grind

theorem deg_scale {d : Nat} {f : Nat → Rat} (c : Rat) (a : Deg d f) : Deg d fun j => c * f j := by
  obtain ⟨p, hp⟩ := a
  refine ⟨fun k => c * p k, fun j => ?_⟩
  show c * f j = _
  rw [hp, ← up_scale]; exact up_congr _ fun k _ => by grind

theorem deg_more {d : Nat} {f : Nat → Rat} (a : Deg d f) : Deg (d + 1) f := by
  obtain ⟨p, hp⟩ := a
  refine ⟨fun k => if k < d + 1 then p k else 0, fun j => ?_⟩
  rw [up, hp, up_congr (d + 1) (f := fun k => (if k < d + 1 then p k else 0) * (j : Rat) ^ k)
    (g := fun k => p k * (j : Rat) ^ k) fun k hk => by simp [hk]]
  simp; try grind

theorem deg_place {d : Nat} {f : Nat → Rat} (a : Deg d f) : Deg (d + 1) fun j => (j : Rat) * f j := by
  obtain ⟨p, hp⟩ := a
  refine ⟨fun k => if k = 0 then 0 else p (k - 1), fun j => ?_⟩
  show (j : Rat) * f j = _
  rw [up_first, hp, ← up_scale]
  simp only [Nat.add_sub_cancel, ite_true, Nat.add_eq_zero_iff, Nat.one_ne_zero, and_false, ite_false]
  have : up (d + 1) (fun k => (j : Rat) * (p k * (j : Rat) ^ k)) = up (d + 1) (fun k => p k * (j : Rat) ^ (k + 1)) :=
    up_congr _ fun k _ => by rw [Rat.pow_succ]; grind
  rw [this]; grind

theorem deg_up {d : Nat} (f : Nat → Nat → Rat) (n : Nat) (a : ∀ k, k < n → Deg d (f k)) :
    Deg d fun j => up n fun k => f k j := by
  induction n with
  | zero => exact ⟨fun _ => 0, fun j => by
      rw [up_congr _ (g := fun _ => 0) fun k _ => by grind, up_zero]; rfl⟩
  | succ n ih => exact deg_add (ih fun k hk => a k (by omega)) (a n (by omega))

theorem deg_to {a d : Nat} (l : a ≤ d) {f : Nat → Rat} (p : Deg a f) : Deg d f := by
  induction d with
  | zero => obtain rfl : a = 0 := by omega
            exact p
  | succ d ih =>
    by_cases e : a = d + 1
    · subst e; exact p
    · exact deg_more (ih (by omega))

theorem poly_deg (h k : Nat) : Deg k (poly h k) := by
  have next : ∀ k (f : Nat → Rat), Deg k f → Deg (k + 1) fun j => ((j : Rat) - h) * f j := by
    intro k f a
    have := deg_add (deg_place a) (deg_scale (-(h : Rat)) (deg_more a))
    obtain ⟨c, hc⟩ := this
    exact ⟨c, fun j => by rw [← hc]; grind⟩
  suffices ∀ k, Deg k (poly h k) ∧ Deg (k + 1) (poly h (k + 1)) from (this k).1
  intro k
  induction k with
  | zero =>
    have z : Deg 0 (poly h 0) := ⟨fun _ => 1, fun j => by simp only [up, poly_zero]; grind⟩
    obtain ⟨c, hc⟩ := next 0 _ z
    exact ⟨z, c, fun j => by rw [poly_one]; exact hc j⟩
  | succ k ih =>
    refine ⟨ih.2, ?_⟩
    obtain ⟨c, hc⟩ := deg_add (next _ _ ih.2) (deg_scale (-(size h (k + 1) / size h k)) (deg_more (deg_more ih.1)))
    exact ⟨c, fun j => by rw [← hc, poly_next]; grind⟩

/-- The value written by the polynomials: how much of each the window holds. -/
theorem fit_shares (h d : Nat) (x : Nat → Rat) (t : Nat) :
    fit h d x t = up (d + 1) fun k => dot (2 * h + 1) (poly h k) x / size h k * poly h k t := by
  unfold fit row
  rw [up_congr _ (g := fun i => up (d + 1) fun k => poly h k t * poly h k i / size h k * x i) fun i _ => by
    have := up_scale (x i) (fun k => poly h k t * poly h k i / size h k) (d + 1)
    rw [Rat.mul_comm, ← this]; exact up_congr _ fun k _ => by grind, up_swap]
  refine up_congr _ fun k _ => ?_
  have := up_scale (poly h k t / size h k) (fun i => poly h k i * x i) (2 * h + 1)
  rw [up_congr _ (g := fun i => poly h k t / size h k * (poly h k i * x i)) fun i _ => by grind, this]
  unfold dot; grind

/-- The value is a polynomial of the degree asked for. -/
theorem fit_deg (h d : Nat) (x : Nat → Rat) : Deg d (fit h d x) := by
  obtain ⟨c, hc⟩ := deg_up (d := d) (fun k t => dot (2 * h + 1) (poly h k) x / size h k * poly h k t) (d + 1)
    fun k hk => deg_scale _ (deg_to (by omega) (poly_deg h k))
  exact ⟨c, fun j => by rw [fit_shares]; exact hc j⟩

theorem left_over (h d : Nat) (x : Nat → Rat) (a : Nat) (ha : a ≤ d) :
    dot (2 * h + 1) (fun j => x j - fit h d x j) (poly h a) = 0 := by
  have e : dot (2 * h + 1) (poly h a) (fit h d x) = dot (2 * h + 1) (poly h a) x := by
    unfold dot
    rw [up_congr _ (g := fun j => up (d + 1) fun k =>
        dot (2 * h + 1) (poly h k) x / size h k * (poly h a j * poly h k j)) fun j _ => by
      rw [fit_shares, ← up_scale]; exact up_congr _ fun k _ => by grind, up_swap]
    rw [up_single _ a (d + 1) (by omega) fun k _ ne => by
      rw [up_scale]
      have : up (2 * h + 1) (fun j => poly h a j * poly h k j) = 0 := by
        rcases Nat.lt_or_gt_of_ne ne with l | l
        · exact right_angles h a a k (Nat.le_refl a) l
        · rw [← right_angles h k k a (Nat.le_refl k) l]; exact dot_comm _ _ _
      rw [this]; grind]
    rw [up_scale]
    have s : up (2 * h + 1) (fun j => poly h a j * poly h a j) = size h a := rfl
    rw [s]
    by_cases z : size h a = 0
    · have : up (2 * h + 1) (fun j => poly h a j * x j) = 0 := by
        rw [up_congr _ (g := fun _ => 0) fun j hj => by rw [gone h a z j hj]; grind, up_zero]
      rw [this, z]; grind
    · exact Rat.div_mul_cancel z
  rw [dot_comm, dot_split _ _ x (fit h d x) (-1) _ fun j => by grind, e]; grind

/-- What the values leave of a window is at right angles to every polynomial up to the degree. -/
theorem nothing_left (h d : Nat) (x f : Nat → Rat) (p : Deg d f) :
    dot (2 * h + 1) (fun j => x j - fit h d x j) f = 0 := by
  have powers : ∀ e a, a + e ≤ d →
      dot (2 * h + 1) (fun j => x j - fit h d x j) (fun j => (j : Rat) ^ e * poly h a j) = 0 := by
    intro e
    induction e with
    | zero =>
      intro a ha
      rw [← left_over h d x a (by omega)]; exact up_congr _ fun j _ => by grind
    | succ e ih =>
      intro a ha
      obtain ⟨c, hc⟩ := moved h a
      rw [dot_split _ _ (fun j => (j : Rat) ^ e * poly h (a + 1) j)
        (fun j => c * ((j : Rat) ^ e * poly h (a - 1) j) + h * ((j : Rat) ^ e * poly h a j)) 1 _ fun j => by
          have := hc j; rw [Rat.pow_succ]; grind]
      rw [dot_split _ _ (fun j => c * ((j : Rat) ^ e * poly h (a - 1) j)) (fun j => (j : Rat) ^ e * poly h a j) h _
        fun j => rfl]
      rw [dot_split _ _ (fun _ => 0) (fun j => (j : Rat) ^ e * poly h (a - 1) j) c (fun j => c * ((j : Rat) ^ e * poly h (a - 1) j))
        fun j => by grind]
      rw [ih (a + 1) (by omega), ih (a - 1) (by omega), ih a (by omega)]
      have : dot (2 * h + 1) (fun j => x j - fit h d x j) (fun _ => 0) = 0 := by
        unfold dot; rw [up_congr _ (g := fun _ => 0) fun j _ => by grind, up_zero]
      rw [this]; grind
  obtain ⟨c, hc⟩ := p
  unfold dot
  rw [up_congr _ (g := fun j => up (d + 1) fun k => c k * ((x j - fit h d x j) * (j : Rat) ^ k)) fun j _ => by
    rw [hc, ← up_scale]; exact up_congr _ fun k _ => by grind, up_swap]
  rw [up_congr _ (g := fun _ => 0) fun k hk => ?_, up_zero]
  rw [up_scale]
  have := powers k 0 (by omega)
  have same : dot (2 * h + 1) (fun j => x j - fit h d x j) (fun j => (j : Rat) ^ k * poly h 0 j)
      = up (2 * h + 1) (fun j => (x j - fit h d x j) * (j : Rat) ^ k) := up_congr _ fun j _ => by
    show (x j - fit h d x j) * ((j : Rat) ^ k * poly h 0 j) = _
    rw [poly_zero]; grind
  rw [← same, this]; grind

/-- What a polynomial misses a window by: the squares added up. -/
def missed (h : Nat) (x q : Nat → Rat) : Rat := up (2 * h + 1) fun j => (x j - q j) * (x j - q j)

theorem missed_more (h d : Nat) (x q : Nat → Rat) (p : Deg d q) :
    missed h x q = missed h x (fit h d x) + up (2 * h + 1) fun j => (fit h d x j - q j) * (fit h d x j - q j) := by
  have z := nothing_left h d x (fun j => fit h d x j + -1 * q j) (deg_add (fit_deg h d x) (deg_scale (-1) p))
  have e : missed h x q = up (2 * h + 1) fun j => ((x j - fit h d x j) * (x j - fit h d x j)
      + (fit h d x j - q j) * (fit h d x j - q j)) + 2 * ((x j - fit h d x j) * (fit h d x j + -1 * q j)) :=
    up_congr _ fun j _ => by grind
  rw [e, up_add, up_add, up_scale]
  unfold dot at z; rw [z]; unfold missed; grind

/-- No polynomial up to the degree misses the window by less than the script's values do. -/
theorem best (h d : Nat) (x q : Nat → Rat) (p : Deg d q) : missed h x (fit h d x) ≤ missed h x q := by
  have := missed_more h d x q p
  have := up_squares (fun j => fit h d x j - q j) (2 * h + 1); grind

/-- And only one with the same values in the window misses it by as little. -/
theorem only_best (h d : Nat) (x q : Nat → Rat) (p : Deg d q) (l : missed h x q ≤ missed h x (fit h d x)) :
    ∀ j, j < 2 * h + 1 → fit h d x j = q j := by
  have e := missed_more h d x q p
  have n := up_squares (fun j => fit h d x j - q j) (2 * h + 1)
  intro j hj
  have := no_square (fun j => fit h d x j - q j) _ (by grind) j hj; grind

/-- A window that is such a polynomial comes out as it went in, at every place. -/
theorem kept (h d : Nat) (x q : Nat → Rat) (p : Deg d q) (s : ∀ j, j < 2 * h + 1 → x j = q j) :
    ∀ j, j < 2 * h + 1 → fit h d x j = x j := by
  intro j hj
  have z : missed h x q = 0 := by
    unfold missed; rw [up_congr _ (g := fun _ => 0) fun j hj => by rw [s j hj]; grind, up_zero]
  rw [s j hj]
  refine only_best h d x q p ?_ j hj
  rw [z]; exact up_squares (fun j => x j - fit h d x j) _

/-- The run of the script: every sample is served by the window around it, near an end by the last whole one. -/
def run (h degree : Nat) (samples : List Rat) : List Rat :=
  (List.range samples.length).map fun n =>
    let s := min (n - h) (samples.length - (2 * h + 1))
    fit h degree (fun i => samples.getD (s + i) 0) (n - s)

theorem around_up (f : Int → Int) (h : Nat) :
    ((around f h : Int) : Rat) = up (2 * h + 1) fun j => ((f ((j : Int) - h) : Int) : Rat) := by
  induction h with
  | zero => simp only [around, up]; simp; try grind
  | succ h ih =>
    have e : 2 * (h + 1) + 1 = (2 * h + 1) + 1 + 1 := by omega
    rw [around, e, up, up_first]
    push_cast
    rw [ih]
    have a : ∀ j : Nat, ((j + 1 : Nat) : Int) - ((h : Int) + 1) = (j : Int) - h := by intro j; omega
    have b : ((0 : Nat) : Int) - ((h : Int) + 1) = -((h : Int) + 1) := by omega
    have c : ((2 * h + 1 + 1 : Nat) : Int) - ((h : Int) + 1) = (h : Int) + 1 := by omega
    push_cast at a b c
    simp only [a, b, c]
    grind

/-- In the middle of a window the loop's weights for a parabola are the closed ones above. -/
theorem parabola (h : Nat) (x : Int → Int) (n : Int) :
    ((smooth h x n : Int) : Rat) = whole h * fit h 2 (fun j => ((x (n + ((j : Int) - h)) : Int) : Rat)) h := by
  let w : Nat → Rat := fun j => ((weight h ((j : Int) - h) : Int) : Rat)
  let y : Nat → Rat := fun j => ((x (n + ((j : Int) - h)) : Int) : Rat)
  have shape : ∀ j : Nat, w j = 3 * (3 * (h : Rat) ^ 2 + 3 * h - 1) - 15 * ((j : Rat) - h) ^ 2 := by
    intro j; show ((weight h ((j : Int) - h) : Int) : Rat) = _; unfold weight; push_cast; grind
  have dw : Deg 2 w := by
    refine ⟨fun k => if k = 0 then 3 * (3 * (h : Rat) ^ 2 + 3 * h - 1) - 15 * (h : Rat) ^ 2 else if k = 1 then 30 * h else -15, fun j => ?_⟩
    rw [shape]; simp only [up]; simp; grind
  have cubic : ∀ a b c : Int, up (2 * h + 1) (fun j => w j * ((a : Rat) + b * j + c * (j : Rat) ^ 2))
      = whole h * ((a : Rat) + b * h + c * (h : Rat) ^ 2) := by
    intro a b c
    have k := cubic_kept h a b c 0 h
    have k' := congrArg (fun v : Int => (v : Rat)) k
    unfold smooth at k'
    rw [around_up] at k'
    push_cast at k'
    rw [up_congr (2 * h + 1) (f := fun j => w j * ((a : Rat) + b * j + c * (j : Rat) ^ 2)) (g := _) fun j _ => ?_]
    · rw [k']; grind
    · show ((weight h ((j : Int) - h) : Int) : Rat) * _ = _; grind
  have middle : ∀ f, Deg 2 f → up (2 * h + 1) (fun j => w j * f j) = whole h * f h := by
    intro f ⟨c, hc⟩
    have p0 := cubic 1 0 0; have p1 := cubic 0 1 0; have p2 := cubic 0 0 1
    rw [hc h, up_congr _ (g := fun j => (c 0 * (w j * (((1 : Int) : Rat) + ((0 : Int) : Rat) * j + ((0 : Int) : Rat) * (j : Rat) ^ 2))
        + c 1 * (w j * (((0 : Int) : Rat) + ((1 : Int) : Rat) * j + ((0 : Int) : Rat) * (j : Rat) ^ 2)))
        + c 2 * (w j * (((0 : Int) : Rat) + ((0 : Int) : Rat) * j + ((1 : Int) : Rat) * (j : Rat) ^ 2))) fun j _ => by
      rw [hc]; simp only [up]; push_cast; grind]
    rw [up_add, up_add, up_scale, up_scale, up_scale, p0, p1, p2]
    simp only [up]; push_cast; grind
  have left := nothing_left h 2 y w dw
  have same : ((smooth h x n : Int) : Rat) = up (2 * h + 1) fun j => w j * y j := by
    unfold smooth; rw [around_up]; exact up_congr _ fun j _ => by push_cast; rfl
  have parts : up (2 * h + 1) (fun j => w j * y j)
      = up (2 * h + 1) (fun j => (y j - fit h 2 y j) * w j) + up (2 * h + 1) fun j => w j * fit h 2 y j := by
    rw [← up_add]; exact up_congr _ fun j _ => by grind
  unfold dot at left
  rw [same, parts, left, middle _ (fit_deg h 2 y)]; grind

/-! ## The reference cases -/

/-- The sum of a list of whole numbers. -/
def total (l : List Int) : Int := l.foldl (· + ·) 0

/-- The value at `t` of the polynomial with these coefficients, the constant first. -/
def at_ (p : List Int) (t : Int) : Int := p.foldr (fun c s => c + t * s) 0

/-- `p` over `den` is the best fit of its degree to the window: what it leaves is at right angles to every
power of the place up to that degree. -/
def Fits (degree : Nat) (den : Int) (window p : List Int) : Prop :=
  p.length = degree + 1 ∧ den ≠ 0 ∧ ∀ k, k < degree + 1 →
    total ((List.range window.length).map fun (i : Nat) =>
      (i : Int) ^ k * (den * window.getD i 0 - at_ p i)) = 0

/-- What a case states: for every sample a polynomial that fits the window that serves it, and the value it
has at the sample's own place in that window. -/
def Answers (h degree : Nat) (den : Int) (samples : List Int) (fits : List (List Int)) (nums : List Int) : Prop :=
  (2 * h + 1 ≤ samples.length ∧ degree < 2 * h + 1 ∧ 0 < den) ∧
  nums.length = samples.length ∧ fits.length = samples.length - 2 * h ∧
    (∀ s, s < fits.length → Fits degree den ((samples.drop s).take (2 * h + 1)) (fits.getD s [])) ∧
    ∀ n, n < nums.length →
      let s := min (n - h) (samples.length - (2 * h + 1))
      at_ (fits.getD s []) ((n - s : Nat) : Int) = nums.getD n 0

theorem total_up (g : Nat → Int) (n : Nat) : ((total ((List.range n).map g) : Int) : Rat) = up n fun i => (g i : Rat) := by
  induction n with
  | zero => rfl
  | succ n ih =>
    have : total ((List.range (n + 1)).map g) = total ((List.range n).map g) + g n := by
      simp [total, List.range_succ, List.foldl_append]
    rw [this, up, ← ih]; push_cast; rfl

theorem at_deg (p : List Int) (d : Nat) (l : p.length ≤ d + 1) : Deg d fun j => (at_ p j : Rat) := by
  induction p generalizing d with
  | nil => exact ⟨fun _ => 0, fun j => by
      rw [up_congr _ (g := fun _ => 0) fun k _ => by grind, up_zero]; rfl⟩
  | cons c p ih =>
    have const : Deg 0 fun _ => (c : Rat) := ⟨fun _ => c, fun j => by simp only [up]; grind⟩
    cases d with
    | zero =>
      obtain rfl : p = [] := by simpa using l
      obtain ⟨a, ha⟩ := const
      exact ⟨a, fun j => by rw [← ha]; simp [at_]⟩
    | succ d =>
      obtain ⟨a, ha⟩ := deg_add (deg_to (Nat.zero_le (d + 1)) const) (deg_place (ih d (by simpa using l)))
      exact ⟨a, fun j => by rw [← ha]; simp only [at_, List.foldr_cons]; push_cast; rfl⟩

/-- A polynomial that fits in the sense of the cases has the values the script gives. -/
theorem fits_fit (h d : Nat) (den : Int) (window p : List Int) (w : window.length = 2 * h + 1)
    (f : Fits d den window p) (t : Nat) (ht : t < 2 * h + 1) :
    fit h d (fun i => ((window.getD i 0 : Int) : Rat)) t = (at_ p t : Rat) / (den : Rat) := by
  obtain ⟨len, nz, right⟩ := f
  have nz' : (den : Rat) ≠ 0 := by exact_mod_cast nz
  let x : Nat → Rat := fun i => ((window.getD i 0 : Int) : Rat)
  let q : Nat → Rat := fun j => 1 / (den : Rat) * (at_ p j : Rat)
  have dq : Deg d q := deg_scale _ (at_deg p d (by omega))
  have perp : ∀ g, Deg d g → up (2 * h + 1) (fun j => (x j - q j) * g j) = 0 := by
    intro g ⟨c, hc⟩
    rw [up_congr _ (g := fun j => up (d + 1) fun k => c k * ((x j - q j) * (j : Rat) ^ k)) fun j _ => by
      rw [hc, ← up_scale]; exact up_congr _ fun k _ => by grind, up_swap]
    rw [up_congr _ (g := fun _ => 0) fun k hk => ?_, up_zero]
    rw [up_scale]
    have r := right k hk
    rw [w] at r
    have r' := total_up (fun i : Nat => (i : Int) ^ k * (den * window.getD i 0 - at_ p i)) (2 * h + 1)
    rw [r] at r'
    have : up (2 * h + 1) (fun j => (x j - q j) * (j : Rat) ^ k)
        = 1 / (den : Rat) * up (2 * h + 1) (fun i => (((i : Int) ^ k * (den * window.getD i 0 - at_ p i) : Int) : Rat)) := by
      rw [← up_scale]
      refine up_congr _ fun j _ => ?_
      push_cast
      show ((window.getD j 0 : Int) - 1 / (den : Rat) * (at_ p j : Rat)) * (j : Rat) ^ k = _
      have := Rat.div_mul_cancel (a := 1) nz'; grind
    rw [this, ← r']; simp
  have dd : Deg d fun j => fit h d x j + -1 * q j := deg_add (fit_deg h d x) (deg_scale (-1) dq)
  have a := nothing_left h d x _ dd
  have b := perp _ dd
  have z : up (2 * h + 1) (fun j => (fit h d x j - q j) * (fit h d x j - q j)) = 0 := by
    have : up (2 * h + 1) (fun j => (fit h d x j - q j) * (fit h d x j - q j))
        = up (2 * h + 1) (fun j => (x j - q j) * (fit h d x j + -1 * q j)
            + -1 * ((x j - fit h d x j) * (fit h d x j + -1 * q j))) := up_congr _ fun j _ => by grind
    rw [this, up_add, up_scale, b]
    unfold dot at a; rw [a]; grind
  have := no_square (fun j => fit h d x j - q j) _ z t ht
  show fit h d x t = _
  have e : q t = (at_ p t : Rat) / (den : Rat) := by show 1 / (den : Rat) * (at_ p t : Rat) = _; grind
  rw [← e]; grind

/-- So the values a case states are those of the script's run, for every window and degree. -/
theorem answers_run (h degree : Nat) (den : Int) (samples : List Int) (fits : List (List Int)) (nums : List Int)
    (a : Answers h degree den samples fits nums) :
    run h degree (samples.map fun (v : Int) => (v : Rat)) = nums.map fun (v : Int) => (v : Rat) / (den : Rat) := by
  obtain ⟨⟨wide, _⟩, len, count, each, value⟩ := a
  apply List.ext_getElem
  · simp [run, len]
  intro n h1 h2
  have hn : n < nums.length := by simpa using h2
  simp only [run, List.getElem_map, List.getElem_range, List.length_map]
  have v := value n hn
  simp only at v
  generalize hs : min (n - h) (samples.length - (2 * h + 1)) = s at v ⊢
  have f := each s (by omega)
  have w : ((samples.drop s).take (2 * h + 1)).length = 2 * h + 1 := by simp; omega
  have r := fits_fit h degree den _ _ w f (n - s) (by omega)
  rw [v] at r
  have g : nums.getD n 0 = nums[n] := by simp [List.getD_eq_getElem?_getD, hn]
  rw [← g, ← r]
  unfold fit
  refine up_congr _ fun i hi => ?_
  congr 1
  have : s + i < samples.length := by omega
  simp [List.getD_eq_getElem?_getD, this, hi, List.getElem?_drop]

example : Answers 1 1 6 [1, 2, 6, 3] [[3, 15], [19, 3]] [3, 18, 22, 25] := by unfold Answers Fits; decide +kernel

end Algoglyph.SavitzkyGolay
