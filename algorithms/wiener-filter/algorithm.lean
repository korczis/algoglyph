/-!
# The Wiener filter, in Lean 4

What `algorithm.rhai` rests on, over fractions, in Lean 4 core (no Mathlib). At every moment the filter holds
some samples and one value is wanted. A row is such a moment. The filter's error at a row is the wanted value
less the weighted sum of the samples held.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `answers_against_errors`: the errors times the answers of any other weights, added over all rows, are those
  weights times what `leftover` holds: for each place the errors times the samples that stood there.
- `cost_apart`: when `leftover` is 0 everywhere, the squared error of any other weights is that of these plus
  the squared differences of the two answers.
- `no_better`: so no other weights have a smaller squared error.
- `left_is_the_error_by_the_wanted`: and the squared error is the errors times the wanted values, added up.
- The reference cases (`cases.lean`): for the stated weights `leftover` is 0 everywhere, and the squared error
  is the one stated.

Not proved:
- That the recursion of `algorithm.rhai` finds such weights, that only one set of weights has this property,
  how the filter does on a signal it was not computed from, or anything about rounding.
-/

namespace Algoglyph.WienerFilter

/-- The weighted sum. -/
def dot : List Rat → List Rat → Rat
  | w :: ws, x :: xs => w * x + dot ws xs
  | _, _ => 0

/-- `total` with `e` times every sample added to it. -/
def gather (e : Rat) : List Rat → List Rat → List Rat
  | t :: ts, x :: xs => (t + e * x) :: gather e ts xs
  | _, _ => []

/-- The rows: the samples held, and the value wanted. -/
abbrev Rows := List (List Rat × Rat)

/-- For each place, the errors times the samples that stood there. -/
def leftover (taps : Nat) (w : List Rat) : Rows → List Rat
  | [] => List.replicate taps 0
  | (x, d) :: rest => gather (d - dot w x) (leftover taps w rest) x

/-- The squared error over all rows. -/
def cost (w : List Rat) : Rows → Rat
  | [] => 0
  | (x, d) :: rest => (d - dot w x) * (d - dot w x) + cost w rest

/-- The errors of `w` times the answers of `v`, over all rows. -/
def against (w v : List Rat) : Rows → Rat
  | [] => 0
  | (x, d) :: rest => (d - dot w x) * dot v x + against w v rest

/-- The errors times the wanted values. -/
def byWanted (w : List Rat) : Rows → Rat
  | [] => 0
  | (x, d) :: rest => (d - dot w x) * d + byWanted w rest

/-- The squared differences of the answers of two sets of weights. -/
def between (w v : List Rat) : Rows → Rat
  | [] => 0
  | (x, _) :: rest => (dot v x - dot w x) * (dot v x - dot w x) + between w v rest

theorem gather_length (e : Rat) (t x : List Rat) (n : t.length = x.length) : (gather e t x).length = t.length := by
  induction t generalizing x with
  | nil => simp [gather]
  | cons a t ih => cases x with
    | nil => simp at n
    | cons b x => simp only [gather, List.length_cons]; rw [ih x (by simpa using n)]

theorem dot_gather (e : Rat) (v t x : List Rat) (m : v.length = t.length) (n : t.length = x.length) :
    dot v (gather e t x) = dot v t + e * dot v x := by
  induction v generalizing t x with
  | nil => simp only [dot]; grind
  | cons a v ih => cases t with
    | nil => simp at m
    | cons b t => cases x with
      | nil => simp at n
      | cons c x =>
        simp only [gather, dot]
        rw [ih t x (by simpa using m) (by simpa using n)]; grind

theorem dot_zeros (v : List Rat) (k : Nat) : dot v (List.replicate k 0) = 0 := by
  induction v generalizing k with
  | nil => simp [dot]
  | cons a v ih => cases k with
    | zero => simp [dot]
    | succ k => simp only [List.replicate, dot]; rw [ih k]; grind

theorem leftover_length (taps : Nat) (w : List Rat) (rows : Rows) (even : ∀ r ∈ rows, r.1.length = taps) :
    (leftover taps w rows).length = taps := by
  induction rows with
  | nil => simp [leftover]
  | cons r rest ih =>
    have tail := ih fun q h => even q (by simp [h])
    have here := even r (by simp)
    simp only [leftover]
    rw [gather_length _ _ _ (by rw [tail, here]), tail]

theorem answers_against_errors (taps : Nat) (w v : List Rat) (rows : Rows) (n : v.length = taps)
    (even : ∀ r ∈ rows, r.1.length = taps) : against w v rows = dot v (leftover taps w rows) := by
  induction rows with
  | nil => simp only [against, leftover]; rw [dot_zeros]
  | cons r rest ih =>
    have more : ∀ q ∈ rest, q.1.length = taps := fun q h => even q (by simp [h])
    have here := even r (by simp)
    have long := leftover_length taps w rest more
    simp only [against, leftover]
    rw [dot_gather _ _ _ _ (by rw [n, long]) (by rw [long, here]), ih more]; grind

theorem cost_split (w v : List Rat) (rows : Rows) :
    cost v rows = cost w rows + between w v rows - 2 * (against w v rows - against w w rows) := by
  induction rows with
  | nil => simp only [cost, between, against]; grind
  | cons r rest ih => simp only [cost, between, against]; rw [ih]; grind

theorem cost_apart (taps : Nat) (w v : List Rat) (rows : Rows) (m : w.length = taps) (n : v.length = taps)
    (even : ∀ r ∈ rows, r.1.length = taps) (none : leftover taps w rows = List.replicate taps 0) :
    cost v rows = cost w rows + between w v rows := by
  rw [cost_split w v rows, answers_against_errors taps w v rows n even, answers_against_errors taps w w rows m even,
    none, dot_zeros, dot_zeros]
  grind

theorem square_nonneg (a : Rat) : 0 ≤ a * a := by
  by_cases s : 0 ≤ a
  · exact Rat.mul_nonneg s s
  · have t : 0 ≤ -a := by grind
    have := Rat.mul_nonneg t t; grind

theorem between_nonneg (w v : List Rat) (rows : Rows) : 0 ≤ between w v rows := by
  induction rows with
  | nil => simp [between]
  | cons r rest ih => simp only [between]; have := square_nonneg (dot v r.1 - dot w r.1); grind

theorem no_better (taps : Nat) (w v : List Rat) (rows : Rows) (m : w.length = taps) (n : v.length = taps)
    (even : ∀ r ∈ rows, r.1.length = taps) (none : leftover taps w rows = List.replicate taps 0) :
    cost w rows ≤ cost v rows := by
  rw [cost_apart taps w v rows m n even none]; have := between_nonneg w v rows; grind

theorem cost_by_wanted (w : List Rat) (rows : Rows) : cost w rows = byWanted w rows - against w w rows := by
  induction rows with
  | nil => simp only [cost, byWanted, against]; grind
  | cons r rest ih => simp only [cost, byWanted, against]; rw [ih]; grind

theorem left_is_the_error_by_the_wanted (taps : Nat) (w : List Rat) (rows : Rows) (m : w.length = taps)
    (even : ∀ r ∈ rows, r.1.length = taps) (none : leftover taps w rows = List.replicate taps 0) :
    cost w rows = byWanted w rows := by
  rw [cost_by_wanted, answers_against_errors taps w w rows m even, none, dot_zeros]; grind

/-! ## The reference cases -/

/-- Every moment of a signal that is silent before and after: the samples held, newest first, and the wanted value. -/
def moments (taps : Nat) (input wanted : List Int) : Rows :=
  (List.range (input.length + taps - 1)).map fun n =>
    ((List.range taps).map fun i => if i ≤ n then ((input.getD (n - i) 0 : Int) : Rat) else 0, ((wanted.getD n 0 : Int) : Rat))

def fractions (nums dens : List Int) : List Rat := List.zipWith (fun (n d : Int) => (n : Rat) / (d : Rat)) nums dens

/-- What a case states: for these weights the errors have nothing in common with the samples at any place, and the
squared error is `left`. -/
def Answers (taps : Nat) (input wanted wNums wDens left : List Int) : Prop :=
  let w := fractions wNums wDens
  let rows := moments taps input wanted
  w.length = taps ∧ leftover taps w rows = List.replicate taps 0
    ∧ cost w rows = ((left.getD 0 0 : Int) : Rat) / ((left.getD 1 1 : Int) : Rat)

example : Answers 1 [1, 1] [2, 4] [3] [1] [2, 1] := by unfold Answers; decide +kernel

end Algoglyph.WienerFilter
