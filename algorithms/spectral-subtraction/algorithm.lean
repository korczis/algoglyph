/-!
# Spectral subtraction, in Lean 4

The arithmetic of `algorithm.rhai` in Lean 4 core (no Mathlib), without rounding. `run` cuts the signal into
frames under a window, transforms each, takes the noise from the frames of the quiet start, weakens every frequency by
the gain it works out from that noise, transforms back and adds up the halves that overlap. It returns the noise and
the values; the script also refuses unfit requests and lists the energy of every frame. It is stated over any ordered
field, so it holds for the real numbers. What such a field may lack is given to it: the turning factors, the
window and `mag`, the size of a complex number. `Sized mag` says that it is one: not negative, and its square is the
sum of the squares of both parts. `Roots ρ d` says what is asked of the turning factors, that `ρ 0 = 1`,
`ρ 1 = -1`, each `ρ (m + 1)` squared is `ρ m`, and all have length one, as `exp (-2πi / 2 ^ m)` has. In fractions
there are such factors for frames of two and of four samples only.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `run_length`: the run returns as many values as there are samples, also for an odd count.
- `run_untouched`: with `over` at 0 it gives every signal back, exactly: for every frame length that is a power of two
  and every length of signal, from the first frame, which starts half a frame early, to the last, which is cut off at
  the end. `padded_identity` is the same for any gains that are all one.
- `run_gains`: whatever noise the run finds, no frequency is weakened below the floor and none made stronger.
  `subtracted`: where the floor is not reached, what is left of the size is the size less the noise taken `over` times.
- `run_floor`: what it takes away. Where a signal nowhere stands out of the noise that was found, by more than the
  floor leaves, it comes out as the floor's share of itself, every sample of it, for every length of frame and signal.
  `click_taken`: a single click in the middle of a signal that is all quiet start is such a signal from `over` 1 on.
- `noise_is`: the noise is, frequency by frequency, the mean size of the plain sums over the frames of the quiet start,
  which lie half a frame apart from the first sample on and end within it.
- `weakened`: a frequency is multiplied by one number that is not negative, its real and its imaginary part alike, so
  its phase stays; it and its mirror image get the same number.
- `frame_not_louder`: so what a frame gives back has no more energy than the frame had under its window.
- `there_and_back`: the backward transform of the forward one is the values times their count. `fft_is_dft`: the
  transform by butterflies is the plain sum. `before_is_energy`: `before` is the energy of the frame under its window.
- `froms_are`: the frames start half a frame apart, `(count + half - 1) / half + 1` of them.
- `hann_halves`: the window's halves add up to one, given that the cosine changes its sign after half a frame.
- `quarter_roots`: 1, -1 and -i are such factors for frames of four.
- The reference cases (`cases.lean`): what `run` returns for them, the noise and every value, exactly.

Not proved:
- That the script's sines, cosines and roots are such numbers but for rounding, or anything else about rounding.
- What is left of a signal that stands out of the noise at some frequencies only, beyond the bounds above, that a voice
  survives, or how much noise is left of a random one. `after` is not in `run`.
- That `algorithm.rhai` computes this model. The transform's stages are modelled as a recursion; the script swaps
  the samples into place and runs the stages in a loop.
-/

namespace Algoglyph.SpectralSubtraction

/-! ## The transform -/

namespace Transform

open Lean.Grind (CommRing Field Semiring)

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

/-! ## There and back -/

def cadd (a b : C R) : C R := (a.1 + b.1, a.2 + b.2)

def csum (f : Nat → C R) : Nat → C R
  | 0 => (0, 0)
  | n + 1 => cadd (csum f n) (f n)

theorem csum_congr {f g : Nat → C R} (n : Nat) (h : ∀ k, k < n → f k = g k) : csum f n = csum g n := by
  induction n with
  | zero => rfl
  | succ n ih => rw [csum, csum, ih fun k hk => h k (by omega), h n (by omega)]

theorem csum_front (f : Nat → C R) (n : Nat) : csum f (n + 1) = cadd (f 0) (csum (fun k => f (k + 1)) n) := by
  induction n with
  | zero => apply Prod.ext <;> simp only [csum, cadd] <;> grind
  | succ n ih => rw [csum, ih, csum]; apply Prod.ext <;> simp only [cadd] <;> grind

theorem csum_add (f g : Nat → C R) (n : Nat) : csum (fun k => cadd (f k) (g k)) n = cadd (csum f n) (csum g n) := by
  induction n with
  | zero => apply Prod.ext <;> simp only [csum, cadd] <;> grind
  | succ n ih => rw [csum, ih, csum, csum]; apply Prod.ext <;> simp only [cadd] <;> grind

theorem csum_mul (c : C R) (f : Nat → C R) (n : Nat) : csum (fun k => mul c (f k)) n = mul c (csum f n) := by
  induction n with
  | zero => apply Prod.ext <;> simp only [csum, mul] <;> grind
  | succ n ih => rw [csum, ih, csum]; apply Prod.ext <;> simp only [cadd, mul] <;> grind

theorem csum_beyond (f : Nat → C R) (m n : Nat) : csum f (m + n) = cadd (csum f m) (csum (fun k => f (m + k)) n) := by
  induction n with
  | zero => apply Prod.ext <;> simp only [csum, cadd, Nat.add_zero] <;> grind
  | succ n ih => rw [← Nat.add_assoc, csum, ih, csum]; apply Prod.ext <;> simp only [cadd] <;> grind

theorem eval_sum (u : C R) (x : List (C R)) :
    eval u x = csum (fun k => mul (x.getD k (0, 0)) (pow u k)) x.length := by
  induction x with
  | nil => rfl
  | cons a x ih =>
    rw [eval, ih, List.length_cons, csum_front]
    have : csum (fun k => mul ((a :: x).getD (k + 1) (0, 0)) (pow u (k + 1))) x.length =
        mul u (csum (fun k => mul (x.getD k (0, 0)) (pow u k)) x.length) := by
      rw [← csum_mul]
      apply csum_congr; intro k _
      rw [List.getD_cons_succ, pow, ← mul_assoc, mul_comm]
    rw [this, List.getD_cons_zero, pow, mul_one]
    rfl

theorem pow_one (k : Nat) : pow ((1, 0) : C R) k = (1, 0) := by
  induction k with
  | zero => rfl
  | succ k ih => rw [pow, ih, mul_one]

theorem pow_pow (z : C R) (a b : Nat) : pow (pow z a) b = pow z (a * b) := by
  induction b with
  | zero => rfl
  | succ b ih => rw [pow, ih, Nat.mul_succ, pow_add]

theorem pow_mul (a b : C R) (k : Nat) : pow (mul a b) k = mul (pow a k) (pow b k) := by
  induction k with
  | zero => rw [pow, pow, pow, mul_one]
  | succ k ih =>
    rw [pow, pow, pow, ih]
    apply Prod.ext <;> simp only [mul] <;> grind

theorem pow_conj (z : C R) (k : Nat) : pow (conj z) k = conj (pow z k) := by
  induction k with
  | zero => apply Prod.ext <;> simp only [pow, conj] <;> grind
  | succ k ih => rw [pow, ih, pow]; apply Prod.ext <;> simp only [mul, conj] <;> grind

/-- The factors turned the other way, for a sign of 1. -/
theorem back_roots {ρ : Nat → C R} {d : Nat} (h : Roots ρ d) : Roots (fun m => conj (ρ m)) d where
  one := by simp only [h.one]; apply Prod.ext <;> simp only [conj] <;> grind
  half := by simp only [h.half]; apply Prod.ext <;> simp only [conj] <;> grind
  double m hm := by
    have := h.double m hm
    simp only [← this]
    apply Prod.ext <;> simp only [conj, mul] <;> grind
  unit m hm := by rw [size_conj]; exact h.unit m hm

theorem geo_double (z : C R) (n : Nat) :
    csum (pow z) (n + n) = mul (csum (pow z) n) (cadd (1, 0) (pow z n)) := by
  rw [csum_beyond]
  have : csum (fun k => pow z (n + k)) n = mul (pow z n) (csum (pow z) n) := by
    rw [← csum_mul]; exact csum_congr n fun k _ => pow_add z n k
  rw [this]
  apply Prod.ext <;> simp only [cadd, mul] <;> grind

theorem geo_one (m : Nat) : csum (pow ((1, 0) : C R)) (2 ^ m) = ((2 : R) ^ m, 0) := by
  induction m with
  | zero => rw [Nat.pow_zero, Semiring.pow_zero]; apply Prod.ext <;> simp only [csum, pow, cadd] <;> grind
  | succ m ih =>
    rw [show 2 ^ (m + 1) = 2 ^ m + 2 ^ m by rw [Nat.pow_succ]; omega, geo_double, ih, pow_one]
    apply Prod.ext <;> simp only [mul, cadd, Semiring.pow_succ] <;> grind

theorem pow_minus (s : Nat) : pow ((-1, 0) : C R) (2 * s) = (1, 0) := by
  rw [← pow_pow]
  have : pow ((-1, 0) : C R) 2 = (1, 0) := by
    apply Prod.ext <;> simp only [pow, mul] <;> grind
  rw [this, pow_one]

/-- The powers of a turning factor that does not come round add up to nothing. -/
theorem geo_zero {ρ : Nat → C R} {d : Nat} (h : Roots ρ d) (m : Nat) (hm : m ≤ d) (t : Nat) (ht : ¬ 2 ^ m ∣ t) :
    csum (pow (pow (ρ m) t)) (2 ^ m) = (0, 0) := by
  induction m generalizing t with
  | zero => simp at ht
  | succ m ih =>
    have e : pow (pow (ρ (m + 1)) t) (2 ^ m) = pow (-1, 0) t := by
      rw [pow_pow, Nat.mul_comm, ← pow_pow, half_way h m (by omega)]
    rw [show 2 ^ (m + 1) = 2 ^ m + 2 ^ m by rw [Nat.pow_succ]; omega, geo_double, e]
    rcases Nat.mod_two_eq_zero_or_one t with p | p
    · obtain ⟨s, rfl⟩ : ∃ s, t = 2 * s := ⟨t / 2, by omega⟩
      have down : pow (ρ (m + 1)) (2 * s) = pow (ρ m) s := by
        rw [show 2 * s = s + s by omega, pow_add, pow_square, h.double m (by omega)]
      rw [down, ih (by omega) s fun ⟨c, hc⟩ => ht ⟨c, by rw [hc, Nat.pow_succ]; grind⟩]
      apply Prod.ext <;> simp only [mul] <;> grind
    · obtain ⟨s, rfl⟩ : ∃ s, t = 2 * s + 1 := ⟨t / 2, by omega⟩
      rw [show pow ((-1, 0) : C R) (2 * s + 1) = mul (pow (-1, 0) (2 * s)) (-1, 0) from rfl, pow_minus]
      apply Prod.ext <;> simp only [mul, cadd] <;> grind

/-- What is left when the sums over the values and over the frequencies change places. -/
def pick (G : Nat → C R) : List (C R) → Nat → C R
  | [], _ => (0, 0)
  | a :: x, s => cadd (mul a (G s)) (pick G x (s + 1))

theorem swapped (r u : C R) (n : Nat) (x : List (C R)) (s : Nat) :
    csum (fun k => mul (mul (pow r (s * k)) (eval (pow r k) x)) (pow u k)) n =
      pick (fun s => csum (pow (mul (pow r s) u)) n) x s := by
  induction x generalizing s with
  | nil =>
    have : ∀ k, mul (mul (pow r (s * k)) (eval (pow r k) [])) (pow u k) = mul (0, 0) (pow u k) := by
      intro k; congr 1; apply Prod.ext <;> simp only [eval, mul] <;> grind
    rw [csum_congr n fun k _ => this k, csum_mul, pick]
    apply Prod.ext <;> simp only [mul] <;> grind
  | cons a x ih =>
    rw [pick, ← ih (s + 1), ← csum_mul, ← csum_add]
    apply csum_congr; intro k _
    rw [pow_mul, pow_pow, Nat.succ_mul, pow_add, eval]
    generalize pow r (s * k) = p
    generalize pow r k = q
    generalize pow u k = v
    generalize eval q x = e
    apply Prod.ext <;> simp only [join, cadd, mul] <;> grind

theorem picked (G : Nat → C R) (c : C R) (n i : Nat) (hG : ∀ s, s < n → G s = if s = i then c else (0, 0))
    (x : List (C R)) (s : Nat) (hs : s + x.length ≤ n) :
    pick G x s = if s ≤ i then mul c (x.getD (i - s) (0, 0)) else (0, 0) := by
  induction x generalizing s with
  | nil =>
    rw [pick]
    split
    · apply Prod.ext <;> simp [mul] <;> grind
    · rfl
  | cons a x ih =>
    rw [List.length_cons] at hs
    rw [pick, ih (s + 1) (by omega), hG s (by omega)]
    rcases Nat.lt_trichotomy s i with l | rfl | l
    · rw [ite_eq_right (by omega), ite_eq_left (by omega), ite_eq_left (by omega), show i - s = (i - (s + 1)) + 1 by omega,
        List.getD_cons_succ]
      apply Prod.ext <;> simp only [cadd, mul] <;> grind
    · rw [ite_eq_left rfl, ite_eq_right (by omega), ite_eq_left (by omega), Nat.sub_self, List.getD_cons_zero]
      apply Prod.ext <;> simp only [cadd, mul] <;> grind
    · rw [ite_eq_right (by omega), ite_eq_right (by omega), ite_eq_right (by omega)]
      apply Prod.ext <;> simp only [cadd, mul] <;> grind

theorem there_and_back {ρ : Nat → C R} {d : Nat} (h : Roots ρ d) (x : List (C R)) (len : x.length = 2 ^ d)
    (i : Nat) (hi : i < 2 ^ d) :
    (fft (factors fun m => conj (ρ m)) d (fft (factors ρ) d x)).getD i (0, 0) =
      mul ((2 : R) ^ d, 0) (x.getD i (0, 0)) := by
  have lX := length_fft (factors ρ) d x len
  rw [fft_is_dft (back_roots h) d (Nat.le_refl d) _ lX i hi, eval_sum, lX]
  have u : pow (conj (ρ d)) i = pow (ρ d) (2 ^ d - i) := by
    have r : mul (pow (ρ d) (2 ^ d - i)) (pow (ρ d) i) = (1, 0) := by
      rw [← pow_add, Nat.sub_add_cancel (by omega), all_round h d (Nat.le_refl d)]
    have s := size_pow (ρ d) (h.unit d (Nat.le_refl d)) i
    have c : mul (pow (ρ d) i) (conj (pow (ρ d) i)) = (1, 0) := by
      unfold size at s; apply Prod.ext <;> simp only [mul, conj] <;> grind
    rw [pow_conj, ← mul_one (pow (ρ d) (2 ^ d - i)), ← c, ← mul_assoc, r, one_mul]
  rw [u]
  have terms : ∀ k, k < 2 ^ d →
      mul ((fft (factors ρ) d x).getD k (0, 0)) (pow (pow (ρ d) (2 ^ d - i)) k) =
        mul (mul (pow (ρ d) (0 * k)) (eval (pow (ρ d) k) x)) (pow (pow (ρ d) (2 ^ d - i)) k) := by
    intro k hk
    rw [fft_is_dft h d (Nat.le_refl d) x len k hk, Nat.zero_mul, pow, one_mul]
  rw [csum_congr _ terms, swapped, picked _ ((2 : R) ^ d, 0) (2 ^ d) i ?_ x 0 (by omega), ite_eq_left (Nat.zero_le i),
    Nat.sub_zero]
  intro s hs
  rw [← pow_add]
  by_cases e : s = i
  · subst e
    rw [ite_eq_left rfl, show s + (2 ^ d - s) = 2 ^ d by omega, all_round h d (Nat.le_refl d), geo_one]
  · rw [ite_eq_right e]
    apply geo_zero h d (Nat.le_refl d)
    rintro ⟨c, hc⟩
    have : c = 0 ∨ c = 1 ∨ 2 ≤ c := by omega
    rcases this with rfl | rfl | h2
    · omega
    · omega
    · have := Nat.mul_le_mul_left (2 ^ d) h2; omega

end Ring

/-! ## The frames -/

/-- The loop over the frames, counted from half a frame before the signal. `left` bounds the turns. -/
def froms (half count : Nat) (start : Nat) : Nat → List Nat
  | 0 => []
  | left + 1 => if start < count + half then start :: froms half count (start + half) left else []

theorem turns_left {half r : Nat} (hh : 0 < half) (hr : 0 < r) :
    (r + half - 1) / half = (r - half + half - 1) / half + 1 := by
  by_cases h : half ≤ r
  · rw [← Nat.add_div_right _ hh]; congr 1; omega
  · rw [show r - half + half - 1 = half - 1 by omega, Nat.div_eq_of_lt (show half - 1 < half by omega),
      show r + half - 1 = (r - 1) + half by omega, Nat.add_div_right _ hh,
      Nat.div_eq_of_lt (show r - 1 < half by omega)]

theorem froms_from (half count : Nat) (hh : 0 < half) (left start : Nat) (hl : count + half ≤ start + left) :
    froms half count start left =
      (List.range ((count + half - start + half - 1) / half)).map (start + · * half) := by
  induction left generalizing start with
  | zero =>
    rw [show count + half - start + half - 1 = half - 1 by omega, Nat.div_eq_of_lt (by omega)]; rfl
  | succ left ih =>
    rw [froms]
    by_cases h : start < count + half
    · rw [ite_eq_left h, ih _ (by omega), turns_left hh (show 0 < count + half - start by omega),
        List.range_succ_eq_map, List.map_cons, List.map_map,
        show count + half - (start + half) = count + half - start - half by omega]
      congr 1
      · omega
      · apply List.map_congr_left
        intro i _
        simp only [Function.comp, Nat.succ_mul]; omega
    · rw [ite_eq_right h, show count + half - start + half - 1 = half - 1 by omega, Nat.div_eq_of_lt (by omega)]; rfl

theorem froms_are (half count : Nat) (hh : 0 < half) (hc : 0 < count) :
    froms half count 0 (count + half) = (List.range ((count + half - 1) / half + 1)).map (· * half) := by
  rw [froms_from half count hh _ _ (by omega), turns_left hh (show 0 < count + half - 0 by omega),
    show count + half - 0 - half + half - 1 = count + half - 1 by omega]
  simp

section Field

variable {R : Type} [Field R]

/-- The signal with half a frame of nothing in front and nothing behind it. -/
def padded (half : Nat) (xs : List R) (p : Nat) : R := if p < half then 0 else xs.getD (p - half) 0

/-- The frame at `start`, under the window. -/
def frameAt (size : Nat) (window : Nat → R) (signal : Nat → R) (start : Nat) : List (C R) :=
  (List.range size).map fun i => (window i * signal (start + i), 0)

/-- Every frequency times its gain, a frequency past the half with the gain of its mirror image. -/
def weaken (gain : Nat → R) (size : Nat) (X : List (C R)) : List (C R) :=
  (List.range size).map fun j => mul (gain (if j ≤ size / 2 then j else size - j), 0) (X.getD j (0, 0))

/-- `y[i] / size` for the frame at `start`. -/
def cleaned (ρ : Nat → C R) (d : Nat) (window : Nat → R) (gain : Nat → Nat → R) (signal : Nat → R)
    (start i : Nat) : R :=
  ((fft (factors fun m => conj (ρ m)) d (weaken (gain start) (2 ^ d)
    (fft (factors ρ) d (frameAt (2 ^ d) window signal start)))).getD i (0, 0)).1 / 2 ^ d

/-- One of `values`: what each frame over that place adds to it. -/
def value (ρ : Nat → C R) (d : Nat) (window : Nat → R) (gain : Nat → Nat → R) (xs : List R) (n : Nat) : R :=
  let half := 2 ^ d / 2
  (froms half xs.length 0 (xs.length + half)).foldl (fun s start =>
    if start ≤ n + half ∧ n + half < start + 2 ^ d then
      s + cleaned ρ d window gain (padded half xs) start (n + half - start)
    else s) 0

/-- The whole run: `gain start k` is what frequency `k` of the frame at `start` is multiplied by. -/
def clear (ρ : Nat → C R) (d : Nat) (window : Nat → R) (gain : Nat → Nat → R) (xs : List R) : List R :=
  (List.range xs.length).map (value ρ d window gain xs)

theorem weaken_nothing {gain : Nat → R} (h : ∀ k, gain k = 1) (size : Nat) (X : List (C R)) (len : X.length = size) :
    weaken gain size X = X := by
  apply List.ext_getElem
  · simp [weaken, len]
  · intro i h₁ h₂
    simp only [weaken, List.getElem_map, List.getElem_range, h, one_mul]
    rw [List.getD_eq_getElem?_getD, List.getElem?_eq_getElem h₂]; rfl

theorem cleaned_nothing {ρ : Nat → C R} {d : Nat} (h : Roots ρ d) (two : (2 : R) ≠ 0) (window : Nat → R)
    {gain : Nat → Nat → R} (hg : ∀ s k, gain s k = 1) (signal : Nat → R) (start i : Nat) (hi : i < 2 ^ d) :
    cleaned ρ d window gain signal start i = window i * signal (start + i) := by
  have len : (frameAt (2 ^ d) window signal start).length = 2 ^ d := by simp [frameAt]
  rw [cleaned, weaken_nothing (hg start) _ _ (length_fft _ _ _ len), there_and_back h _ len i hi]
  have g : (frameAt (2 ^ d) window signal start).getD i (0, 0) = (window i * signal (start + i), 0) := by
    simp [frameAt, List.getD_eq_getElem?_getD, hi]
  have ne : (2 : R) ^ d ≠ 0 := fun z => two (Lean.Grind.Field.of_pow_eq_zero _ _ z)
  have c := Lean.Grind.Field.mul_inv_cancel ne
  rw [g, Lean.Grind.Field.div_eq_mul_inv]
  simp only [mul]
  generalize ((2 : R) ^ d)⁻¹ = v at *
  generalize (2 : R) ^ d = t at *
  grind

/-- A sum in which only two neighbours are not zero. -/
theorem two_left (f : Nat → R) (a n : Nat) (ha : a + 1 < n) (h : ∀ k, k < n → k ≠ a → k ≠ a + 1 → f k = 0) :
    sumTo f n = f a + f (a + 1) := by
  have none : ∀ j, j ≤ a → sumTo f j = 0 := by
    intro j hj
    induction j with
    | zero => rfl
    | succ j ih => rw [sumTo, ih (by omega), h j (by omega) (by omega) (by omega)]; grind
  obtain ⟨j, rfl⟩ : ∃ j, n = a + 1 + 1 + j := ⟨n - (a + 2), by omega⟩
  have rest : sumTo (fun k => f (a + 1 + 1 + k)) j = 0 := by
    have : ∀ i, i ≤ j → sumTo (fun k => f (a + 1 + 1 + k)) i = 0 := by
      intro i hi
      induction i with
      | zero => rfl
      | succ i ih => rw [sumTo, ih (by omega), h _ (by omega) (by omega) (by omega)]; grind
    exact this j (Nat.le_refl j)
  rw [sumTo_beyond, rest, sumTo, sumTo, none a (Nat.le_refl a)]; grind

theorem fold_sum (p : Nat → Bool) (f : Nat → R) (n : Nat) :
    (List.range n).foldl (fun s k => if p k then s + f k else s) 0 = sumTo (fun k => if p k then f k else 0) n := by
  induction n with
  | zero => rfl
  | succ n ih =>
    rw [List.range_succ, List.foldl_append, ih, sumTo]
    simp only [List.foldl_cons, List.foldl_nil]
    split <;> grind

theorem padded_identity {ρ : Nat → C R} {m : Nat} (h : Roots ρ (m + 1)) (two : (2 : R) ≠ 0) (window : Nat → R)
    (halves : ∀ i, i < 2 ^ m → window i + window (i + 2 ^ m) = 1) {gain : Nat → Nat → R}
    (hg : ∀ s k, gain s k = 1) (xs : List R) : clear ρ (m + 1) window gain xs = xs := by
  apply List.ext_getElem
  · simp [clear]
  · intro n h₁ hn
    have hh : 0 < 2 ^ m := Nat.two_pow_pos m
    have size : 2 ^ (m + 1) = 2 ^ m + 2 ^ m := by rw [Nat.pow_succ]; omega
    have half : 2 ^ (m + 1) / 2 = 2 ^ m := by omega
    simp only [clear, List.getElem_map, List.getElem_range, value, half]
    rw [froms_are _ _ hh (by omega), List.foldl_map]
    -- the place lies `r` samples into frame `a + 1` and `r + half` into frame `a`
    obtain ⟨a, r, hr, e⟩ : ∃ a r, r < 2 ^ m ∧ n + 2 ^ m = (a + 1) * 2 ^ m + r := by
      refine ⟨n / 2 ^ m, n % 2 ^ m, Nat.mod_lt _ hh, ?_⟩
      have := Nat.div_add_mod n (2 ^ m)
      rw [Nat.succ_mul, Nat.mul_comm (n / 2 ^ m)]; omega
    rw [Nat.succ_mul] at e
    have last : a + 1 < (xs.length + 2 ^ m - 1) / 2 ^ m + 1 := by
      apply Nat.succ_lt_succ
      apply (Nat.le_div_iff_mul_le hh).2
      rw [Nat.succ_mul]; omega
    have f := fold_sum (fun k => decide (k * 2 ^ m ≤ n + 2 ^ m ∧ n + 2 ^ m < k * 2 ^ m + 2 ^ (m + 1)))
      (fun k => cleaned ρ (m + 1) window gain (padded (2 ^ m) xs) (k * 2 ^ m) (n + 2 ^ m - k * 2 ^ m))
      ((xs.length + 2 ^ m - 1) / 2 ^ m + 1)
    simp only [decide_eq_true_eq] at f
    rw [f, two_left _ a _ last]
    · have s : (a + 1) * 2 ^ m = a * 2 ^ m + 2 ^ m := Nat.succ_mul _ _
      have v : padded (2 ^ m) xs (n + 2 ^ m) = xs[n] := by
        rw [padded, ite_eq_right (by omega), Nat.add_sub_cancel, List.getD_eq_getElem?_getD, List.getElem?_eq_getElem hn]
        rfl
      rw [ite_eq_left (by omega), ite_eq_left (by omega), cleaned_nothing h two window hg _ _ _ (by omega),
        cleaned_nothing h two window hg _ _ _ (by omega),
        show a * 2 ^ m + (n + 2 ^ m - a * 2 ^ m) = n + 2 ^ m by omega,
        show (a + 1) * 2 ^ m + (n + 2 ^ m - (a + 1) * 2 ^ m) = n + 2 ^ m by omega,
        show n + 2 ^ m - a * 2 ^ m = r + 2 ^ m by omega,
        show n + 2 ^ m - (a + 1) * 2 ^ m = r by omega, v]
      have := halves r hr
      generalize xs[n] = x
      grind
    · intro k _ h₁ h₂
      rw [ite_eq_right]
      intro ⟨p, q⟩
      rw [size] at q
      rcases Nat.lt_or_ge k a with l | l
      · have := Nat.mul_le_mul_right (2 ^ m) (show k + 1 ≤ a from l)
        rw [Nat.succ_mul] at this; omega
      · have := Nat.mul_le_mul_right (2 ^ m) (show a + 1 + 1 ≤ k by omega)
        rw [Nat.succ_mul, Nat.succ_mul] at this; omega

theorem hann_halves (two : (2 : R) ≠ 0) (cosine : Nat → R) (half : Nat)
    (turned : ∀ i, cosine (i + half) = -cosine i) (i : Nat) :
    (1 / 2 - 1 / 2 * cosine i) + (1 / 2 - 1 / 2 * cosine (i + half)) = 1 := by
  rw [turned]
  have := Lean.Grind.Field.mul_inv_cancel two
  rw [Lean.Grind.Field.div_eq_mul_inv]
  generalize ((2 : R))⁻¹ = v at *
  grind

theorem before_is_energy {ρ : Nat → C R} {m : Nat} (h : Roots ρ (m + 1)) (two : (2 : R) ≠ 0) (x : List R)
    (len : x.length = 2 ^ (m + 1)) :
    sumTo (fun k => sides (2 ^ m) k * size ((fft (factors ρ) (m + 1) (real x)).getD k (0, 0)) / 2 ^ (m + 1))
      (2 ^ m + 1) = squares x := by
  have ne : (2 : R) ^ (m + 1) ≠ 0 := fun z => two (Lean.Grind.Field.of_pow_eq_zero _ _ z)
  have c := Lean.Grind.Field.mul_inv_cancel ne
  simp only [Lean.Grind.Field.div_eq_mul_inv]
  rw [sumTo_mul (fun k => sides (2 ^ m) k * size ((fft (factors ρ) (m + 1) (real x)).getD k (0, 0))),
    one_sided h x len]
  generalize ((2 : R) ^ (m + 1))⁻¹ = v at *
  generalize (2 : R) ^ (m + 1) = t at *
  grind

end Field

/-! ## The whole run -/

section Run

open Lean.Grind (OrderedRing)

attribute [local instance] Semiring.natCast

variable {F : Type} [Field F] [LE F] [LT F] [DecidableEq F] [DecidableLT F]

/-- What a frequency of size `mag` is multiplied by. -/
def gain (over floor noise mag : F) : F :=
  if mag = 0 then 1 else if 1 - over * noise / mag < floor then floor else 1 - over * noise / mag

/-- The frequencies of the frame at `start`, which counts from half a frame before the signal. -/
def spectrum (ρ : Nat → C F) (d : Nat) (window : Nat → F) (xs : List F) (start : Nat) : List (C F) :=
  fft (factors ρ) d (frameAt (2 ^ d) window (padded (2 ^ d / 2) xs) start)

/-- The frames that lie within the quiet start. -/
def quietFrames (d quiet count : Nat) : List Nat :=
  (froms (2 ^ d / 2) count 0 (count + 2 ^ d / 2)).filter fun start =>
    decide (2 ^ d / 2 ≤ start ∧ start + 2 ^ d ≤ quiet + 2 ^ d / 2)

/-- The mean of some numbers. -/
def mean (heard : List F) : F := heard.foldl (· + ·) 0 / (heard.length : F)

/-- `noise`: for every frequency up to the half, its mean size over the quiet frames. -/
def noiseOf (ρ : Nat → C F) (d : Nat) (window : Nat → F) (mag : C F → F) (quiet : Nat) (xs : List F) : List F :=
  let heard := (quietFrames d quiet xs.length).map (spectrum ρ d window xs)
  (List.range (2 ^ d / 2 + 1)).map fun k => mean (heard.map fun X => mag (X.getD k (0, 0)))

/-- What frequency `k` of the frame at `start` is multiplied by. -/
def gains (ρ : Nat → C F) (d : Nat) (window : Nat → F) (mag : C F → F) (over floor : F) (noise xs : List F)
    (start k : Nat) : F :=
  gain over floor (noise.getD k 0) (mag ((spectrum ρ d window xs start).getD k (0, 0)))

/-- The noise and the values, as the script returns them. -/
def run (ρ : Nat → C F) (d : Nat) (window : Nat → F) (mag : C F → F) (quiet : Nat) (over floor : F) (xs : List F) :
    List F × List F :=
  let noise := noiseOf ρ d window mag quiet xs
  (noise, clear ρ d window (gains ρ d window mag over floor noise xs) xs)

omit [LE F] in
theorem run_length (ρ : Nat → C F) (d : Nat) (window : Nat → F) (mag : C F → F) (quiet : Nat) (over floor : F)
    (xs : List F) : (run ρ d window mag quiet over floor xs).2.length = xs.length := by
  simp [run, clear]

variable [Std.LawfulOrderLT F] [Std.IsLinearOrder F] [OrderedRing F]

/-- `mag` is the size of a complex number: not negative, and its square is the sum of the squares of both parts. -/
def Sized (mag : C F → F) : Prop := ∀ z, 0 ≤ mag z ∧ mag z * mag z = size z

omit [DecidableEq F] [DecidableLT F] in
theorem two_ne : (2 : F) ≠ 0 := by have := OrderedRing.zero_lt_one (R := F); grind

theorem gain_nothing (floor noise mag : F) (low : floor ≤ 1) : gain 0 floor noise mag = 1 := by
  have : (0 : F) * noise / mag = 0 := by rw [Lean.Grind.Field.div_eq_mul_inv]; grind
  unfold gain; grind

/-- With nothing to take away the run gives the signal back. -/
theorem run_untouched {ρ : Nat → C F} {m : Nat} (h : Roots ρ (m + 1)) (window : Nat → F)
    (halves : ∀ i, i < 2 ^ m → window i + window (i + 2 ^ m) = 1) (mag : C F → F) (quiet : Nat) (floor : F)
    (low : floor ≤ 1) (xs : List F) : (run ρ (m + 1) window mag quiet 0 floor xs).2 = xs := by
  have two : (2 : F) ≠ 0 := by have := OrderedRing.zero_lt_one (R := F); grind
  exact padded_identity h two window halves (fun _ _ => gain_nothing _ _ _ low) xs

omit [DecidableEq F] [DecidableLT F] in
theorem inverse_nonneg {m : F} (h : 0 ≤ m) : 0 ≤ m⁻¹ := Lean.Grind.Field.IsOrdered.inv_nonneg_iff.mpr h

theorem gain_bounds (over floor noise mag : F) (low : floor ≤ 1) (o : 0 ≤ over) (n : 0 ≤ noise) (m : 0 ≤ mag) :
    floor ≤ gain over floor noise mag ∧ gain over floor noise mag ≤ 1 := by
  have taken : 0 ≤ over * noise / mag := by
    rw [Lean.Grind.Field.div_eq_mul_inv]
    exact OrderedRing.mul_nonneg (OrderedRing.mul_nonneg o n) (inverse_nonneg m)
  unfold gain
  constructor <;> grind

theorem subtracted (over floor noise mag : F) (some : 0 < mag) (above : floor * mag ≤ mag - over * noise) :
    gain over floor noise mag * mag = mag - over * noise := by
  have ne : mag ≠ 0 := by grind
  have back : over * noise / mag * mag = over * noise := by
    have := Lean.Grind.Field.mul_inv_cancel ne
    rw [Lean.Grind.Field.div_eq_mul_inv]; grind
  unfold gain
  rw [ite_eq_right ne]
  split
  · have := OrderedRing.mul_pos (show 0 < floor - (1 - over * noise / mag) by grind) some
    grind
  · grind

omit [DecidableEq F] [DecidableLT F] in
theorem count_nonneg (n : Nat) : (0 : F) ≤ (n : F) := by
  induction n with
  | zero => rw [Semiring.natCast_zero]; exact Std.le_refl 0
  | succ n ih => have := OrderedRing.zero_lt_one (R := F); rw [Semiring.natCast_succ]; grind

omit [DecidableEq F] [DecidableLT F] in
theorem mean_nonneg (heard : List F) (h : ∀ v ∈ heard, 0 ≤ v) : 0 ≤ mean heard := by
  have : ∀ s : F, 0 ≤ s → 0 ≤ heard.foldl (· + ·) s := by
    induction heard with
    | nil => intro s hs; exact hs
    | cons a l ih =>
      intro s hs
      have := h a List.mem_cons_self
      exact ih (fun v hv => h v (List.mem_cons_of_mem _ hv)) _ (by grind)
  rw [mean, Lean.Grind.Field.div_eq_mul_inv]
  exact OrderedRing.mul_nonneg (this 0 (Std.le_refl 0)) (inverse_nonneg (count_nonneg _))

/-- Whatever noise the run finds, every frequency is multiplied by a number from the floor to one. -/
theorem run_gains (ρ : Nat → C F) (d : Nat) (window : Nat → F) (mag : C F → F) (sized : Sized mag) (quiet : Nat)
    (over floor : F) (o : 0 ≤ over) (low : floor ≤ 1) (xs : List F) (start k : Nat) :
    let g := gains ρ d window mag over floor (run ρ d window mag quiet over floor xs).1 xs start k
    floor ≤ g ∧ g ≤ 1 := by
  refine gain_bounds _ _ _ _ low o ?_ (sized _).1
  rw [List.getD_eq_getElem?_getD]
  cases e : (run ρ d window mag quiet over floor xs).1[k]? with
  | none => exact Std.le_refl 0
  | some v =>
    have v' := List.mem_of_getElem? e
    simp only [run, noiseOf, List.mem_map] at v'
    obtain ⟨j, _, rfl⟩ := v'
    apply mean_nonneg
    intro u hu
    simp only [List.mem_map] at hu
    obtain ⟨X, _, rfl⟩ := hu
    exact (sized _).1

omit [LE F] [LT F] [DecidableEq F] [DecidableLT F] [Std.LawfulOrderLT F] [Std.IsLinearOrder F] [OrderedRing F] in
/-- Both parts of a frequency are multiplied by the same number, the one of its mirror image past the half. -/
theorem weakened (g : Nat → F) (size : Nat) (X : List (C F)) (j : Nat) (hj : j < size) :
    (weaken g size X).getD j (0, 0) =
      (g (if j ≤ size / 2 then j else size - j) * (X.getD j (0, 0)).1,
        g (if j ≤ size / 2 then j else size - j) * (X.getD j (0, 0)).2) := by
  have e : (weaken g size X).getD j (0, 0) = mul (g (if j ≤ size / 2 then j else size - j), 0) (X.getD j (0, 0)) := by
    simp [weaken, List.getD_eq_getElem?_getD, hj]
  rw [e]
  apply Prod.ext <;> simp only [mul] <;> grind

omit [DecidableEq F] [DecidableLT F] in
theorem square_nonneg (a : F) : 0 ≤ a * a := by
  rcases Std.IsLinearPreorder.le_total 0 a with s | s
  · exact OrderedRing.mul_nonneg s s
  · have := OrderedRing.mul_nonneg (show 0 ≤ -a by grind) (show 0 ≤ -a by grind); grind

omit [DecidableEq F] [DecidableLT F] in
theorem sum_le {f g : Nat → F} (n : Nat) (h : ∀ k, k < n → f k ≤ g k) : sumTo f n ≤ sumTo g n := by
  induction n with
  | zero => exact Std.le_refl 0
  | succ n ih =>
    have a := ih fun k hk => h k (by omega)
    have b := h n (by omega)
    simp only [sumTo]; grind

omit [DecidableEq F] [DecidableLT F] in
/-- What a frame gives back, summed in squares, is at most what it held under its window. -/
theorem frame_not_louder {ρ : Nat → C F} {d : Nat} (h : Roots ρ d) (window : Nat → F) (g : Nat → Nat → F)
    (signal : Nat → F) (start : Nat) (g₀ : ∀ k, 0 ≤ g start k) (g₁ : ∀ k, g start k ≤ 1) :
    sumTo (fun i => cleaned ρ d window g signal start i * cleaned ρ d window g signal start i) (2 ^ d) ≤
      sumTo (fun i => (window i * signal (start + i)) * (window i * signal (start + i))) (2 ^ d) := by
  have lenA : (frameAt (2 ^ d) window signal start).length = 2 ^ d := by simp [frameAt]
  have held : energy (frameAt (2 ^ d) window signal start) =
      sumTo (fun i => (window i * signal (start + i)) * (window i * signal (start + i))) (2 ^ d) := by
    rw [energy_sum, lenA]
    apply sumTo_congr; intro i hi
    have : (frameAt (2 ^ d) window signal start).getD i (0, 0) = (window i * signal (start + i), 0) := by
      simp [frameAt, List.getD_eq_getElem?_getD, hi]
    rw [this]; unfold size; grind
  have there := energy_fft (factors ρ) d (fun i hi k => size_pow _ (h.unit _ (by omega)) k) _ lenA
  have lenX := length_fft (factors ρ) d _ lenA
  simp only [cleaned]
  generalize fft (factors ρ) d (frameAt (2 ^ d) window signal start) = X at *
  have lenW : (weaken (g start) (2 ^ d) X).length = 2 ^ d := by simp [weaken]
  have less : energy (weaken (g start) (2 ^ d) X) ≤ energy X := by
    rw [energy_sum, energy_sum, lenW, lenX]
    apply sum_le; intro j hj
    rw [weakened _ _ _ _ hj]
    have a := g₀ (if j ≤ 2 ^ d / 2 then j else 2 ^ d - j)
    have b := g₁ (if j ≤ 2 ^ d / 2 then j else 2 ^ d - j)
    generalize g start (if j ≤ 2 ^ d / 2 then j else 2 ^ d - j) = u at *
    generalize X.getD j (0, 0) = c
    have p := OrderedRing.mul_nonneg a (show 0 ≤ 1 - u by grind)
    have q := square_nonneg c.1
    have r := square_nonneg c.2
    have := OrderedRing.mul_nonneg (show 0 ≤ 1 - u * u by grind) (show 0 ≤ c.1 * c.1 + c.2 * c.2 by grind)
    unfold size; grind
  have back := energy_fft (factors fun m => conj (ρ m)) d
    (fun i hi k => size_pow _ ((back_roots h).unit _ (by omega)) k) _ lenW
  have lenY := length_fft (factors fun m => conj (ρ m)) d _ lenW
  generalize weaken (g start) (2 ^ d) X = W at *
  generalize fft (factors fun m => conj (ρ m)) d W = Y at *
  have two : (2 : F) ≠ 0 := by have := OrderedRing.zero_lt_one (R := F); grind
  have ne : (2 : F) ^ d ≠ 0 := fun z => two (Lean.Grind.Field.of_pow_eq_zero _ _ z)
  have c := Lean.Grind.Field.mul_inv_cancel ne
  have each : sumTo (fun i => (Y.getD i (0, 0)).1 / 2 ^ d * ((Y.getD i (0, 0)).1 / 2 ^ d)) (2 ^ d) ≤
      sumTo (fun i => size (Y.getD i (0, 0)) * (((2 : F) ^ d)⁻¹ * ((2 : F) ^ d)⁻¹)) (2 ^ d) := by
    apply sum_le; intro i _
    generalize Y.getD i (0, 0) = y
    rw [Lean.Grind.Field.div_eq_mul_inv]
    generalize ((2 : F) ^ d)⁻¹ = v
    have := square_nonneg (y.2 * v)
    unfold size; grind
  rw [sumTo_mul, ← lenY, ← energy_sum, back, lenY] at each
  rw [← held]
  have small := OrderedRing.mul_nonneg (square_nonneg ((2 : F) ^ d)⁻¹) (show 0 ≤ energy X - energy W by grind)
  generalize sumTo (fun i => (Y.getD i (0, 0)).1 / 2 ^ d * ((Y.getD i (0, 0)).1 / 2 ^ d)) (2 ^ d) = out at *
  have turn := OrderedRing.mul_nonneg (OrderedRing.mul_nonneg (square_nonneg ((2 : F) ^ d)⁻¹)
    (show 0 ≤ energy X - energy W by grind)) (square_nonneg (1 : F))
  have pos : 0 ≤ ((2 : F) ^ d)⁻¹ := by
    apply inverse_nonneg
    have : ∀ k : Nat, (0 : F) ≤ 2 ^ k := by
      intro k
      induction k with
      | zero => rw [Semiring.pow_zero]; exact Std.le_of_lt OrderedRing.zero_lt_one
      | succ k ih => rw [Semiring.pow_succ]; grind
    exact this d
  have step := OrderedRing.mul_nonneg pos (show 0 ≤ energy X - energy W by grind)
  generalize ((2 : F) ^ d)⁻¹ = v at *
  generalize (2 : F) ^ d = t at *
  generalize energy X = eX at *
  generalize energy W = eW at *
  generalize energy (frameAt (2 ^ d) window signal start) = eA at *
  have a : t * eW * (v * v) = v * eW := by grind
  have b : v * eX = eA := by grind
  grind

/-! ## What subtraction does to a whole signal -/

omit [LE F] [LT F] [DecidableEq F] [DecidableLT F] [Std.LawfulOrderLT F] [Std.IsLinearOrder F] [OrderedRing F] in
theorem frame_real (size : Nat) (window signal : Nat → F) (start : Nat) :
    frameAt size window signal start = real ((List.range size).map fun i => window i * signal (start + i)) := by
  simp [frameAt, real]

omit [LE F] [LT F] [DecidableEq F] [DecidableLT F] [Std.LawfulOrderLT F] [Std.IsLinearOrder F] [OrderedRing F] in
theorem eval_scaled (c z : C F) (x : List (C F)) : eval z (x.map (mul c)) = mul c (eval z x) := by
  induction x with
  | nil => apply Prod.ext <;> simp only [List.map_nil, eval, mul] <;> grind
  | cons a x ih => rw [List.map_cons, eval, eval, ih]; apply Prod.ext <;> simp only [join, mul] <;> grind

omit [LE F] [LT F] [DecidableEq F] [DecidableLT F] [Std.LawfulOrderLT F] [Std.IsLinearOrder F] [OrderedRing F] in
theorem scaled_get (c : C F) (x : List (C F)) (k : Nat) :
    (x.map (mul c)).getD k (0, 0) = mul c (x.getD k (0, 0)) := by
  simp only [List.getD_eq_getElem?_getD, List.getElem?_map]
  cases x[k]? with
  | none => apply Prod.ext <;> simp only [Option.map_none, Option.getD_none, mul] <;> grind
  | some v => rfl

omit [LE F] [LT F] [DecidableEq F] [DecidableLT F] [Std.LawfulOrderLT F] [Std.IsLinearOrder F] [OrderedRing F] in
theorem same_list (a b : List (C F)) (n : Nat) (la : a.length = n) (lb : b.length = n)
    (h : ∀ k, k < n → a.getD k (0, 0) = b.getD k (0, 0)) : a = b := by
  apply List.ext_getElem (by omega)
  intro i h₁ h₂
  have := h i (by omega)
  simpa [List.getD_eq_getElem?_getD, h₁, h₂] using this

omit [LE F] [LT F] [DecidableEq F] [DecidableLT F] [Std.LawfulOrderLT F] [Std.IsLinearOrder F] [OrderedRing F] in
theorem fft_scaled {ρ : Nat → C F} {d : Nat} (h : Roots ρ d) (c : C F) (x : List (C F)) (len : x.length = 2 ^ d) :
    (fft (factors ρ) d x).map (mul c) = fft (factors ρ) d (x.map (mul c)) := by
  have len' : (x.map (mul c)).length = 2 ^ d := by simpa using len
  apply same_list _ _ (2 ^ d) (by simpa using length_fft (factors ρ) d x len) (length_fft _ _ _ len')
  intro k hk
  rw [scaled_get, fft_is_dft h d (Nat.le_refl d) _ len k hk, fft_is_dft h d (Nat.le_refl d) _ len' k hk, eval_scaled]

omit [LE F] [LT F] [DecidableEq F] [DecidableLT F] [Std.LawfulOrderLT F] [Std.IsLinearOrder F] [OrderedRing F] in
/-- A frame whose every frequency is left the same share of comes back as that share of itself. -/
theorem cleaned_share {ρ : Nat → C F} {d : Nat} (h : Roots ρ d) (two : (2 : F) ≠ 0) (window signal : Nat → F)
    (g : Nat → Nat → F) (c : F) (start i : Nat) (hi : i < 2 ^ d)
    (share : ∀ k, k ≤ 2 ^ d / 2 → mul (g start k, 0)
      ((fft (factors ρ) d (frameAt (2 ^ d) window signal start)).getD k (0, 0)) =
        mul (c, 0) ((fft (factors ρ) d (frameAt (2 ^ d) window signal start)).getD k (0, 0))) :
    cleaned ρ d window g signal start i = c * (window i * signal (start + i)) := by
  have len : (frameAt (2 ^ d) window signal start).length = 2 ^ d := by simp [frameAt]
  have lenX := length_fft (factors ρ) d _ len
  have w : weaken (g start) (2 ^ d) (fft (factors ρ) d (frameAt (2 ^ d) window signal start)) =
      (fft (factors ρ) d (frameAt (2 ^ d) window signal start)).map (mul (c, 0)) := by
    apply same_list _ _ (2 ^ d) (by simp [weaken]) (by simpa using lenX)
    intro j hj
    have e : (weaken (g start) (2 ^ d) (fft (factors ρ) d (frameAt (2 ^ d) window signal start))).getD j (0, 0) =
        mul (g start (if j ≤ 2 ^ d / 2 then j else 2 ^ d - j), 0)
          ((fft (factors ρ) d (frameAt (2 ^ d) window signal start)).getD j (0, 0)) := by
      simp [weaken, List.getD_eq_getElem?_getD, hj]
    rw [e, scaled_get]
    by_cases low : j ≤ 2 ^ d / 2
    · rw [ite_eq_left low]; exact share j low
    · rw [ite_eq_right low]
      have s := share (2 ^ d - j) (by omega)
      have mir := mirrored h ((List.range (2 ^ d)).map fun i => window i * signal (start + i)) (by simp) (2 ^ d - j)
        (by omega) (by omega)
      rw [← frame_real, show 2 ^ d - (2 ^ d - j) = j by omega] at mir
      rw [mir]
      generalize (fft (factors ρ) d (frameAt (2 ^ d) window signal start)).getD (2 ^ d - j) (0, 0) = v at *
      have a := congrArg Prod.fst s
      have b := congrArg Prod.snd s
      simp only [mul] at a b
      apply Prod.ext <;> simp only [mul, conj] <;> grind
  rw [cleaned, w, fft_scaled h _ _ len, there_and_back h _ (by simpa using len) i hi, scaled_get]
  have at_ : (frameAt (2 ^ d) window signal start).getD i (0, 0) = (window i * signal (start + i), 0) := by
    simp [frameAt, List.getD_eq_getElem?_getD, hi]
  have ne : (2 : F) ^ d ≠ 0 := fun z => two (Lean.Grind.Field.of_pow_eq_zero _ _ z)
  have inv := Lean.Grind.Field.mul_inv_cancel ne
  rw [at_, Lean.Grind.Field.div_eq_mul_inv]
  simp only [mul]
  generalize ((2 : F) ^ d)⁻¹ = v at *
  generalize (2 : F) ^ d = t at *
  grind

omit [LE F] [LT F] [DecidableEq F] [DecidableLT F] [Std.LawfulOrderLT F] [Std.IsLinearOrder F] [OrderedRing F] in
theorem fold_share (c : F) (p : Nat → Prop) [DecidablePred p] (a b : Nat → F) (l : List Nat)
    (same : ∀ s, s ∈ l → p s → a s = c * b s) (u v : F) (e : u = c * v) :
    l.foldl (fun s k => if p k then s + a k else s) u = c * l.foldl (fun s k => if p k then s + b k else s) v := by
  induction l generalizing u v with
  | nil => exact e
  | cons k l ih =>
    simp only [List.foldl_cons]
    apply ih fun s hs => same s (List.mem_cons_of_mem _ hs)
    by_cases q : p k
    · rw [ite_eq_left q, ite_eq_left q, same k List.mem_cons_self q, e]; grind
    · rw [ite_eq_right q, ite_eq_right q, e]

omit [DecidableEq F] [DecidableLT F] in
theorem size_nothing (z : C F) (h : size z = 0) : z = (0, 0) := by
  have a := square_nonneg z.1
  have b := square_nonneg z.2
  unfold size at h
  have p : z.1 ^ 2 = 0 := by grind
  have q : z.2 ^ 2 = 0 := by grind
  exact Prod.ext (Lean.Grind.Field.of_pow_eq_zero _ _ p) (Lean.Grind.Field.of_pow_eq_zero _ _ q)

/-- Where the noise taken off leaves no more than the floor, a frequency is left exactly the floor's share. -/
theorem gain_floor {mag : C F → F} (sized : Sized mag) (over floor noise : F) (z : C F)
    (under : (1 - floor) * mag z ≤ over * noise) : mul (gain over floor noise (mag z), 0) z = mul (floor, 0) z := by
  by_cases n : mag z = 0
  · have s := (sized z).2
    rw [n] at s
    rw [size_nothing z (by grind)]; apply Prod.ext <;> simp only [mul] <;> grind
  · have pos := inverse_nonneg (sized z).1
    have c := Lean.Grind.Field.mul_inv_cancel n
    have k := OrderedRing.mul_nonneg pos (show 0 ≤ over * noise - (1 - floor) * mag z by grind)
    generalize mag z = a at *
    have most : 1 - over * noise * a⁻¹ ≤ floor := by
      generalize a⁻¹ = v at *
      have e : v * (over * noise - (1 - floor) * a) = over * noise * v - (1 - floor) := by grind
      rw [e] at k; grind
    have g : gain over floor noise a = floor := by
      unfold gain
      rw [ite_eq_right n, Lean.Grind.Field.div_eq_mul_inv]
      split
      · rfl
      · next high => exact Std.le_antisymm most (Std.not_lt.1 high)
    rw [g]

/-- A signal that nowhere stands out of the noise found comes out as the floor's share of itself, sample by sample. -/
theorem run_floor {ρ : Nat → C F} {m : Nat} (h : Roots ρ (m + 1)) (window : Nat → F)
    (halves : ∀ i, i < 2 ^ m → window i + window (i + 2 ^ m) = 1) {mag : C F → F} (sized : Sized mag) (quiet : Nat)
    (over floor : F) (xs : List F)
    (under : ∀ s, s ∈ froms (2 ^ m) xs.length 0 (xs.length + 2 ^ m) → ∀ k, k ≤ 2 ^ m →
      (1 - floor) * mag ((spectrum ρ (m + 1) window xs s).getD k (0, 0)) ≤
        over * (run ρ (m + 1) window mag quiet over floor xs).1.getD k 0) :
    (run ρ (m + 1) window mag quiet over floor xs).2 = xs.map (floor * ·) := by
  have two := two_ne (F := F)
  have half : 2 ^ (m + 1) / 2 = 2 ^ m := by rw [Nat.pow_succ]; omega
  have back := padded_identity h two window halves (gain := fun _ _ => 1) (fun _ _ => rfl) xs
  apply List.ext_getElem
  · rw [run_length, List.length_map]
  · intro n h₁ h₂
    have hn : n < xs.length := by simpa using h₂
    have own : value ρ (m + 1) window (fun _ _ => 1) xs n = xs[n] := by
      have := congrArg (fun l => l[n]?) back
      simpa [clear, hn] using this
    rw [List.getElem_map, ← own]
    simp only [run, clear, List.getElem_map, List.getElem_range, value, half] at under ⊢
    apply fold_share
    · intro s hs p
      have i : n + 2 ^ m - s < 2 ^ (m + 1) := by omega
      rw [cleaned_nothing h two window (fun _ _ => rfl) _ _ _ i]
      apply cleaned_share h two window _ _ floor s _ i
      intro k hk
      have g := gain_floor sized over floor _ _ (under s hs k (by omega))
      simp only [gains, spectrum, half] at g ⊢
      exact g
    · grind

omit [LE F] [LT F] [DecidableEq F] [DecidableLT F] [Std.LawfulOrderLT F] [Std.IsLinearOrder F] [OrderedRing F] in
theorem noise_at (ρ : Nat → C F) (d : Nat) (window : Nat → F) (mag : C F → F) (quiet : Nat) (xs : List F) (k : Nat)
    (hk : k ≤ 2 ^ d / 2) : (noiseOf ρ d window mag quiet xs).getD k 0 =
      mean ((quietFrames d quiet xs.length).map fun s => mag ((spectrum ρ d window xs s).getD k (0, 0))) := by
  simp [noiseOf, List.getD_eq_getElem?_getD, Nat.lt_succ_of_le hk, Function.comp_def]

theorem kept_range (heard n : Nat) (h : heard < n) :
    (List.range n).filter (fun j => decide (1 ≤ j ∧ j ≤ heard)) = (List.range heard).map (· + 1) := by
  induction n with
  | zero => omega
  | succ n ih =>
    rw [List.range_succ, List.filter_append]
    by_cases e : heard = n
    · subst e
      cases heard with
      | zero => rfl
      | succ g =>
        have all : (List.range (g + 1)).filter (fun j => decide (1 ≤ j ∧ j ≤ g + 1)) =
            (List.range (g + 1)).filter fun j => decide (1 ≤ j) := by
          apply List.filter_congr; intro j hj
          have := List.mem_range.1 hj
          simp only [decide_eq_decide]; omega
        rw [all, List.range_succ_eq_map, List.filter_cons]
        simp only [List.filter_map]
        rw [List.filter_eq_self.2 (by intro j _; simp), ← List.range_succ_eq_map, List.range_succ, List.map_append]
        simp
    · rw [ih (by omega)]
      simp; omega

/-- The quiet frames: one at every half frame, from the first sample on, as many as end within the quiet start. -/
theorem quiet_are (m quiet count : Nat) (hq : 2 ^ (m + 1) ≤ quiet) (hc : quiet ≤ count) :
    quietFrames (m + 1) quiet count =
      (List.range ((quiet - 2 ^ (m + 1)) / 2 ^ m + 1)).map fun j => (j + 1) * 2 ^ m := by
  have hh : 0 < 2 ^ m := Nat.two_pow_pos m
  have size : 2 ^ (m + 1) = 2 ^ m + 2 ^ m := by rw [Nat.pow_succ]; omega
  have half : 2 ^ (m + 1) / 2 = 2 ^ m := by omega
  have few : (quiet - 2 ^ (m + 1)) / 2 ^ m + 1 < (count + 2 ^ m - 1) / 2 ^ m + 1 := by
    apply Nat.succ_lt_succ
    apply (Nat.le_div_iff_mul_le hh).2
    have := Nat.div_mul_le_self (quiet - 2 ^ (m + 1)) (2 ^ m)
    rw [Nat.succ_mul]; omega
  have moved : ∀ n, (List.range n).map (fun j => (j + 1) * 2 ^ m) = ((List.range n).map (· + 1)).map (· * 2 ^ m) := by
    intro n; rw [List.map_map]; rfl
  rw [quietFrames, half, froms_are _ _ hh (by omega), List.filter_map, moved, ← kept_range _ _ few]
  congr 1
  apply List.filter_congr
  intro j _
  simp only [Function.comp, decide_eq_decide]
  constructor
  · intro ⟨a, b⟩
    have p : 1 ≤ j := by
      rcases Nat.eq_zero_or_pos j with z | z
      · subst z; omega
      · exact z
    refine ⟨p, ?_⟩
    obtain ⟨i, rfl⟩ : ∃ i, j = i + 1 := ⟨j - 1, by omega⟩
    apply Nat.succ_le_succ
    apply (Nat.le_div_iff_mul_le hh).2
    rw [Nat.succ_mul] at b; omega
  · intro ⟨a, b⟩
    obtain ⟨i, rfl⟩ : ∃ i, j = i + 1 := ⟨j - 1, by omega⟩
    have := (Nat.le_div_iff_mul_le hh).1 (Nat.le_of_succ_le_succ b)
    rw [Nat.succ_mul]; omega

omit [LE F] [LT F] [DecidableEq F] [DecidableLT F] [Std.LawfulOrderLT F] [Std.IsLinearOrder F] [OrderedRing F] in
/-- The noise is the mean size of the plain sums over the frames of the quiet start. -/
theorem noise_is {ρ : Nat → C F} {m : Nat} (h : Roots ρ (m + 1)) (window : Nat → F) (mag : C F → F) (quiet : Nat)
    (xs : List F) (hq : 2 ^ (m + 1) ≤ quiet) (hc : quiet ≤ xs.length) (k : Nat) (hk : k ≤ 2 ^ m) :
    (noiseOf ρ (m + 1) window mag quiet xs).getD k 0 =
      mean ((List.range ((quiet - 2 ^ (m + 1)) / 2 ^ m + 1)).map fun j =>
        mag (eval (pow (ρ (m + 1)) k) (frameAt (2 ^ (m + 1)) window (fun i => xs.getD i 0) (j * 2 ^ m)))) := by
  have hh : 0 < 2 ^ m := Nat.two_pow_pos m
  have size : 2 ^ (m + 1) = 2 ^ m + 2 ^ m := by rw [Nat.pow_succ]; omega
  have half : 2 ^ (m + 1) / 2 = 2 ^ m := by omega
  rw [noise_at _ _ _ _ _ _ _ (by omega), quiet_are m quiet _ hq hc, List.map_map]
  congr 1
  apply List.map_congr_left
  intro j _
  simp only [Function.comp, spectrum, half]
  rw [fft_is_dft h (m + 1) (Nat.le_refl _) _ (by simp [frameAt]) k (by omega)]
  congr 2
  apply List.map_congr_left
  intro i _
  rw [padded, ite_eq_right (by rw [Nat.succ_mul]; omega),
    show (j + 1) * 2 ^ m + i - 2 ^ m = j * 2 ^ m + i by rw [Nat.succ_mul]; omega]

omit [LE F] [LT F] [DecidableEq F] [DecidableLT F] [Std.LawfulOrderLT F] [Std.IsLinearOrder F] [OrderedRing F] in
theorem eval_silent (z : C F) (x : List (C F)) (h : ∀ v, v ∈ x → v = (0, 0)) : eval z x = (0, 0) := by
  induction x with
  | nil => rfl
  | cons a x ih =>
    rw [eval, ih fun v hv => h v (List.mem_cons_of_mem _ hv), h a List.mem_cons_self]
    apply Prod.ext <;> simp only [join, mul] <;> grind

/-- One click in the middle of a signal that is all quiet start: it is its own noise, and only the floor's share of it
is left. -/
theorem click_taken {ρ : Nat → C F} {m : Nat} (h : Roots ρ (m + 1)) (window : Nat → F)
    (halves : ∀ i, i < 2 ^ m → window i + window (i + 2 ^ m) = 1) (starts : window 0 = 0) {mag : C F → F}
    (sized : Sized mag) (over floor a : F) (once : 1 ≤ over) (up : 0 ≤ floor) :
    let xs := List.replicate (2 ^ m) 0 ++ a :: List.replicate (2 ^ m - 1) 0
    (run ρ (m + 1) window mag (2 ^ (m + 1)) over floor xs).2 = xs.map (floor * ·) := by
  intro xs
  have hh : 0 < 2 ^ m := Nat.two_pow_pos m
  have size : 2 ^ (m + 1) = 2 ^ m + 2 ^ m := by rw [Nat.pow_succ]; omega
  have half : 2 ^ (m + 1) / 2 = 2 ^ m := by omega
  have len : xs.length = 2 ^ (m + 1) := by simp only [xs, List.length_append, List.length_replicate, List.length_cons]; omega
  have none : ∀ i, i ≠ 2 ^ m → xs.getD i 0 = 0 := by
    intro i hi
    rcases Nat.lt_or_ge i (2 ^ m) with l | l
    · simp [xs, List.getD_eq_getElem?_getD, List.getElem?_append_left, l]
    · obtain ⟨j, rfl⟩ : ∃ j, i = 2 ^ m + (j + 1) := ⟨i - 2 ^ m - 1, by omega⟩
      simp only [xs, List.getD_eq_getElem?_getD]
      rw [List.getElem?_append_right (by simp), List.length_replicate, Nat.add_sub_cancel_left, List.getElem?_cons_succ,
        List.getElem?_replicate]
      split <;> rfl
  apply run_floor h window halves sized
  intro s hs k hk
  rw [froms_are _ _ hh (by omega), List.mem_map] at hs
  obtain ⟨j, hj, rfl⟩ := hs
  have n : (run ρ (m + 1) window mag (2 ^ (m + 1)) over floor xs).1.getD k 0 =
      mag ((spectrum ρ (m + 1) window xs (2 ^ m)).getD k (0, 0)) := by
    show (noiseOf ρ (m + 1) window mag (2 ^ (m + 1)) xs).getD k 0 = _
    rw [noise_at _ _ _ _ _ _ _ (by omega), quiet_are m _ _ (Nat.le_refl _) (by omega), Nat.sub_self, Nat.zero_div]
    simp only [mean, List.range_succ, List.range_zero, List.nil_append, List.map_cons, List.map_nil, List.foldl_cons,
      List.foldl_nil, List.length_cons, List.length_nil, Nat.zero_add, Nat.one_mul]
    have one : ((1 : Nat) : F) = 1 := by rw [show (1 : Nat) = 0 + 1 from rfl, Semiring.natCast_succ, Semiring.natCast_zero]; grind
    rw [one]; grind
  rw [n]
  by_cases mid : j = 1
  · subst mid
    rw [Nat.one_mul]
    have v₀ := (sized ((spectrum ρ (m + 1) window xs (2 ^ m)).getD k (0, 0))).1
    have p := OrderedRing.mul_nonneg (show 0 ≤ over - 1 by grind) v₀
    have q := OrderedRing.mul_nonneg up v₀
    grind
  · have quietly : (spectrum ρ (m + 1) window xs (j * 2 ^ m)).getD k (0, 0) = (0, 0) := by
      rw [spectrum, fft_is_dft h (m + 1) (Nat.le_refl _) _ (by simp [frameAt]) k (by omega)]
      apply eval_silent
      intro v hv
      simp only [frameAt, List.mem_map, List.mem_range] at hv
      obtain ⟨i, hi, rfl⟩ := hv
      have : window i * padded (2 ^ (m + 1) / 2) xs (j * 2 ^ m + i) = 0 := by
        rw [padded, half]
        split
        · grind
        · by_cases p : j * 2 ^ m + i - 2 ^ m = 2 ^ m
          · have : i = 0 := by
              rcases Nat.lt_or_ge j 2 with l | l
              · obtain rfl : j = 0 := by omega
                omega
              · have := Nat.mul_le_mul_right (2 ^ m) l
                omega
            rw [this, starts]; grind
          · rw [none _ p]; grind
      rw [this]
    have z : mag (0, 0) = 0 := by
      have s := (sized (0, 0)).2
      have : mag (0, 0) ^ 2 = 0 := by unfold Transform.size at s; grind
      exact Lean.Grind.Field.of_pow_eq_zero _ _ this
    rw [quietly, z]
    have := OrderedRing.mul_nonneg (show 0 ≤ over by have := OrderedRing.zero_lt_one (R := F); grind)
      (sized ((spectrum ρ (m + 1) window xs (2 ^ m)).getD k (0, 0))).1
    grind

end Run

end Transform

/-! ## The reference cases -/

open Transform (C Roots mul)

/-- The turning factors up to frames of four: 1, -1 and -i. -/
def quarters (m : Nat) : C Rat := if m = 0 then (1, 0) else if m = 1 then (-1, 0) else (0, -1)

theorem quarter_roots : Roots quarters 2 where
  one := rfl
  half := rfl
  double := by
    intro m hm
    match m, hm with
    | 0, _ => decide +kernel
    | 1, _ => decide +kernel
  unit := by
    intro m hm
    match m, hm with
    | 0, _ => decide +kernel
    | 1, _ => decide +kernel
    | 2, _ => decide +kernel

/-- The window over four samples. -/
def hann (i : Nat) : Rat := [0, 1 / 2, 1, 1 / 2].getD i 0

/-- The whole part of a root below `2 ^ bits`. -/
def rootBelow : Nat → Nat → Nat → Nat
  | 0, _, r => r
  | bits + 1, n, r => rootBelow bits n (if (r + 2 ^ bits) * (r + 2 ^ bits) ≤ n then r + 2 ^ bits else r)

/-- The size of a complex number whose parts are fractions, right where it is a fraction itself. -/
def length (c : C Rat) : Rat :=
  let q := Transform.size c
  (rootBelow 16 q.num.toNat 0 : Rat) / (rootBelow 16 q.den 0 : Rat)

/-- Every size the run asks for is a fraction, so `length` is right for it. -/
abbrev Whole (xs : List Rat) : Prop :=
  ∀ start ∈ Transform.froms 2 xs.length 0 (xs.length + 2), ∀ k ∈ [0, 1, 2],
    let c := (Transform.spectrum quarters 2 hann xs start).getD k (0, 0)
    length c * length c = Transform.size c

def fraction (v : List Int) : Rat := ((v.getD 0 0 : Int) : Rat) / ((v.getD 1 1 : Int) : Rat)

/-- What a case states of a request that the script accepts, for frames of four: how many samples are quiet, `over`
and `floor` as fractions, the samples, and the noise and every value as fractions. -/
def Answers (quiet : Nat) (over floor samples hums hum_dens nums dens : List Int) : Prop :=
  (4 ≤ quiet ∧ quiet ≤ samples.length) ∧
  (over.length = 2 ∧ floor.length = 2 ∧ 0 < over.getD 1 0 ∧ 0 < floor.getD 1 0 ∧ 0 ≤ over.getD 0 0 ∧
    0 ≤ floor.getD 0 0 ∧ floor.getD 0 0 ≤ floor.getD 1 0) ∧
  (hums.length = hum_dens.length ∧ nums.length = dens.length ∧ ∀ d ∈ hum_dens ++ dens, 0 < d) ∧
  let xs := samples.map fun (v : Int) => (v : Rat)
  let parts := List.zipWith fun (n d : Int) => (n : Rat) / (d : Rat)
  Whole xs ∧ Transform.run quarters 2 hann length quiet (fraction over) (fraction floor) xs = (parts hums hum_dens, parts nums dens)

/-- A case has a value for every sample. -/
theorem answers_length {quiet : Nat} {over floor samples hums hum_dens nums dens : List Int}
    (h : Answers quiet over floor samples hums hum_dens nums dens) : nums.length = samples.length := by
  have a := congrArg (fun r => r.2.length) h.2.2.2.2
  have b := h.2.2.1.2.1
  simp only [Transform.run_length, List.length_map, List.length_zipWith] at a
  omega

example : Answers 4 [0, 1] [0, 1] [3, 8, 0, 8] [8, 0, 8] [1, 1, 1] [3, 8, 0, 8] [1, 1, 1, 1] := by
  unfold Answers; decide +kernel

end Algoglyph.SpectralSubtraction
