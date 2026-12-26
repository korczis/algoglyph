/-!
# Raised-cosine pulse shaping, in Lean 4

What `algorithm.rhai` rests on, over fractions, in Lean 4 core (no Mathlib). A pulse is a value for every sample,
counted from its middle. Every symbol sends the pulse once, `per` samples after the symbol before, times its own
size, and the line carries the sum.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `no_interference`: for every pulse that is one in its middle and nothing at the instants of the other symbols, the line
  has exactly the symbol at the instant of the symbol, whatever the other symbols are and however many.
- `any_factor_will_do`: such a pulse stays one when it is multiplied by anything that is one in the middle. So the
  factor that makes the tails of the raised cosine die sooner, and cutting them off, cost nothing there.
- `folds_flat`: a slope in the spectrum that is one half and something odd about the edge of the band adds up to one
  with its own mirror image. That is what the slope of the raised cosine does.
- The reference cases (`cases.lean`): with the pulse as listed, every value of the line, exactly.

Not proved:
- That the raised cosine is nothing at the other instants (it has the sine of whole turns as a factor), that its
  spectrum has the slope named, anything between the instants or about rounding, or that `algorithm.rhai` computes
  this model.
-/

namespace Algoglyph.RaisedCosinePulseShaping

/-- What the line carries at sample `n`: the symbols from number `k` on, each with the pulse in its own place. -/
def line (g : Int → Rat) (per : Int) : Int → List Rat → Int → Rat
  | _, [], _ => 0
  | k, s :: rest, n => s * g (n - k * per) + line g per (k + 1) rest n

/-- One in the middle, nothing at the instants of the others. -/
def Clean (g : Int → Rat) (per : Int) : Prop := g 0 = 1 ∧ ∀ j : Int, j ≠ 0 → g (j * per) = 0

theorem later_silent (g : Int → Rat) (per : Int) (h : Clean g per) (rest : List Rat) (k i : Int) (after : i < k) :
    line g per k rest (i * per) = 0 := by
  induction rest generalizing k with
  | nil => simp only [line]
  | cons s rest ih =>
    have e : i * per - k * per = (i - k) * per := by grind
    simp only [line, e, h.2 (i - k) (by omega), ih (k + 1) (by omega)]; grind

theorem no_interference (g : Int → Rat) (per : Int) (h : Clean g per) (symbols : List Rat) (k : Int) (i : Nat)
    (here : i < symbols.length) : line g per k symbols ((k + i) * per) = symbols[i] := by
  induction symbols generalizing k i with
  | nil => simp at here
  | cons s rest ih =>
    cases i with
    | zero =>
      have e : (k + ((0 : Nat) : Int)) * per - k * per = 0 := by grind
      have l := later_silent g per h rest (k + 1) (k + ((0 : Nat) : Int)) (by omega)
      simp only [line, e, h.1, l, List.getElem_cons_zero]; grind
    | succ i =>
      have e : (k + ((i + 1 : Nat) : Int)) * per - k * per = ((i : Int) + 1) * per := by grind
      have r := ih (k + 1) i (by simpa using here)
      have at_ : (k + ((i + 1 : Nat) : Int)) = k + 1 + (i : Int) := by omega
      simp only [line, e, h.2 ((i : Int) + 1) (by omega), List.getElem_cons_succ]
      rw [at_, r]; grind

theorem any_factor_will_do (g w : Int → Rat) (per : Int) (h : Clean g per) (one : w 0 = 1) :
    Clean (fun n => g n * w n) per := by
  refine ⟨by simp only [h.1, one]; grind, fun j hj => ?_⟩
  simp only [h.2 j hj]; grind

/-- `s` is what the slope has besides one half, `x` the distance from the edge of the band. -/
theorem folds_flat (s : Rat → Rat) (odd : ∀ x, s (-x) = -s x) (x : Rat) :
    (1 / 2 - s x) + (1 / 2 - s (-x)) = 1 := by
  rw [odd]; grind

/-! ## The reference cases -/

/-- A pulse from its list of fractions, nothing beyond it. -/
def listed (nums dens : List Int) (n : Int) : Rat :=
  let i := n + ((nums.length / 2 : Nat) : Int)
  if i < 0 then 0 else ((nums.getD i.toNat 0 : Int) : Rat) / ((dens.getD i.toNat 1 : Int) : Rat)

/-- What a case states: the symbols, the samples from one to the next, the pulse and the line as fractions. The line
begins half a pulse before the first symbol. At the instant of every symbol stands the symbol. -/
def Answers (symbols : List Int) (per : Nat) (taps tapDens values valueDens : List Int) : Prop :=
  let s := symbols.map fun (n : Int) => (n : Rat)
  let half := taps.length / 2
  let out := List.zipWith (fun (a b : Int) => (a : Rat) / (b : Rat)) values valueDens
  taps.length = 2 * half + 1 ∧ listed taps tapDens 0 = 1
    ∧ out.length = 2 * half + (symbols.length - 1) * per + 1
    ∧ (∀ n, n < out.length → out.getD n 0 = line (listed taps tapDens) per 0 s ((n : Int) - half))
    ∧ (∀ k, k < s.length → out.getD (half + k * per) 0 = s.getD k 0)

example : Answers [1, -1] 2 [0, 1, 1, 1, 0] [1, 2, 1, 2, 1] [0, 1, 1, 0, -1, -1, 0] [1, 2, 1, 1, 1, 2, 1] := by
  unfold Answers; decide +kernel

end Algoglyph.RaisedCosinePulseShaping
