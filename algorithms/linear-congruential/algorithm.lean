/-!
# Linear congruential generator, in Lean 4

x ← (a·x + c) mod m on the naturals, in Lean 4 core (no Mathlib): `step` is one draw and
`iter n` is n of them from a start.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `step_lt`, `iter_lt`: for m > 0 every number drawn lies in [0, m), the range `fn check`
  requires of `values`.
- `toy_returns`, `toy_full_period`: x ← (137x + 187) mod 256 returns to its start 0 after 256
  steps and not before, so its period is the full 256 (the Hull–Dobell conditions hold, and the
  orbit is checked by `decide`); `fn check` confirms a period the same way, as the first return
  of the start.
- `randu_square`: RANDU's multiplier a = 2¹⁶ + 3 satisfies a² ≡ 6a − 9 (mod 2³¹).
- `randu_planes`: hence every three consecutive RANDU outputs y = ax mod 2³¹, z = ay mod 2³¹
  satisfy 9x − 6y + z ≡ 0 (mod 2³¹), for every integer x: the triples lie on planes.
- `randu_dual_vector`: (9, −6, 1) satisfies u₁ + a·u₂ + a²·u₃ ≡ 0 (mod 2²⁹), so it lies in the
  dual lattice the spectral test searches, with squared length 118, the nu3_squared of the
  package's reference request.

Not proved:
- That `algorithm.rhai` computes these: the script runs in 64-bit integers in the bounded engine;
  its tests hold it to the plate's kernel for all four generators.
- The Hull–Dobell theorem in general, Brent's cycle detection, and that the start lies on a
  cycle when a is prime to m (the script requires it; `fn check` relies on it).
- That ν₃² = 118 is the shortest (the script searches every vector inside the bound and its
  check searches again; no theorem here) and the Gauss reduction for ν₂.
- χ² and the serial correlation, which are computed in double precision.
-/

namespace Algoglyph.LinearCongruential

/-- One draw. -/
def step (a c m x : Nat) : Nat := (a * x + c) % m

/-- n draws from x. -/
def iter (a c m : Nat) : Nat → Nat → Nat
  | 0, x => x
  | n + 1, x => step a c m (iter a c m n x)

theorem step_lt (a c m x : Nat) (hm : 0 < m) : step a c m x < m := Nat.mod_lt _ hm

theorem iter_lt (a c m x n : Nat) (hm : 0 < m) (hn : 0 < n) : iter a c m n x < m := by
  cases n with
  | zero => omega
  | succ n => exact step_lt a c m _ hm

/-- The orbit of length n from x, the start first. -/
def orbit (a c m : Nat) : Nat → Nat → List Nat
  | 0, _ => []
  | n + 1, x => x :: orbit a c m n (step a c m x)

theorem toy_returns : iter 137 187 256 256 0 = 0 := by decide +kernel

theorem toy_full_period : ((orbit 137 187 256 256 0).drop 1).all (· ≠ 0) = true := by decide +kernel

theorem randu_square : (65539 * 65539) % 2 ^ 31 = (6 * 65539 - 9) % 2 ^ 31 := by decide

theorem randu_planes (x : Int) :
    (9 * x - 6 * ((65539 * x) % 2147483648)
      + (65539 * ((65539 * x) % 2147483648)) % 2147483648) % 2147483648 = 0 := by
  omega

theorem randu_dual_vector :
    (9 - 6 * 65539 + (65539 * 65539 % 2 ^ 29) * 1 : Int) % 2 ^ 29 = 0
      ∧ 9 * 9 + 6 * 6 + 1 * 1 = 118 := by
  decide

end Algoglyph.LinearCongruential
