/-!
# Direct digital synthesis, in Lean 4

The phase accumulator of `algorithm.rhai`, over the natural numbers, in Lean 4 core (no Mathlib): a
register of `a` bits to which the tuning word `m` is added at every sample, the carry thrown away.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `phase_eq`: after `n` samples the register holds `n * m` modulo `2 ^ a`, so no error ever gathers.
- `returns_iff`: it is back at its start after `n` samples exactly when `2 ^ a / gcd (2 ^ a) m`
  divides `n`: that number is the period, and no shorter one exists.
- `truncation`: the phase the top `p` bits stand for is at most one table step behind the register's.
- The reference cases (`cases.lean`): each period and each last phase.

Not proved:
- Anything about the sine table, the rounding of its entries or the spectrum of what comes out.
- That `algorithm.rhai` computes this model.
-/

namespace Algoglyph.DirectDigitalSynthesis

/-- The register of `a` bits after `n` samples of the tuning word `m`. -/
def phase (a m : Nat) : Nat → Nat
  | 0 => 0
  | n + 1 => (phase a m n + m) % 2 ^ a

/-- The number of samples after which the register repeats. -/
def period (a m : Nat) : Nat := 2 ^ a / Nat.gcd (2 ^ a) m

theorem phase_eq (a m n : Nat) : phase a m n = n * m % 2 ^ a := by
  induction n with
  | zero => simp [phase]
  | succ n ih => rw [phase, ih, Nat.mod_add_mod, Nat.succ_mul]

theorem returns_iff (a m n : Nat) : phase a m n = 0 ↔ period a m ∣ n := by
  have hpos : 0 < Nat.gcd (2 ^ a) m := Nat.gcd_pos_of_pos_left _ (Nat.two_pow_pos a)
  have hg : Nat.gcd (2 ^ a) m * period a m = 2 ^ a := Nat.mul_div_cancel' (Nat.gcd_dvd_left _ _)
  have hm : Nat.gcd (2 ^ a) m * (m / Nat.gcd (2 ^ a) m) = m :=
    Nat.mul_div_cancel' (Nat.gcd_dvd_right _ _)
  have hc : Nat.Coprime (period a m) (m / Nat.gcd (2 ^ a) m) := Nat.coprime_div_gcd_div_gcd hpos
  rw [phase_eq, ← Nat.dvd_iff_mod_eq_zero]
  constructor
  · intro h
    have h' : Nat.gcd (2 ^ a) m * period a m ∣ Nat.gcd (2 ^ a) m * (n * (m / Nat.gcd (2 ^ a) m)) := by
      rw [hg, Nat.mul_left_comm, hm]; exact h
    exact hc.dvd_of_dvd_mul_right (Nat.dvd_of_mul_dvd_mul_left hpos h')
  · intro ⟨k, hk⟩
    refine ⟨k * (m / Nat.gcd (2 ^ a) m), ?_⟩
    calc n * m = period a m * k * (Nat.gcd (2 ^ a) m * (m / Nat.gcd (2 ^ a) m)) := by rw [hk, hm]
      _ = Nat.gcd (2 ^ a) m * period a m * (k * (m / Nat.gcd (2 ^ a) m)) := by
        ac_rfl
      _ = _ := by rw [hg]

/-- The table's address: what is left of a phase of `a` bits without its low `a - p` bits. -/
def address (a p x : Nat) : Nat := x / 2 ^ (a - p)

theorem truncation (a p x : Nat) :
    address a p x * 2 ^ (a - p) ≤ x ∧ x < (address a p x + 1) * 2 ^ (a - p) :=
  ⟨Nat.div_mul_le_self _ _, by
    rw [Nat.mul_comm]; exact Nat.lt_mul_div_succ _ (Nat.two_pow_pos _)⟩

/-! ## The reference cases -/

/-- What a case states: the register returns to its start after the multiples of `p` samples and no
others, and `last` is what it holds at the last of `n` samples, the first being at 0. -/
def Answers (a m p n last : Nat) : Prop :=
  (∀ k, phase a m k = 0 ↔ p ∣ k) ∧ phase a m (n - 1) = last

theorem answers_of_eq {a m p n last : Nat} (h : period a m = p ∧ (n - 1) * m % 2 ^ a = last) :
    Answers a m p n last :=
  ⟨fun k => h.1 ▸ returns_iff a m k, by rw [phase_eq]; exact h.2⟩

example : Answers 4 3 16 6 15 := answers_of_eq (by decide +kernel)

end Algoglyph.DirectDigitalSynthesis
