/-!
# Horner's rule, in Lean 4

A polynomial as its integer coefficients, lowest power first, `a₀ :: a₁ :: … :: aₙ`, in Lean 4
core (no Mathlib). `powerSum` is Σ aᵢ·xⁱ, each power explicit; `hornerLoop` is the loop
`algorithm.rhai` runs: start at the leading coefficient aₙ and, for k from n − 1 down to 0,
replace v with v·x + aₖ, counting one multiplication and one addition a step.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `hornerLoop_value`: for every list of lower coefficients `init` and leading coefficient `aₙ`,
  the loop's value is `powerSum x (init ++ [aₙ])`, Σ aᵢ·xⁱ: Horner's rule evaluates the
  polynomial, at every integer x. This is the equality `fn check` asserts for each point.
- `hornerLoop_count`: the loop makes exactly n multiplications and n additions for degree n
  (`init.length = n`), the counts `fn check` requires.
- `scratch_count`: computing every power from scratch costs 1 + 2 + … + n multiplications, and
  twice that is n(n + 1), the closed form `fn check` requires.
- `running_count`: carrying the powers along costs 2n − 1 multiplications for n ≥ 1.
- `reference_roots`: the package's `roots` example, x³ − 6x² + 11x − 6 at 0 … 4, gives
  −6, 0, 0, 0, 6, by `decide`.

Not proved:
- That `algorithm.rhai` computes `hornerLoop`: the script runs on 64-bit integers in the bounded
  engine, and no proof connects it to this definition; its tests hold it to the plate's kernel
  and to an independent power sum instead.
- The 2^53 bound the package enforces, and the plate's floating-point evaluation: the plate
  evaluates real coefficients in double precision, where Horner's value and the naive sum differ
  by rounding; only exact integer arithmetic is modelled here.
-/

namespace Algoglyph.HornerEvaluation

/-- Σ aᵢ·xⁱ for the coefficients `l`, the first of them at power `i`. -/
def powerSumFrom (x : Int) : Nat → List Int → Int
  | _, [] => 0
  | i, a :: l => a * x ^ i + powerSumFrom x (i + 1) l

/-- Σ aᵢ·xⁱ, lowest power first. -/
def powerSum (x : Int) (l : List Int) : Int := powerSumFrom x 0 l

theorem powerSumFrom_succ (x : Int) (i : Nat) (l : List Int) :
    powerSumFrom x (i + 1) l = x * powerSumFrom x i l := by
  induction l generalizing i with
  | nil => simp [powerSumFrom]
  | cons a l ih =>
    simp only [powerSumFrom, ih, Int.pow_succ]
    grind

/-- One step of the loop: v ← v·x + a, with its multiplication and addition counted. -/
def step (x : Int) (a : Int) (s : Int × Nat × Nat) : Int × Nat × Nat :=
  (s.1 * x + a, s.2.1 + 1, s.2.2 + 1)

/-- Horner's loop over the lower coefficients `init` (lowest first), from the leading one:
the steps run from aₙ₋₁ down to a₀. Value, multiplications, additions. -/
def hornerLoop (x : Int) (init : List Int) (lead : Int) : Int × Nat × Nat :=
  init.foldr (step x) (lead, 0, 0)

theorem hornerLoop_value (x : Int) (init : List Int) (lead : Int) :
    (hornerLoop x init lead).1 = powerSum x (init ++ [lead]) := by
  induction init with
  | nil => simp [hornerLoop, powerSum, powerSumFrom]
  | cons a init ih =>
    simp only [hornerLoop, List.foldr_cons, step] at ih ⊢
    rw [ih]
    simp only [powerSum, List.cons_append, powerSumFrom, powerSumFrom_succ]
    grind

theorem hornerLoop_count (x : Int) (init : List Int) (lead : Int) :
    (hornerLoop x init lead).2 = (init.length, init.length) := by
  induction init with
  | nil => rfl
  | cons a init ih =>
    simp only [hornerLoop, List.foldr_cons, step, List.length_cons] at ih ⊢
    rw [ih]

/-- Multiplications with every power from scratch: xᵏ costs k − 1, then one for aₖ. -/
def scratchCount : Nat → Nat
  | 0 => 0
  | n + 1 => scratchCount n + (n + 1)

theorem scratch_count (n : Nat) : 2 * scratchCount n = n * (n + 1) := by
  induction n with
  | zero => rfl
  | succ n ih =>
    rw [scratchCount, Nat.mul_add, ih]
    grind

/-- Multiplications with the powers carried along: x itself is free, every later power costs one,
and every term one more. -/
def runningCount : Nat → Nat
  | 0 => 0
  | 1 => 1
  | n + 2 => runningCount (n + 1) + 2

theorem running_count (n : Nat) (h : 1 ≤ n) : runningCount n = 2 * n - 1 := by
  induction n with
  | zero => omega
  | succ n ih =>
    cases n with
    | zero => rfl
    | succ n => rw [runningCount, ih (by omega)]; omega

theorem reference_roots :
    [0, 1, 2, 3, 4].map (fun x => (hornerLoop x [-6, 11, -6] 1).1) = [-6, 0, 0, 0, 6] := by
  decide

end Algoglyph.HornerEvaluation
