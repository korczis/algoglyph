/-!
# A delay retuned at every sample, in Lean 4

What `algorithm.rhai` rests on, over fractions, in Lean 4 core (no Mathlib). Four samples `a b c d` stand at the
places -1, 0, 1 and 2, counted back in time from the sample the whole part of the delay leads to. The value is
wanted at the place `p`, the part of the delay that is left.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `same_as_weights`: four fixed filters and Horner's rule give what the four weights of Lagrange give, for every
  `p`. The delay stands in the last line alone.
- `through_all_four`: the cubic goes through all four samples.
- `cubic_kept`: a signal that is itself a cubic is read exactly, wherever the place lies.
- `fourth_missed`: a signal with a fourth power is not; the miss is `(p + 1) p (p - 1) (p - 2)` times its factor.
- `seamless`: where the part runs over from one to nought and the whole delay grows by one, the value is the same.
- `either_way`: read from the other side, with the samples turned over, the value is the same.
- `whole_delay`: with a whole delay the samples come out as they went in, only later.
- `own_delay`: what comes out at one sample does not depend on the delay at any other.
- The reference cases (`cases.lean`): every value, exactly.

Not proved:
- How far a tone is missed, that the slope runs on where two cubics meet (it does not), anything about rounding,
  or that `algorithm.rhai` computes this model.
-/

namespace Algoglyph.FarrowInterpolator

/-- What the four fixed filters give. -/
structure Cubic where
  c0 : Rat
  c1 : Rat
  c2 : Rat
  c3 : Rat

def filters (a b c d : Rat) : Cubic :=
  ⟨b, c - a / 3 - b / 2 - d / 6, (a + c) / 2 - b, (d - a) / 6 + (b - c) / 2⟩

def Cubic.horner (q : Cubic) (p : Rat) : Rat := ((q.c3 * p + q.c2) * p + q.c1) * p + q.c0

def read (a b c d p : Rat) : Rat := (filters a b c d).horner p

theorem same_as_weights (a b c d p : Rat) :
    read a b c d p = -(p * (p - 1) * (p - 2)) / 6 * a + (p + 1) * (p - 1) * (p - 2) / 2 * b
      - (p + 1) * p * (p - 2) / 2 * c + (p + 1) * p * (p - 1) / 6 * d := by
  simp only [read, filters, Cubic.horner]; grind

theorem through_all_four (a b c d : Rat) :
    read a b c d (-1) = a ∧ read a b c d 0 = b ∧ read a b c d 1 = c ∧ read a b c d 2 = d := by
  simp only [read, filters, Cubic.horner]; grind

theorem cubic_kept (q : Cubic) (p : Rat) :
    read (q.horner (-1)) (q.horner 0) (q.horner 1) (q.horner 2) p = q.horner p := by
  simp only [read, filters, Cubic.horner]; grind

theorem fourth_missed (k p : Rat) :
    k * (p * p * p * p) - read k 0 k (16 * k) p = k * ((p + 1) * p * (p - 1) * (p - 2)) := by
  simp only [read, filters, Cubic.horner]; grind

theorem seamless (a b c d e : Rat) : read a b c d 1 = read b c d e 0 := by
  simp only [read, filters, Cubic.horner]; grind

theorem either_way (a b c d p : Rat) : read a b c d p = read d c b a (1 - p) := by
  simp only [read, filters, Cubic.horner]; grind

/-- Silence before the first sample. -/
def sampleAt (xs : List Rat) (k : Int) : Rat := if k < 0 then 0 else xs.getD k.toNat 0

/-- What comes out at sample `n` with the delay `delay`. -/
def out (xs : List Rat) (n : Nat) (delay : Rat) : Rat :=
  let k : Int := n - delay.floor
  read (sampleAt xs (k + 1)) (sampleAt xs k) (sampleAt xs (k - 1)) (sampleAt xs (k - 2)) (delay - delay.floor)

theorem whole_delay (xs : List Rat) (n : Nat) (w : Int) : out xs n w = sampleAt xs (n - w) := by
  have z : (w : Rat) - (w : Rat) = 0 := by grind
  simp only [out, Rat.floor_intCast, z]
  exact (through_all_four _ _ _ _).2.1

def delayed (xs delays : List Rat) : List Rat := delays.mapIdx fun n delay => out xs n delay

theorem own_delay (xs ds es : List Rat) (n : Nat) (h : ds[n]? = es[n]?) :
    (delayed xs ds)[n]? = (delayed xs es)[n]? := by
  simp only [delayed, List.getElem?_mapIdx, h]

/-! ## The reference cases -/

/-- What a case states: whole samples, the delays over one number, and as fractions what comes out. -/
def Answers (samples : List Int) (delays : List Int) (over : Nat) (values dens : List Int) : Prop :=
  delayed (samples.map fun (v : Int) => (v : Rat)) (delays.map fun (d : Int) => (d : Rat) / (over : Rat))
    = List.zipWith (fun (n d : Int) => (n : Rat) / (d : Rat)) values dens

example : Answers [16, 0, 0, 0] [3, 3, 3, 3] 2 [-1, 9, 9, -1] [1, 1, 1, 1] := by unfold Answers; decide +kernel

end Algoglyph.FarrowInterpolator
