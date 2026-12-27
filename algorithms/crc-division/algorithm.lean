/-!
# CRC as polynomial division, in Lean 4

A polynomial over GF(2) is a list of bits, highest power first. `divide g n d` is the long division
`algorithm.rhai` runs: n times it takes the leading bit of the dividend d, and where that bit is 1 it
XORs the generator in. `g` holds the generator's bits below its leading 1. `expand g q r` goes the
other way: it multiplies the quotient q by the generator and adds r.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `expand_divide`: the quotient times the generator plus the remainder is the dividend, for every
  generator and every dividend.
- `divide_expand`: dividing `expand g q r` gives back exactly q and r.
- `certificate`: so a pair (q, r) that multiplies out to the dividend is the quotient and the
  remainder. This is the certificate `fn check` tests: no wrong remainder passes it.
- `remainder_add`: the remainder of a XOR b is the XOR of the two remainders.
- `error_undetected`: hence a transmission error e changes the remainder exactly when the remainder
  of e is not zero; an error that the generator divides is not seen.

Not proved:
- That `algorithm.rhai` computes `divide`: the script holds the window of the division in a 64-bit
  integer, and no proof connects it to these lists; the tests and the independent oracle compare
  its results instead.
- Which errors a particular generator catches, such as every burst no longer than its width.
-/

namespace Algoglyph.CrcDivision

/-- XOR the bits of `g` into the front of `d`; what `g` does not reach stays. -/
def xorInto : List Bool → List Bool → List Bool
  | [], _ => []
  | d, [] => d
  | x :: d, y :: g => (x ^^ y) :: xorInto d g

theorem xorInto_twice (d g : List Bool) : xorInto (xorInto d g) g = d := by
  induction d generalizing g with
  | nil => rfl
  | cons x d ih => cases g with
    | nil => rfl
    | cons y g => simp [xorInto, ih]

/-- One step's work below the leading bit: the generator goes in where that bit is 1. -/
def reduce (g : List Bool) (b : Bool) (d : List Bool) : List Bool :=
  if b then xorInto d g else d

theorem reduce_twice (g : List Bool) (b : Bool) (d : List Bool) :
    reduce g b (reduce g b d) = d := by
  cases b <;> simp [reduce, xorInto_twice]

/-- n steps of long division: the quotient bits and what is left of the dividend. -/
def divide (g : List Bool) : Nat → List Bool → List Bool × List Bool
  | 0, d => ([], d)
  | _ + 1, [] => ([], [])
  | n + 1, b :: d => (b :: (divide g n (reduce g b d)).1, (divide g n (reduce g b d)).2)

/-- The quotient times the generator, plus the remainder. -/
def expand (g : List Bool) : List Bool → List Bool → List Bool
  | [], r => r
  | b :: q, r => b :: reduce g b (expand g q r)

theorem expand_divide (g : List Bool) (n : Nat) (d : List Bool) :
    expand g (divide g n d).1 (divide g n d).2 = d := by
  induction n generalizing d with
  | zero => rfl
  | succ n ih => cases d with
    | nil => rfl
    | cons b d => simp [divide, expand, ih, reduce_twice]

theorem divide_expand (g q r : List Bool) : divide g q.length (expand g q r) = (q, r) := by
  induction q with
  | nil => rfl
  | cons b q ih => simp [divide, expand, reduce_twice, ih]

/-- What `fn check` accepts is the division's own answer. -/
theorem certificate {g q r d : List Bool} (h : expand g q r = d) : divide g q.length d = (q, r) := by
  rw [← h, divide_expand]

/-- XOR of two dividends of one length. -/
def add : List Bool → List Bool → List Bool := List.zipWith Bool.xor

theorem xorInto_add (a b g h : List Bool) (hl : g.length = h.length) :
    add (xorInto a g) (xorInto b h) = xorInto (add a b) (add g h) := by
  induction a generalizing b g h with
  | nil => simp [add, xorInto]
  | cons x a ih => cases b with
    | nil => simp [add, xorInto]
    | cons y b => cases g with
      | nil => cases h with
        | nil => simp [add, xorInto]
        | cons _ _ => simp at hl
      | cons u g => cases h with
        | nil => simp at hl
        | cons v h =>
          have := ih b g h (by simpa using hl)
          simp only [add] at this
          simp only [add, xorInto, List.zipWith_cons_cons, this]
          cases x <;> cases y <;> cases u <;> cases v <;> rfl

theorem xorInto_zero (d g : List Bool) : xorInto d (add g g) = d := by
  induction d generalizing g with
  | nil => rfl
  | cons x d ih => cases g with
    | nil => rfl
    | cons y g =>
      have := ih g
      simp only [add] at this
      simp only [add, xorInto, List.zipWith_cons_cons, this, Bool.xor_self, Bool.xor_false]

theorem add_xorInto_left (a b g : List Bool) : add (xorInto a g) b = xorInto (add a b) g := by
  induction a generalizing b g with
  | nil => simp [add, xorInto]
  | cons x a ih => cases b with
    | nil => cases g <;> simp [add, xorInto]
    | cons y b => cases g with
      | nil => simp [add, xorInto]
      | cons u g =>
        have := ih b g
        simp only [add] at this
        simp only [add, xorInto, List.zipWith_cons_cons, this]
        cases x <;> cases y <;> cases u <;> rfl

theorem add_comm (a b : List Bool) : add a b = add b a := by
  induction a generalizing b with
  | nil => simp [add]
  | cons x a ih => cases b with
    | nil => simp [add]
    | cons y b =>
      have := ih b
      simp only [add] at this
      simp [add, this, Bool.xor_comm]

theorem reduce_add (g a b : List Bool) (x y : Bool) :
    add (reduce g x a) (reduce g y b) = reduce g (x ^^ y) (add a b) := by
  cases x <;> cases y
  · simp [reduce]
  · simp only [reduce, Bool.false_xor, ite_true, Bool.false_eq_true, ite_false]
    rw [add_comm, add_xorInto_left, add_comm]
  · simp [reduce, add_xorInto_left]
  · simp [reduce, xorInto_add, xorInto_zero]

theorem remainder_add (g : List Bool) (n : Nat) (a b : List Bool) (hl : a.length = b.length) :
    (divide g n (add a b)).2 = add (divide g n a).2 (divide g n b).2 := by
  induction n generalizing a b with
  | zero => rfl
  | succ n ih => cases a with
    | nil => cases b with
      | nil => rfl
      | cons _ _ => simp at hl
    | cons x a => cases b with
      | nil => simp at hl
      | cons y b =>
        have len (z : Bool) (d : List Bool) : (reduce g z d).length = d.length := by
          have (d g : List Bool) : (xorInto d g).length = d.length := by
            induction d generalizing g with
            | nil => rfl
            | cons _ _ ih => cases g <;> simp [xorInto, ih]
          cases z <;> simp [reduce, this]
        have h := ih (reduce g x a) (reduce g y b) (by simpa [len] using hl)
        rw [reduce_add] at h
        simpa [divide, add] using h

theorem add_eq_left {a b : List Bool} (hl : a.length = b.length) :
    add a b = a ↔ ∀ x ∈ b, x = false := by
  induction a generalizing b with
  | nil => cases b <;> simp_all [add]
  | cons x a ih => cases b with
    | nil => simp at hl
    | cons y b =>
      have := ih (b := b) (by simpa using hl)
      simp only [add] at this
      simp only [add, List.zipWith_cons_cons, List.cons.injEq, this, List.mem_cons, forall_eq_or_imp]
      cases x <;> cases y <;> simp

theorem error_undetected (g : List Bool) (n : Nat) (d e : List Bool) (hl : d.length = e.length)
    (hr : (divide g n d).2.length = (divide g n e).2.length) :
    (divide g n (add d e)).2 = (divide g n d).2 ↔ ∀ x ∈ (divide g n e).2, x = false := by
  rw [remainder_add g n d e hl, add_eq_left hr]

/-- The w bits of v, highest first. -/
def bits (w v : Nat) : List Bool := (List.range w).map fun k => v.testBit (w - 1 - k)

/-- The number a list of bits writes. -/
def value (l : List Bool) : Nat := l.foldl (fun a b => 2 * a + b.toNat) 0

/-- A whole CRC: the message bits and w zeros, the register's start XORed into the front, divided by
the generator; the remainder reflected where the model reflects, then XORed with a constant. -/
def crc (w poly start : Nat) (reflect : Bool) (final : Nat) (message : List Nat) : Nat :=
  let byte (v : Nat) := if reflect then (bits 8 v).reverse else bits 8 v
  let dividend := xorInto (message.flatMap byte ++ List.replicate w false) (bits w start)
  let r := (divide (bits w poly) (8 * message.length) dividend).2
  value (if reflect then r.reverse else r) ^^^ final

end Algoglyph.CrcDivision
