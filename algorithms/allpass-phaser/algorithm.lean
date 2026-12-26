/-!
# The allpass phaser, in Lean 4

What `algorithm.rhai` rests on, over fractions, in Lean 4 core (no Mathlib). A sample passes a chain of allpass
stages, each with one value of memory and all with the same gain, which moves in a triangle; what comes out of
the chain is added to the sample.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `chain_step`: for one sample and any number of stages, the energy that came into the chain less the energy that
  went out is `1 - gain²` times what the memories gained.
- `lossless`: so while the gain stands still, for every signal, the chain loses nothing and makes nothing.
- `gain_between`: the moving gain never leaves the stretch from `low` to `high`.
- The reference cases (`cases.lean`): every value, exactly.

Not proved:
- That energy is kept while the gain moves; it is not, exactly. Where the notches stand, anything about rounding,
  or that `algorithm.rhai` computes this model.
-/

namespace Algoglyph.AllpassPhaser

/-- The triangle: 0 at the start of a period, 1 in its middle. -/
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

/-! ## The reference cases -/

/-- A fraction written as a pair. -/
def frac (p : List Int) : Rat := ((p.getD 0 0 : Int) : Rat) / ((p.getD 1 1 : Int) : Rat)

/-- What a case states: stages, period, both gains and the mix as fractions, whole samples, and every value. -/
def Answers (stages period : Nat) (low high mix samples nums dens : List Int) : Prop :=
  run (frac low) (frac high) (frac mix) period 0 (List.replicate stages 0)
    (samples.map fun (v : Int) => (v : Rat)) = List.zipWith (fun (n d : Int) => (n : Rat) / (d : Rat)) nums dens

example : Answers 1 2 [1, 2] [1, 2] [1, 1] [4, 0, 0] [2, 3, 3] [1, 1, 2] := by unfold Answers; decide +kernel

end Algoglyph.AllpassPhaser
