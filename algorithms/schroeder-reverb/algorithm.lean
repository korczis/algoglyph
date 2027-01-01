/-!
# Schroeder's reverberator, in Lean 4

What `algorithm.rhai` rests on, over fractions, in Lean 4 core (no Mathlib). Combs side by side, each a line of
delay fed back so that all of them lose the same share in every sample; the mean of them goes through allpass
filters one after another.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `click_through_comb`: a comb of any length whose gain is `decay ^ delay` turns a click into echoes that all lie
  on one curve: at every whole number of delays the value is `decay ^ n`, elsewhere it is nothing.
- `echoes_counted`: so for combs side by side the values add up, at every moment `n`, to `decay ^ n` times the
  number of combs whose delay divides `n`. The colour of the hall is in the delays, the length in `decay` alone.
- `lossless`: one allpass filter gives out the energy that came in, less what its line still holds.
- `never_louder`: so a chain of them, of any lengths, never gives out more energy than it was given.
- The reference cases (`cases.lean`): every value, exactly.

Not proved:
- That the echoes are dense enough to sound like a hall, how long the tail lasts in seconds, anything about
  rounding, or that `algorithm.rhai` computes this model.
-/

namespace Algoglyph.SchroederReverb

/-! ## The combs -/

/-- A comb: the sample and `gain` times its own value of `delay` samples ago. `past` is newest first. -/
def comb (gain : Rat) (delay : Nat) : List Rat → List Rat → List Rat
  | _, [] => []
  | past, x :: xs =>
    let y := x + gain * past.getD (delay - 1) 0
    y :: comb gain delay (y :: past) xs

/-- What a click leaves at moment `n`. -/
def echo (decay : Rat) (delay n : Nat) : Rat := if delay ∣ n then decay ^ n else 0

/-- The echoes of the moments before `n`, newest first. -/
def before (decay : Rat) (delay : Nat) : Nat → List Rat
  | 0 => []
  | n + 1 => echo decay delay n :: before decay delay n

/-- The echoes of `k` moments from `n` on. -/
def onward (decay : Rat) (delay : Nat) : Nat → Nat → List Rat
  | _, 0 => []
  | n, k + 1 => echo decay delay n :: onward decay delay (n + 1) k

theorem before_getD (r : Rat) (d n i : Nat) :
    (before r d n).getD i 0 = if i < n then echo r d (n - 1 - i) else 0 := by
  induction n generalizing i with
  | zero => simp [before]
  | succ n ih =>
    cases i with
    | zero => simp [before]
    | succ i =>
      have e : n + 1 - 1 - (i + 1) = n - 1 - i := by omega
      simp only [before, List.getD_cons_succ, ih, e, Nat.add_lt_add_iff_right]

theorem power_add (r : Rat) (a b : Nat) : r ^ a * r ^ b = r ^ (a + b) := by
  induction b with
  | zero => simp only [Rat.pow_zero, Rat.mul_one, Nat.add_zero]
  | succ b ih => rw [Rat.pow_succ, ← Rat.mul_assoc, ih, ← Rat.pow_succ, Nat.add_assoc]

theorem echo_again (r : Rat) (d n : Nat) (hd : 0 < d) (hn : 0 < n) :
    0 + r ^ d * (before r d n).getD (d - 1) 0 = echo r d n := by
  rw [before_getD]
  by_cases h : d ≤ n
  · have a : d - 1 < n := by omega
    have b : n - 1 - (d - 1) = n - d := by omega
    have c : (d ∣ n - d) ↔ (d ∣ n) := by
      constructor
      · intro ⟨q, hq⟩; exact ⟨q + 1, by rw [Nat.mul_succ]; omega⟩
      · intro h'; exact Nat.dvd_sub h' (Nat.dvd_refl d)
    simp only [a, ite_true, b, echo, c]
    split
    · rw [Rat.zero_add, power_add]; congr 1; omega
    · simp only [Rat.mul_zero, Rat.add_zero]
  · have a : ¬ d - 1 < n := by omega
    have c : ¬ d ∣ n := fun h' => h (Nat.le_of_dvd hn h')
    simp only [a, echo, c, ite_false, Rat.mul_zero, Rat.add_zero]

theorem silence_after (r : Rat) (d n k : Nat) (hd : 0 < d) (hn : 0 < n) :
    comb (r ^ d) d (before r d n) (List.replicate k 0) = onward r d n k := by
  induction k generalizing n with
  | zero => simp [comb, onward]
  | succ k ih =>
    simp only [List.replicate_succ, comb, onward, echo_again r d n hd hn]
    exact congrArg _ (ih (n + 1) (Nat.succ_pos n))

theorem click_through_comb (r : Rat) (d k : Nat) (hd : 0 < d) :
    comb (r ^ d) d [] (1 :: List.replicate k 0) = onward r d 0 (k + 1) := by
  have one : (1 : Rat) + r ^ d * ([] : List Rat).getD (d - 1) 0 = echo r d 0 := by
    simp only [echo, Nat.dvd_zero, ite_true, List.getD_nil, Rat.mul_zero, Rat.pow_zero, Rat.add_zero]
  simp only [comb, onward, one]
  exact congrArg _ (silence_after r d 1 k hd Nat.one_pos)

theorem echoes_counted (r : Rat) (ds : List Nat) (n : Nat) :
    (ds.map fun d => echo r d n).sum = (ds.countP fun d => decide (d ∣ n) : Nat) * r ^ n := by
  induction ds with
  | nil => simp
  | cons d ds ih =>
    simp only [List.map_cons, List.sum_cons, ih, List.countP_cons]
    by_cases h : d ∣ n
    · simp only [echo, h, ite_true, decide_true, Rat.natCast_add]; grind
    · simp only [echo, h, ite_false, decide_false, Bool.false_eq_true, Nat.add_zero]; grind

/-! ## The allpass filters -/

/-- The energy of a list of values. -/
def energy : List Rat → Rat
  | [] => 0
  | v :: vs => v * v + energy vs

theorem energy_append (a b : List Rat) : energy (a ++ b) = energy a + energy b := by
  induction a with
  | nil => simp only [List.nil_append, energy]; grind
  | cons v a ih => simp only [List.cons_append, energy, ih]; grind

theorem square_nonneg (v : Rat) : 0 ≤ v * v := by
  by_cases h : 0 ≤ v
  · exact Rat.mul_nonneg h h
  · have := Rat.mul_nonneg (show 0 ≤ -v by grind) (show 0 ≤ -v by grind)
    grind

theorem energy_nonneg (a : List Rat) : 0 ≤ energy a := by
  induction a with
  | nil => simp [energy]
  | cons v a ih =>
    have := square_nonneg v
    simp only [energy]; grind

/-- An allpass filter over a signal; the line is kept with its end first. -/
def pass (g : Rat) : List Rat → List Rat → List Rat × List Rat
  | line, [] => ([], line)
  | [], x :: xs => let r := pass g [] xs; (x :: r.1, r.2)
  | last :: line, x :: xs =>
    let fed := x + g * last
    let r := pass g (line ++ [fed]) xs
    ((last - g * fed) :: r.1, r.2)

theorem lossless (g : Rat) (xs line : List Rat) :
    energy xs + (1 - g * g) * energy line = energy (pass g line xs).1 + (1 - g * g) * energy (pass g line xs).2 := by
  induction xs generalizing line with
  | nil => simp only [pass, energy]
  | cons x xs ih =>
    cases line with
    | nil => have := ih []; simp only [pass, energy] at *; grind
    | cons last line =>
      have h := ih (line ++ [x + g * last])
      simp only [pass, energy, energy_append] at *
      grind

/-- Allpass filters one after another, every line empty at the start. -/
def chain (g : Rat) : List Nat → List Rat → List Rat
  | [], xs => xs
  | d :: ds, xs => chain g ds (pass g (List.replicate d 0) xs).1

theorem energy_silence (d : Nat) : energy (List.replicate d 0) = 0 := by
  induction d with
  | zero => rfl
  | succ d ih => simp only [List.replicate_succ, energy, ih]; grind

theorem never_louder (g : Rat) (small : g * g ≤ 1) (ds : List Nat) (xs : List Rat) :
    energy (chain g ds xs) ≤ energy xs := by
  induction ds generalizing xs with
  | nil => simp only [chain]; grind
  | cons d ds ih =>
    have h := ih (pass g (List.replicate d 0) xs).1
    have b := lossless g xs (List.replicate d 0)
    have held : 0 ≤ (1 - g * g) * energy (pass g (List.replicate d 0) xs).2 :=
      Rat.mul_nonneg (by grind) (energy_nonneg _)
    rw [energy_silence] at b
    simp only [chain]; grind

/-! ## The reference cases -/

/-- The mean of the combs over a signal. -/
def ring (decay : Rat) (combs : List Nat) (xs : List Rat) : List Rat :=
  (combs.foldl (fun s d => List.zipWith (· + ·) s (comb (decay ^ d) d [] xs)) (xs.map fun _ => 0)).map
    (· / (combs.length : Rat))

/-- What a case states: both lists of delays, both gains as fractions, whole samples, every value as a fraction. -/
def Answers (combs allpasses : List Nat) (decay gain samples nums dens : List Int) : Prop :=
  chain (((gain.getD 0 0 : Int) : Rat) / ((gain.getD 1 1 : Int) : Rat)) allpasses
    (ring (((decay.getD 0 0 : Int) : Rat) / ((decay.getD 1 1 : Int) : Rat)) combs
      (samples.map fun (v : Int) => (v : Rat))) = List.zipWith (fun (n d : Int) => (n : Rat) / (d : Rat)) nums dens

example : Answers [1, 2] [] [1, 2] [0, 1] [8, 0, 0] [8, 2, 2] [1, 1, 1] := by unfold Answers; decide +kernel

end Algoglyph.SchroederReverb
