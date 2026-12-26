/-!
# The ziggurat algorithm, in Lean 4

What `algorithm.rhai` rests on, in Lean 4 core (no Mathlib). The curve is covered by a stack of layers of one
area. A layer is picked, then a point in it; a point under the curve counts.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `same_chance`: when all `n` layers have one area, every point of every layer is met with the same chance,
  however wide or flat its layer is.
- `column_full`: on whole numbers, a stack that covers the curve holds, above every place `x`, exactly as many
  points under the curve as the curve is high there: none is missing and none is counted twice.
  With `same_chance` a place is therefore drawn in proportion to the height of the curve.
- `quick`: under a falling curve, a point left of where the next layer ends needs no look at the curve.
- The reference cases (`cases.lean`): that every layer of the tables has the stated area to one part in ten
  million, with `e^x` taken as the first forty terms of its series and the normal tail as sixty steps of its
  continued fraction.

Not proved:
- That those terms and steps are close to `e^x` and to the tail, that the numbers drawn beyond the last edge
  follow the tail, anything about rounding or the source of the random numbers, or that `algorithm.rhai`
  computes this model.
-/

namespace Algoglyph.Ziggurat

theorem same_chance (n w h area : Rat) (hn : n ≠ 0) (hw : w ≠ 0) (hh : h ≠ 0) (one : w * h = area) :
    1 / n * (1 / w * (1 / h)) = 1 / (n * area) := by
  subst one; grind

/-- A layer: it reaches from 0 to `wide` and is `high`. -/
structure Layer where
  wide : Int
  high : Int

/-- The points of a stack that stand above `x` and under a curve of height `fx`; `y` is the stack's foot. -/
def hits (fx x : Int) : Int → List Layer → Int
  | _, [] => 0
  | y, l :: ls => (if x < l.wide then min l.high (max 0 (fx - y)) else 0) + hits fx x (y + l.high) ls

/-- The stack covers the curve at `x`: a layer that ends before `x` lies above the curve there, and so does
the top of the stack. -/
def Covers (fx x : Int) : Int → List Layer → Prop
  | y, [] => fx ≤ y
  | y, l :: ls => 0 ≤ l.high ∧ (l.wide ≤ x → fx ≤ y) ∧ Covers fx x (y + l.high) ls

theorem column_full (fx x y : Int) (ls : List Layer) (h : Covers fx x y ls) :
    hits fx x y ls = max 0 (fx - y) := by
  induction ls generalizing y with
  | nil => simp only [Covers, hits] at *; omega
  | cons l ls ih =>
    obtain ⟨high, ends, rest⟩ := h
    simp only [hits, ih _ rest]
    split
    · omega
    · have := ends (by omega); omega

theorem quick (f : Rat → Rat) (falls : ∀ a b, a ≤ b → f b ≤ f a) (x edge y : Rat) (left : x ≤ edge)
    (low : y ≤ f edge) : y ≤ f x := Rat.le_trans low (falls x edge left)

/-! ## The reference cases -/

/-- The first terms of the series of `e^x`, from the inside out. -/
def series (x : Rat) : Nat → Nat → Rat
  | _, 0 => 1
  | k, n + 1 => 1 + x / k * series x (k + 1) n

/-- The height of the curve at `x`: `e^(-x²/2)` or `e^(-x)`. -/
def height (normal : Int) (x : Rat) : Rat := 1 / series (if normal = 1 then x * x / 2 else x) 1 40

/-- `r + 1/(r + 2/(r + 3/…))`, by which the height at `r` is divided to give the normal tail beyond it. -/
def fraction (r : Rat) : Nat → Nat → Rat
  | _, 0 => r
  | k, n + 1 => r + k / fraction r (k + 1) n

def beyond (normal : Int) (r : Rat) : Rat :=
  if normal = 1 then height normal r / fraction r 1 60 else height normal r

def near (a b : Rat) : Bool := decide (a - b ≤ 1 / 10000000) && decide (b - a ≤ 1 / 10000000)

/-- What a case states: the curve, the number of layers, their area and the ends of the layers from the foot
to the top, in parts of a thousand million. -/
def Answers (normal layers area : Int) (edges : List Int) : Prop :=
  let e : List Rat := edges.map fun (v : Int) => (v : Rat) / 1000000000
  let a : Rat := (area : Rat) / 1000000000
  let at' (i : Nat) : Rat := e.getD i 0
  (e.length = layers.toNat + 1 ∧ at' layers.toNat = 0) ∧
    near (at' 0 * height normal (at' 1)) a = true ∧
    near (at' 1 * height normal (at' 1) + beyond normal (at' 1)) a = true ∧
    ∀ i, i < layers.toNat → 1 ≤ i → at' (i + 1) < at' i ∧
      near (at' i * (height normal (at' (i + 1)) - height normal (at' i))) a = true

end Algoglyph.Ziggurat
