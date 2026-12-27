/-!
# Welch's method, in Lean 4

What `algorithm.rhai` rests on, exactly, in Lean 4 core (no Mathlib). A complex number is a pair of values of
a commutative ring, or of a field where something is divided, so everything holds for the real numbers as well
as for fractions. The sine and the cosine are not computed: `Roots ρ d` says what is asked of the turning
factors, that `ρ 0 = 1`, `ρ 1 = -1`, each `ρ (m + 1)` squared is `ρ m`, and all have length one. The numbers
`exp (-2πi / 2 ^ m)` are such a list; in fractions there is one only up to segments of four samples.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `loop_is_fft`: the script's reordering of the samples followed by its stages of butterflies, shortest first,
  gives the transform written as a recursion; `table_stride`: its one table of factors, read with a stride,
  holds the factors of every stage.
- `fft_is_dft`: that transform is the plain sum: value `k` is `x 0 + x 1 z + x 2 z² + …` at `z = ρ d ^ k`.
- `mirrored`: for real samples value `2 ^ d - k` is the mirror image of value `k`, of the same size.
- `energy_fft`: the energy of the whole transform is that of the values times their count.
- `one_sided`: so the first half with both its ends, all but the ends counted twice, holds the whole energy.
- `welch_power`: for every segment length, hop, window and count of segments, the density summed over the
  frequencies `rate / size` apart is the mean of the segments' energies under the window, each divided by the
  window's own energy. No power is lost or made.
- `starts_are`: the segments start at `0, hop, 2 hop, …`, `(count - size) / hop + 1` of them.
- `butterfly`: one butterfly doubles the energy of the two numbers it joins.
- The reference cases (`cases.lean`): every value of the density, exactly, for segments of two and of four
  samples, whose turning factors are 1 and -i.

Not proved:
- That the script's sines and cosines are such factors but for rounding, or anything else about rounding.
- How much averaging calms the estimate, which frequency a step calls the strongest, or that `algorithm.rhai`
  computes this model. A stage is modelled block by block; the script goes through the same butterflies, which
  do not touch each other, in another order and in place.
-/

namespace Algoglyph.WelchPsd

open Lean.Grind (CommRing Field Semiring)

attribute [local instance 50] Lean.Grind.Semiring.natCast

abbrev C (R : Type) := R × R

section Ring

variable {R : Type} [CommRing R]

def mul (a b : C R) : C R := (a.1 * b.1 - a.2 * b.2, a.1 * b.2 + a.2 * b.1)
def size (a : C R) : R := a.1 * a.1 + a.2 * a.2
def join (w a b : C R) : C R := (a.1 + (mul w b).1, a.2 + (mul w b).2)
def part (w a b : C R) : C R := (a.1 - (mul w b).1, a.2 - (mul w b).2)

theorem butterfly (w a b : C R) (unit : size w = 1) :
    size (join w a b) + size (part w a b) = 2 * (size a + size b) := by
  have turned : size (mul w b) = size w * size b := by unfold size mul; grind
  rw [unit] at turned
  unfold size join part at *; grind

def energy : List (C R) → R
  | [] => 0
  | v :: vs => size v + energy vs

theorem energy_append (a b : List (C R)) : energy (a ++ b) = energy a + energy b := by
  induction a with
  | nil => simp only [List.nil_append, energy]; grind
  | cons v a ih => simp only [List.cons_append, energy, ih]; grind

def evens : List (C R) → List (C R)
  | a :: _ :: r => a :: evens r
  | r => r
def odds : List (C R) → List (C R)
  | _ :: b :: r => b :: odds r
  | _ => []

/-- Both halves of a stage: the butterflies' sums and their differences, the turning factor moving on by one. -/
def sums (w : Nat → C R) : Nat → List (C R) → List (C R) → List (C R)
  | k, a :: as, b :: bs => join (w k) a b :: sums w (k + 1) as bs
  | _, _, _ => []
def differences (w : Nat → C R) : Nat → List (C R) → List (C R) → List (C R)
  | k, a :: as, b :: bs => part (w k) a b :: differences w (k + 1) as bs
  | _, _, _ => []

/-- The transform of `2 ^ depth` values; `w m k` is the factor of place `k` in the stage that joins to `2 ^ (m + 1)`. -/
def fft (w : Nat → Nat → C R) : Nat → List (C R) → List (C R)
  | 0, x => x
  | m + 1, x => let e := fft w m (evens x); let o := fft w m (odds x); sums (w m) 0 e o ++ differences (w m) 0 e o

theorem split (h : Nat) (x : List (C R)) (len : x.length = 2 * h) :
    (evens x).length = h ∧ (odds x).length = h ∧ energy (evens x) + energy (odds x) = energy x := by
  induction h generalizing x with
  | zero =>
    have : x = [] := List.length_eq_zero_iff.mp (by omega)
    subst this; exact ⟨rfl, rfl, by simp only [evens, odds, energy]; grind⟩
  | succ h ih =>
    match x, len with
    | a :: b :: r, len =>
      have ⟨p, q, s⟩ := ih r (by simp only [List.length_cons] at len; omega)
      refine ⟨by simp only [evens, List.length_cons, p], by simp only [odds, List.length_cons, q], ?_⟩
      simp only [evens, odds, energy]; grind

theorem stage_length (w : Nat → C R) (k : Nat) (e o : List (C R)) (same : e.length = o.length) :
    (sums w k e o).length = e.length ∧ (differences w k e o).length = e.length := by
  induction e generalizing k o with
  | nil => cases o with
    | nil => exact ⟨rfl, rfl⟩
    | cons => simp at same
  | cons a e ih => cases o with
    | nil => simp at same
    | cons b o =>
      have ⟨p, q⟩ := ih (k + 1) o (by simpa using same)
      exact ⟨by simp only [sums, List.length_cons, p], by simp only [differences, List.length_cons, q]⟩

theorem stage_energy (w : Nat → C R) (unit : ∀ k, size (w k) = 1) (k : Nat) (e o : List (C R))
    (same : e.length = o.length) :
    energy (sums w k e o) + energy (differences w k e o) = 2 * (energy e + energy o) := by
  induction e generalizing k o with
  | nil => cases o with
    | nil => simp only [sums, differences, energy]; grind
    | cons => simp at same
  | cons a e ih => cases o with
    | nil => simp at same
    | cons b o =>
      have s := ih (k + 1) o (by simpa using same)
      have := butterfly (w k) a b (unit k)
      simp only [sums, differences, energy]; grind

theorem length_fft (w : Nat → Nat → C R) (m : Nat) (x : List (C R)) (len : x.length = 2 ^ m) :
    (fft w m x).length = 2 ^ m := by
  induction m generalizing x with
  | zero => exact len
  | succ m ih =>
    have ⟨le, lo, _⟩ := split (2 ^ m) x (by rw [len, Nat.pow_succ]; omega)
    have ⟨ls, ld⟩ := stage_length (w m) 0 (fft w m (evens x)) (fft w m (odds x)) (by rw [ih _ le, ih _ lo])
    simp only [fft, List.length_append, ls, ld, ih _ le, Nat.pow_succ]; omega

theorem energy_fft (w : Nat → Nat → C R) (m : Nat) (unit : ∀ i, i < m → ∀ k, size (w i k) = 1) (x : List (C R))
    (len : x.length = 2 ^ m) : energy (fft w m x) = 2 ^ m * energy x := by
  induction m generalizing x with
  | zero => simp only [fft, Semiring.pow_zero]; grind
  | succ m ih =>
    have ⟨le, lo, parts⟩ := split (2 ^ m) x (by rw [len, Nat.pow_succ]; omega)
    have he := ih (fun i hi => unit i (by omega)) (evens x) le
    have ho := ih (fun i hi => unit i (by omega)) (odds x) lo
    have both := stage_energy (w m) (unit m (by omega)) 0 (fft w m (evens x)) (fft w m (odds x))
      (by rw [length_fft w m _ le, length_fft w m _ lo])
    simp only [fft, energy_append, both, he, ho, Semiring.pow_succ, ← parts]; grind

/-! ## The script's order and its stages -/

/-- One turn of the loop that fills `order`. -/
def grow (o : List Nat) (step : Nat) : List Nat := o ++ o.map (· + step)

/-- `order` for `2 ^ m` samples: the steps are half the size, a quarter, … and one. -/
def orderOf (m : Nat) : List Nat := ((List.range m).map fun i => 2 ^ (m - 1 - i)).foldl grow [0]

theorem grow_doubled (s o : List Nat) :
    (s.map (2 * ·)).foldl grow (o.map (2 * ·)) = (s.foldl grow o).map (2 * ·) := by
  induction s generalizing o with
  | nil => rfl
  | cons a s ih =>
    have : grow (o.map (2 * ·)) (2 * a) = (grow o a).map (2 * ·) := by
      simp only [grow, List.map_append, List.map_map]
      congr 1; apply List.map_congr_left; intro i _; simp only [Function.comp]; omega
    simp only [List.map_cons, List.foldl_cons, this, ih]

theorem order_succ (m : Nat) :
    orderOf (m + 1) = (orderOf m).map (2 * ·) ++ (orderOf m).map (fun i => 2 * i + 1) := by
  have steps : (List.range (m + 1)).map (fun i => 2 ^ (m + 1 - 1 - i)) =
      ((List.range m).map fun i => 2 ^ (m - 1 - i)).map (2 * ·) ++ [1] := by
    rw [List.range_succ, List.map_append, List.map_map]
    congr 1
    · apply List.map_congr_left
      intro i hi
      have hi := List.mem_range.1 hi
      have : m + 1 - 1 - i = (m - 1 - i) + 1 := by omega
      simp only [Function.comp, this, Nat.pow_succ]; omega
    · simp
  have g := grow_doubled ((List.range m).map fun i => 2 ^ (m - 1 - i)) [0]
  rw [orderOf, steps, List.foldl_append]
  simp only [List.map_cons, List.map_nil, Nat.mul_zero] at g
  rw [g]
  simp only [List.foldl_cons, List.foldl_nil, grow, List.map_map]
  rfl

theorem order_length (m : Nat) : (orderOf m).length = 2 ^ m := by
  induction m with
  | zero => rfl
  | succ m ih => simp only [order_succ, List.length_append, List.length_map, ih, Nat.pow_succ]; omega

/-- The samples in the order the butterflies want them. -/
def permute (m : Nat) (x : List (C R)) : List (C R) := (orderOf m).map fun i => x.getD i (0, 0)

theorem evens_get : (x : List (C R)) → (i : Nat) → (evens x).getD i (0, 0) = x.getD (2 * i) (0, 0)
  | [], _ => by simp [evens]
  | [a], i => by cases i <;> simp [evens]
  | a :: b :: r, 0 => by simp [evens]
  | a :: b :: r, i + 1 => by
    have := evens_get r i
    rw [show 2 * (i + 1) = 2 * i + 1 + 1 by omega]
    simpa [evens] using this

theorem odds_get : (x : List (C R)) → (i : Nat) → (odds x).getD i (0, 0) = x.getD (2 * i + 1) (0, 0)
  | [], _ => by simp [odds]
  | [a], i => by simp [odds]
  | a :: b :: r, 0 => by simp [odds]
  | a :: b :: r, i + 1 => by
    have := odds_get r i
    rw [show 2 * (i + 1) + 1 = 2 * i + 1 + 1 + 1 by omega]
    simpa [odds] using this

theorem permute_succ (m : Nat) (x : List (C R)) :
    permute (m + 1) x = permute m (evens x) ++ permute m (odds x) := by
  simp only [permute, order_succ, List.map_append, List.map_map, evens_get, odds_get]
  rfl

theorem permute_length (m : Nat) (x : List (C R)) : (permute m x).length = 2 ^ m := by
  simp [permute, order_length]

/-- One stage over `b` blocks of `2 h` values: in each, the first half meets the second. -/
def blocks (w : Nat → C R) (h : Nat) : Nat → List (C R) → List (C R)
  | 0, _ => []
  | b + 1, x => sums w 0 (x.take h) ((x.drop h).take h) ++ (differences w 0 (x.take h) ((x.drop h).take h) ++
      blocks w h b (x.drop (2 * h)))

/-- The first `n` stages for `2 ^ d` values: `width` is 1, 2, 4, …. -/
def passes (w : Nat → Nat → C R) (d n : Nat) (x : List (C R)) : List (C R) :=
  (List.range n).foldl (fun x i => blocks (w i) (2 ^ i) (2 ^ (d - 1 - i)) x) x

theorem blocks_length (w : Nat → C R) (h b : Nat) (x : List (C R)) (len : x.length = b * (2 * h)) :
    (blocks w h b x).length = b * (2 * h) := by
  induction b generalizing x with
  | zero => simp [blocks]
  | succ b ih =>
    rw [Nat.succ_mul] at len
    have ⟨p, q⟩ := stage_length w 0 (x.take h) ((x.drop h).take h)
      (by simp only [List.length_take, List.length_drop]; omega)
    have t : (x.take h).length = h := by simp only [List.length_take]; omega
    have i := ih (x.drop (2 * h)) (by simp only [List.length_drop]; omega)
    simp only [blocks, List.length_append, p, q, t, i]
    rw [Nat.succ_mul b]; omega

theorem blocks_append (w : Nat → C R) (h b c : Nat) (x y : List (C R)) (len : x.length = b * (2 * h)) :
    blocks w h (b + c) (x ++ y) = blocks w h b x ++ blocks w h c y := by
  induction b generalizing x with
  | zero =>
    have : x = [] := List.length_eq_zero_iff.mp (by omega)
    subst this; simp [blocks]
  | succ b ih =>
    rw [Nat.succ_mul] at len
    have t : (x ++ y).take h = x.take h := List.take_append_of_le_length (by omega)
    have u : ((x ++ y).drop h).take h = (x.drop h).take h := by
      rw [List.drop_append_of_le_length (by omega), List.take_append_of_le_length (by
        simp only [List.length_drop]; omega)]
    have v : (x ++ y).drop (2 * h) = x.drop (2 * h) ++ y := List.drop_append_of_le_length (by omega)
    rw [show b + 1 + c = (b + c) + 1 by omega]
    simp only [blocks, t, u, v, ih (x.drop (2 * h)) (by simp only [List.length_drop]; omega), List.append_assoc]

theorem two_blocks {m i : Nat} (h : i < m) : 2 ^ m = 2 ^ (m - 1 - i) * (2 * 2 ^ i) := by
  rw [← Nat.pow_succ', ← Nat.pow_add]; congr 1; omega

theorem passes_append (w : Nat → Nat → C R) (m n : Nat) (hn : n ≤ m) (x y : List (C R)) (hx : x.length = 2 ^ m)
    (hy : y.length = 2 ^ m) :
    passes w (m + 1) n (x ++ y) = passes w m n x ++ passes w m n y ∧ (passes w m n x).length = 2 ^ m ∧
      (passes w m n y).length = 2 ^ m := by
  induction n with
  | zero => exact ⟨rfl, hx, hy⟩
  | succ n ih =>
    obtain ⟨h₁, h₂, h₃⟩ := ih (by omega)
    have two := two_blocks (show n < m by omega)
    have k : 2 ^ (m + 1 - 1 - n) = 2 ^ (m - 1 - n) + 2 ^ (m - 1 - n) := by
      rw [show m + 1 - 1 - n = (m - 1 - n) + 1 by omega, Nat.pow_succ]; omega
    unfold passes at *
    simp only [List.range_succ, List.foldl_append, List.foldl_cons, List.foldl_nil, h₁, k]
    refine ⟨blocks_append _ _ _ _ _ _ (h₂.trans two), ?_, ?_⟩
    · rw [blocks_length _ _ _ _ (h₂.trans two)]; exact two.symm
    · rw [blocks_length _ _ _ _ (h₃.trans two)]; exact two.symm

theorem loop_is_fft (w : Nat → Nat → C R) (m : Nat) (x : List (C R)) (len : x.length = 2 ^ m) :
    passes w m m (permute m x) = fft w m x := by
  induction m generalizing x with
  | zero =>
    match x, len with
    | [a], _ => rfl
  | succ m ih =>
    have ⟨le, lo, _⟩ := split (2 ^ m) x (by rw [len, Nat.pow_succ]; omega)
    have ⟨h₁, h₂, h₃⟩ := passes_append w m m (Nat.le_refl m) _ _ (permute_length m (evens x))
      (permute_length m (odds x))
    rw [ih _ le] at h₁ h₂
    rw [ih _ lo] at h₁ h₃
    have last : passes w (m + 1) (m + 1) (permute (m + 1) x) =
        blocks (w m) (2 ^ m) (2 ^ (m + 1 - 1 - m)) (passes w (m + 1) m (permute (m + 1) x)) := by
      simp only [passes, List.range_succ, List.foldl_append, List.foldl_cons, List.foldl_nil]
    rw [last, permute_succ, h₁, show m + 1 - 1 - m = 0 by omega, Nat.pow_zero]
    have t : (fft w m (evens x) ++ fft w m (odds x)).take (2 ^ m) = fft w m (evens x) := by
      rw [← h₂]; exact List.take_left
    have u : (fft w m (evens x) ++ fft w m (odds x)).drop (2 ^ m) = fft w m (odds x) := by
      rw [← h₂]; exact List.drop_left
    have v : (fft w m (odds x)).take (2 ^ m) = fft w m (odds x) := List.take_of_length_le (by omega)
    simp only [blocks, t, u, v, List.append_nil, fft]

/-! ## The transform is the plain sum -/

theorem mul_comm (a b : C R) : mul a b = mul b a := by
  apply Prod.ext <;> simp only [mul] <;> grind
theorem mul_assoc (a b c : C R) : mul (mul a b) c = mul a (mul b c) := by
  apply Prod.ext <;> simp only [mul] <;> grind
theorem mul_one (a : C R) : mul a (1, 0) = a := by
  apply Prod.ext <;> simp only [mul] <;> grind
theorem one_mul (a : C R) : mul (1, 0) a = a := by rw [mul_comm, mul_one]
theorem size_mul (a b : C R) : size (mul a b) = size a * size b := by unfold size mul; grind

def pow (z : C R) : Nat → C R
  | 0 => (1, 0)
  | k + 1 => mul (pow z k) z

theorem pow_add (z : C R) (i k : Nat) : pow z (i + k) = mul (pow z i) (pow z k) := by
  induction k with
  | zero => rw [Nat.add_zero, pow, mul_one]
  | succ k ih => rw [← Nat.add_assoc, pow, ih, pow, mul_assoc]

theorem pow_square (z : C R) (k : Nat) : mul (pow z k) (pow z k) = pow (mul z z) k := by
  induction k with
  | zero => rw [pow, pow, mul_one]
  | succ k ih =>
    rw [pow, pow, ← ih, mul_assoc, ← mul_assoc z, mul_comm z (pow z k), mul_assoc, mul_assoc]

theorem size_pow (z : C R) (h : size z = 1) (k : Nat) : size (pow z k) = 1 := by
  induction k with
  | zero => simp only [pow, size]; grind
  | succ k ih => rw [pow, size_mul, ih, h]; grind

/-- What is asked of the turning factors for segments up to `2 ^ d`: `ρ m` stands for `exp (-2πi / 2 ^ m)`. -/
structure Roots (ρ : Nat → C R) (d : Nat) : Prop where
  one : ρ 0 = (1, 0)
  half : ρ 1 = (-1, 0)
  double : ∀ m, m < d → mul (ρ (m + 1)) (ρ (m + 1)) = ρ m
  unit : ∀ m, m ≤ d → size (ρ m) = 1

/-- The factors of the stage that joins to `2 ^ (m + 1)`. -/
def factors (ρ : Nat → C R) (m k : Nat) : C R := pow (ρ (m + 1)) k

/-- The script keeps the factors of the last stage only and reads them `half / width` apart. -/
theorem table_stride {ρ : Nat → C R} {d : Nat} (h : Roots ρ d) (m j k : Nat) (hd : m + j < d) :
    factors ρ (m + j) (k * 2 ^ j) = factors ρ m k := by
  induction j with
  | zero => rw [Nat.pow_zero, Nat.mul_one, Nat.add_zero]
  | succ j ih =>
    rw [← ih (by omega)]
    unfold factors
    rw [show k * 2 ^ (j + 1) = k * 2 ^ j + k * 2 ^ j by
      rw [Nat.pow_succ, ← Nat.mul_assoc]; omega, pow_add, pow_square,
      show m + (j + 1) + 1 = (m + j + 1) + 1 by omega, h.double _ (by omega)]

/-- Half way round is -1. -/
theorem half_way {ρ : Nat → C R} {d : Nat} (h : Roots ρ d) (m : Nat) (hm : m < d) :
    pow (ρ (m + 1)) (2 ^ m) = (-1, 0) := by
  induction m with
  | zero => rw [Nat.pow_zero, pow, pow, one_mul, h.half]
  | succ m ih =>
    rw [show 2 ^ (m + 1) = 2 ^ m + 2 ^ m by rw [Nat.pow_succ]; omega, pow_add, pow_square, h.double _ hm,
      ih (by omega)]

/-- All the way round is 1. -/
theorem all_round {ρ : Nat → C R} {d : Nat} (h : Roots ρ d) (m : Nat) (hm : m ≤ d) :
    pow (ρ m) (2 ^ m) = (1, 0) := by
  cases m with
  | zero => rw [Nat.pow_zero, pow, pow, one_mul, h.one]
  | succ m =>
    rw [show 2 ^ (m + 1) = 2 ^ m + 2 ^ m by rw [Nat.pow_succ]; omega, pow_add, half_way h m (by omega)]
    apply Prod.ext <;> simp only [mul] <;> grind

/-- The plain sum `x 0 + x 1 z + x 2 z² + …`. -/
def eval (z : C R) : List (C R) → C R
  | [] => (0, 0)
  | a :: x => join z a (eval z x)

theorem eval_split (z : C R) : (x : List (C R)) →
    eval z x = join z (eval (mul z z) (evens x)) (eval (mul z z) (odds x))
  | [] => by apply Prod.ext <;> simp only [eval, evens, odds, join, mul] <;> grind
  | [a] => by apply Prod.ext <;> simp only [eval, evens, odds, join, mul] <;> grind
  | a :: b :: r => by
    simp only [eval, evens, odds, eval_split z r]
    generalize eval (mul z z) (evens r) = e
    generalize eval (mul z z) (odds r) = o
    apply Prod.ext <;> simp only [join, mul] <;> grind

theorem sums_get (w : Nat → C R) (k i : Nat) (e o : List (C R)) (same : e.length = o.length) (hi : i < e.length) :
    (sums w k e o).getD i (0, 0) = join (w (k + i)) (e.getD i (0, 0)) (o.getD i (0, 0)) ∧
      (differences w k e o).getD i (0, 0) = part (w (k + i)) (e.getD i (0, 0)) (o.getD i (0, 0)) := by
  induction e generalizing k i o with
  | nil => simp at hi
  | cons a e ih => cases o with
    | nil => simp at same
    | cons b o => cases i with
      | zero => simp [sums, differences]
      | succ i =>
        have := ih (k + 1) i o (by simpa using same) (by simpa using hi)
        rw [show k + (i + 1) = k + 1 + i by omega]
        simpa [sums, differences] using this

theorem getD_left (a b : List (C R)) (i : Nat) (h : i < a.length) : (a ++ b).getD i (0, 0) = a.getD i (0, 0) := by
  rw [List.getD_eq_getElem?_getD, List.getD_eq_getElem?_getD, List.getElem?_append_left h]

theorem getD_right (a b : List (C R)) (i : Nat) (h : a.length ≤ i) :
    (a ++ b).getD i (0, 0) = b.getD (i - a.length) (0, 0) := by
  rw [List.getD_eq_getElem?_getD, List.getD_eq_getElem?_getD, List.getElem?_append_right h]

theorem fft_is_dft {ρ : Nat → C R} {d : Nat} (h : Roots ρ d) (m : Nat) (hm : m ≤ d) (x : List (C R))
    (len : x.length = 2 ^ m) (k : Nat) (hk : k < 2 ^ m) :
    (fft (factors ρ) m x).getD k (0, 0) = eval (pow (ρ m) k) x := by
  induction m generalizing x k with
  | zero =>
    match x, len with
    | [a], _ =>
      have : k = 0 := by rw [Nat.pow_zero] at hk; omega
      subst this
      simp only [fft, eval, List.getD_cons_zero]
      apply Prod.ext <;> simp only [join, mul] <;> grind
  | succ m ih =>
    have ⟨le, lo, _⟩ := split (2 ^ m) x (by rw [len, Nat.pow_succ]; omega)
    have ne := length_fft (factors ρ) m _ le
    have no := length_fft (factors ρ) m _ lo
    have ls := (stage_length (factors ρ m) 0 _ _ (ne.trans no.symm)).1
    have sq : ∀ i, mul (pow (ρ (m + 1)) i) (pow (ρ (m + 1)) i) = pow (ρ m) i := by
      intro i; rw [pow_square, h.double m (by omega)]
    rw [eval_split]
    simp only [fft]
    by_cases hh : k < 2 ^ m
    · rw [getD_left _ _ _ (by omega), (sums_get _ 0 k _ _ (ne.trans no.symm) (by omega)).1, sq,
        ih (by omega) _ le k hh, ih (by omega) _ lo k hh, Nat.zero_add]
      rfl
    · obtain ⟨i, rfl⟩ : ∃ i, k = i + 2 ^ m := ⟨k - 2 ^ m, by omega⟩
      have hi : i < 2 ^ m := by rw [Nat.pow_succ] at hk; omega
      rw [getD_right _ _ _ (by omega), ls, ne, Nat.add_sub_cancel,
        (sums_get _ 0 i _ _ (ne.trans no.symm) (by omega)).2, ih (by omega) _ le i hi, ih (by omega) _ lo i hi,
        Nat.zero_add, sq, pow_add, pow_add, half_way h m (by omega)]
      have : ∀ p : C R, mul p (-1, 0) = (-p.1, -p.2) := by
        intro p; apply Prod.ext <;> simp only [mul] <;> grind
      have back : mul (pow (ρ m) i) (pow (ρ m) (2 ^ m)) = pow (ρ m) i := by rw [all_round h m (by omega), mul_one]
      rw [back, this]
      generalize eval (pow (ρ m) i) (evens x) = e
      generalize eval (pow (ρ m) i) (odds x) = o
      unfold factors
      apply Prod.ext <;> simp only [join, part, mul] <;> grind

/-! ## Real samples: half the values tell all -/

/-- The mirror image. -/
def conj (a : C R) : C R := (a.1, -a.2)

theorem size_conj (a : C R) : size (conj a) = size a := by unfold size conj; grind

/-- Real samples as complex ones, `im` padded with zeros. -/
def real (x : List R) : List (C R) := x.map fun a => (a, 0)

theorem eval_conj (z : C R) (x : List R) : eval (conj z) (real x) = conj (eval z (real x)) := by
  induction x with
  | nil => apply Prod.ext <;> simp only [real, List.map_nil, eval, conj] <;> grind
  | cons a x ih =>
    simp only [real, List.map_cons, eval] at ih ⊢
    rw [ih]
    apply Prod.ext <;> simp only [join, mul, conj] <;> grind

theorem mirrored {ρ : Nat → C R} {d : Nat} (h : Roots ρ d) (x : List R) (len : x.length = 2 ^ d) (k : Nat)
    (h₀ : 0 < k) (hk : k < 2 ^ d) :
    (fft (factors ρ) d (real x)).getD (2 ^ d - k) (0, 0) = conj ((fft (factors ρ) d (real x)).getD k (0, 0)) := by
  have len' : (real x).length = 2 ^ d := by simpa [real] using len
  rw [fft_is_dft h d (Nat.le_refl d) _ len' _ (by omega), fft_is_dft h d (Nat.le_refl d) _ len' _ hk, ← eval_conj]
  congr 1
  have r : mul (pow (ρ d) (2 ^ d - k)) (pow (ρ d) k) = (1, 0) := by
    rw [← pow_add, Nat.sub_add_cancel (by omega), all_round h d (Nat.le_refl d)]
  have u := size_pow (ρ d) (h.unit d (Nat.le_refl d)) k
  have c : mul (pow (ρ d) k) (conj (pow (ρ d) k)) = (1, 0) := by
    unfold size at u; apply Prod.ext <;> simp only [mul, conj] <;> grind
  rw [← mul_one (pow (ρ d) (2 ^ d - k)), ← c, ← mul_assoc, r, one_mul]

/-- `f 0 + … + f (n - 1)`. -/
def sumTo (f : Nat → R) : Nat → R
  | 0 => 0
  | n + 1 => sumTo f n + f n

theorem sumTo_congr {f g : Nat → R} (n : Nat) (h : ∀ k, k < n → f k = g k) : sumTo f n = sumTo g n := by
  induction n with
  | zero => rfl
  | succ n ih => rw [sumTo, sumTo, ih fun k hk => h k (by omega), h n (by omega)]

theorem sumTo_front (f : Nat → R) (n : Nat) : sumTo f (n + 1) = f 0 + sumTo (fun k => f (k + 1)) n := by
  induction n with
  | zero => simp only [sumTo]; grind
  | succ n ih => rw [sumTo, ih, sumTo]; grind

theorem sumTo_add (f g : Nat → R) (n : Nat) : sumTo (fun k => f k + g k) n = sumTo f n + sumTo g n := by
  induction n with
  | zero => simp only [sumTo]; grind
  | succ n ih => rw [sumTo, ih, sumTo, sumTo]; grind

theorem sumTo_mul (f : Nat → R) (c : R) (n : Nat) : sumTo (fun k => f k * c) n = sumTo f n * c := by
  induction n with
  | zero => simp only [sumTo]; grind
  | succ n ih => rw [sumTo, ih, sumTo]; grind

theorem sumTo_beyond (f : Nat → R) (m n : Nat) : sumTo f (m + n) = sumTo f m + sumTo (fun k => f (m + k)) n := by
  induction n with
  | zero => simp only [sumTo, Nat.add_zero]; grind
  | succ n ih => rw [← Nat.add_assoc, sumTo, ih, sumTo]; grind

theorem sumTo_back (f : Nat → R) (n : Nat) : sumTo (fun k => f (n - 1 - k)) n = sumTo f n := by
  induction n with
  | zero => rfl
  | succ n ih =>
    rw [sumTo_front, sumTo, ← ih]
    have : sumTo (fun k => f (n + 1 - 1 - (k + 1))) n = sumTo (fun k => f (n - 1 - k)) n :=
      sumTo_congr n fun k _ => by rw [show n + 1 - 1 - (k + 1) = n - 1 - k by omega]
    rw [this]
    simp only [Nat.add_sub_cancel, Nat.sub_zero]; grind

theorem energy_sum (x : List (C R)) : energy x = sumTo (fun k => size (x.getD k (0, 0))) x.length := by
  induction x with
  | nil => rfl
  | cons a x ih =>
    rw [energy, ih, List.length_cons, sumTo_front]
    simp only [List.getD_cons_zero, List.getD_cons_succ]

/-- How often a frequency counts: the first and the last stand for themselves only. -/
def sides (half k : Nat) : R := if k = 0 ∨ k = half then 1 else 2

/-- A sum that reads the same from both ends, folded in the middle. -/
theorem folded (f : Nat → R) (h : Nat) (h₀ : 0 < h) (even : ∀ k, 0 < k → k < 2 * h → f (2 * h - k) = f k) :
    sumTo (fun k => sides h k * f k) (h + 1) = sumTo f (2 * h) := by
  obtain ⟨n, rfl⟩ : ∃ n, h = n + 1 := ⟨h - 1, by omega⟩
  have a : sumTo (fun k => sides (n + 1) k * f k) (n + 1 + 1) =
      f 0 + (sumTo (fun k => f (k + 1)) n + sumTo (fun k => f (k + 1)) n) + f (n + 1) := by
    rw [sumTo, sumTo_front, ← sumTo_add]
    have : sumTo (fun k => sides (n + 1) (k + 1) * f (k + 1)) n = sumTo (fun k => f (k + 1) + f (k + 1)) n :=
      sumTo_congr n fun k hk => by
        rw [sides, ite_eq_right (by omega)]; grind
    rw [this, sides, sides, ite_eq_left (.inl rfl), ite_eq_left (.inr rfl)]; grind
  have b : sumTo f (2 * (n + 1)) =
      f 0 + sumTo (fun k => f (k + 1)) n + f (n + 1) + sumTo (fun k => f (k + 1)) n := by
    rw [show 2 * (n + 1) = (n + 1 + 1) + n by omega, sumTo_beyond, sumTo, sumTo_front]
    have : sumTo (fun k => f (n + 1 + 1 + k)) n = sumTo (fun k => (fun i => f (i + 1)) (n - 1 - k)) n :=
      sumTo_congr n fun k hk => by
        have := even (n - 1 - k + 1) (by omega) (by omega)
        change f (n + 1 + 1 + k) = f (n - 1 - k + 1)
        rw [← this]; congr 1; omega
    rw [this, sumTo_back (fun i => f (i + 1))]
  rw [a, b]; grind

/-- The energy of real values. -/
def squares : List R → R
  | [] => 0
  | a :: x => a * a + squares x

theorem energy_real (x : List R) : energy (real x) = squares x := by
  induction x with
  | nil => rfl
  | cons a x ih =>
    simp only [real, List.map_cons, energy, squares] at ih ⊢
    rw [ih]; unfold size; grind

theorem one_sided {ρ : Nat → C R} {m : Nat} (h : Roots ρ (m + 1)) (x : List R) (len : x.length = 2 ^ (m + 1)) :
    sumTo (fun k => sides (2 ^ m) k * size ((fft (factors ρ) (m + 1) (real x)).getD k (0, 0))) (2 ^ m + 1) =
      2 ^ (m + 1) * squares x := by
  have len' : (real x).length = 2 ^ (m + 1) := by simpa [real] using len
  have two : 2 ^ (m + 1) = 2 * 2 ^ m := Nat.pow_succ'
  rw [folded (fun k => size ((fft (factors ρ) (m + 1) (real x)).getD k (0, 0))) (2 ^ m) (Nat.two_pow_pos m),
    ← energy_real, ← energy_fft (factors ρ) (m + 1) (fun i hi k => size_pow _ (h.unit _ (by omega)) k) _ len',
    energy_sum, length_fft _ _ _ len', two]
  intro k h₀ hk
  simp only [← two]
  rw [mirrored h x len k h₀ (by omega), size_conj]

/-- The sizes of the first half of one weighted segment's transform, its middle included. -/
def periodogram (w : Nat → Nat → C R) (depth : Nat) (window samples : List R) : List R :=
  ((fft w depth (List.zipWith (fun w x => (w * x, 0)) window samples)).take (2 ^ depth / 2 + 1)).map size

/-- `energy` in the script: that of the window. -/
def windowEnergy (window : List R) : R := window.foldl (fun s w => s + w * w) 0

theorem window_squares (window : List R) : windowEnergy window = squares window := by
  have : ∀ s : R, window.foldl (fun s w => s + w * w) s = s + squares window := by
    induction window with
    | nil => intro s; simp only [List.foldl_nil, squares]; grind
    | cons a x ih => intro s; rw [List.foldl_cons, ih, squares]; grind
  rw [windowEnergy, this]; grind

/-- One segment under the window. -/
def weighed (window samples : List R) : List R := List.zipWith (· * ·) window samples

theorem periodogram_power {ρ : Nat → C R} {m : Nat} (h : Roots ρ (m + 1)) (window samples : List R)
    (hw : window.length = 2 ^ (m + 1)) (hs : 2 ^ (m + 1) ≤ samples.length) :
    sumTo (fun k => sides (2 ^ m) k * (periodogram (factors ρ) (m + 1) window samples).getD k 0) (2 ^ m + 1) =
      2 ^ (m + 1) * squares (weighed window samples) := by
  have half : 2 ^ (m + 1) / 2 = 2 ^ m := by rw [Nat.pow_succ]; omega
  have len : (weighed window samples).length = 2 ^ (m + 1) := by
    simp only [weighed, List.length_zipWith]; omega
  have re : List.zipWith (fun w x => ((w * x, 0) : C R)) window samples = real (weighed window samples) := by
    simp only [real, weighed, List.map_zipWith]
  rw [← one_sided h _ len]
  apply sumTo_congr
  intro k hk
  congr 1
  have lf := length_fft (factors ρ) (m + 1) (real (weighed window samples)) (by simpa [real] using len)
  have hk' : k < (fft (factors ρ) (m + 1) (real (weighed window samples))).length := by
    have := Nat.two_pow_pos m
    rw [lf, Nat.pow_succ]; omega
  rw [periodogram, half, re]
  simp only [List.getD_eq_getElem?_getD, List.getElem?_map, List.getElem?_take_of_lt hk,
    List.getElem?_eq_getElem hk', Option.map_some, Option.getD_some]

end Ring

/-! ## The segments and the density -/

/-- The loop over the segments: the places where one starts. `left` bounds the turns; `count + 1` is enough. -/
def starts (size hop count : Nat) (start : Nat) : Nat → List Nat
  | 0 => []
  | left + 1 => if start + size ≤ count then start :: starts size hop count (start + hop) left else []

theorem starts_from (size hop count : Nat) (hh : 0 < hop) (left start : Nat) (hl : count < start + left) :
    starts size hop count start left =
      (List.range (if start + size ≤ count then (count - size - start) / hop + 1 else 0)).map (start + · * hop) := by
  induction left generalizing start with
  | zero => rw [ite_eq_right (by omega)]; rfl
  | succ left ih =>
    rw [starts]
    by_cases h : start + size ≤ count
    · rw [ite_eq_left h, ite_eq_left h, ih _ (by omega), List.range_succ_eq_map, List.map_cons, List.map_map]
      congr 1
      · omega
      · have e : (if start + hop + size ≤ count then (count - size - (start + hop)) / hop + 1 else 0) =
            (count - size - start) / hop := by
          by_cases h' : start + hop + size ≤ count
          · rw [ite_eq_left h', show count - size - start = (count - size - (start + hop)) + hop by omega,
              Nat.add_div_right _ hh]
          · rw [ite_eq_right h', Nat.div_eq_of_lt (by omega)]
        rw [e]
        apply List.map_congr_left
        intro i _
        simp only [Function.comp, Nat.succ_mul]; omega
    · rw [ite_eq_right h, ite_eq_right h]; rfl

theorem starts_are (size hop count : Nat) (hh : 0 < hop) (hs : size ≤ count) :
    starts size hop count 0 (count + 1) = (List.range ((count - size) / hop + 1)).map (· * hop) := by
  rw [starts_from size hop count hh _ _ (by omega), ite_eq_left (by omega)]
  simp

section Field

variable {R : Type} [Field R]

/-- The density of every frequency: the segments' sizes added up, over the rate, the window's energy and the count;
all but the first and the last stand for two frequencies, one below zero. -/
def densityWith (w : Nat → Nat → C R) (depth hop count : Nat) (rate : R) (window samples : List R) : List R :=
  let half := 2 ^ depth / 2
  let all := (List.range count).map fun k => periodogram w depth window (samples.drop (k * hop))
  let power := windowEnergy window
  (List.range (half + 1)).map fun k =>
    sides half k * (all.foldl (fun s p => s + p.getD k 0) 0) / (rate * power * (count : R))

def listSum : List R → R
  | [] => 0
  | a :: x => a + listSum x

theorem listSum_range (f : Nat → R) (n : Nat) : listSum ((List.range n).map f) = sumTo f n := by
  have app : ∀ a b : List R, listSum (a ++ b) = listSum a + listSum b := by
    intro a b
    induction a with
    | nil => simp only [List.nil_append, listSum]; grind
    | cons c a ih => simp only [List.cons_append, listSum, ih]; grind
  induction n with
  | zero => rfl
  | succ n ih =>
    rw [List.range_succ, List.map_append, app, ih, sumTo]
    simp only [List.map_cons, List.map_nil, listSum]; grind

/-- The energy of segment `k` under the window, over the window's own. -/
def segmentPower (hop : Nat) (window samples : List R) (k : Nat) : R :=
  squares (weighed window (samples.drop (k * hop))) / windowEnergy window

theorem welch_power {ρ : Nat → C R} {m : Nat} (h : Roots ρ (m + 1)) (hop count : Nat) (rate : R)
    (window samples : List R) (hw : window.length = 2 ^ (m + 1))
    (hs : ∀ k, k < count → k * hop + 2 ^ (m + 1) ≤ samples.length)
    (rate_ne : rate ≠ 0) (two_ne : (2 : R) ≠ 0) :
    listSum ((densityWith (factors ρ) (m + 1) hop count rate window samples).map
        (fun d => d * rate / 2 ^ (m + 1))) =
      sumTo (segmentPower hop window samples) count / count := by
  have half : 2 ^ (m + 1) / 2 = 2 ^ m := by rw [Nat.pow_succ]; omega
  have size_ne : (2 : R) ^ (m + 1) ≠ 0 := fun z => two_ne (Lean.Grind.Field.of_pow_eq_zero _ _ z)
  -- the segments added up at one frequency
  have at_k : ∀ k, ((List.range count).map fun s => periodogram (factors ρ) (m + 1) window
      (samples.drop (s * hop))).foldl (fun s p => s + p.getD k 0) 0 =
      sumTo (fun s => (periodogram (factors ρ) (m + 1) window (samples.drop (s * hop))).getD k 0) count := by
    intro k
    clear hs
    induction count with
    | zero => rfl
    | succ n ih =>
      rw [List.range_succ, List.map_append, List.foldl_append, ih, sumTo]
      rfl
  -- and at all of them
  have all : ∀ n, n ≤ count → sumTo (fun k => sides (2 ^ m) k * sumTo (fun s =>
      (periodogram (factors ρ) (m + 1) window (samples.drop (s * hop))).getD k 0) n) (2 ^ m + 1) =
      2 ^ (m + 1) * sumTo (fun s => squares (weighed window (samples.drop (s * hop)))) n := by
    intro n hn
    induction n with
    | zero =>
      have : ∀ j, sumTo (fun k => sides (2 ^ m) k * (0 : R)) j = 0 := by
        intro j; rw [sumTo_mul]; grind
      simp only [sumTo] at this ⊢
      rw [this]; grind
    | succ n ih =>
      have p := periodogram_power h window (samples.drop (n * hop)) hw (by
        have := hs n (by omega); simp only [List.length_drop]; omega)
      have : ∀ k, sides (2 ^ m) k * sumTo (fun s =>
          (periodogram (factors ρ) (m + 1) window (samples.drop (s * hop))).getD k 0) (n + 1) =
          sides (2 ^ m) k * sumTo (fun s =>
            (periodogram (factors ρ) (m + 1) window (samples.drop (s * hop))).getD k 0) n +
          sides (2 ^ m) k * (periodogram (factors ρ) (m + 1) window (samples.drop (n * hop))).getD k 0 := by
        intro k; rw [sumTo]; grind
      rw [sumTo_congr _ fun k _ => this k, sumTo_add, ih (by omega), p]
      conv => rhs; rw [sumTo]
      grind
  have scaled : ∀ v : R, v / (rate * windowEnergy window * (count : R)) * rate / 2 ^ (m + 1) =
      v * ((windowEnergy window)⁻¹ * (count : R)⁻¹ * ((2 : R) ^ (m + 1))⁻¹) := by
    intro v
    simp only [Lean.Grind.Field.div_eq_mul_inv, Lean.Grind.Field.inv_mul]
    have := Lean.Grind.Field.inv_mul_cancel rate_ne
    generalize ((2 : R) ^ (m + 1))⁻¹ = s
    generalize (windowEnergy window)⁻¹ = e
    generalize (count : R)⁻¹ = c
    generalize rate⁻¹ = q at *
    grind
  have share : sumTo (segmentPower hop window samples) count =
      sumTo (fun s => squares (weighed window (samples.drop (s * hop)))) count * (windowEnergy window)⁻¹ := by
    rw [← sumTo_mul]
    exact sumTo_congr _ fun k _ => by rw [segmentPower, Lean.Grind.Field.div_eq_mul_inv]
  simp only [densityWith, half, List.map_map, Function.comp_def, listSum_range]
  rw [sumTo_congr _ fun k _ => scaled _, sumTo_mul]
  simp only [at_k]
  rw [all count (Nat.le_refl _), share, Lean.Grind.Field.div_eq_mul_inv]
  have := Lean.Grind.Field.inv_mul_cancel size_ne
  generalize ((2 : R) ^ (m + 1))⁻¹ = s at *
  generalize (2 : R) ^ (m + 1) = t at *
  grind

end Field

/-! ## The reference cases -/

/-- The turning factors of segments of two and of four samples: 1, and -i in the second place. -/
def quarter (_ k : Nat) : C Rat := if k = 0 then (1, 0) else (0, -1)

/-- 1, -1 and -i. -/
def quarterRoots : Nat → C Rat
  | 0 => (1, 0)
  | 1 => (-1, 0)
  | _ => (0, -1)

theorem quarter_roots : Roots quarterRoots 2 where
  one := rfl
  half := rfl
  double := by decide +kernel
  unit := by decide +kernel

/-- So what is proved above is about the very factors the cases are computed with. -/
theorem quarter_factors : ∀ m, m < 2 → ∀ k, k < 2 ^ m → quarter m k = factors quarterRoots m k := by
  decide +kernel

/-- The density of fractions, for segments of two and of four samples. -/
def density (depth hop count : Nat) (rate : Rat) (window samples : List Rat) : List Rat :=
  densityWith quarter depth hop count rate window samples

/-- What a case states: the depth, the hop, the count of segments, the rate, the window in halves, whole samples, and the
density as fractions. -/
def Answers (depth hop count : Nat) (rate : Int) (halves samples nums dens : List Int) : Prop :=
  (0 < hop ∧ 0 < count ∧ 0 < rate ∧ nums.length = dens.length ∧ ∀ d ∈ dens, 0 < d) ∧
  density depth hop count (rate : Rat) (halves.map fun (v : Int) => (v : Rat) / 2) (samples.map fun (v : Int) => (v : Rat))
    = List.zipWith (fun (n d : Int) => (n : Rat) / (d : Rat)) nums dens

example : Answers 1 2 2 1 [2, 2] [1, 1, 3, 1] [5, 1] [1, 1] := by unfold Answers; decide +kernel

end Algoglyph.WelchPsd
