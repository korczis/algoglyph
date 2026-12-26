/-!
# Welch's method, in Lean 4

What `algorithm.rhai` rests on, over fractions, in Lean 4 core (no Mathlib). A complex number is a pair of
fractions. The transform splits its values into those at even and at odd places, transforms both and joins them
by butterflies. Its turning factors are left open: all that is asked of them is that they have length one.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `butterfly`: one butterfly doubles the energy of the two numbers it joins.
- `energy_fft`: so for every depth and all values the energy of the transform is the energy of the values times
  their count. No power is lost or made between a segment and its spectrum, which is why a density can be read
  as power.
- `length_fft`: as many numbers come out as went in.
- The reference cases (`cases.lean`): every value of the density, exactly, for segments of two and of four
  samples, whose turning factors are 1 and -i.

Not proved:
- That the turning factors of longer segments are what the script computes, that a tone ends up in its own
  place, how much averaging calms the estimate, anything about rounding, or that `algorithm.rhai` computes this
  model.
-/

namespace Algoglyph.WelchPsd

abbrev C := Rat × Rat

def mul (a b : C) : C := (a.1 * b.1 - a.2 * b.2, a.1 * b.2 + a.2 * b.1)
def size (a : C) : Rat := a.1 * a.1 + a.2 * a.2
def join (w a b : C) : C := (a.1 + (mul w b).1, a.2 + (mul w b).2)
def part (w a b : C) : C := (a.1 - (mul w b).1, a.2 - (mul w b).2)

theorem butterfly (w a b : C) (unit : size w = 1) : size (join w a b) + size (part w a b) = 2 * (size a + size b) := by
  have turned : size (mul w b) = size w * size b := by unfold size mul; grind
  rw [unit] at turned
  unfold size join part at *; grind

def energy : List C → Rat
  | [] => 0
  | v :: vs => size v + energy vs

theorem energy_append (a b : List C) : energy (a ++ b) = energy a + energy b := by
  induction a with
  | nil => simp only [List.nil_append, energy]; grind
  | cons v a ih => simp only [List.cons_append, energy, ih]; grind

def evens : List C → List C
  | a :: _ :: r => a :: evens r
  | r => r
def odds : List C → List C
  | _ :: b :: r => b :: odds r
  | _ => []

/-- Both halves of a stage: the butterflies' sums and their differences, the turning factor moving on by one. -/
def sums (w : Nat → C) : Nat → List C → List C → List C
  | k, a :: as, b :: bs => join (w k) a b :: sums w (k + 1) as bs
  | _, _, _ => []
def differences (w : Nat → C) : Nat → List C → List C → List C
  | k, a :: as, b :: bs => part (w k) a b :: differences w (k + 1) as bs
  | _, _, _ => []

/-- The transform of `2 ^ depth` values; `w m k` is the factor of place `k` in the stage that joins to `2 ^ (m + 1)`. -/
def fft (w : Nat → Nat → C) : Nat → List C → List C
  | 0, x => x
  | m + 1, x => let e := fft w m (evens x); let o := fft w m (odds x); sums (w m) 0 e o ++ differences (w m) 0 e o

theorem split (h : Nat) (x : List C) (len : x.length = 2 * h) :
    (evens x).length = h ∧ (odds x).length = h ∧ energy (evens x) + energy (odds x) = energy x := by
  induction h generalizing x with
  | zero => have : x = [] := List.length_eq_zero_iff.mp (by omega); subst this; exact ⟨rfl, rfl, by simp only [evens, odds, energy]; grind⟩
  | succ h ih =>
    match x, len with
    | a :: b :: r, len =>
      have ⟨p, q, s⟩ := ih r (by simp only [List.length_cons] at len; omega)
      refine ⟨by simp only [evens, List.length_cons, p], by simp only [odds, List.length_cons, q], ?_⟩
      simp only [evens, odds, energy]; grind

theorem stage (w : Nat → C) (unit : ∀ k, size (w k) = 1) (k : Nat) (e o : List C) (same : e.length = o.length) :
    (sums w k e o).length = e.length ∧ (differences w k e o).length = e.length ∧
    energy (sums w k e o) + energy (differences w k e o) = 2 * (energy e + energy o) := by
  induction e generalizing k o with
  | nil => cases o with
    | nil => exact ⟨rfl, rfl, by simp only [sums, differences, energy]; grind⟩
    | cons => simp at same
  | cons a e ih => cases o with
    | nil => simp at same
    | cons b o =>
      have ⟨p, q, s⟩ := ih (k + 1) o (by simpa using same)
      have := butterfly (w k) a b (unit k)
      refine ⟨by simp only [sums, List.length_cons, p], by simp only [differences, List.length_cons, q], ?_⟩
      simp only [sums, differences, energy]; grind

theorem fft_whole (w : Nat → Nat → C) (unit : ∀ m k, size (w m k) = 1) (m : Nat) (x : List C) (len : x.length = 2 ^ m) :
    (fft w m x).length = 2 ^ m ∧ energy (fft w m x) = 2 ^ m * energy x := by
  induction m generalizing x with
  | zero => exact ⟨len, by simp only [fft]; grind⟩
  | succ m ih =>
    have ⟨le, lo, parts⟩ := split (2 ^ m) x (by rw [len, Nat.pow_succ]; omega)
    have ⟨ne, he⟩ := ih (evens x) le
    have ⟨no, ho⟩ := ih (odds x) lo
    have ⟨ls, ld, both⟩ := stage (w m) (unit m) 0 (fft w m (evens x)) (fft w m (odds x)) (by rw [ne, no])
    refine ⟨by simp only [fft, List.length_append, ls, ld, ne, Nat.pow_succ]; omega, ?_⟩
    have : (2 : Rat) ^ (m + 1) = 2 ^ m * 2 := Rat.pow_succ ..
    simp only [fft, energy_append, both, he, ho, this, ← parts]; grind

theorem length_fft (w : Nat → Nat → C) (unit : ∀ m k, size (w m k) = 1) (m : Nat) (x : List C)
    (len : x.length = 2 ^ m) : (fft w m x).length = 2 ^ m := (fft_whole w unit m x len).1

theorem energy_fft (w : Nat → Nat → C) (unit : ∀ m k, size (w m k) = 1) (m : Nat) (x : List C)
    (len : x.length = 2 ^ m) : energy (fft w m x) = 2 ^ m * energy x := (fft_whole w unit m x len).2

/-! ## The reference cases -/

/-- The turning factors of segments of two and of four samples: 1, and -i in the second place. -/
def quarter (_ k : Nat) : C := if k = 0 then (1, 0) else (0, -1)

theorem quarter_unit (m k : Nat) : size (quarter m k) = 1 := by
  unfold quarter; split <;> decide +kernel

/-- The sizes of the first half of one weighted segment's transform, its middle included. -/
def periodogram (depth : Nat) (window samples : List Rat) : List Rat :=
  ((fft quarter depth (List.zipWith (fun w x => (w * x, 0)) window samples)).take (2 ^ depth / 2 + 1)).map size

/-- The density of every frequency: the segments' sizes added up, over the rate, the window's energy and the count;
all but the first and the last stand for two frequencies, one below zero. -/
def density (depth hop count : Nat) (rate : Rat) (window samples : List Rat) : List Rat :=
  let half := 2 ^ depth / 2
  let all := (List.range count).map fun k => periodogram depth window (samples.drop (k * hop))
  let power := window.foldl (fun s w => s + w * w) 0
  (List.range (half + 1)).map fun k =>
    (if k = 0 ∨ k = half then 1 else 2) * (all.foldl (fun s p => s + p.getD k 0) 0) / (rate * power * (count : Rat))

/-- What a case states: the depth, the hop, the count of segments, the rate, the window in halves, whole samples, and the
density as fractions. -/
def Answers (depth hop count : Nat) (rate : Int) (halves samples nums dens : List Int) : Prop :=
  density depth hop count (rate : Rat) (halves.map fun (v : Int) => (v : Rat) / 2) (samples.map fun (v : Int) => (v : Rat))
    = List.zipWith (fun (n d : Int) => (n : Rat) / (d : Rat)) nums dens

example : Answers 1 2 2 1 [2, 2] [1, 1, 3, 1] [5, 1] [1, 1] := by unfold Answers; decide +kernel

end Algoglyph.WelchPsd
