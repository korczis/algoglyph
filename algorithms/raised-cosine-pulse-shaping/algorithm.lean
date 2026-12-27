/-!
# Raised-cosine pulse shaping, in Lean 4

What `algorithm.rhai` does, exactly, in Lean 4 core (no Mathlib). `run` is the whole of it: it works out the pulse
from the roll-off and the reach by the script's own formula, adds it into the line once for every symbol, and notes
what stood at the instant of the symbol before and after. It is stated over any ordered field, so it holds for the
real numbers. Such a field need not have a sine: `pi` and `sin` are given to it, and `Sine` says all that is asked of
them. `pi` is above 0, `sin` is 0 at every whole multiple of `pi`, 1 at half of it, and `sin (-x) = -sin x`. The real
ones are such a pair; others are too, so nothing here tells the real sine from them.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `pulse_clean`: the pulse of the script is one in its middle and nothing at the instants of all other symbols, for
  every roll-off from 0 on and every count of samples to a symbol.
- `run_steps`: so for every row of symbols the steps say, symbol by symbol, that nothing stood at its instant before
  and that the symbol itself stands there after.
- `run_instants`: at the end every symbol still stands at its instant: those sent later leave it alone.
- `run_line`: every value of the line is the sum over the symbols of each times the pulse in its own place.
  `run_sizes`: the pulse has `2 * per * reach + 1` values and the line `per` more for every further symbol.
- `pulse_even`: the pulse is the same to both sides.
- `widest_pulse`: at the widest roll-off, 1, with two samples to a symbol, the pulse is a half, one and a half, and
  nothing else, whatever `pi` and `sin` are. `single_pulse`: with one sample to a symbol it is one alone.
- `mirror_adds_up`: the spectrum usually stated for the pulse, flat and then sloping down by a sine, adds up to one
  with its own mirror image about the edge of the narrowest band, for every roll-off above 0 and up to 1.
- The reference cases (`cases.lean`): the pulse, the line and the steps that `run` returns, exactly. They have the two
  pulses of `widest_pulse` and `single_pulse`.

Not proved:
- That `mirror_adds_up` speaks of this pulse: nothing here says that the spectrum is the one of the pulse.
- How much of the pulse lies outside the band once its tails are cut off, or anything about the line between instants.
- Anything about rounding, or that `algorithm.rhai` computes this model.
-/

namespace Algoglyph.RaisedCosinePulseShaping

open Lean.Grind (Field Semiring OrderedRing)

attribute [local instance] Semiring.natCast

section Pulse

variable {F : Type} [Field F] [LE F] [LT F] [DecidableEq F] [DecidableLE F]

/-- What is asked of `pi` and `sin`. -/
structure Sine (pi : F) (sin : F → F) : Prop where
  above : 0 < pi
  whole : ∀ k : Nat, sin (pi * (k : F)) = 0
  half : sin (pi / 2) = 1
  odd : ∀ x, sin (-x) = -sin x

/-- The sine of `pi x` over `pi x`, and one where both are zero. -/
def swing (pi : F) (sin : F → F) (x : F) : F := if x = 0 then 1 else sin (pi * x) / (pi * x)

/-- The pulse `i` samples from its middle. -/
def pulse (pi : F) (sin : F → F) (rolloff : F) (per i : Nat) : F :=
  let t := (i : F) / (per : F)
  let u := 2 * rolloff * t
  swing pi sin t * pi / 2 * swing pi sin ((1 - u) / 2) / (1 + u)

/-- The pulse as the script lists it, from `half` samples before its middle to `half` after. -/
def taps (pi : F) (sin : F → F) (rolloff : F) (per half : Nat) : List F :=
  (List.range (2 * half + 1)).map fun i => pulse pi sin rolloff per (if i ≤ half then half - i else i - half)

/-- The line with the pulse added once more, `s` times its size, from sample `from_` on. -/
def add (pulses : List F) (s : F) (from_ : Nat) (values : List F) : List F :=
  values.mapIdx fun n v => if from_ ≤ n then v + s * pulses.getD (n - from_) 0 else v

/-- Every symbol from number `k` on: the instant, what stood there before and what stands there after; and the line. -/
def send (pulses : List F) (per half : Nat) : Nat → List F → List F → List (Nat × F × F) × List F
  | _, [], values => ([], values)
  | k, s :: rest, values =>
    let at_ := half + k * per
    let after := add pulses s (k * per) values
    let r := send pulses per half (k + 1) rest after
    ((at_, values.getD at_ 0, after.getD at_ 0) :: r.1, r.2)

/-- The pulse, the steps and the line, as the script returns them. -/
def run (pi : F) (sin : F → F) (rolloff : F) (per reach : Nat) (symbols : List F) :
    List F × List (Nat × F × F) × List F :=
  let half := per * reach
  let pulses := taps pi sin rolloff per half
  (pulses, send pulses per half 0 symbols (List.replicate (2 * half + (symbols.length - 1) * per + 1) 0))

/-! ## The line, for any pulse -/

/-- What the symbols from number `k` on put at sample `n`, each with the pulse in its own place. -/
def line (pulses : List F) (per : Nat) : Nat → List F → Nat → F
  | _, [], _ => 0
  | k, s :: rest, n => (if k * per ≤ n then s * pulses.getD (n - k * per) 0 else 0) + line pulses per (k + 1) rest n

omit [LE F] [LT F] [DecidableEq F] [DecidableLE F] in
theorem add_length (pulses : List F) (s : F) (from_ : Nat) (values : List F) :
    (add pulses s from_ values).length = values.length := by simp [add]

omit [LE F] [LT F] [DecidableEq F] [DecidableLE F] in
theorem add_at (pulses : List F) (s : F) (from_ n : Nat) (values : List F) (h : n < values.length) :
    (add pulses s from_ values).getD n 0 =
      values.getD n 0 + if from_ ≤ n then s * pulses.getD (n - from_) 0 else 0 := by
  simp only [add, List.getD_eq_getElem?_getD, List.getElem?_mapIdx, List.getElem?_eq_getElem h, Option.map_some,
    Option.getD_some]
  split <;> grind

omit [LE F] [LT F] [DecidableEq F] [DecidableLE F] in
theorem send_length (pulses : List F) (per half : Nat) (symbols : List F) (k : Nat) (values : List F) :
    (send pulses per half k symbols values).2.length = values.length := by
  induction symbols generalizing k values with
  | nil => rfl
  | cons s rest ih => simp only [send, ih, add_length]

omit [LE F] [LT F] [DecidableEq F] [DecidableLE F] in
theorem send_line (pulses : List F) (per half : Nat) (symbols : List F) (k n : Nat) (values : List F)
    (h : n < values.length) :
    (send pulses per half k symbols values).2.getD n 0 = values.getD n 0 + line pulses per k symbols n := by
  induction symbols generalizing k values with
  | nil => simp only [send, line]; grind
  | cons s rest ih =>
    simp only [send, line]
    rw [ih (k + 1) _ (by rw [add_length]; exact h), add_at _ _ _ _ _ h]
    grind

/-- One in the middle, nothing at the instants of the others, to either side. -/
def Clean (pulses : List F) (per half : Nat) : Prop :=
  pulses.getD half 0 = 1 ∧ ∀ j, 0 < j →
    pulses.getD (half + j * per) 0 = 0 ∧ (j * per ≤ half → pulses.getD (half - j * per) 0 = 0)

omit [LE F] [LT F] [DecidableEq F] [DecidableLE F] in
/-- What symbol `k` puts at the instant of symbol `j`. -/
theorem share {pulses : List F} {per half : Nat} (h : Clean pulses per half) (s : F) (k j : Nat) :
    (if k * per ≤ half + j * per then s * pulses.getD (half + j * per - k * per) 0 else 0) = if k = j then s else 0 := by
  rcases Nat.lt_trichotomy k j with c | c | c
  · obtain ⟨d, rfl⟩ := Nat.exists_eq_add_of_lt c
    have e : half + (k + d + 1) * per - k * per = half + (d + 1) * per := by
      rw [show (k + d + 1) * per = k * per + (d + 1) * per by grind]; omega
    have o : k * per ≤ half + (k + d + 1) * per := by
      rw [show (k + d + 1) * per = k * per + (d + 1) * per by grind]; omega
    rw [ite_eq_left o, e, (h.2 (d + 1) (by omega)).1, ite_eq_right (by omega)]; grind
  · subst c
    rw [ite_eq_left (by omega), show half + k * per - k * per = half by omega, h.1, ite_eq_left rfl]; grind
  · obtain ⟨d, rfl⟩ := Nat.exists_eq_add_of_lt c
    rw [ite_eq_right (show ¬(j + d + 1 = j) by omega)]
    have o : (j + d + 1) * per = j * per + (d + 1) * per := by grind
    split
    · have e : half + j * per - (j + d + 1) * per = half - (d + 1) * per := by omega
      rw [e, (h.2 (d + 1) (by omega)).2 (by omega)]; grind
    · rfl

omit [LE F] [LT F] [DecidableEq F] [DecidableLE F] in
theorem line_instant {pulses : List F} {per half : Nat} (h : Clean pulses per half) (symbols : List F) (k j : Nat) :
    line pulses per k symbols (half + j * per) = if k ≤ j then symbols.getD (j - k) 0 else 0 := by
  induction symbols generalizing k with
  | nil => simp [line]
  | cons s rest ih =>
    simp only [line, share h, ih]
    rcases Nat.lt_trichotomy k j with c | c | c
    · rw [ite_eq_right (by omega), ite_eq_left (by omega), ite_eq_left (by omega),
        show j - k = (j - (k + 1)) + 1 by omega, List.getD_cons_succ]; grind
    · subst c; simp; grind
    · rw [ite_eq_right (by omega), ite_eq_right (by omega), ite_eq_right (by omega)]; grind

omit [LE F] [LT F] [DecidableEq F] [DecidableLE F] in
/-- Whatever has been sent, the instants still to come are empty, and each symbol finds its own so. -/
theorem send_steps {pulses : List F} {per half : Nat} (h : Clean pulses per half) (symbols : List F) (k : Nat)
    (values : List F) (long : ∀ j, j < k + symbols.length → half + j * per < values.length)
    (empty : ∀ j, k ≤ j → j < k + symbols.length → values.getD (half + j * per) 0 = 0) :
    (send pulses per half k symbols values).1 =
      (symbols.zipIdx k).map fun p => (half + p.2 * per, 0, p.1) := by
  induction symbols generalizing k values with
  | nil => rfl
  | cons s rest ih =>
    simp only [List.length_cons] at long empty
    simp only [send, List.zipIdx_cons, List.map_cons]
    rw [empty k (by omega) (by omega), add_at _ _ _ _ _ (long k (by omega)), share h, empty k (by omega) (by omega),
      ih (k + 1) (add pulses s (k * per) values)]
    · simp; grind
    · intro j hj; rw [add_length]; exact long j (by omega)
    · intro j hj hj'
      rw [add_at _ _ _ _ _ (long j (by omega)), share h, empty j (by omega) (by omega), ite_eq_right (by omega)]
      grind

/-! ## The pulse of the script -/

omit [LE F] [LT F] [DecidableEq F] [DecidableLE F] in
theorem list_at (f : Nat → F) (n i : Nat) (h : i < n) : ((List.range n).map f).getD i 0 = f i := by
  simp [List.getD_eq_getElem?_getD, h]

omit [LE F] [LT F] [DecidableEq F] [DecidableLE F] in
theorem list_past (f : Nat → F) (n i : Nat) (h : n ≤ i) : ((List.range n).map f).getD i 0 = 0 := by
  simp [List.getD_eq_getElem?_getD, h]

omit [LE F] [LT F] [DecidableLE F] in
theorem taps_length (pi : F) (sin : F → F) (rolloff : F) (per half : Nat) :
    (taps pi sin rolloff per half).length = 2 * half + 1 := by simp [taps]

omit [LE F] [LT F] [DecidableLE F] in
/-- The pulse is the same to both sides. -/
theorem pulse_even (pi : F) (sin : F → F) (rolloff : F) (per half d : Nat) (h : d ≤ half) :
    (taps pi sin rolloff per half).getD (half - d) 0 = (taps pi sin rolloff per half).getD (half + d) 0 := by
  rw [taps, list_at _ _ _ (by omega), list_at _ _ _ (by omega)]
  congr 1
  by_cases z : d = 0
  · subst z; simp
  · rw [ite_eq_left (by omega), ite_eq_right (by omega)]; omega

variable [Std.LawfulOrderLT F] [Std.IsLinearOrder F] [OrderedRing F]

omit [DecidableEq F] [DecidableLE F] in
theorem two_ne : (2 : F) ≠ 0 := by have := OrderedRing.zero_lt_one (R := F); grind

omit [DecidableEq F] [DecidableLE F] in
theorem count_nonneg (n : Nat) : (0 : F) ≤ (n : F) := by
  induction n with
  | zero => rw [Semiring.natCast_zero]; exact Std.le_refl 0
  | succ n ih => have := OrderedRing.zero_lt_one (R := F); rw [Semiring.natCast_succ]; grind

omit [DecidableEq F] [DecidableLE F] in
theorem count_ne (n : Nat) (h : 0 < n) : (n : F) ≠ 0 := by
  obtain ⟨m, rfl⟩ := Nat.exists_eq_add_of_lt h
  have := OrderedRing.zero_lt_one (R := F)
  have := count_nonneg (F := F) (0 + m)
  rw [Semiring.natCast_succ]; grind

omit [DecidableLE F] in
theorem swing_whole {pi : F} {sin : F → F} (h : Sine pi sin) (k : Nat) (some : 0 < k) : swing pi sin (k : F) = 0 := by
  rw [swing, ite_eq_right (count_ne k some), h.whole, Lean.Grind.Field.div_eq_mul_inv]; grind

omit [DecidableLE F] in
theorem swing_minus {pi : F} {sin : F → F} (h : Sine pi sin) (x : F) : swing pi sin (-x) = swing pi sin x := by
  unfold swing
  by_cases z : x = 0
  · subst z; grind
  · rw [ite_eq_right z, ite_eq_right (by grind), show pi * -x = -(pi * x) by grind, h.odd]
    simp only [Lean.Grind.Field.div_eq_mul_inv, Lean.Grind.Field.inv_neg]; grind

omit [DecidableLE F] in
theorem swing_half {pi : F} {sin : F → F} (h : Sine pi sin) : swing pi sin (1 / 2) * pi / 2 = 1 := by
  have p : pi ≠ 0 := by have := h.above; grind
  have t := two_ne (F := F)
  rw [swing, ite_eq_right (by grind), show pi * (1 / 2) = pi / 2 by grind, h.half]
  grind

omit [DecidableLE F] in
theorem pulse_middle {pi : F} {sin : F → F} (h : Sine pi sin) (rolloff : F) (per : Nat) :
    pulse pi sin rolloff per 0 = 1 := by
  have e : ((0 : Nat) : F) / (per : F) = 0 := by
    rw [Semiring.natCast_zero, Lean.Grind.Field.div_eq_mul_inv]; grind
  have s := swing_half h
  have z : swing pi sin (0 : F) = 1 := by simp [swing]
  simp only [pulse, e]
  rw [z, show (1 - 2 * rolloff * 0) / 2 = (1 / 2 : F) by grind, show (1 + 2 * rolloff * 0 : F) = 1 by grind]
  grind

omit [DecidableLE F] in
theorem pulse_other {pi : F} {sin : F → F} (h : Sine pi sin) (rolloff : F) (per j : Nat) (p : 0 < per) (o : 0 < j) :
    pulse pi sin rolloff per (j * per) = 0 := by
  have e : ((j * per : Nat) : F) / (per : F) = (j : F) := by
    have := count_ne (F := F) per p
    rw [Semiring.natCast_mul]; grind
  simp only [pulse, e]
  rw [swing_whole h j o]
  simp only [Lean.Grind.Field.div_eq_mul_inv]; grind

omit [DecidableLE F] in
/-- The pulse of the script is one in its middle and nothing at the instants of all other symbols. -/
theorem pulse_clean {pi : F} {sin : F → F} (h : Sine pi sin) (rolloff : F) (per half : Nat) (p : 0 < per) :
    Clean (taps pi sin rolloff per half) per half := by
  have right : ∀ j, 0 < j → (taps pi sin rolloff per half).getD (half + j * per) 0 = 0 := by
    intro j o
    have q := Nat.mul_pos o p
    by_cases c : j * per ≤ half
    · rw [taps, list_at _ _ _ (by omega), ite_eq_right (by omega), show half + j * per - half = j * per by omega]
      exact pulse_other h rolloff per j p o
    · rw [taps, list_past _ _ _ (by omega)]
  refine ⟨?_, fun j o => ⟨right j o, fun c => ?_⟩⟩
  · rw [taps, list_at _ _ _ (by omega), ite_eq_left (by omega), Nat.sub_self, pulse_middle h]
  · rw [pulse_even _ _ _ _ _ _ c, right j o]

/-! ## The whole run -/

omit [LE F] [LT F] [DecidableLE F] [Std.LawfulOrderLT F] [Std.IsLinearOrder F] [OrderedRing F] in
theorem run_sizes (pi : F) (sin : F → F) (rolloff : F) (per reach : Nat) (symbols : List F) :
    let r := run pi sin rolloff per reach symbols
    r.1.length = 2 * (per * reach) + 1 ∧ r.2.2.length = 2 * (per * reach) + (symbols.length - 1) * per + 1 := by
  simp [run, taps_length, send_length]

omit [LE F] [LT F] [DecidableLE F] [Std.LawfulOrderLT F] [Std.IsLinearOrder F] [OrderedRing F] in
/-- Every value of the line is what all symbols put there. -/
theorem run_line (pi : F) (sin : F → F) (rolloff : F) (per reach : Nat) (symbols : List F) (n : Nat)
    (h : n < 2 * (per * reach) + (symbols.length - 1) * per + 1) :
    let r := run pi sin rolloff per reach symbols
    r.2.2.getD n 0 = line r.1 per 0 symbols n := by
  simp only [run]
  rw [send_line _ _ _ _ _ _ _ (by simpa using h)]
  simp [List.getD_eq_getElem?_getD, h]; grind

theorem instant_inside (per half count j : Nat) (h : j < count) : half + j * per < 2 * half + (count - 1) * per + 1 := by
  have := Nat.mul_le_mul_right per (show j ≤ count - 1 by omega)
  omega

omit [DecidableLE F] in
/-- Nothing stands at the instant of a symbol before it is sent, and the symbol itself after. -/
theorem run_steps {pi : F} {sin : F → F} (h : Sine pi sin) (rolloff : F) (per reach : Nat) (p : 0 < per)
    (symbols : List F) :
    (run pi sin rolloff per reach symbols).2.1 = symbols.zipIdx.map fun q => (per * reach + q.2 * per, 0, q.1) := by
  simp only [run]
  apply send_steps (pulse_clean h rolloff per _ p)
  · intro j hj; rw [List.length_replicate]; exact instant_inside _ _ _ _ (by omega)
  · intro j _ hj
    have := instant_inside per (per * reach) symbols.length j (by omega)
    simp [List.getD_eq_getElem?_getD, this]

omit [DecidableLE F] in
/-- When all are sent every symbol still stands at its instant. -/
theorem run_instants {pi : F} {sin : F → F} (h : Sine pi sin) (rolloff : F) (per reach : Nat) (p : 0 < per)
    (symbols : List F) (j : Nat) (o : j < symbols.length) :
    (run pi sin rolloff per reach symbols).2.2.getD (per * reach + j * per) 0 = symbols[j] := by
  have l := run_line pi sin rolloff per reach symbols _ (instant_inside per (per * reach) symbols.length j o)
  simp only at l
  rw [l]
  simp only [run]
  rw [line_instant (pulse_clean h rolloff per _ p), ite_eq_left (by omega)]
  simp [List.getD_eq_getElem?_getD, o]

/-! ## Two pulses without a sine in them -/

omit [DecidableLE F] in
/-- With one sample to a symbol the pulse is one alone. -/
theorem single_pulse {pi : F} {sin : F → F} (h : Sine pi sin) (rolloff : F) (i : Nat) :
    pulse pi sin rolloff 1 i = if i = 0 then 1 else 0 := by
  by_cases z : i = 0
  · rw [z, pulse_middle h, ite_eq_left rfl]
  · have := pulse_other h rolloff 1 i (by omega) (by omega)
    rw [Nat.mul_one] at this
    rw [this, ite_eq_right z]

omit [DecidableLE F] in
/-- At the widest roll-off with two samples to a symbol it is a half, one and a half. -/
theorem widest_pulse {pi : F} {sin : F → F} (h : Sine pi sin) (i : Nat) :
    pulse pi sin 1 2 i = if i = 0 then 1 else if i = 1 then 1 / 2 else 0 := by
  have t := two_ne (F := F)
  have two : ((2 : Nat) : F) = 2 := by
    rw [show (2 : Nat) = 0 + 1 + 1 from rfl, Semiring.natCast_succ, Semiring.natCast_succ, Semiring.natCast_zero]; grind
  rcases Nat.mod_two_eq_zero_or_one i with e | e
  · obtain ⟨j, rfl⟩ : ∃ j, i = j * 2 := ⟨i / 2, by omega⟩
    by_cases z : j = 0
    · subst z; rw [Nat.zero_mul, pulse_middle h, ite_eq_left rfl]
    · rw [pulse_other h 1 2 j (by omega) (by omega), ite_eq_right (by omega), ite_eq_right (by omega)]
  · obtain ⟨m, rfl⟩ : ∃ m, i = 2 * m + 1 := ⟨i / 2, by omega⟩
    have c : ((2 * m + 1 : Nat) : F) = 2 * (m : F) + 1 := by rw [Semiring.natCast_succ, Semiring.natCast_mul, two]
    have u : (2 : F) * 1 * ((2 * (m : F) + 1) / 2) = 2 * (m : F) + 1 := by grind
    simp only [pulse, c, two, u]
    rw [show (1 - (2 * (m : F) + 1)) / 2 = -(m : F) by grind, swing_minus h]
    by_cases z : m = 0
    · subst z
      have s := swing_half h
      rw [Semiring.natCast_zero, show swing pi sin (0 : F) = 1 by simp [swing],
        show ((2 : F) * 0 + 1) / 2 = 1 / 2 by grind]
      simp only [Nat.mul_zero, Nat.zero_add]
      rw [s]; simp; grind
    · rw [swing_whole h m (by omega), ite_eq_right (by omega), ite_eq_right (by omega)]
      simp only [Lean.Grind.Field.div_eq_mul_inv]; grind

/-! ## The spectrum that is stated for it -/

/-- Flat up to the slope, nothing beyond it; `f` is counted in symbols, so that the edge of the narrowest band is a
half. -/
def band (pi : F) (sin : F → F) (rolloff f : F) : F :=
  if 2 * f ≤ 1 - rolloff then 1 else if 1 + rolloff ≤ 2 * f then 0 else (1 - sin (pi * (f - 1 / 2) / rolloff)) / 2

omit [DecidableEq F] in
theorem mirror_adds_up {pi : F} {sin : F → F} (h : Sine pi sin) (rolloff f : F) (some : 0 < rolloff) :
    band pi sin rolloff f + band pi sin rolloff (1 - f) = 1 := by
  have t := two_ne (F := F)
  have o := h.odd (pi * (f - 1 / 2) / rolloff)
  have e : pi * (1 - f - 1 / 2) / rolloff = -(pi * (f - 1 / 2) / rolloff) := by
    simp only [Lean.Grind.Field.div_eq_mul_inv]; grind
  unfold band
  rw [e, o]
  by_cases a : 2 * f ≤ 1 - rolloff
  · rw [ite_eq_left a, ite_eq_right (show ¬ 2 * (1 - f) ≤ 1 - rolloff by grind),
      ite_eq_left (show 1 + rolloff ≤ 2 * (1 - f) by grind)]; grind
  · by_cases b : 1 + rolloff ≤ 2 * f
    · rw [ite_eq_right a, ite_eq_left b, ite_eq_left (show 2 * (1 - f) ≤ 1 - rolloff by grind)]; grind
    · rw [ite_eq_right a, ite_eq_right b, ite_eq_right (show ¬ 2 * (1 - f) ≤ 1 - rolloff by grind),
        ite_eq_right (show ¬ 1 + rolloff ≤ 2 * (1 - f) by grind)]; grind

end Pulse

/-! ## The reference cases -/

/-- In fractions, with 1 for `pi`: nothing at whole numbers, one at a half, and turned over below zero. -/
def stand (x : Rat) : Rat := if x.den = 1 then 0 else if x < 0 then -1 else 1

/-- So the pair the cases are worked out with is one that all the theorems hold for. -/
theorem stand_sine : Sine (1 : Rat) stand where
  above := by decide +kernel
  whole := by
    intro k
    have : ((1 : Rat) * (k : Rat)).den = 1 := by rw [Rat.one_mul]; rfl
    rw [stand, ite_eq_left this]
  half := by decide +kernel
  odd := by
    intro x
    unfold stand
    have d : (-x).den = x.den := rfl
    rw [d]
    split
    · rfl
    · have z : x ≠ 0 := by intro z; subst z; contradiction
      split <;> split <;> grind

/-- What a case states of a request that the script accepts and whose pulse has no sine in it: the pulse and the line as
fractions, and that every symbol finds its instant empty and stands there after. -/
def Answers (symbols : List Int) (per reach : Nat) (rolloff : List Int) (nums dens values valueDens : List Int) :
    Prop :=
  (0 < symbols.length ∧ 0 < reach ∧ (per = 1 ∨ per = 2 ∧ rolloff = [1, 1])) ∧
  (rolloff.length = 2 ∧ 0 < rolloff.getD 1 0 ∧ 0 ≤ rolloff.getD 0 0 ∧ rolloff.getD 0 0 ≤ rolloff.getD 1 0) ∧
  (nums.length = dens.length ∧ values.length = valueDens.length ∧ ∀ d ∈ dens ++ valueDens, 0 < d) ∧
  let s := symbols.map fun (v : Int) => (v : Rat)
  let parts := List.zipWith fun (n d : Int) => (n : Rat) / (d : Rat)
  run 1 stand ((rolloff.getD 0 0 : Int) / (rolloff.getD 1 1 : Int) : Rat) per reach s =
    (parts nums dens, s.zipIdx.map fun q => (per * reach + q.2 * per, 0, q.1), parts values valueDens)

example : Answers [1, -1] 2 1 [1, 1] [0, 1, 1, 1, 0] [1, 2, 1, 2, 1] [0, 1, 1, 0, -1, -1, 0] [1, 2, 1, 1, 1, 2, 1] := by
  unfold Answers; decide +kernel

end Algoglyph.RaisedCosinePulseShaping
