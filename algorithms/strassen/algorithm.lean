/-!
# Strassen's matrix multiplication, in Lean 4

A 2 × 2 block matrix over any ring, commutative or not (Lean core's `Lean.Grind.Ring`, no
Mathlib), its ordinary product, and Strassen's product from the seven products M1 … M7 that
`algorithm.rhai` forms at every level of its recursion. The ring need not be commutative because
the blocks of a larger matrix are matrices themselves, whose products do not commute; Strassen's
formula never swaps the factors of a product, which is why it can recurse.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `strassen_eq_mul`: over every ring, Strassen's seven-product formula equals the ordinary
  product of 2 × 2 block matrices, entry by entry (C11 = M1 + M4 − M5 + M7, C12 = M3 + M5,
  C21 = M2 + M4, C22 = M1 − M2 + M3 + M6).
- `mulCount_eq`: the multiplication count of the recursion, M(0) = 1 and M(k + 1) = 7·M(k), is
  7^k, the count `fn check` requires.
- `addCount_eq`: the addition count A(0) = 0, A(k + 1) = 7·A(k) + 18·4^k (ten operand sums and
  eight combining sums of 2^k × 2^k quadrants) satisfies A(k) + 6·4^k = 6·7^k, the closed form
  6(7^k − 4^k) `fn check` requires.
- `reference_two`: the package's `two` example, [[1, 2], [3, 4]]·[[5, 6], [7, 8]] =
  [[19, 22], [43, 50]], by Strassen's formula over the integers, checked by `decide`.

Not proved:
- That `algorithm.rhai` computes this: the script recurses on integer quadrants in 64-bit
  arithmetic, and no proof connects it to the definitions here. Its tests hold it to the plate's
  kernel and to the triple loop, and its own `fn check` recomputes the triple loop.
- The recursion as a whole: the theorem is the induction step for blocks drawn from any ring,
  but this file does not construct the ring of 2^k × 2^k integer matrices, so the statement
  "the recursive product equals the triple loop at every size" is not derived from it.
- That the integer entries never overflow; the package bounds them at ±1,000,000 and n ≤ 32.
-/

namespace Algoglyph.Strassen

open Lean.Grind

/-- A 2 × 2 block matrix. -/
structure M2 (α : Type) where
  a11 : α
  a12 : α
  a21 : α
  a22 : α
deriving DecidableEq

variable {α : Type} [Ring α]

/-- The ordinary product: eight block products. -/
def mul (A B : M2 α) : M2 α :=
  ⟨A.a11 * B.a11 + A.a12 * B.a21, A.a11 * B.a12 + A.a12 * B.a22,
   A.a21 * B.a11 + A.a22 * B.a21, A.a21 * B.a12 + A.a22 * B.a22⟩

/-- Strassen's product: seven block products of quadrant sums, then eight sums. -/
def strassen (A B : M2 α) : M2 α :=
  let m1 := (A.a11 + A.a22) * (B.a11 + B.a22)
  let m2 := (A.a21 + A.a22) * B.a11
  let m3 := A.a11 * (B.a12 - B.a22)
  let m4 := A.a22 * (B.a21 - B.a11)
  let m5 := (A.a11 + A.a12) * B.a22
  let m6 := (A.a21 - A.a11) * (B.a11 + B.a12)
  let m7 := (A.a12 - A.a22) * (B.a21 + B.a22)
  ⟨m1 + m4 - m5 + m7, m3 + m5, m2 + m4, m1 - m2 + m3 + m6⟩

theorem strassen_eq_mul (A B : M2 α) : strassen A B = mul A B := by
  obtain ⟨a11, a12, a21, a22⟩ := A
  obtain ⟨b11, b12, b21, b22⟩ := B
  simp only [strassen, mul, M2.mk.injEq]
  refine ⟨?_, ?_, ?_, ?_⟩ <;> grind

/-- Scalar multiplications of the recursion on 2^k × 2^k matrices. -/
def mulCount : Nat → Nat
  | 0 => 1
  | k + 1 => 7 * mulCount k

theorem mulCount_eq (k : Nat) : mulCount k = 7 ^ k := by
  induction k with
  | zero => rfl
  | succ k ih => rw [mulCount, ih, Nat.pow_succ, Nat.mul_comm]

/-- Additions and subtractions of the recursion on 2^k × 2^k matrices. -/
def addCount : Nat → Nat
  | 0 => 0
  | k + 1 => 7 * addCount k + 18 * 4 ^ k

theorem addCount_eq (k : Nat) : addCount k + 6 * 4 ^ k = 6 * 7 ^ k := by
  induction k with
  | zero => rfl
  | succ k ih =>
    rw [addCount, Nat.pow_succ, Nat.pow_succ]
    omega

theorem reference_two :
    strassen (⟨1, 2, 3, 4⟩ : M2 Int) ⟨5, 6, 7, 8⟩ = ⟨19, 22, 43, 50⟩ := by decide

end Algoglyph.Strassen
