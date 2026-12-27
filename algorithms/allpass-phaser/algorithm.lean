/-!
# The allpass phaser, in Lean 4

What `algorithm.rhai` rests on, over fractions, in Lean 4 core (no Mathlib). A sample passes a chain of allpass
stages, each with one value of memory and all with the same gain, which moves in a triangle; what comes out of
the chain is added to the sample.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `chain_step`: for one sample and any number of stages, the energy that came into the chain less the energy that
  went out is `1 - gain²` times what the memories gained.
- `lossless`: so while the gain stands still, for every signal, the chain loses nothing and makes nothing.
- `run_by_stages`: the whole phaser, its gain moving, is the sample and `mix` times what the stages make of the
  signal one after the other, each run over all of it alone. `stage_at` says what one stage gives at every sample.
- `run_fixed`: with `low = high` the phaser is the sample and `mix` times the chain of `lossless`.
- `gain_between`: the moving gain never leaves the stretch from `low` to `high`.
- The reference cases (`cases.lean`): every value, exactly.

Not proved:
- That energy is kept while the gain moves; it is not, exactly. Where the notches stand, anything about rounding,
  or that `algorithm.rhai` computes this model.
-/

namespace Algoglyph.AllpassPhaser

/-- The triangle: 0 at the start of a period and highest in its middle, 1 there when the period is even and
`(period - 1) / period` when it is odd. -/
def tri (n period : Nat) : Rat :=
  let p := n % period
  if 2 * p ≤ period then (2 * p : Rat) / period else (2 * (period - p : Nat) : Rat) / period

/-- The gain at sample `n`. -/
def gain (low high : Rat) (period n : Nat) : Rat := low + (high - low) * tri n period

/-- One sample through every stage: what leaves the last one, and the new memories. -/
def chain (g : Rat) : Rat → List Rat → Rat × List Rat
  | x, [] => (x, [])
  | x, last :: rest =>
    let fed := x + g * last
    let r := chain g (last - g * fed) rest
    (r.1, fed :: r.2)

/-- The energy of a list of values. -/
def energy : List Rat → Rat
  | [] => 0
  | v :: vs => v * v + energy vs

theorem chain_step (g x : Rat) (mem : List Rat) :
    x * x - (chain g x mem).1 * (chain g x mem).1 = (1 - g * g) * (energy (chain g x mem).2 - energy mem) := by
  induction mem generalizing x with
  | nil => simp only [chain, energy]; grind
  | cons last rest ih =>
    have h := ih (last - g * (x + g * last))
    simp only [chain, energy] at *
    grind

/-- The chain alone over a signal, with the gain standing still. -/
def pass (g : Rat) : List Rat → List Rat → List Rat × List Rat
  | mem, [] => ([], mem)
  | mem, x :: xs => let c := chain g x mem; let r := pass g c.2 xs; (c.1 :: r.1, r.2)

theorem lossless (g : Rat) (xs mem : List Rat) :
    energy xs + (1 - g * g) * energy mem = energy (pass g mem xs).1 + (1 - g * g) * energy (pass g mem xs).2 := by
  induction xs generalizing mem with
  | nil => simp only [pass, energy]
  | cons x xs ih =>
    have h := ih (chain g x mem).2
    have s := chain_step g x mem
    simp only [pass, energy] at *
    grind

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

theorem gain_between (low high : Rat) (period n : Nat) (h : 0 < period) (s : low ≤ high) :
    low ≤ gain low high period n ∧ gain low high period n ≤ high := by
  have ⟨lo, hi⟩ := tri_between n period h
  have w : 0 ≤ high - low := by grind
  have a := Rat.mul_nonneg w lo
  have b := Rat.mul_nonneg w (show 0 ≤ 1 - tri n period by grind)
  unfold gain
  constructor <;> grind

/-- The whole phaser from sample `n` on: the values that go out. -/
def run (low high mix : Rat) (period : Nat) : Nat → List Rat → List Rat → List Rat
  | _, _, [] => []
  | n, mem, x :: xs =>
    let c := chain (gain low high period n) x mem
    (x + mix * c.1) :: run low high mix period (n + 1) c.2 xs

/-! ## The phaser, stage by stage -/

/-- One stage over a whole signal from sample `n` on, holding `last`. -/
def stage (g : Nat → Rat) : Nat → Rat → List Rat → List Rat
  | _, _, [] => []
  | n, last, x :: xs => (last - g n * (x + g n * last)) :: stage g (n + 1) (x + g n * last) xs

/-- The stages one after the other, each over the whole output of the one before. -/
def through (g : Nat → Rat) (n : Nat) : List Rat → List Rat → List Rat
  | [], xs => xs
  | last :: mem, xs => through g n mem (stage g n last xs)

theorem through_nil (g : Nat → Rat) (n : Nat) (mem : List Rat) : through g n mem [] = [] := by
  induction mem with
  | nil => rfl
  | cons _ _ ih => exact ih

theorem through_step (g : Nat → Rat) (n : Nat) (mem : List Rat) (x : Rat) (xs : List Rat) :
    through g n mem (x :: xs) = (chain (g n) x mem).1 :: through g (n + 1) (chain (g n) x mem).2 xs := by
  induction mem generalizing x xs with
  | nil => rfl
  | cons last mem ih => simp only [through, stage, chain]; exact ih _ _

theorem run_by_stages (low high mix : Rat) (period n : Nat) (mem xs : List Rat) :
    run low high mix period n mem xs =
      List.zipWith (fun x y => x + mix * y) xs (through (gain low high period) n mem xs) := by
  induction xs generalizing n mem with
  | nil => rfl
  | cons x xs ih => rw [through_step, List.zipWith_cons_cons, run, ih]

/-- What a stage holds before sample `k`: the sample before, and the gain then times what it held then. -/
def held (g : Nat → Rat) (n : Nat) (last : Rat) (xs : List Rat) : Nat → Rat
  | 0 => last
  | k + 1 => xs.getD k 0 + g (n + k) * held g n last xs k

theorem held_later (g : Nat → Rat) (n : Nat) (last x : Rat) (xs : List Rat) (k : Nat) :
    held g n last (x :: xs) (k + 1) = held g (n + 1) (x + g n * last) xs k := by
  induction k with
  | zero => rfl
  | succ k ih =>
    rw [held, ih, held, List.getD_cons_succ, show n + (k + 1) = n + 1 + k by omega]

theorem stage_at (g : Nat → Rat) (xs : List Rat) (n : Nat) (last : Rat) (k : Nat) (h : k < xs.length) :
    (stage g n last xs).getD k 0 = held g n last xs k - g (n + k) * held g n last xs (k + 1) := by
  induction xs generalizing n last k with
  | nil => simp at h
  | cons x xs ih =>
    cases k with
    | zero => rfl
    | succ k =>
      rw [stage, List.getD_cons_succ, ih _ _ k (by simpa using h), held_later, held_later,
        show n + (k + 1) = n + 1 + k by omega]

theorem run_fixed (g mix : Rat) (period n : Nat) (mem xs : List Rat) :
    run g g mix period n mem xs = List.zipWith (fun x y => x + mix * y) xs (pass g mem xs).1 := by
  induction xs generalizing n mem with
  | nil => rfl
  | cons x xs ih =>
    have e : gain g g period n = g := by unfold gain; grind
    rw [run, e, ih, pass, List.zipWith_cons_cons]

/-! ## The reference cases -/

/-- A fraction written as a pair. -/
def frac (p : List Int) : Rat := ((p.getD 0 0 : Int) : Rat) / ((p.getD 1 1 : Int) : Rat)

/-- A fraction written out in full. -/
def Proper (p : List Int) : Prop := p.length = 2 ∧ 0 < p.getD 1 0

instance (p : List Int) : Decidable (Proper p) := inferInstanceAs (Decidable (_ ∧ _))

/-- What a case states, every fraction proper: stages, period, both gains and the mix as fractions, whole samples, and every value. -/
def Answers (stages period : Nat) (low high mix samples nums dens : List Int) : Prop :=
  (0 < stages ∧ 0 < period ∧ Proper low ∧ Proper high ∧ Proper mix) ∧
  (nums.length = samples.length ∧ dens.length = samples.length ∧ ∀ d ∈ dens, 0 < d) ∧
  run (frac low) (frac high) (frac mix) period 0 (List.replicate stages 0)
    (samples.map fun (v : Int) => (v : Rat)) = List.zipWith (fun (n d : Int) => (n : Rat) / (d : Rat)) nums dens

example : Answers 1 2 [1, 2] [1, 2] [1, 1] [4, 0, 0] [2, 3, 3] [1, 1, 2] := by unfold Answers; decide +kernel

end Algoglyph.AllpassPhaser
