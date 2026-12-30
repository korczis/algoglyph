/-!
# Linear-feedback shift register, in Lean 4

A state is a number below 2^w. `step` is one shift of `algorithm.rhai`: the lowest bit leaves, the
rest move down, and the XOR of the tapped bits enters at the top. Tap t reads bit w − t, so tap w is
the bit that leaves.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `minimal_period`: for any step function and any start, if p > 0 steps return to the start and p / q
  steps do not for every prime q that divides p, then no smaller positive number of steps does.
  This is the certificate `fn check` tests, so an accepted `period` is the least one.
- `period_sound`: `isPeriod`, the same test written as a program over the divisors of p, is right.
- `decrypt_encrypt`: XORing the keystream in twice gives the message back, whatever the keystream.

Not proved:
- That `algorithm.rhai` computes `step`: the script runs on 64-bit integers in the bounded engine,
  and no proof connects it to this definition; the tests and the independent oracle compare its
  results instead.
- That a given set of taps has the full period 2^w − 1, beyond the reference cases, where Lean
  computes the period of the stated register.
- That the keystream is hard to predict. It is not: 2w of its bits give the taps away.
-/

namespace Algoglyph.LfsrKeystream

/-- n steps of `f` from s. -/
def iter {α : Type} (f : α → α) : Nat → α → α
  | 0, s => s
  | n + 1, s => iter f n (f s)

theorem iter_add {α : Type} (f : α → α) (m n : Nat) (s : α) :
    iter f (m + n) s = iter f n (iter f m s) := by
  induction m generalizing s with
  | zero => simp [iter]
  | succ m ih => rw [Nat.succ_add, iter, ih, iter]

theorem iter_mul {α : Type} {f : α → α} {d : Nat} {s : α} (h : iter f d s = s) (k : Nat) :
    iter f (d * k) s = s := by
  induction k with
  | zero => rfl
  | succ k ih => rw [Nat.mul_succ, iter_add, ih, h]

/-- The return times are closed under remainder, hence under the greatest common divisor. -/
theorem iter_mod {α : Type} {f : α → α} {p d : Nat} {s : α}
    (hp : iter f p s = s) (hd : iter f d s = s) : iter f (p % d) s = s := by
  have h := hp
  rw [← Nat.div_add_mod p d, iter_add, iter_mul hd] at h
  exact h

theorem iter_gcd {α : Type} {f : α → α} {s : α} (d p : Nat)
    (hd : iter f d s = s) (hp : iter f p s = s) : iter f (Nat.gcd d p) s = s := by
  induction d, p using Nat.gcd.induction with
  | H0 p => simpa using hp
  | H1 d p _ ih => rw [Nat.gcd_rec]; exact ih (iter_mod hp hd) hd

/-- q is a prime number. -/
def Prime (q : Nat) : Prop := 2 ≤ q ∧ ∀ m, m ∣ q → m = 1 ∨ m = q

theorem exists_prime_dvd (n : Nat) (h : 2 ≤ n) : ∃ q, Prime q ∧ q ∣ n := by
  induction n using Nat.strongRecOn with
  | ind n ih =>
    by_cases hp : Prime n
    · exact ⟨n, hp, Nat.dvd_refl n⟩
    · have : ∃ m, m ∣ n ∧ m ≠ 1 ∧ m ≠ n := by
        apply Classical.byContradiction
        intro hn
        apply hp
        refine ⟨h, fun m hm => ?_⟩
        apply Classical.byContradiction
        intro hc
        exact hn ⟨m, hm, fun e => hc (Or.inl e), fun e => hc (Or.inr e)⟩
      obtain ⟨m, hm, h1, hne⟩ := this
      have hle := Nat.le_of_dvd (by omega) hm
      have h0 : m ≠ 0 := by rintro rfl; exact absurd (Nat.zero_dvd.mp hm) (by omega)
      obtain ⟨q, hq, hd⟩ := ih m (by omega) (by omega)
      exact ⟨q, hq, Nat.dvd_trans hd hm⟩

theorem minimal_period {α : Type} {f : α → α} {s : α} {p : Nat} (hp : 0 < p)
    (hret : iter f p s = s) (hq : ∀ q, Prime q → q ∣ p → iter f (p / q) s ≠ s) :
    ∀ d, 0 < d → d < p → iter f d s ≠ s := by
  intro d hd hlt h
  have hg := iter_gcd d p h hret
  have hgp : Nat.gcd d p ∣ p := Nat.gcd_dvd_right d p
  have hgd : Nat.gcd d p ≤ d := Nat.le_of_dvd hd (Nat.gcd_dvd_left d p)
  obtain ⟨k, hk⟩ := hgp
  generalize Nat.gcd d p = g at hg hgd hk
  have hk2 : 2 ≤ k := by
    rcases k with _ | _ | k
    · simp at hk; omega
    · simp at hk; omega
    · omega
  obtain ⟨q, hprime, j, hj⟩ := exists_prime_dvd k hk2
  have hq0 : 0 < q := by have := hprime.1; omega
  have hpe : p = q * (g * j) := by rw [hk, hj, Nat.mul_left_comm]
  apply hq q hprime ⟨g * j, hpe⟩
  rw [hpe, Nat.mul_div_cancel_left _ hq0]
  exact iter_mul hg j

/-- p is the least positive return time of s: p returns, and p / q does not for any q ≥ 2 that
divides p. Testing every divisor covers the primes. -/
def isPeriod {α : Type} [DecidableEq α] (f : α → α) (s : α) (p : Nat) : Bool :=
  decide (0 < p) && decide (iter f p s = s) &&
    (List.range (p + 1)).all fun q => decide (q < 2) || decide (p % q ≠ 0) || decide (iter f (p / q) s ≠ s)

theorem period_sound {α : Type} [DecidableEq α] {f : α → α} {s : α} {p : Nat}
    (h : isPeriod f s p = true) :
    0 < p ∧ iter f p s = s ∧ ∀ d, 0 < d → d < p → iter f d s ≠ s := by
  simp only [isPeriod, Bool.and_eq_true, decide_eq_true_eq, List.all_eq_true, List.mem_range,
    Bool.or_eq_true] at h
  obtain ⟨⟨hp, hret⟩, hall⟩ := h
  refine ⟨hp, hret, minimal_period hp hret fun q hq hd => ?_⟩
  have hle := Nat.le_of_dvd hp hd
  rcases hall q (by omega) with (h2 | hm) | hn
  · have := hq.1; omega
  · exact absurd (Nat.mod_eq_zero_of_dvd hd) hm
  · exact hn

/-- The XOR of the tapped bits; tap t reads bit w − t. -/
def feedback (w : Nat) (taps : List Nat) (s : Nat) : Bool :=
  taps.foldl (fun b t => b ^^ s.testBit (w - t)) false

/-- One shift: the lowest bit leaves and the feedback enters at the top. -/
def step (w : Nat) (taps : List Nat) (s : Nat) : Nat :=
  s / 2 + (feedback w taps s).toNat * 2 ^ (w - 1)

/-- The first n bits that leave the register. -/
def keystream (w : Nat) (taps : List Nat) : Nat → Nat → List Nat
  | 0, _ => []
  | n + 1, s => s % 2 :: keystream w taps n (step w taps s)

/-- The keystream XORed into a message of as many numbers. -/
def encrypt (key message : List Nat) : List Nat := List.zipWith (· ^^^ ·) key message

theorem decrypt_encrypt (key message : List Nat) (h : key.length = message.length) :
    encrypt key (encrypt key message) = message := by
  induction key generalizing message with
  | nil => cases message <;> simp_all [encrypt]
  | cons k key ih => cases message with
    | nil => simp at h
    | cons m message =>
      have := ih message (by simpa using h)
      simp only [encrypt] at this
      simp [encrypt, this, ← Nat.xor_assoc]

end Algoglyph.LfsrKeystream
