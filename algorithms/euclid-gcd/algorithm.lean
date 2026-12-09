/-!
# Euclid's algorithm, in Lean 4

`euclid` is the recursion `algorithm.rhai` runs: replace (a, b) with (b, a mod b) until b is
zero, and answer a. `xgcd` carries the Bézout coefficients along the same recursion.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `euclid` terminates on every pair of naturals: Lean accepts its definition by well-founded
  recursion on `b`, which `a % b < b` decreases.
- `euclid_eq_gcd`: `euclid a b = Nat.gcd a b` for all naturals.
- `euclid_dvd_left`, `euclid_dvd_right`, `dvd_euclid`: the answer divides both numbers, and every
  common divisor divides it, so it is the greatest common divisor in the divisibility order.
- `bezout`: `s * a + t * b = gcd a b` over the integers, for the pair `(s, t) = xgcd a b`.
- `check_sound`: the certificate `fn check` tests is sound. If `g > 0` divides `a` and `b`, and
  with `x = a / g`, `y = b / g` either `y = 1` or `(s * (x % y)) % y = 1` for some `s`, then
  `g = Nat.gcd a b`. Whatever `s` the check's extended remainder sequence produces, an
  accepted answer is the gcd.

Not proved:
- That `algorithm.rhai` computes `euclid`: the Rhai script runs on 64-bit integers in the
  bounded engine, and no proof connects it to this definition; the tests and the load's
  `examples` compare its results with an independent reference instead.
- That the check is complete (that `inverse_candidate` always finds an `s` for the true gcd), or
  that its doubling `mul_mod` computes `(u * v) % m`.
- The number of divisions (`divisions` in the result) and Lamé's bound on it.
-/

namespace Algoglyph.EuclidGcd

/-- Euclid's algorithm: (a, b) becomes (b, a mod b) until b is zero. -/
def euclid (a b : Nat) : Nat :=
  if b = 0 then a else euclid b (a % b)
termination_by b
decreasing_by exact Nat.mod_lt _ (by omega)

theorem euclid_eq_gcd (a b : Nat) : euclid a b = Nat.gcd a b := by
  induction a, b using euclid.induct with
  | case1 a => simp [euclid]
  | case2 a b h ih =>
    rw [euclid, ite_eq_right h, ih, Nat.gcd_comm a b, Nat.gcd_rec b a, Nat.gcd_comm]

theorem euclid_dvd_left (a b : Nat) : euclid a b ∣ a := by
  rw [euclid_eq_gcd]; exact Nat.gcd_dvd_left a b

theorem euclid_dvd_right (a b : Nat) : euclid a b ∣ b := by
  rw [euclid_eq_gcd]; exact Nat.gcd_dvd_right a b

theorem dvd_euclid {a b d : Nat} (ha : d ∣ a) (hb : d ∣ b) : d ∣ euclid a b := by
  rw [euclid_eq_gcd]; exact Nat.dvd_gcd ha hb

/-- Extended Euclid: the integers (s, t) with s·a + t·b = gcd a b, along the same recursion. -/
def xgcd (a b : Nat) : Int × Int :=
  if b = 0 then (1, 0)
  else
    let st := xgcd b (a % b)
    (st.2, st.1 - (a / b : Nat) * st.2)
termination_by b
decreasing_by exact Nat.mod_lt _ (by omega)

theorem bezout (a b : Nat) :
    (xgcd a b).1 * a + (xgcd a b).2 * b = (Nat.gcd a b : Int) := by
  induction a, b using xgcd.induct with
  | case1 a => simp [xgcd]
  | case2 a b h ih =>
    rw [xgcd, ite_eq_right h]
    simp only
    have hd : ((a % b : Nat) : Int) + (b : Int) * ((a / b : Nat) : Int) = (a : Int) := by
      exact_mod_cast Nat.mod_add_div a b
    have hg : Nat.gcd a b = Nat.gcd b (a % b) := by
      rw [Nat.gcd_comm a b, Nat.gcd_rec b a, Nat.gcd_comm]
    rw [hg, ← ih, ← hd]
    grind

/-- What `fn check` accepts: `g` divides both numbers, and with `x = a / g`, `y = b / g`, either
`y = 1` or `s` is an inverse of `x` modulo `y`. -/
def Certified (a b g s : Nat) : Prop :=
  0 < g ∧ g ∣ a ∧ g ∣ b ∧
    (b / g = 1 ∨ (s * (a / g % (b / g))) % (b / g) = 1)

theorem check_sound {a b g s : Nat} (h : Certified a b g s) : g = Nat.gcd a b := by
  obtain ⟨hg, ⟨x, rfl⟩, ⟨y, rfl⟩, hc⟩ := h
  rw [Nat.mul_div_cancel_left x hg, Nat.mul_div_cancel_left y hg] at hc
  rw [Nat.gcd_mul_left]
  suffices Nat.gcd x y = 1 by rw [this, Nat.mul_one]
  rcases hc with hy | hs
  · rw [hy, Nat.gcd_one_right]
  · apply Nat.eq_one_of_dvd_one
    rw [← hs]
    have hy : Nat.gcd x y ∣ y := Nat.gcd_dvd_right x y
    have hx : Nat.gcd x y ∣ x % y := (Nat.dvd_mod_iff hy).mpr (Nat.gcd_dvd_left x y)
    exact (Nat.dvd_mod_iff hy).mpr (Nat.dvd_mul_left_of_dvd hx s)

end Algoglyph.EuclidGcd
