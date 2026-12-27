/-!
# The Wiener filter, in Lean 4

A model of `algorithm.rhai` over fractions, in Lean 4 core (no Mathlib): `own` and `cross` are its two lists, `solve` is
its loop, Levinson's recursion, turn by turn, and `run` puts them together for a signal and a wanted one, both silent
before and after. `missed` is the squared error of any weights over every moment at which the filter holds a sample.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `solve_correct`: as long as no `power` is 0, and the script refuses before one is, the weights after every turn
  satisfy all equations so far: weighed with the likeness of the places they give the likeness to the wanted signal.
  The foretelling row does the same with nothing on the right but its power in the first place.
- `solution_missed`: weights that satisfy the equations leave errors that have nothing in common with any sample
  held, and `solution_best`: then no other weights have a smaller squared error.
- `run_best`: so the weights of `run` are the best there are, and its `left` is exactly their squared error.
- `only_one`: no other weights satisfy the equations, and `run_only`: none miss by as little.
- `answers_run`: weights that pass the test of a case are therefore those of `run`, with the same error.
- The reference cases (`cases.lean`): the weights and the squared error, exactly.

Not proved:
- When a power comes near 0, how the filter does on a signal it was not computed from, anything about rounding, or
  that `algorithm.rhai` computes this model.
-/

namespace Algoglyph.WienerFilter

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

theorem up_apart (f : Nat → Rat) (i k : Nat) : up (i + k) f = up i f + up k (fun m => f (i + m)) := by
  induction k with
  | zero => simp only [up, Nat.add_zero]; grind
  | succ k ih => rw [← Nat.add_assoc, up, up, ih]; grind

/-- Past `n` nothing is added. -/
theorem up_silent (f : Nat → Rat) (n k : Nat) (l : n ≤ k) (z : ∀ j, n ≤ j → f j = 0) : up k f = up n f := by
  obtain ⟨m, rfl⟩ : ∃ m, k = n + m := ⟨k - n, by omega⟩
  rw [up_apart, up_congr m (g := fun _ => 0) fun j _ => z _ (by omega), up_zero]; grind

/-! ## The recursion -/

/-- How alike the samples at two places are: it depends on their distance alone. -/
def like (r : Nat → Rat) (i j : Nat) : Rat := r (i - j + (j - i))

theorem like_comm (r : Nat → Rat) (i j : Nat) : like r i j = like r j i := by
  unfold like; congr 1; omega

/-- What the loop keeps: the foretelling row and the power it leaves, the weights and the squared error that remains. -/
structure State where
  foretold : Nat → Rat
  power : Rat
  weights : Nat → Rat
  left : Rat

/-- The loop of the script. `energy` is the wanted signal's. -/
def solve (r c : Nat → Rat) (energy : Rat) : Nat → State
  | 0 =>
    let gain := c 0 / r 0
    ⟨fun j => if j = 0 then 1 else 0, r 0, fun j => if j = 0 then gain else 0, energy - gain * c 0⟩
  | m + 1 =>
    let s := solve r c energy m
    let turn := up (m + 1) (fun j => s.foretold j * r (m + 1 - j)) / s.power
    let foretold := fun j => s.foretold j - if 0 < j ∧ j ≤ m + 1 then turn * s.foretold (m + 1 - j) else 0
    let power := s.power * (1 - turn * turn)
    let gap := c (m + 1) - up (m + 1) fun j => s.weights j * r (m + 1 - j)
    let gain := gap / power
    ⟨foretold, power, fun j => s.weights j + if j ≤ m + 1 then gain * foretold (m + 1 - j) else 0, s.left - gain * gap⟩

/-- What the loop has reached after turn `m`. -/
structure Solved (r c : Nat → Rat) (energy : Rat) (m : Nat) (s : State) : Prop where
  first : s.foretold 0 = 1
  short : ∀ j, m < j → s.foretold j = 0
  row : ∀ i, i ≤ m → up (m + 1) (fun j => s.foretold j * like r i j) = if i = 0 then s.power else 0
  none : ∀ j, m < j → s.weights j = 0
  equations : ∀ i, i ≤ m → up (m + 1) (fun j => s.weights j * like r i j) = c i
  left : s.left = energy - up (m + 1) fun j => s.weights j * c j

/-- The same row from its other end: only the last place is left. -/
theorem row_turned (r a : Nat → Rat) (m i : Nat) (hi : i ≤ m) :
    up (m + 1) (fun j => a (m - j) * like r i j) = up (m + 1) fun j => a j * like r (m - i) j := by
  rw [← up_turned]
  refine up_congr _ fun j hj => ?_
  have e : m - (m + 1 - 1 - j) = j := by omega
  have l : like r i (m + 1 - 1 - j) = like r (m - i) j := by unfold like; congr 1; omega
  rw [e, l]

theorem solve_correct (r c : Nat → Rat) (energy : Rat) (m : Nat) (p : ∀ k, k ≤ m → (solve r c energy k).power ≠ 0) :
    Solved r c energy m (solve r c energy m) := by
  induction m with
  | zero =>
    have h := p 0 (Nat.le_refl 0)
    simp only [solve] at h
    have q := Rat.div_mul_cancel (a := c 0) h
    refine ⟨by simp [solve], fun j hj => ?_, fun i hi => ?_, fun j hj => ?_, fun i hi => ?_, ?_⟩
    · have : j ≠ 0 := by omega
      simp [solve, this]
    · obtain rfl : i = 0 := by omega
      simp only [solve, up, like]; simp; try grind
    · have : j ≠ 0 := by omega
      simp [solve, this]
    · obtain rfl : i = 0 := by omega
      simp only [solve, up, like]; simp; grind
    · simp only [solve, up]; simp; try grind
  | succ m ih =>
    have s := ih fun k hk => p k (by omega)
    have h0 := p m (by omega)
    have h1 := p (m + 1) (Nat.le_refl _)
    simp only [solve] at h1 ⊢
    generalize solve r c energy m = z at s h0 h1 ⊢
    generalize hmiss : up (m + 1) (fun j => z.foretold j * r (m + 1 - j)) = miss at h1 ⊢
    generalize hturn : miss / z.power = turn at h1 ⊢
    have t : turn * z.power = miss := by rw [← hturn]; exact Rat.div_mul_cancel h0
    generalize hsum : up (m + 1) (fun j => z.weights j * r (m + 1 - j)) = sum
    generalize hpower : z.power * (1 - turn * turn) = power at h1 ⊢
    generalize hgain : (c (m + 1) - sum) / power = gain
    have g : gain * power = c (m + 1) - sum := by rw [← hgain]; exact Rat.div_mul_cancel h1
    -- the foretelling row, written without the bounds the script needs
    let a : Nat → Rat := fun j => z.foretold j - if 0 < j ∧ j ≤ m + 1 then turn * z.foretold (m + 1 - j) else 0
    have ha : ∀ j, j ≤ m + 1 → a j = z.foretold j - turn * z.foretold (m + 1 - j) := by
      intro j hj
      by_cases e : j = 0
      · subst e; simp only [a]; rw [s.short (m + 1 - 0) (by omega)]; simp; try grind
      · have : 0 < j ∧ j ≤ m + 1 := by omega
        simp [a, this]
    have lastLike : ∀ j, j < m + 1 → like r (m + 1) j = r (m + 1 - j) := by
      intro j hj; unfold like; congr 1; omega
    have old : ∀ i, i ≤ m + 1 → up (m + 2) (fun j => z.foretold j * like r i j)
        = if i = 0 then z.power else if i = m + 1 then miss else 0 := by
      intro i hi
      rw [up, s.short (m + 1) (by omega)]
      by_cases e : i = m + 1
      · subst e
        rw [up_congr (m + 1) (g := fun j => z.foretold j * r (m + 1 - j)) fun j hj => by rw [lastLike j hj], hmiss]
        simp; try grind
      · rw [s.row i (by omega)]; by_cases e0 : i = 0 <;> simp [e0, e] <;> try grind
    have new : ∀ i, i ≤ m + 1 → up (m + 2) (fun j => a j * like r i j) = if i = 0 then power else 0 := by
      intro i hi
      have o := old i hi
      have o' := old (m + 1 - i) (by omega)
      have b := row_turned r z.foretold (m + 1) i hi
      rw [up_congr (m + 2) (g := fun j => z.foretold j * like r i j + -turn * (z.foretold (m + 1 - j) * like r i j))
        fun j hj => by rw [ha j (by omega)]; grind, up_add, up_scale, b, o, o']
      by_cases e0 : i = 0
      · subst e0; simp; grind
      · by_cases e : i = m + 1
        · subst e; simp; grind
        · have : m + 1 - i ≠ 0 := by omega
          have : m + 1 - i ≠ m + 1 := by omega
          simp [*]; try grind
    have a0 : a 0 = 1 := by rw [ha 0 (by omega), s.first, s.short (m + 1 - 0) (by omega)]; grind
    let w : Nat → Rat := fun j => z.weights j + if j ≤ m + 1 then gain * a (m + 1 - j) else 0
    have hw : ∀ j, j ≤ m + 1 → w j = z.weights j + gain * a (m + 1 - j) := by
      intro j hj; simp [w, hj]
    have solved : ∀ i, i ≤ m + 1 → up (m + 2) (fun j => w j * like r i j) = c i := by
      intro i hi
      have b := row_turned r a (m + 1) i hi
      have n := new (m + 1 - i) (by omega)
      rw [up_congr (m + 2) (g := fun j => z.weights j * like r i j + gain * (a (m + 1 - j) * like r i j))
        fun j hj => by rw [hw j (by omega)]; grind, up_add, up_scale, b, n, up, s.none (m + 1) (by omega)]
      by_cases e : i = m + 1
      · subst e
        rw [up_congr (m + 1) (g := fun j => z.weights j * r (m + 1 - j)) fun j hj => by rw [lastLike j hj], hsum]
        simp; grind
      · have : m + 1 - i ≠ 0 := by omega
        rw [s.equations i (by omega)]; simp [this]; try grind
    refine ⟨a0, fun j hj => ?_, new, fun j hj => ?_, solved, ?_⟩
    · have : ¬(0 < j ∧ j ≤ m + 1) := by omega
      show a j = 0
      simp only [a, this]; rw [s.short j (by omega)]; simp; try grind
    · have : ¬ j ≤ m + 1 := by omega
      show w j = 0
      simp only [w, this]; rw [s.none j (by omega)]; simp; try grind
    · -- the row weighed with the wanted likeness is the gap
      have gap : up (m + 2) (fun j => a (m + 1 - j) * c j) = c (m + 1) - sum := by
        rw [up_congr (m + 2) (g := fun j => up (m + 2) fun i => w i * (a (m + 1 - j) * like r i j)) fun j hj => by
          rw [← solved j (by omega), ← up_scale]; exact up_congr _ fun i _ => by rw [like_comm r j i]; grind, up_swap]
        rw [up_congr (m + 2) (g := fun i => w i * if m + 1 - i = 0 then power else 0) fun i hi => by
          rw [up_scale, row_turned r a (m + 1) i (by omega), new (m + 1 - i) (by omega)]]
        rw [up_single _ (m + 1) (m + 2) (by omega) fun k hk ne => by
          have : m + 1 - k ≠ 0 := by omega
          simp [this]]
        rw [hw (m + 1) (Nat.le_refl _), s.none (m + 1) (by omega)]
        simp only [Nat.sub_self, a0, ite_true]; grind
      show z.left - gain * (c (m + 1) - sum) = energy - up (m + 2) fun j => w j * c j
      rw [up_congr (m + 2) (g := fun j => z.weights j * c j + gain * (a (m + 1 - j) * c j)) fun j hj => by
        rw [hw j (by omega)]; grind, up_add, up_scale, gap, up, s.none (m + 1) (by omega), s.left]
      grind

/-- No two rows of weights satisfy the same equations: the recursion can answer every right side, their difference too. -/
theorem only_one (r c : Nat → Rat) (energy : Rat) (m : Nat) (p : ∀ k, k ≤ m → (solve r c energy k).power ≠ 0)
    (v w : Nat → Rat) (hv : ∀ i, i ≤ m → up (m + 1) (fun j => v j * like r i j) = c i)
    (hw : ∀ i, i ≤ m → up (m + 1) (fun j => w j * like r i j) = c i) : ∀ j, j ≤ m → v j = w j := by
  let z : Nat → Rat := fun j => v j - w j
  have same : ∀ k, (solve r z 0 k).foretold = (solve r c energy k).foretold ∧
      (solve r z 0 k).power = (solve r c energy k).power := by
    intro k
    induction k with
    | zero => exact ⟨rfl, rfl⟩
    | succ k ih => simp only [solve, ih.1, ih.2]; exact ⟨trivial, trivial⟩
  have s := solve_correct r z 0 m fun k hk => by rw [(same k).2]; exact p k hk
  have none : ∀ i, i ≤ m → up (m + 1) (fun j => z j * like r i j) = 0 := by
    intro i hi
    rw [up_congr (m + 1) (g := fun j => v j * like r i j + -1 * (w j * like r i j)) fun j _ => by grind,
      up_add, up_scale, hv i hi, hw i hi]; grind
  have squares : up (m + 1) (fun j => z j * z j) = 0 := by
    rw [up_congr (m + 1) (g := fun j => up (m + 1) fun i => (solve r z 0 m).weights i * (z j * like r i j)) fun j hj => by
      have e := s.equations j (by omega)
      have : z j * z j = z j * up (m + 1) (fun i => (solve r z 0 m).weights i * like r j i) := by rw [e]
      rw [this, ← up_scale]; exact up_congr _ fun i _ => by rw [like_comm r j i]; grind, up_swap]
    rw [up_congr (m + 1) (g := fun _ => 0) fun i hi => by rw [up_scale, none i (by omega)]; grind, up_zero]
  intro j hj
  have := no_square z _ squares j (by omega)
  simp only [z] at this; grind

/-! ## What the weights do on the signals -/

/-- The sample `j` places before the moment `n`, silence before the first. -/
def past (x : Nat → Rat) (n j : Nat) : Rat := if j ≤ n then x (n - j) else 0

/-- The two lists of the script, for signals of `count` samples. -/
def own (x : Nat → Rat) (count lag : Nat) : Rat := up count fun n => x n * past x n lag
def cross (x d : Nat → Rat) (count lag : Nat) : Rat := up count fun n => d n * past x n lag

/-- What `taps` weights miss at the moment `n`, and the squares over all `count + taps - 1` moments at which a sample is held. -/
def error (x d w : Nat → Rat) (taps n : Nat) : Rat := d n - up taps fun j => w j * past x n j
def missed (x d w : Nat → Rat) (count taps : Nat) : Rat :=
  up (count + taps - 1) fun n => error x d w taps n * error x d w taps n

theorem alike (x : Nat → Rat) (count taps i j : Nat) (quiet : ∀ n, count ≤ n → x n = 0) (hi : i < taps) (hj : j < taps) :
    up (count + taps - 1) (fun n => past x n i * past x n j) = like (own x count) i j := by
  have half : ∀ i j, i ≤ j → j < taps →
      up (count + taps - 1) (fun n => past x n i * past x n j) = own x count (j - i) := by
    intro i j l h
    obtain ⟨k, hk⟩ : ∃ k, count + taps - 1 = i + k := ⟨count + taps - 1 - i, by omega⟩
    rw [hk, up_apart, up_congr i (g := fun _ => 0) fun n hn => by
      have : ¬ i ≤ n := by omega
      simp [past, this], up_zero]
    rw [up_congr k (g := fun n => x n * past x n (j - i)) fun n _ => by
      have a : past x (i + n) i = x n := by simp [past]
      have b : past x (i + n) j = past x n (j - i) := by
        unfold past
        by_cases e : j ≤ i + n
        · have e' : j - i ≤ n := by omega
          have : i + n - j = n - (j - i) := by omega
          simp [e, e', this]
        · have e' : ¬ j - i ≤ n := by omega
          simp [e, e']
      rw [a, b]]
    rw [up_silent _ count k (by omega) fun n hn => by rw [quiet n hn]; grind]
    unfold own; grind
  unfold like
  rcases Nat.le_total i j with l | l
  · rw [half i j l hj]; congr 1; omega
  · rw [up_congr _ (g := fun n => past x n j * past x n i) fun n _ => by grind, half j i l hi]; congr 1; omega

/-- The errors times the samples at one place are what the equation of that place lacks. -/
theorem error_against (x d w : Nat → Rat) (count taps i : Nat) (qx : ∀ n, count ≤ n → x n = 0)
    (qd : ∀ n, count ≤ n → d n = 0) (hi : i < taps) :
    up (count + taps - 1) (fun n => error x d w taps n * past x n i)
      = cross x d count i - up taps fun j => w j * like (own x count) i j := by
  rw [up_congr _ (g := fun n => d n * past x n i + -1 * up taps fun j => w j * (past x n i * past x n j)) fun n _ => by
    have := up_scale (past x n i) (fun j => w j * past x n j) taps
    rw [up_congr taps (f := fun j => w j * (past x n i * past x n j)) (g := fun j => past x n i * (w j * past x n j))
      fun j _ => by grind, this]
    unfold error; grind]
  rw [up_add, up_scale, up_swap, up_silent _ count _ (by omega) fun n hn => by rw [qd n hn]; grind]
  rw [up_congr taps (g := fun j => w j * like (own x count) i j) fun j hj => by
    rw [up_scale, alike x count taps i j qx hi hj]]
  unfold cross; grind

/-- The weights satisfy the equations of the two lists. -/
def Solution (x d w : Nat → Rat) (count taps : Nat) : Prop :=
  ∀ i, i < taps → up taps (fun j => w j * like (own x count) i j) = cross x d count i

theorem against_any (x d w v : Nat → Rat) (count taps : Nat) (qx : ∀ n, count ≤ n → x n = 0)
    (qd : ∀ n, count ≤ n → d n = 0) (s : Solution x d w count taps) :
    up (count + taps - 1) (fun n => error x d w taps n * up taps fun j => v j * past x n j) = 0 := by
  rw [up_congr _ (g := fun n => up taps fun j => v j * (error x d w taps n * past x n j)) fun n _ => by
    rw [← up_scale]; exact up_congr _ fun j _ => by grind, up_swap]
  rw [up_congr taps (g := fun _ => 0) fun j hj => by
    rw [up_scale, error_against x d w count taps j qx qd hj, s j hj]; grind, up_zero]

/-- The squared error of a solution, from the two lists alone. -/
theorem solution_missed (x d w : Nat → Rat) (count taps : Nat) (some : 0 < taps) (qx : ∀ n, count ≤ n → x n = 0)
    (qd : ∀ n, count ≤ n → d n = 0) (s : Solution x d w count taps) :
    missed x d w count taps = up count (fun n => d n * d n) - up taps fun j => w j * cross x d count j := by
  have z := against_any x d w w count taps qx qd s
  unfold missed
  rw [up_congr _ (g := fun n => (d n * d n + -1 * up taps fun j => w j * (d n * past x n j))
      + -1 * (error x d w taps n * up taps fun j => w j * past x n j)) fun n _ => by
    have := up_scale (d n) (fun j => w j * past x n j) taps
    rw [up_congr taps (f := fun j => w j * (d n * past x n j)) (g := fun j => d n * (w j * past x n j))
      fun j _ => by grind, this]
    unfold error; grind]
  rw [up_add, up_add, up_scale, up_scale, z, up_swap]
  rw [up_silent (fun n => d n * d n) count _ (by omega) fun n hn => by rw [qd n hn]; grind]
  rw [up_congr taps (g := fun j => w j * cross x d count j) fun j _ => by
    rw [up_scale, up_silent _ count _ (by omega) fun n hn => by rw [qd n hn]; grind]; rfl]
  grind

theorem missed_more (x d w v : Nat → Rat) (count taps : Nat) (qx : ∀ n, count ≤ n → x n = 0)
    (qd : ∀ n, count ≤ n → d n = 0) (s : Solution x d w count taps) :
    missed x d v count taps = missed x d w count taps + up (count + taps - 1) fun n =>
      (error x d v taps n - error x d w taps n) * (error x d v taps n - error x d w taps n) := by
  have a := against_any x d w w count taps qx qd s
  have b := against_any x d w v count taps qx qd s
  unfold missed
  rw [up_congr _ (g := fun n => (error x d w taps n * error x d w taps n
      + (error x d v taps n - error x d w taps n) * (error x d v taps n - error x d w taps n))
      + (2 * (error x d w taps n * up taps fun j => w j * past x n j)
        + -2 * (error x d w taps n * up taps fun j => v j * past x n j))) fun n _ => by
    have ev : error x d v taps n = d n - up taps fun j => v j * past x n j := rfl
    have ew : error x d w taps n = d n - up taps fun j => w j * past x n j := rfl
    rw [ev, ew]; grind]
  rw [up_add, up_add, up_add, up_scale, up_scale, a, b]; grind

theorem solution_best (x d w v : Nat → Rat) (count taps : Nat) (qx : ∀ n, count ≤ n → x n = 0)
    (qd : ∀ n, count ≤ n → d n = 0) (s : Solution x d w count taps) :
    missed x d w count taps ≤ missed x d v count taps := by
  have := missed_more x d w v count taps qx qd s
  have := up_squares (fun n => error x d v taps n - error x d w taps n) (count + taps - 1); grind

/-- The run of the script for `m + 1` weights. -/
def run (x d : Nat → Rat) (count m : Nat) : State :=
  solve (own x count) (cross x d count) (up count fun n => d n * d n) m

/-- No power on the way is 0; the script refuses long before one is. -/
def Fresh (x d : Nat → Rat) (count m : Nat) : Prop := ∀ k, k ≤ m → (run x d count k).power ≠ 0

theorem run_solution (x d : Nat → Rat) (count m : Nat) (f : Fresh x d count m) :
    Solution x d (run x d count m).weights count (m + 1) := fun i hi =>
  (solve_correct _ _ _ m f).equations i (by omega)

theorem run_best (x d : Nat → Rat) (count m : Nat) (f : Fresh x d count m) (qx : ∀ n, count ≤ n → x n = 0)
    (qd : ∀ n, count ≤ n → d n = 0) :
    (run x d count m).left = missed x d (run x d count m).weights count (m + 1) ∧
      ∀ v, missed x d (run x d count m).weights count (m + 1) ≤ missed x d v count (m + 1) := by
  have s := run_solution x d count m f
  refine ⟨?_, fun v => solution_best x d _ v count (m + 1) qx qd s⟩
  rw [solution_missed x d _ count (m + 1) (by omega) qx qd s]
  exact (solve_correct _ _ _ m f).left

/-- Weights that miss by as little are the same ones. -/
theorem run_only (x d v : Nat → Rat) (count m : Nat) (f : Fresh x d count m) (qx : ∀ n, count ≤ n → x n = 0)
    (qd : ∀ n, count ≤ n → d n = 0)
    (l : missed x d v count (m + 1) ≤ missed x d (run x d count m).weights count (m + 1)) :
    ∀ j, j ≤ m → v j = (run x d count m).weights j := by
  have s := run_solution x d count m f
  have e := missed_more x d _ v count (m + 1) qx qd s
  have n := up_squares (fun n => error x d v (m + 1) n - error x d (run x d count m).weights (m + 1) n) (count + (m + 1) - 1)
  have z := no_square (fun n => error x d v (m + 1) n - error x d (run x d count m).weights (m + 1) n) (count + (m + 1) - 1) (by grind)
  refine only_one _ (cross x d count) _ m f v _ (fun i hi => ?_) fun i hi => s i (by omega)
  have a := error_against x d v count (m + 1) i qx qd (by omega)
  have b := error_against x d (run x d count m).weights count (m + 1) i qx qd (by omega)
  rw [up_congr _ (g := fun n => error x d (run x d count m).weights (m + 1) n * past x n i) fun n hn => by
    have := z n hn
    have : error x d v (m + 1) n = error x d (run x d count m).weights (m + 1) n := by grind
    rw [this], b, s i (by omega)] at a
  grind

/-! ## The reference cases -/

/-- A list of whole numbers as a signal, silent after its end. -/
def signal (l : List Int) (n : Nat) : Rat := ((l.getD n 0 : Int) : Rat)
def fractions (nums dens : List Int) (n : Nat) : Rat := ((nums.getD n 0 : Int) : Rat) / ((dens.getD n 1 : Int) : Rat)

/-- What a case states: for these weights the errors have nothing in common with the samples at any place, and the
squared error is `left`. -/
def Answers (taps : Nat) (input wanted wNums wDens left : List Int) : Prop :=
  let x := signal input
  let d := signal wanted
  let w := fractions wNums wDens
  let n := input.length
  (0 < taps ∧ 0 < n ∧ wanted.length = n ∧ wNums.length = taps ∧ wDens.length = taps ∧ left.length = 2) ∧
    ((∀ v ∈ wDens, 0 < v) ∧ 0 < left.getD 1 0) ∧
    (∀ i, i < taps → up (n + taps - 1) (fun t => error x d w taps t * past x t i) = 0) ∧
    missed x d w n taps = fractions left (left.drop 1) 0

theorem signal_quiet (l : List Int) (n : Nat) (h : l.length ≤ n) : signal l n = 0 := by
  simp [signal, List.getD_eq_getElem?_getD, h]

/-- So where no power is 0 a case states the weights of `run` and its `left`. -/
theorem answers_run (m : Nat) (input wanted wNums wDens left : List Int)
    (a : Answers (m + 1) input wanted wNums wDens left) (f : Fresh (signal input) (signal wanted) input.length m) :
    (∀ j, j ≤ m → (run (signal input) (signal wanted) input.length m).weights j = fractions wNums wDens j) ∧
      (run (signal input) (signal wanted) input.length m).left = fractions left (left.drop 1) 0 := by
  obtain ⟨⟨_, _, same, _⟩, _, none, cost⟩ := a
  have qx : ∀ n, input.length ≤ n → signal input n = 0 := signal_quiet input
  have qd : ∀ n, input.length ≤ n → signal wanted n = 0 := fun n h => signal_quiet wanted n (by omega)
  have s : Solution (signal input) (signal wanted) (fractions wNums wDens) input.length (m + 1) := by
    intro i hi
    have e := error_against (signal input) (signal wanted) (fractions wNums wDens) input.length (m + 1) i qx qd hi
    rw [none i hi] at e; grind
  have b := run_best _ _ input.length m f qx qd
  have l := solution_best _ _ _ (run (signal input) (signal wanted) input.length m).weights input.length (m + 1) qx qd s
  have g := b.2 (fractions wNums wDens)
  refine ⟨fun j hj => (run_only _ _ _ input.length m f qx qd l j hj).symm, ?_⟩
  rw [b.1, ← cost]; exact Rat.le_antisymm g l

example : Answers 1 [1, 1] [2, 4] [3] [1] [2, 1] := by unfold Answers; decide +kernel

end Algoglyph.WienerFilter
