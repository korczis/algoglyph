/-!
# Additive congruential generator, in Lean 4

The lagged Fibonacci sequence x_n = (x_{n−24} + x_{n−55}) mod 2³⁰ from a table of 55 words, and
the circular table `algorithm.rhai` keeps it in, in Lean 4 core (no Mathlib). `seq init n` is the
sequence read as one list (what `fn check` recomputes); a table `t` (index → word) with the
head at n mod 55 is what `run` updates in place.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `seq_lt`: every generated number lies in [0, 2³⁰).
- `seq_lowest_bit`: the lowest bit of every generated number is the exclusive or of the lowest
  bits 24 and 55 places back, b_n = b_{n−24} ⊕ b_{n−55}, because 2 divides 2³⁰, so the
  relation the result's bit_relation_held counts holds for every output.
- `table_init`, `table_read`, `table_step`: the circular table computes the sequence. While the
  invariant `Holds n t` holds (word i of the table is the latest x_j with j ≡ i (mod 55)
  below n), the words at the head n mod 55 and at (n mod 55 + 31) mod 55 are x_{n−55} and
  x_{n−24}, so their sum mod 2³⁰ is x_n; writing it over the head keeps the invariant for n + 1;
  and the starting table holds it for n = 55. By induction every number `run` emits is `seq`.

Not proved:
- That `algorithm.rhai` is this model: the script is the same loop in 64-bit integers, and no
  proof connects the two; its tests hold it to the plate's kernel at several seeds.
- That the seeding by mulberry32 matches the plate's (the tests compare the tables), and the
  period of the generator (the trinomial x⁵⁵ + x²⁴ + 1 is primitive over GF(2)).
- χ² and the serial correlation, computed in double precision.
-/

namespace Algoglyph.AdditiveCongruential

/-- The sequence from 55 starting words, each below 2³⁰. -/
def seq (init : Nat → Nat) (n : Nat) : Nat :=
  if n < 55 then init n else (seq init (n - 24) + seq init (n - 55)) % 2 ^ 30
termination_by n
decreasing_by all_goals omega

theorem seq_succ (init : Nat → Nat) (n : Nat) (h : 55 ≤ n) :
    seq init n = (seq init (n - 24) + seq init (n - 55)) % 2 ^ 30 := by
  rw [seq]
  simp only [show ¬ n < 55 by omega, ↓reduceIte]

theorem seq_lt (init : Nat → Nat) (n : Nat) (h : 55 ≤ n) : seq init n < 2 ^ 30 := by
  rw [seq_succ init n h]
  exact Nat.mod_lt _ (by decide)

theorem seq_lowest_bit (init : Nat → Nat) (n : Nat) (h : 55 ≤ n) :
    seq init n % 2 = (seq init (n - 24) % 2 + seq init (n - 55) % 2) % 2 := by
  rw [seq_succ init n h]
  generalize seq init (n - 24) = a
  generalize seq init (n - 55) = b
  omega

/-- The table holds, at index i, the latest x_j with j ≡ i (mod 55) and j < n. -/
def Holds (init : Nat → Nat) (n : Nat) (t : Nat → Nat) : Prop :=
  55 ≤ n ∧ ∀ i, i < 55 → t i = seq init (n - 55 + (i + 55 - n % 55) % 55)

theorem table_init (init : Nat → Nat) : Holds init 55 init := by
  refine ⟨by omega, fun i hi => ?_⟩
  have : 55 - 55 + (i + 55 - 55 % 55) % 55 = i := by omega
  rw [this, seq]
  simp only [hi, ↓reduceIte]

theorem table_read (init : Nat → Nat) (n : Nat) (t : Nat → Nat) (h : Holds init n t) :
    (t (n % 55) + t ((n % 55 + 31) % 55)) % 2 ^ 30 = seq init n := by
  obtain ⟨hn, ht⟩ := h
  rw [ht _ (Nat.mod_lt _ (by decide)), ht _ (Nat.mod_lt _ (by decide))]
  have e1 : n - 55 + (n % 55 + 55 - n % 55) % 55 = n - 55 := by omega
  have e2 : n - 55 + ((n % 55 + 31) % 55 + 55 - n % 55) % 55 = n - 24 := by omega
  rw [e1, e2, seq_succ init n hn, Nat.add_comm]

theorem table_step (init : Nat → Nat) (n : Nat) (t : Nat → Nat) (h : Holds init n t) :
    Holds init (n + 1) (fun i => if i = n % 55 then seq init n else t i) := by
  obtain ⟨hn, ht⟩ := h
  refine ⟨by omega, fun i hi => ?_⟩
  by_cases hij : i = n % 55
  · simp only [hij, ↓reduceIte]
    congr 1
    omega
  · simp only [hij, ↓reduceIte]
    rw [ht i hi]
    congr 1
    omega

end Algoglyph.AdditiveCongruential
