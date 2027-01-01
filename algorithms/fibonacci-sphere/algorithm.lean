/-!
# Fibonacci sphere layout

The n points of the lattice and the order in which the vertices of a graph take them, in Lean 4 core
(no Mathlib, so no real numbers). Point i has the height (n − 1 − 2i)/n, kept as its numerator, and
is turned by i golden angles. The golden angle is the share g = (3 − √5)/2 of a turn; g is the smaller
root of x² − 3x + 1, so a fraction is compared with it by whole numbers (`Below`). The search is
modelled with its queue: `placed` is the queue, each vertex with the one it was met from, `taken` how
many of them were asked for their edges, `left` the vertices without a place, smallest first. The
model looks a vertex's edges up in the rows each time, where the script lists them once.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `search_follows_rule`: the search gives exactly the breadth-first order, stated apart from it and
  with no queue (`next`): each place goes to the first vertex without one among the neighbours of
  the placed vertices, these read in the order of their places and each one's edges in the order of
  the rows, and is met from that neighbour; when there is none, to the smallest vertex left. This
  fixes every place, every tie, every new start and every `from`.
- `places_all`: every vertex takes exactly one place; `examined_twice`: the search examines each edge
  twice and each loop once.
- `met_from_earlier`, `no_edge_crosses`: whoever is met from a vertex stands after it and is its
  neighbour, and when a new search starts no edge joins a placed vertex with one that is left.
- `point_in_middle`, `bands_tile`: each point has the middle height of its band, 1/n below the
  band's upper edge and 1/n above the next one, and the edges run from 1 to −1;
  `heights_mirror`: the heights are symmetric; `radius_square`: the squared radius at that height is
  the product the script takes the root of, over n².
- `cap_count`: above any height a/b lie n(1 − a/b)/2 points, give or take a half. That is the cap's
  share of the area, by Archimedes' theorem, which is not proved here.
- `turns_stay_apart`: for k > 0 no whole number of turns is within 1/(3k) of k golden turns. Points i
  and i + k therefore never share a meridian, and the bound falls no faster than 1/k.
  `norm_ne_zero` and `no_square_five` are its reason: √5 is no fraction. `below_down`:
  `Below` is closed downwards, as a comparison with one number must be.
- `constants_bracket`: the script's two constants give the golden share to within 2^−97 of a turn.
- `reduction_exact`, `corrected_reduction`: for every point allowed the whole part of the angle stays
  below 2^53, and with the rest added in exact arithmetic what is left after the quarter turns is an
  eighth of a turn at most.

Not proved:
- That `algorithm.rhai` computes this model. The oracle, the reference cases, the broken variants
  and the tests hold the script to it. The refusal of bad requests is not in the model; `pair` reads
  the rows of the reference cases, all of them well formed.
- That the count of searches is the count of the graph's pieces, as one statement: it follows from
  `met_from_earlier` and `no_edge_crosses`; the oracle counts the pieces for every answer.
- The series of the cosine and sine and the rounding of doubles. The bound of 5e-16 on a coordinate
  is measured against 160-bit integers, and the script's own points are compared with the measured
  ones bit for bit, on every point of every size allowed, 2 to 400.
- That the points lie on the unit sphere, the distances and their two means. That the nearest
  neighbour of a point is between 2.6/√n and 3.6/√n away is measured on every size allowed.
- That the mean over all pairs of points is the mean edge length, loops left out, over all orders of
  the vertices; tests sum every order of up to 7 vertices.
- That this order brings the ends of edges near each other: that is measured for each graph, and
  nothing here says it happens. The running time is not in the model.
-/

namespace FibonacciSphere

/-! ## Heights: equal bands -/

/-- The height of point i of n is `height n i / n`: 1 − (2i + 1)/n without the division. -/
def height (n i : Int) : Int := n - 1 - 2 * i

/-- Band i of n lies between the heights `edge n (i + 1) / n` and `edge n i / n`. -/
def edge (n i : Int) : Int := n - 2 * i

theorem bands_tile (n : Int) : edge n 0 = n ∧ edge n n = -n := by
  unfold edge; omega

theorem point_in_middle (n i : Int) :
    edge n i - height n i = 1 ∧ height n i - edge n (i + 1) = 1 := by
  unfold edge height; omega

theorem heights_mirror (n i : Int) : height n (n - 1 - i) = -height n i := by
  unfold height; omega

/-- The square of the radius, 1 − (h/n)², has the numerator the script takes the root of. -/
theorem radius_square (n i : Int) :
    n * n - height n i * height n i = (2 * i + 1) * (2 * n - 2 * i - 1) := by
  unfold height; grind

/-- How many of the first m points of n lie above the height a/b. -/
def above (n a b : Int) : Nat → Nat
  | 0 => 0
  | m + 1 => above n a b m + if a * n < b * height n m then 1 else 0

theorem above_shape (n a b : Int) (hb : 0 < b) (m : Nat) :
    above n a b m ≤ m ∧
    (above n a b m = 0 ∨ a * n < b * height n ((above n a b m : Int) - 1)) ∧
    (above n a b m = m ∨ b * height n (above n a b m : Int) ≤ a * n) := by
  induction m with
  | zero => simp [above]
  | succ m ih =>
    obtain ⟨h1, h2, h3⟩ := ih
    unfold above
    generalize above n a b m = c at *
    by_cases hs : a * n < b * height n (m : Int)
    · -- the last point is above, so every one before it was
      have hc : c = m := by
        rcases h3 with h | h
        · exact h
        · refine Classical.byContradiction fun hne => ?_
          have hlt : (c : Int) ≤ m := by omega
          have : b * height n (m : Int) ≤ b * height n (c : Int) :=
            Int.mul_le_mul_of_nonneg_left (by unfold height; omega) (Int.le_of_lt hb)
          omega
      subst hc
      simp only [hs, ite_true]
      refine ⟨by omega, Or.inr ?_, Or.inl trivial⟩
      have e : ((c + 1 : Nat) : Int) - 1 = c := by omega
      rw [e]; exact hs
    · simp only [hs, ite_false, Nat.add_zero]
      refine ⟨by omega, h2, Or.inr ?_⟩
      rcases h3 with h | h
      · subst h; omega
      · exact h

/-- The cap above the height a/b has the share (1 − a/b)/2 of the area, n(b − a)/(2b) of the n
points; the points in it are that many, give or take a half. -/
theorem cap_count (n : Nat) (a b : Int) (hb : 0 < b) (h1 : -b ≤ a) (h2 : a ≤ b) :
    n * (b - a) - b ≤ 2 * b * above n a b n ∧ 2 * b * above n a b n ≤ n * (b - a) + b := by
  obtain ⟨hle, hlow, hhigh⟩ := above_shape n a b hb n
  generalize above n a b n = c at *
  have hn : (0 : Int) ≤ n := by omega
  constructor
  · rcases hhigh with h | h
    · subst h
      have : (c : Int) * (b - a) ≤ c * (2 * b) := Int.mul_le_mul_of_nonneg_left (by omega) hn
      grind
    · unfold height at h; grind
  · rcases hlow with h | h
    · subst h
      have : 0 ≤ (n : Int) * (b - a) := Int.mul_nonneg hn (by omega)
      grind
    · unfold height at h; grind

/-! ## The turn: never back on a meridian -/

/-- a/b lies below the golden share g = (3 − √5)/2 of a turn, for b > 0: g is the smaller root of
x² − 3x + 1, so a/b is below it when it is below 3/2 and the square is positive there. -/
def Below (a b : Int) : Prop := 2 * a < 3 * b ∧ 0 < a * a - 3 * a * b + b * b

instance (a b : Int) : Decidable (Below a b) := inferInstanceAs (Decidable (_ ∧ _))

/-- `Below` is a cut: what is below a fraction below g is below g. -/
theorem below_down {a b c d : Int} (hb : 0 < b) (hd : 0 < d) (h : Below a b) (le : c * b ≤ a * d) :
    Below c d := by
  obtain ⟨h1, h2⟩ := h
  have e1 : 2 * (c * b) < 3 * d * b := by
    have : d * (2 * a) < d * (3 * b) := Int.mul_lt_mul_of_pos_left h1 hd
    grind
  have k1 : 2 * c < 3 * d := by
    refine Int.not_le.mp fun hn => ?_
    have : b * (3 * d) ≤ b * (2 * c) := Int.mul_le_mul_of_nonneg_left hn (Int.le_of_lt hb)
    grind
  refine ⟨k1, ?_⟩
  -- (ad − cb)(3bd − ad − cb) ≥ 0 carries the square of a/b over to c/d
  have p1 : 0 ≤ a * d - c * b := by omega
  have p2 : 0 ≤ 3 * d * b - a * d - c * b := by
    have : d * (2 * a) < d * (3 * b) := Int.mul_lt_mul_of_pos_left h1 hd
    grind
  have p3 := Int.mul_nonneg p1 p2
  have p4 : 0 < d * d * (a * a - 3 * a * b + b * b) := Int.mul_pos (Int.mul_pos hd hd) h2
  have p5 : 0 < b * b * (c * c - 3 * c * d + d * d) := by grind
  refine Int.not_le.mp fun hn => ?_
  have := Int.mul_nonpos_of_nonneg_of_nonpos (Int.le_of_lt (Int.mul_pos hb hb)) hn
  omega

/-- No square is five times another. -/
theorem no_square_five : ∀ (m : Nat) (d k : Int), k.natAbs ≤ m → d * d = 5 * (k * k) → k = 0 := by
  intro m
  induction m with
  | zero => intro d k h _; omega
  | succ m ih =>
    intro d k h e
    have five : ∀ x y : Int, x * x = 5 * y → ∃ z, x = 5 * z := by
      intro x y hx
      refine ⟨x / 5, ?_⟩
      have hr : x % 5 = 0 := by
        have hm : x * x % 5 = 0 := by omega
        rw [Int.mul_emod] at hm
        have h0 : 0 ≤ x % 5 := Int.emod_nonneg _ (by decide)
        have h5 : x % 5 < 5 := Int.emod_lt_of_pos _ (by decide)
        generalize x % 5 = r at *
        have : r = 0 ∨ r = 1 ∨ r = 2 ∨ r = 3 ∨ r = 4 := by omega
        rcases this with h | h | h | h | h <;> subst h <;> revert hm <;> decide
      omega
    obtain ⟨u, hu⟩ := five d (k * k) e
    subst hu
    have e2 : k * k = 5 * (u * u) := by grind
    obtain ⟨v, hv⟩ := five k (u * u) e2
    subst hv
    have e3 : u * u = 5 * (v * v) := by grind
    by_cases hz : v = 0
    · simp [hz]
    · have := ih u v (by omega) e3
      exact absurd this hz

/-- p² − 3pk + k², which vanishes only where p/k is a root, is never 0 for k ≠ 0. -/
theorem norm_ne_zero {p k : Int} (hk : k ≠ 0) : p * p - 3 * p * k + k * k ≠ 0 := by
  intro h
  exact hk (no_square_five k.natAbs (2 * p - 3 * k) k (Nat.le_refl _) (by grind))

/-- k golden turns are never a whole number p of turns, nor within 1/(3k) of one: the share g lies on
the same side of p/k − 1/(3k²) = (3kp − 1)/(3k²) and of p/k + 1/(3k²) = (3kp + 1)/(3k²). -/
theorem turns_stay_apart (p k : Int) (hk : 0 < k) :
    Below (3 * k * p - 1) (3 * (k * k)) ↔ Below (3 * k * p + 1) (3 * (k * k)) := by
  have hN := norm_ne_zero (p := p) (k := k) (by omega)
  have kk : 0 < k * k := Int.mul_pos hk hk
  -- D = 2p − 3k and N = p² − 3pk + k² with D² = 5k² + 4N; the square at p/k ± 1/(3k²) is
  -- 9k²N ± 3kD + 1, and 3k|D| never outweighs 9k²|N|
  have hD : (2 * p - 3 * k) * (2 * p - 3 * k) = 5 * (k * k) + 4 * (p * p - 3 * p * k + k * k) := by
    grind
  have s1 : ∀ s : Int, s * s = 1 → (3 * k * p + s) * (3 * k * p + s) -
      3 * (3 * k * p + s) * (3 * (k * k)) + 3 * (k * k) * (3 * (k * k)) =
      9 * ((k * k) * (p * p - 3 * p * k + k * k)) + 3 * s * (k * (2 * p - 3 * k)) + 1 := by
    intro s hs; grind
  have sp := s1 1 (by decide)
  have sm := s1 (-1) (by decide)
  have lin : 3 * k * p = k * (3 * p) := by grind
  generalize hDD : 2 * p - 3 * k = D at *
  generalize hNN : p * p - 3 * p * k + k * k = N at *
  unfold Below
  rw [show 3 * k * p - 1 = 3 * k * p + -1 by omega, sp, sm]
  have l1 : 2 * (3 * k * p) - 3 * (3 * (k * k)) = 3 * (k * D) := by subst hDD; grind
  rcases Int.lt_or_gt_of_ne hN with neg | pos
  · -- N < 0: g is above neither, for the square is negative at both
    have dl : D * D < 9 * (k * k) := by omega
    have b1 : D < 3 * k := by
      refine Int.not_le.mp fun hn => ?_
      have := Int.mul_le_mul hn hn (by omega) (by omega)
      grind
    have b2 : -(3 * k) < D := by
      refine Int.not_le.mp fun hn => ?_
      have h' : 3 * k ≤ -D := by omega
      have := Int.mul_le_mul h' h' (by omega) (by omega)
      grind
    have c1 : k * D ≤ k * (3 * k - 1) := Int.mul_le_mul_of_nonneg_left (by omega) (by omega)
    have c2 : k * (-(3 * k) + 1) ≤ k * D := Int.mul_le_mul_of_nonneg_left (by omega) (by omega)
    have c3 : (k * k) * N ≤ (k * k) * (-1) := Int.mul_le_mul_of_nonneg_left (by omega) (by omega)
    have e1 : k * (3 * k - 1) = 3 * (k * k) - k := by grind
    have e2 : k * (-(3 * k) + 1) = -(3 * (k * k)) + k := by grind
    constructor <;> intro h <;> omega
  · -- N > 0: the square is positive at both, and both are on the side of p/k
    have nn : N ≤ N * N := by
      have := Int.mul_le_mul_of_nonneg_left (show 1 ≤ N by omega) (show 0 ≤ N by omega)
      omega
    have k1 : k * k ≤ (k * k) * (N * N) := by
      have := Int.mul_le_mul_of_nonneg_left (show 1 ≤ N * N by omega) (show 0 ≤ k * k by omega)
      omega
    have k2 : N * N ≤ (k * k) * (N * N) := by
      have := Int.mul_le_mul_of_nonneg_right (show 1 ≤ k * k by omega) (show 0 ≤ N * N by omega)
      omega
    have dl : D * D ≤ (3 * (k * N)) * (3 * (k * N)) := by
      have : (3 * (k * N)) * (3 * (k * N)) = 9 * ((k * k) * (N * N)) := by grind
      omega
    have kn : 0 < k * N := Int.mul_pos hk pos
    have b1 : D ≤ 3 * (k * N) := by
      refine Int.not_lt.mp fun hn => ?_
      have := Int.mul_lt_mul_of_pos_left hn (show 0 < 3 * (k * N) by omega)
      have := Int.mul_lt_mul_of_pos_right hn (show 0 < D by omega)
      omega
    have b2 : -(3 * (k * N)) ≤ D := by
      refine Int.not_lt.mp fun hn => ?_
      have h' : 3 * (k * N) < -D := by omega
      have h1 := Int.mul_lt_mul_of_pos_left h' (show 0 < 3 * (k * N) by omega)
      have h2 := Int.mul_lt_mul_of_pos_right h' (show 0 < -D by omega)
      have : -D * -D = D * D := by grind
      omega
    have c1 : k * D ≤ k * (3 * (k * N)) := Int.mul_le_mul_of_nonneg_left b1 (by omega)
    have c2 : k * (-(3 * (k * N))) ≤ k * D := Int.mul_le_mul_of_nonneg_left b2 (by omega)
    have e1 : k * (3 * (k * N)) = 3 * ((k * k) * N) := by grind
    have e2 : k * (-(3 * (k * N))) = -(3 * ((k * k) * N)) := by grind
    have nz : D ≠ 0 := by
      intro h; subst h; omega
    have side : k * D ≤ -1 ∨ 1 ≤ k * D := by
      rcases Int.lt_or_gt_of_ne nz with h | h
      · left
        have := Int.mul_le_mul_of_nonneg_left (show D ≤ -1 by omega) (show 0 ≤ k by omega)
        omega
      · right
        have := Int.mul_pos hk h
        omega
    constructor <;> intro h <;> omega

/-! ## The script's constants -/

/-- The whole part of the golden share in units of 2^−43 turn, `golden()`. -/
def golden : Int := 3359808566278
/-- `golden_rest()` is this many units of 2^−97 turn. -/
def rest : Int := -5902366980800705
/-- A quarter turn in units of 2^−43 turn, `quarter_turn()`. -/
def quarter : Int := 2 ^ 41

/-- The two constants together are within 2^−97 of a turn of the golden angle. -/
theorem constants_bracket :
    Below (golden * 2 ^ 54 + rest - 1) (2 ^ 97) ∧ ¬ Below (golden * 2 ^ 54 + rest + 1) (2 ^ 97) := by
  decide +kernel

/-- For every point allowed the whole part of the reduction stays below 2^53, so it is exact as an
integer and as a double, takes out whole quarter turns, and leaves an eighth of a turn at most. -/
theorem reduction_exact (i : Int) (h0 : 0 ≤ i) (h1 : i < 400) :
    0 ≤ i * golden + quarter / 2 ∧ i * golden + quarter / 2 < 2 ^ 53 ∧
    i * golden = (i * golden + quarter / 2) / quarter * quarter +
      (i * golden - (i * golden + quarter / 2) / quarter * quarter) ∧
    -(quarter / 2) ≤ i * golden - (i * golden + quarter / 2) / quarter * quarter ∧
    i * golden - (i * golden + quarter / 2) / quarter * quarter < quarter / 2 := by
  unfold golden quarter; omega

/-- With the rest added, the script's angle is still within an eighth of a turn, 2^94 units of
2^−97, of the whole quarter turns taken out: the reduction is right with both constants. -/
theorem corrected_reduction (i : Fin 400) :
    let q := (i.val * golden + quarter / 2) / quarter;
    -(2 ^ 94) ≤ i.val * (golden * 2 ^ 54 + rest) - q * (quarter * 2 ^ 54) ∧
      i.val * (golden * 2 ^ 54 + rest) - q * (quarter * 2 ^ 54) ≤ 2 ^ 94 := by
  revert i; decide +kernel

/-! ## The order: breadth first -/

/-- The neighbours of u in the rows of the edges; a loop is met once. -/
def beside (edges : List (Nat × Nat)) (u : Nat) : List Nat :=
  edges.flatMap fun e =>
    if e.1 = u then [e.2] else if e.2 = u then [e.1] else []

/-- A vertex in its place, with the vertex it was met from; none starts a search. -/
abbrev Placed := Nat × Option Nat

/-- A search under way: the vertices placed, in order, how many of them were asked for their edges,
the vertices left, and the edges examined. -/
structure State where
  placed : List Placed
  taken : Nat
  left : List Nat
  examined : Nat

/-- Meet p.1, coming from p.2: if it is left, it takes the next place. -/
def meet (s : State) (p : Placed) : State :=
  if p.1 ∈ s.left then { s with placed := s.placed ++ [p], left := s.left.erase p.1 } else s

/-- What u offers when it is asked: its neighbours, met from u. -/
def offers (edges : List (Nat × Nat)) (u : Nat) : List Placed :=
  (beside edges u).map fun v => (v, some u)

/-- Ask the first placed vertex not yet asked for its edges; when there is none, start a search from
the first vertex left. -/
def step (edges : List (Nat × Nat)) (s : State) : State :=
  match s.placed[s.taken]? with
  | some u =>
    let r := (offers edges u.1).foldl meet s
    { r with taken := s.taken + 1, examined := s.examined + (beside edges u.1).length }
  | none =>
    match s.left with
    | [] => s
    | v :: _ => meet s (v, none)

def steps (edges : List (Nat × Nat)) : Nat → State → State
  | 0, s => s
  | k + 1, s => steps edges k (step edges s)

/-- Before the first step the start has its place. -/
def begun (n start : Nat) : State := meet ⟨[], 0, List.range n, 0⟩ (start, none)

/-- The whole search; 2n + 1 steps are enough (`search_ends`). -/
def search (n start : Nat) (edges : List (Nat × Nat)) : State :=
  steps edges (2 * n + 1) (begun n start)

/-- The vertices placed, then those left. -/
def everyone (s : State) : List Nat := s.placed.map Prod.fst ++ s.left

theorem everyone_length (s : State) : (everyone s).length = s.placed.length + s.left.length := by
  simp [everyone]

theorem meet_perm (s : State) (p : Placed) : (everyone (meet s p)).Perm (everyone s) := by
  unfold meet everyone
  split
  · rename_i h
    simp only [List.map_append, List.map_cons, List.map_nil, List.append_assoc,
      List.singleton_append]
    exact (List.perm_cons_erase h).symm.append_left _
  · exact List.Perm.refl _

theorem meet_grows (s : State) (p : Placed) : ∃ more, (meet s p).placed = s.placed ++ more := by
  unfold meet
  split
  · exact ⟨[p], rfl⟩
  · exact ⟨[], by simp⟩

theorem meet_taken (s : State) (p : Placed) : (meet s p).taken = s.taken := by
  unfold meet; split <;> rfl

theorem meet_all (vs : List Placed) : ∀ s : State,
    (everyone (vs.foldl meet s)).Perm (everyone s) ∧
    ∃ more, (vs.foldl meet s).placed = s.placed ++ more := by
  induction vs with
  | nil => intro s; exact ⟨List.Perm.refl _, [], by simp⟩
  | cons v vs ih =>
    intro s
    obtain ⟨p, more, g⟩ := ih (meet s v)
    obtain ⟨one, g1⟩ := meet_grows s v
    refine ⟨p.trans (meet_perm s v), one ++ more, ?_⟩
    rw [List.foldl_cons, g, g1, List.append_assoc]

/-- The lengths of the edge lists of these vertices. -/
def lengths (edges : List (Nat × Nat)) (vs : List Nat) : Nat :=
  (vs.map fun v => (beside edges v).length).sum

/-! ### What the order must be, said without a queue -/

/-- Everything the placed vertices offer, in the order of their places and of the rows. -/
def offered (edges : List (Nat × Nat)) (p : List Placed) : List Placed :=
  p.flatMap fun u => offers edges u.1

/-- Whether a vertex has no place yet. -/
def free (p : List Placed) (v : Nat) : Bool := !(p.map Prod.fst).contains v

/-- Who takes the next place: the first vertex without one that a placed vertex offers, the placed
ones read in the order of their places and each one's edges in the order of the rows; when none is
offered, the smallest vertex without a place, met from nowhere. -/
def next (n : Nat) (edges : List (Nat × Nat)) (p : List Placed) : Option Placed :=
  match (offered edges p).find? fun q => free p q.1 with
  | some q => some q
  | none => ((List.range n).find? (free p)).map fun v => (v, none)

/-- The first k places by that rule, the start first. -/
def ruled (n start : Nat) (edges : List (Nat × Nat)) : Nat → List Placed
  | 0 => []
  | 1 => [(start, none)]
  | k + 2 => ruled n start edges (k + 1) ++ (next n edges (ruled n start edges (k + 1))).toList

/-- What every step keeps. -/
structure Good (n start : Nat) (edges : List (Nat × Nat)) (s : State) : Prop where
  some_placed : 0 < s.placed.length
  asked : s.taken ≤ s.placed.length
  all : (everyone s).Perm (List.range n)
  /-- the vertices left are those without a place, smallest first -/
  rest_left : s.left = (List.range n).filter (free s.placed)
  /-- the places taken so far are the rule's -/
  rule : s.placed = ruled n start edges s.placed.length
  /-- no neighbour of a vertex already asked is left -/
  closed : ∀ q ∈ offered edges (s.placed.take s.taken), q.1 ∉ s.left
  count : s.examined = lengths edges ((s.placed.take s.taken).map Prod.fst)

theorem free_append (p : List Placed) (q : Placed) (v : Nat) :
    free (p ++ [q]) v = (free p v && v != q.1) := by
  simp only [free, List.map_append, List.map_cons, List.map_nil, List.contains_append]
  by_cases h : v = q.1 <;> simp [h]

theorem mem_left {n : Nat} {s : State} (h : s.left = (List.range n).filter (free s.placed))
    {v : Nat} : v ∈ s.left ↔ v < n ∧ free s.placed v = true := by
  rw [h]; simp

/-- The vertices left stay in order when one of them takes a place. -/
theorem left_erase {n : Nat} {s : State} (h : s.left = (List.range n).filter (free s.placed))
    (q : Placed) : s.left.erase q.1 = (List.range n).filter (free (s.placed ++ [q])) := by
  have nd : s.left.Nodup := by rw [h]; exact List.nodup_range.filter _
  rw [nd.erase_eq_filter, h, List.filter_filter]
  apply List.filter_congr
  intro v _
  rw [free_append, Bool.and_comm]

/-- The rule goes on with whom the state meets next. -/
theorem rule_goes_on {n start : Nat} {edges : List (Nat × Nat)} {p : List Placed} {q : Placed}
    (pos : 0 < p.length) (h : p = ruled n start edges p.length) (nx : next n edges p = some q) :
    p ++ [q] = ruled n start edges (p ++ [q]).length := by
  obtain ⟨k, hk⟩ : ∃ k, p.length = k + 1 := ⟨p.length - 1, by omega⟩
  rw [List.length_append, List.length_singleton, hk]
  rw [hk] at h
  simp only [ruled]
  rw [← h, nx]; rfl

/-- While u is asked: `seen` is what it has offered already, `todo` what it still offers. -/
theorem ask_all {n start : Nat} {edges : List (Nat × Nat)} (valid : ∀ e ∈ edges, e.1 < n ∧ e.2 < n)
    (u : Placed) (before : List Placed) : ∀ (todo seen : List Placed) (s : State),
    offers edges u.1 = seen ++ todo →
    0 < s.placed.length →
    s.left = (List.range n).filter (free s.placed) →
    s.placed = ruled n start edges s.placed.length →
    (∃ more, s.placed = before ++ u :: more) →
    (∀ q ∈ offered edges before ++ seen, q.1 ∉ s.left) →
    let r := todo.foldl meet s
    r.left = (List.range n).filter (free r.placed) ∧
      r.placed = ruled n start edges r.placed.length ∧
      ∀ q ∈ offered edges before ++ (seen ++ todo), q.1 ∉ r.left := by
  intro todo
  induction todo with
  | nil => intro seen s _ _ hl hr _ hc; exact ⟨hl, hr, by simpa using hc⟩
  | cons q todo ih =>
    intro seen s split pos hl hr hmore hc
    obtain ⟨more, hm⟩ := hmore
    have again := ih (seen ++ [q]) (meet s q) (by rw [split]; simp)
    rw [show seen ++ q :: todo = seen ++ [q] ++ todo by simp, List.foldl_cons]
    by_cases hq : q.1 ∈ s.left
    · have e : meet s q = { s with placed := s.placed ++ [q], left := s.left.erase q.1 } := by
        unfold meet; simp [hq]
      have nd : s.left.Nodup := by rw [hl]; exact List.nodup_range.filter _
      have nx : next n edges s.placed = some q := by
        have hf : ∀ x ∈ offered edges before ++ seen, ¬ free s.placed x.1 = true := by
          intro x hx hfree
          refine hc x hx ((mem_left hl).mpr ⟨?_, hfree⟩)
          have inside : ∀ (w : Nat), ∀ y ∈ offers edges w, y.1 < n := by
            intro w y hy
            simp only [offers, beside, List.mem_map, List.mem_flatMap] at hy
            obtain ⟨v, ⟨e, he, hv⟩, rfl⟩ := hy
            have := valid e he
            split at hv
            · simp only [List.mem_singleton] at hv; omega
            · split at hv
              · simp only [List.mem_singleton] at hv; omega
              · simp at hv
          rcases List.mem_append.mp hx with hx | hx
          · obtain ⟨w, _, hw⟩ := List.mem_flatMap.mp hx
            exact inside _ _ hw
          · exact inside u.1 x (by rw [split]; exact List.mem_append_left _ hx)
        have shape : offered edges s.placed =
            (offered edges before ++ seen) ++ q :: (todo ++ offered edges more) := by
          rw [hm]
          simp only [offered, List.flatMap_append, List.flatMap_cons]
          rw [split]; simp
        unfold next
        rw [shape, List.find?_append, List.find?_eq_none.mpr hf]
        simp [((mem_left hl).mp hq).2]
      rw [e] at again ⊢
      refine again (by simp) (left_erase hl q) (rule_goes_on pos hr nx) ⟨more ++ [q], by
        simp [hm]⟩ ?_
      intro x hx
      rw [← List.append_assoc] at hx
      rcases List.mem_append.mp hx with hx | hx
      · exact fun h => hc x hx (List.mem_of_mem_erase h)
      · simp only [List.mem_singleton] at hx
        subst hx; exact nd.not_mem_erase
    · have e : meet s q = s := by unfold meet; simp [hq]
      rw [e] at again ⊢
      refine again pos hl hr ⟨more, hm⟩ ?_
      intro x hx
      rw [← List.append_assoc] at hx
      rcases List.mem_append.mp hx with hx | hx
      · exact hc x hx
      · simp only [List.mem_singleton] at hx
        subst hx; exact hq

/-- The steps still to come at most: one to ask and one to start for each vertex left, and one to
ask for each vertex placed and not asked. -/
def ahead (s : State) : Nat := 2 * s.left.length + (s.placed.length - s.taken)

theorem step_good {n start : Nat} {edges : List (Nat × Nat)} (valid : ∀ e ∈ edges, e.1 < n ∧ e.2 < n)
    {s : State} (h : Good n start edges s) :
    Good n start edges (step edges s) ∧ ahead (step edges s) ≤ ahead s - 1 := by
  obtain ⟨pos, asked, all, hl, hr, hc, count⟩ := h
  unfold step
  split
  · rename_i u hu
    obtain ⟨lt, at_u⟩ := List.getElem?_eq_some_iff.mp hu
    have cut : s.placed = s.placed.take s.taken ++ u :: s.placed.drop (s.taken + 1) := by
      rw [← at_u, List.getElem_cons_drop, List.take_append_drop]
    obtain ⟨moved, more, g⟩ := meet_all (offers edges u.1) s
    obtain ⟨l', r', c'⟩ := ask_all valid u (s.placed.take s.taken) (offers edges u.1) [] s
      (by simp) pos hl hr ⟨_, cut⟩ (by simpa using hc)
    have len := moved.length_eq
    rw [everyone_length, everyone_length] at len
    have len' := congrArg List.length g
    simp only [List.length_append] at len'
    have tk : ((offers edges u.1).foldl meet s).placed.take (s.taken + 1) =
        s.placed.take s.taken ++ [u] := by
      rw [g, List.take_append_of_le_length (by omega), List.take_add_one, hu]; rfl
    refine ⟨⟨by simp only; omega, by simp only; omega, moved.trans all, l', r', ?_, ?_⟩,
      by simp only [ahead]; omega⟩
    · simp only [tk]
      intro q hq
      refine c' q ?_
      simpa [offered] using hq
    · simp only [tk, count, lengths]; simp
  · rename_i hu
    have full : s.taken = s.placed.length := by
      have := List.getElem?_eq_none_iff.mp hu; omega
    split
    · rename_i hnil
      exact ⟨⟨pos, asked, all, hl, hr, hc, count⟩, by simp only [ahead, hnil, List.length_nil]; omega⟩
    · rename_i v rest hv
      have e : meet s (v, none) =
          { s with placed := s.placed ++ [(v, none)], left := s.left.erase v } := by
        unfold meet; simp [hv]
      have nx : next n edges s.placed = some (v, none) := by
        have none_offered : (offered edges s.placed).find? (fun q => free s.placed q.1) = none := by
          rw [List.find?_eq_none]
          intro q hq hfree
          have hq' : q ∈ offered edges (s.placed.take s.taken) := by
            rw [full, List.take_length]; exact hq
          refine hc q hq' ((mem_left hl).mpr ⟨?_, hfree⟩)
          obtain ⟨w, _, hw⟩ := List.mem_flatMap.mp hq
          simp only [offers, beside, List.mem_map, List.mem_flatMap] at hw
          obtain ⟨x, ⟨e, he, hx⟩, rfl⟩ := hw
          have := valid e he
          split at hx
          · simp only [List.mem_singleton] at hx; omega
          · split at hx
            · simp only [List.mem_singleton] at hx; omega
            · simp at hx
        have smallest : (List.range n).find? (free s.placed) = some v := by
          rw [← List.head?_filter, ← hl, hv]; rfl
        unfold next
        rw [none_offered, smallest]; rfl
      have nd : s.left.Nodup := by rw [hl]; exact List.nodup_range.filter _
      have moved := meet_perm s (v, none)
      rw [e] at moved ⊢
      have er : (s.left.erase v).length + 1 = s.left.length := by rw [hv]; simp
      refine ⟨⟨by simp, ?_, moved.trans all, left_erase hl (v, none), rule_goes_on pos hr nx, ?_, ?_⟩, ?_⟩
      · simp only [List.length_append]; omega
      · simp only [List.take_append_of_le_length asked]
        exact fun q hq h => hc q hq (List.mem_of_mem_erase h)
      · simp only [List.take_append_of_le_length asked]; exact count
      · simp only [ahead, List.length_append, List.length_cons, List.length_nil]; omega

theorem steps_good {n start : Nat} {edges : List (Nat × Nat)}
    (valid : ∀ e ∈ edges, e.1 < n ∧ e.2 < n) : ∀ (k : Nat) {s : State}, Good n start edges s →
    Good n start edges (steps edges k s) ∧ ahead (steps edges k s) ≤ ahead s - k := by
  intro k
  induction k with
  | zero => intro s h; exact ⟨h, Nat.le_refl _⟩
  | succ k ih =>
    intro s h
    obtain ⟨h1, l1⟩ := step_good valid h
    obtain ⟨h2, l2⟩ := ih h1
    exact ⟨h2, by simp only [steps]; omega⟩

theorem begun_good {n start : Nat} (hs : start < n) (edges : List (Nat × Nat)) :
    Good n start edges (begun n start) := by
  have e : begun n start = ⟨[(start, none)], 0, (List.range n).erase start, 0⟩ := by
    unfold begun meet; simp [hs]
  have hl : (List.range n) = (List.range n).filter (free []) :=
    (List.filter_eq_self.mpr fun _ _ => rfl).symm
  have moved := meet_perm ⟨[], 0, List.range n, 0⟩ (start, none)
  rw [show meet ⟨[], 0, List.range n, 0⟩ (start, none) = begun n start from rfl, e] at moved
  rw [e]
  refine ⟨by simp, by simp, by simpa [everyone] using moved, ?_, rfl, by simp [offered],
    by simp [lengths]⟩
  exact left_erase (s := ⟨[], 0, List.range n, 0⟩) hl (start, none)

/-- The search ends with every vertex placed and asked. -/
theorem search_ends {n start : Nat} (hs : start < n) {edges : List (Nat × Nat)}
    (valid : ∀ e ∈ edges, e.1 < n ∧ e.2 < n) :
    Good n start edges (search n start edges) ∧ (search n start edges).left = [] ∧
    (search n start edges).taken = (search n start edges).placed.length := by
  have g1 := begun_good hs edges
  obtain ⟨g, a⟩ := steps_good valid (2 * n + 1) g1
  have b : ahead (begun n start) ≤ 2 * n + 1 := by
    have := g1.all.length_eq
    rw [everyone_length, List.length_range] at this
    unfold ahead; omega
  have z : ahead (search n start edges) = 0 := by unfold search; omega
  have g' : Good n start edges (search n start edges) := g
  refine ⟨g', ?_, ?_⟩
  · refine List.eq_nil_of_length_eq_zero ?_
    unfold ahead at z; omega
  · have := g'.asked
    unfold ahead at z; omega

/-- The search with its queue gives exactly the order the rule describes without one: every place,
every tie, every new start, and the vertex each was met from. -/
theorem search_follows_rule {n start : Nat} (hs : start < n) {edges : List (Nat × Nat)}
    (valid : ∀ e ∈ edges, e.1 < n ∧ e.2 < n) :
    (search n start edges).placed = ruled n start edges n := by
  obtain ⟨g, l, _⟩ := search_ends hs valid
  have len := g.all.length_eq
  rw [everyone_length, l] at len
  simp only [List.length_nil, Nat.add_zero, List.length_range] at len
  have := g.rule
  rw [len] at this
  exact this

/-- Every vertex takes exactly one place. -/
theorem places_all {n start : Nat} (hs : start < n) {edges : List (Nat × Nat)}
    (valid : ∀ e ∈ edges, e.1 < n ∧ e.2 < n) :
    ((search n start edges).placed.map Prod.fst).Perm (List.range n) := by
  obtain ⟨g, l, _⟩ := search_ends hs valid
  simpa [everyone, l] using g.all

/-- One edge is in the lists of its two ends, a loop in one list. -/
def share (e : Nat × Nat) : Nat := if e.1 = e.2 then 1 else 2

theorem lengths_cons (e : Nat × Nat) (edges : List (Nat × Nat)) (vs : List Nat) :
    lengths (e :: edges) vs = lengths [e] vs + lengths edges vs := by
  induction vs with
  | nil => rfl
  | cons v vs ih =>
    simp only [lengths, List.map_cons, List.sum_cons, beside, List.flatMap_cons, List.flatMap_nil,
      List.append_nil, List.length_append] at *
    omega

theorem one_edge (e : Nat × Nat) (n : Nat) :
    lengths [e] (List.range n) = if e.1 = e.2 then (if e.1 < n then 1 else 0)
      else (if e.1 < n then 1 else 0) + (if e.2 < n then 1 else 0) := by
  induction n with
  | zero => simp [lengths]
  | succ n ih =>
    have s : lengths [e] (List.range (n + 1)) =
        lengths [e] (List.range n) + (beside [e] n).length := by
      simp [lengths, List.range_succ]
    rw [s, ih]
    simp only [beside, List.flatMap_cons, List.flatMap_nil, List.append_nil]
    repeat' split
    all_goals simp only [List.length_cons, List.length_nil]
    all_goals omega

/-- On edges between the n vertices the search examines each edge twice and each loop once. -/
theorem examined_twice {n start : Nat} (hs : start < n) {edges : List (Nat × Nat)}
    (h : ∀ e ∈ edges, e.1 < n ∧ e.2 < n) :
    (search n start edges).examined = (edges.map share).sum := by
  obtain ⟨g, _, t⟩ := search_ends hs h
  have p := (places_all hs h).map fun v => (beside edges v).length
  rw [g.count, t, List.take_length]
  have e1 : lengths edges ((search n start edges).placed.map Prod.fst) = lengths edges (List.range n) :=
    p.sum_nat
  rw [e1]
  clear g t p e1 ‹(search n start edges).left = []›
  induction edges with
  | nil =>
    have : ∀ vs : List Nat, lengths [] vs = 0 := by
      intro vs
      induction vs with
      | nil => rfl
      | cons v vs ih => simpa [lengths, beside] using ih
    exact this _
  | cons e edges ih =>
    rw [lengths_cons, ih fun x hx => h x (List.mem_cons_of_mem _ hx), one_edge]
    have := h e List.mem_cons_self
    simp only [this, ite_true, share, List.map_cons, List.sum_cons]

/-- Whoever was met from a vertex stands after it and is its neighbour. -/
theorem met_from_earlier {n start : Nat} {edges : List (Nat × Nat)} : ∀ (k : Nat) (v u : Nat),
    (v, some u) ∈ ruled n start edges k →
    ∃ before after, ruled n start edges k = before ++ (v, some u) :: after ∧
      u ∈ before.map Prod.fst ∧ v ∈ beside edges u := by
  intro k
  match k with
  | 0 => intro v u h; simp [ruled] at h
  | 1 => intro v u h; simp [ruled] at h
  | k + 2 =>
    intro v u h
    simp only [ruled] at h ⊢
    rcases List.mem_append.mp h with h | h
    · obtain ⟨before, after, e, hu, hv⟩ := met_from_earlier (k + 1) v u h
      refine ⟨before, after ++ (next n edges (ruled n start edges (k + 1))).toList, ?_, hu, hv⟩
      generalize (next n edges (ruled n start edges (k + 1))).toList = t
      rw [e]; simp
    · have nx : next n edges (ruled n start edges (k + 1)) = some (v, some u) := by
        simpa [Option.mem_toList] using h
      refine ⟨ruled n start edges (k + 1), [], by rw [nx]; rfl, ?_⟩
      unfold next at nx
      split at nx
      · rename_i q hq
        have hm := List.mem_of_find?_eq_some hq
        rw [Option.some.inj nx] at hm
        obtain ⟨w, hw, hx⟩ := List.mem_flatMap.mp hm
        simp only [offers, List.mem_map, Prod.mk.injEq, Option.some.injEq] at hx
        obtain ⟨x, hx, rfl, rfl⟩ := hx
        exact ⟨List.mem_map_of_mem hw, hx⟩
      · simp at nx

/-- When a new search is about to start, after any number of steps, no edge joins a vertex that has
a place with one that has none: with `met_from_earlier`, each search fills a block of places with
exactly one piece of the graph. -/
theorem no_edge_crosses {n start : Nat} (hs : start < n) {edges : List (Nat × Nat)}
    (valid : ∀ e ∈ edges, e.1 < n ∧ e.2 < n) (k : Nat) :
    let s := steps edges k (begun n start)
    s.taken = s.placed.length → ∀ u ∈ s.placed.map Prod.fst, ∀ v ∈ beside edges u, v ∉ s.left := by
  intro s full u hu v hv
  have g := (steps_good valid k (begun_good hs edges)).1
  obtain ⟨p, hp, rfl⟩ := List.mem_map.mp hu
  have c := g.closed (v, some p.1)
  refine c (List.mem_flatMap.mpr ⟨p, ?_, List.mem_map.mpr ⟨v, hv, rfl⟩⟩)
  show p ∈ s.placed.take s.taken
  rw [full, List.take_length]; exact hp

/-! ## The reference cases -/

def pair (l : List Nat) : Nat × Nat := (l.getD 0 0, l.getD 1 0)

def order (n start : Nat) (edges : List (List Nat)) : List Nat :=
  (search n start (edges.map pair)).placed.map Prod.fst

def examined (n start : Nat) (edges : List (List Nat)) : Nat :=
  (search n start (edges.map pair)).examined

def searches (n start : Nat) (edges : List (List Nat)) : Nat :=
  ((search n start (edges.map pair)).placed.filter fun p => p.2.isNone).length

end FibonacciSphere
