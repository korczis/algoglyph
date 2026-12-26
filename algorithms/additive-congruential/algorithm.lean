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
- `outputs_eq`: `outputs seed count`, which seeds the table by mulberry32 and keeps the last 55
  words in a list, gives `seq` from place 55 on. `cases.lean` states the reference cases with it.

Not proved:
- That `algorithm.rhai` is this model: the script is the same loop in 64-bit integers, and no
  proof connects the two; its tests hold it to the plate's kernel at several seeds.
- That the seeding by mulberry32 matches the plate's beyond the reference cases (the tests
  compare the tables), and the period of the generator (the trinomial x⁵⁵ + x²⁴ + 1 is primitive over GF(2)).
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

/-- One draw of mulberry32 from its state, shifted right by two: a word below 2³⁰. -/
def draw (a : Nat) : Nat :=
  let y := (a ^^^ (a >>> 15)) * (a ||| 1) % 2 ^ 32
  let z := y ^^^ ((y + (y ^^^ (y >>> 7)) * (y ||| 61) % 2 ^ 32) % 2 ^ 32)
  (z ^^^ (z >>> 14)) >>> 2

/-- The 55 starting words of a seed, the first made odd. -/
def seedTable (seed : Nat) : List Nat :=
  (List.range 55).map fun i =>
    let x := draw ((seed + (i + 1) * 1831565813) % 2 ^ 32)
    if i = 0 then x ||| 1 else x

/-- The next `k` numbers after a window of the last 55, newest first. -/
def emit : Nat → List Nat → List Nat
  | 0, _ => []
  | k + 1, w =>
    let x := (w.getD 23 0 + w.getD 54 0) % 2 ^ 30
    x :: emit k (x :: w.take 54)

/-- The numbers the generator gives for a seed. -/
def outputs (seed count : Nat) : List Nat := emit count (seedTable seed).reverse

theorem emit_eq (init : Nat → Nat) (k n : Nat) (w : List Nat) (hn : 55 ≤ n)
    (h : ∀ i, i < 55 → w.getD i 0 = seq init (n - 1 - i)) :
    emit k w = (List.range' n k).map (seq init) := by
  induction k generalizing n w with
  | zero => rfl
  | succ k ih =>
    have hx : (w.getD 23 0 + w.getD 54 0) % 2 ^ 30 = seq init n := by
      rw [h 23 (by omega), h 54 (by omega), seq_succ init n hn]
      rw [show n - 1 - 23 = n - 24 by omega, show n - 1 - 54 = n - 55 by omega]
    rw [emit, List.range'_succ, List.map_cons]
    simp only [hx]
    rw [ih (n + 1) _ (by omega)]
    intro i hi
    cases i with
    | zero => rw [List.getD_cons_zero]; congr 1
    | succ i =>
      have := h i (by omega)
      rw [List.getD_cons_succ, List.getD_eq_getElem?_getD, List.getElem?_take_of_lt (by omega),
        ← List.getD_eq_getElem?_getD, this]
      congr 1
      omega

theorem outputs_eq (seed count : Nat) :
    outputs seed count =
      (List.range' 55 count).map (seq fun i => (seedTable seed).getD i 0) := by
  refine emit_eq _ count 55 _ (by omega) fun i hi => ?_
  have hl : (seedTable seed).length = 55 := by rw [seedTable, List.length_map, List.length_range]
  rw [seq]
  simp only [show 55 - 1 - i < 55 by omega, ↓reduceIte]
  rw [List.getD_eq_getElem?_getD, List.getElem?_reverse (by omega), hl,
    ← List.getD_eq_getElem?_getD]

end Algoglyph.AdditiveCongruential
