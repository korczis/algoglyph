/-!
# The Metropolis–Hastings algorithm, in Lean 4

A model of `algorithm.rhai` over fractions, in Lean 4 core (no Mathlib): `walk` takes two numbers a step, proposes the
state to the right in the ring when the first is below `r` and the one to the left otherwise, and goes there when the
second is below `accept` of the two flows.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `walk_step`: which numbers lead where. `walk_in_ring`: the walk never leaves the ring. `walk_support`: with `r` above 0 and
  below 1 it never comes to a state of weight 0, and every chance lies from 0 to 1.
- `reaches_are`: of all pairs of evenly spread numbers `i / grid` and `j / grid`, on a grid that every chance divides
  (`Fits`), the walk's own step leads from one state to another with the share that the chances say.
- `walk_stationary`: so on such a grid the walk's own step keeps the weights: with as many walkers on every state as its
  weight, each taking one step with every pair, every state is reached by its weight, for every ring, all weights not below
  0 and every `r` from 0 to 1.
- `some_grid`: every ring has such grids, all multiples of one number. On another grid it can fail, as an example shows.
- `balance` and `through`: why: what goes from one state to the next and back is the same, the smaller of the two flows.
  `stationary` and `ring_stationary`: the same sum written with the chances. `chances`: of the numbers `k / grid` exactly
  `parts` lie below `parts / grid`.
- The reference cases (`cases.lean`): every state of the walk and every chance, exactly.

Not proved:
- That the weights are kept for numbers drawn otherwise than evenly and independently; and they are kept on average, not
  by every single walk.
- That a walk from any start comes to the weights, or how long it takes. With a state of weight 0 in its way it may
  never.
- The counts of visits and of moves, anything about rounding, or that `algorithm.rhai` computes this model.
- Anything about the plate's own walk: it goes over two hills on a line with steps of any length up to a stride, not over
  a ring, and the area under the hills is measured there.
-/

namespace Algoglyph.MetropolisHastings

/-- The chance to take a proposal whose flow is `there`, when the flow of the way back is `back`. -/
def accept (there back : Rat) : Rat := if back < there then back / there else 1

theorem through (a b : Rat) (hb : 0 ≤ b) : a * accept a b = if b < a then b else a := by
  unfold accept
  by_cases h : b < a
  · have : a ≠ 0 := by grind
    simp only [h, ite_true]
    rw [Rat.div_def, Rat.mul_comm b, ← Rat.mul_assoc, Rat.mul_inv_cancel a this, Rat.one_mul]
  · simp only [h, ite_false, Rat.mul_one]

theorem balance (a b : Rat) (ha : 0 ≤ a) (hb : 0 ≤ b) : a * accept a b = b * accept b a := by
  rw [through a b hb, through b a ha]
  grind

/-- The walkers on `x` after one step of all: those who came from the left, from the right, and who stayed. -/
def after {S : Type} (next prev : S → S) (w : S → Rat) (r : Rat) (x : S) : Rat :=
  w (prev x) * r * accept (w (prev x) * r) (w x * (1 - r))
  + w (next x) * (1 - r) * accept (w (next x) * (1 - r)) (w x * r)
  + (w x - w x * r * accept (w x * r) (w (next x) * (1 - r))
         - w x * (1 - r) * accept (w x * (1 - r)) (w (prev x) * r))

theorem stationary {S : Type} (next prev : S → S) (w : S → Rat) (r : Rat) (x : S)
    (hw : ∀ s, 0 ≤ w s) (h0 : 0 ≤ r) (h1 : r ≤ 1) : after next prev w r x = w x := by
  have h2 : 0 ≤ 1 - r := by grind
  have right := balance (w x * r) (w (next x) * (1 - r)) (Rat.mul_nonneg (hw _) h0) (Rat.mul_nonneg (hw _) h2)
  have left := balance (w x * (1 - r)) (w (prev x) * r) (Rat.mul_nonneg (hw _) h2) (Rat.mul_nonneg (hw _) h0)
  unfold after
  grind

/-! ## The reference cases -/

/-- The walk, two numbers a step: every state after its step, and the chance the proposal had. -/
def walk (w : List Rat) (r : Rat) (x : Nat) : List Rat → List (Nat × Rat)
  | u :: v :: us =>
    let right := decide (u < r)
    let to := if right then (x + 1) % w.length else (x + w.length - 1) % w.length
    let a := accept (w.getD x 0 * if right then r else 1 - r) (w.getD to 0 * if right then 1 - r else r)
    let here := if v < a then to else x
    (here, a) :: walk w r here us
  | _ => []

/-- The states to the right and to the left in a ring of `n`. -/
def right (n x : Nat) : Nat := (x + 1) % n
def left (n x : Nat) : Nat := (x + n - 1) % n

theorem walk_step (w : List Rat) (r : Rat) (x : Nat) (u v : Rat) (us : List Rat) :
    walk w r x (u :: v :: us) =
      if u < r then
        let a := accept (w.getD x 0 * r) (w.getD (right w.length x) 0 * (1 - r))
        let y := if v < a then right w.length x else x
        (y, a) :: walk w r y us
      else
        let a := accept (w.getD x 0 * (1 - r)) (w.getD (left w.length x) 0 * r)
        let y := if v < a then left w.length x else x
        (y, a) :: walk w r y us := by
  by_cases h : u < r <;> simp [walk, h, right, left]

theorem walk_in_ring (w : List Rat) (r : Rat) (us : List Rat) (x : Nat) (h : x < w.length) :
    ∀ s ∈ walk w r x us, s.1 < w.length := by
  match us with
  | [] => simp [walk]
  | [_] => simp [walk]
  | u :: v :: us =>
    have pos : 0 < w.length := by omega
    have go : ∀ (y : Nat) (a : Rat), y < w.length → ∀ s ∈ (y, a) :: walk w r y us, s.1 < w.length := by
      intro y a hy s m
      rcases List.mem_cons.1 m with rfl | m
      · exact hy
      · exact walk_in_ring w r us y hy s m
    rw [walk_step]
    split
    · refine go _ _ ?_; split
      · exact Nat.mod_lt _ pos
      · exact h
    · refine go _ _ ?_; split
      · exact Nat.mod_lt _ pos
      · exact h

theorem ring_stationary (w : List Rat) (hw : ∀ v ∈ w, 0 ≤ v) (r : Rat) (h0 : 0 ≤ r) (h1 : r ≤ 1) (x : Nat) :
    after (right w.length) (left w.length) (fun s => w.getD s 0) r x = w.getD x 0 := by
  refine stationary _ _ _ r x (fun s => ?_) h0 h1
  rw [List.getD_eq_getElem?_getD]
  cases e : w[s]? with
  | none => simp
  | some v => exact hw v (List.mem_of_getElem? e)

/-- Of the numbers `k / grid` exactly `parts` lie below `parts / grid`. -/
theorem chances (grid parts : Nat) (hg : 0 < grid) (h : parts ≤ grid) :
    ((List.range grid).filter fun k : Nat => decide ((k : Rat) / grid < (parts : Rat) / grid)).length = parts := by
  have g : (0 : Rat) < grid := by exact_mod_cast hg
  have same : (List.range grid).filter (fun k : Nat => decide ((k : Rat) / grid < (parts : Rat) / grid)) =
      (List.range grid).filter (fun k : Nat => decide (k < parts)) := by
    refine List.filter_congr fun k _ => ?_
    have : (k : Rat) / grid < (parts : Rat) / grid ↔ k < parts := by
      rw [Rat.div_lt_iff g, Rat.div_mul_cancel (by grind)]; exact_mod_cast Iff.rfl
    simp only [this]
  rw [same]
  obtain ⟨m, rfl⟩ : ∃ m, grid = parts + m := ⟨grid - parts, by omega⟩
  rw [List.range_add, List.filter_append]
  have a : (List.range parts).filter (fun k : Nat => decide (k < parts)) = List.range parts :=
    List.filter_eq_self.2 fun k m => by simpa using m
  have b : ((List.range m).map (parts + ·)).filter (fun k : Nat => decide (k < parts)) = [] :=
    List.filter_eq_nil_iff.2 fun k h => by
      obtain ⟨j, _, rfl⟩ := List.mem_map.1 h; simp
  rw [a, b]; simp

/-! ## The flows, counted out of the walk itself -/

/-- `f 0 + f 1 + … `, `n` terms. -/
def total (f : Nat → Rat) : Nat → Rat
  | 0 => 0
  | n + 1 => total f n + f n

theorem total_congr (f g : Nat → Rat) (n : Nat) (h : ∀ i, i < n → f i = g i) : total f n = total g n := by
  induction n with
  | zero => rfl
  | succ n ih => rw [total, total, ih fun i hi => h i (by omega), h n (by omega)]

theorem total_plus (f g : Nat → Rat) (n : Nat) : total (fun i => f i + g i) n = total f n + total g n := by
  induction n with
  | zero => simp only [total]; grind
  | succ n ih => simp only [total, ih]; grind

theorem total_only (g : Nat → Rat) (k n : Nat) (h : k < n) : total (fun i => if i = k then g i else 0) n = g k := by
  have none : ∀ n, n ≤ k → total (fun i => if i = k then g i else 0) n = 0 := by
    intro n
    induction n with
    | zero => intro _; rfl
    | succ n ih =>
      intro l; rw [total, ih (by omega), ite_eq_right (show ¬ n = k by omega)]; grind
  induction n with
  | zero => omega
  | succ n ih =>
    rw [total]
    by_cases e : n = k
    · subst e; rw [none n (Nat.le_refl _), ite_eq_left rfl]; grind
    · rw [ih (by omega), ite_eq_right e]; grind

/-- Of the evenly spread numbers those below a chance that the grid divides are that share of all. -/
theorem total_below (grid : Nat) (hg : 0 < grid) (a p q : Rat) (parts : Nat) (ha : a * grid = parts) (most : parts ≤ grid) :
    total (fun k => if (k : Rat) / grid < a then p else q) grid = grid * (a * p + (1 - a) * q) := by
  have g : (0 : Rat) < grid := by exact_mod_cast hg
  have go : ∀ n : Nat, n ≤ grid → total (fun k => if (k : Rat) / grid < a then p else q) n
      = if n ≤ parts then (n : Rat) * p else (parts : Rat) * p + ((n : Rat) - parts) * q := by
    intro n
    induction n with
    | zero => intro _; simp [total]
    | succ n ih =>
      intro l
      have same : (n : Rat) / grid < a ↔ n < parts := by
        rw [Rat.div_lt_iff g, ha]; exact_mod_cast Iff.rfl
      have c : ((n + 1 : Nat) : Rat) = (n : Rat) + 1 := by push_cast; rfl
      rw [total, ih (by omega), c]
      by_cases b : n < parts
      · rw [ite_eq_left (by omega), ite_eq_left (same.2 b), ite_eq_left (by omega)]; grind
      · rw [ite_eq_right (fun h => b (same.1 h)), ite_eq_right (show ¬ n + 1 ≤ parts by omega)]
        by_cases e : n = parts
        · subst e; rw [ite_eq_left (Nat.le_refl _)]; grind
        · rw [ite_eq_right (by omega)]; grind
  rw [go grid (Nat.le_refl _)]
  by_cases e : grid ≤ parts
  · have : parts = grid := by omega
    subst this
    have : a = 1 := by grind
    rw [ite_eq_left e, this]; grind
  · rw [ite_eq_right e, ← ha]; grind

/-- With how many of the `grid²` pairs of evenly spread numbers one step of the walk goes from `x` to `y`. -/
def reaches (w : List Rat) (r : Rat) (grid x y : Nat) : Rat :=
  total (fun i => total (fun j =>
    if (walk w r x [(i : Rat) / grid, (j : Rat) / grid]).map Prod.fst = [y] then 1 else 0) grid) grid

/-- The chances with which the walk takes a step to the right and to the left. -/
def goRight (w : List Rat) (r : Rat) (x : Nat) : Rat := accept (w.getD x 0 * r) (w.getD (right w.length x) 0 * (1 - r))
def goLeft (w : List Rat) (r : Rat) (x : Nat) : Rat := accept (w.getD x 0 * (1 - r)) (w.getD (left w.length x) 0 * r)

/-- A grid that every chance of the walk divides. -/
structure Fits (w : List Rat) (r : Rat) (grid : Nat) : Prop where
  some : 0 < grid
  first : ∃ k : Nat, k ≤ grid ∧ r * grid = k
  ahead : ∀ x, x < w.length → ∃ k : Nat, k ≤ grid ∧ goRight w r x * grid = k
  behind : ∀ x, x < w.length → ∃ k : Nat, k ≤ grid ∧ goLeft w r x * grid = k

/-- Counted so, a step has the chances the script writes down. -/
theorem reaches_are (w : List Rat) (r : Rat) (grid x y : Nat) (h : Fits w r grid) (hx : x < w.length) :
    reaches w r grid x y = grid * (grid *
      (r * (goRight w r x * (if right w.length x = y then 1 else 0) + (1 - goRight w r x) * (if x = y then 1 else 0))
        + (1 - r) * (goLeft w r x * (if left w.length x = y then 1 else 0) + (1 - goLeft w r x) * (if x = y then 1 else 0)))) := by
  obtain ⟨kr, mr, er⟩ := h.first
  obtain ⟨ka, ma, ea⟩ := h.ahead x hx
  obtain ⟨kb, mb, eb⟩ := h.behind x hx
  have inner (i : Nat) : total (fun j =>
      if (walk w r x [(i : Rat) / grid, (j : Rat) / grid]).map Prod.fst = [y] then (1 : Rat) else 0) grid
      = if (i : Rat) / grid < r
        then (grid : Rat) * (goRight w r x * (if right w.length x = y then 1 else 0) + (1 - goRight w r x) * (if x = y then 1 else 0))
        else (grid : Rat) * (goLeft w r x * (if left w.length x = y then 1 else 0) + (1 - goLeft w r x) * (if x = y then 1 else 0)) := by
    by_cases u : (i : Rat) / grid < r
    · rw [ite_eq_left u, ← total_below grid h.some _ _ _ ka ea ma]
      refine total_congr _ _ _ fun j _ => ?_
      rw [walk_step, ite_eq_left u]
      show (if [(if (j : Rat) / grid < goRight w r x then right w.length x else x)] = [y] then (1 : Rat) else 0) = _
      by_cases v : (j : Rat) / grid < goRight w r x <;> simp [v]
    · rw [ite_eq_right u, ← total_below grid h.some _ _ _ kb eb mb]
      refine total_congr _ _ _ fun j _ => ?_
      rw [walk_step, ite_eq_right u]
      show (if [(if (j : Rat) / grid < goLeft w r x then left w.length x else x)] = [y] then (1 : Rat) else 0) = _
      by_cases v : (j : Rat) / grid < goLeft w r x <;> simp [v]
  unfold reaches
  rw [total_congr _ _ _ fun i _ => inner i, total_below grid h.some r _ _ kr er mr]
  grind

theorem right_left (n y : Nat) (h : y < n) : right n (left n y) = y ∧ left n y < n := by
  unfold right left
  refine ⟨?_, Nat.mod_lt _ (by omega)⟩
  by_cases z : y = 0
  · subst z; rw [Nat.zero_add, Nat.mod_eq_of_lt (show n - 1 < n by omega), show n - 1 + 1 = n by omega, Nat.mod_self]
  · rw [show y + n - 1 = y - 1 + n by omega, Nat.add_mod_right, Nat.mod_eq_of_lt (show y - 1 < n by omega),
      show y - 1 + 1 = y by omega, Nat.mod_eq_of_lt h]

theorem left_right (n x : Nat) (h : x < n) : left n (right n x) = x ∧ right n x < n := by
  unfold right left
  refine ⟨?_, Nat.mod_lt _ (by omega)⟩
  by_cases z : x + 1 = n
  · rw [z, Nat.mod_self, Nat.zero_add, Nat.mod_eq_of_lt (by omega)]; omega
  · rw [Nat.mod_eq_of_lt (show x + 1 < n by omega), show x + 1 + n - 1 = x + n by omega, Nat.add_mod_right, Nat.mod_eq_of_lt h]

/-- The walk itself keeps the weights: put on every state as many walkers as its weight says and let each take one step with
every pair of numbers of the grid; then every state is reached by its weight, times all pairs. -/
theorem walk_stationary (w : List Rat) (hw : ∀ v ∈ w, 0 ≤ v) (r : Rat) (h0 : 0 ≤ r) (h1 : r ≤ 1) (grid : Nat)
    (h : Fits w r grid) (y : Nat) (hy : y < w.length) :
    total (fun x => w.getD x 0 * reaches w r grid x y) w.length = w.getD y 0 * grid * grid := by
  let G : Rat := (grid : Rat) * grid
  have each : ∀ x, x < w.length → w.getD x 0 * reaches w r grid x y =
      (if x = left w.length y then G * (w.getD x 0 * r * goRight w r x) else 0)
      + ((if x = right w.length y then G * (w.getD x 0 * (1 - r) * goLeft w r x) else 0)
      + (if x = y then G * (w.getD x 0 * (r * (1 - goRight w r x) + (1 - r) * (1 - goLeft w r x))) else 0)) := by
    intro x hx
    have a : right w.length x = y ↔ x = left w.length y :=
      ⟨fun e => by rw [← e, (left_right _ _ hx).1], fun e => by rw [e, (right_left _ _ hy).1]⟩
    have b : left w.length x = y ↔ x = right w.length y :=
      ⟨fun e => by rw [← e, (right_left _ _ hx).1], fun e => by rw [e, (left_right _ _ hy).1]⟩
    rw [reaches_are w r grid x y h hx]
    simp only [a, b, G]
    by_cases p : x = left w.length y <;> by_cases q : x = right w.length y <;> by_cases s : x = y <;>
      simp only [p, q, s, ite_true, ite_false] <;> grind
  rw [total_congr _ _ _ each, total_plus, total_plus, total_only _ _ _ (right_left _ _ hy).2, total_only _ _ _ (left_right _ _ hy).2,
    total_only _ _ _ hy]
  have s := ring_stationary w hw r h0 h1 y
  have a : goRight w r (left w.length y) = accept (w.getD (left w.length y) 0 * r) (w.getD y 0 * (1 - r)) := by
    rw [goRight, (right_left _ _ hy).1]
  have b : goLeft w r (right w.length y) = accept (w.getD (right w.length y) 0 * (1 - r)) (w.getD y 0 * r) := by
    rw [goLeft, (left_right _ _ hy).1]
  rw [a, b, goRight, goLeft]
  unfold after at s
  have e : w.getD y 0 * grid * grid = G * w.getD y 0 := by simp only [G]; grind
  rw [e]
  generalize accept (w.getD (left w.length y) 0 * r) (w.getD y 0 * (1 - r)) = a1 at *
  generalize accept (w.getD (right w.length y) 0 * (1 - r)) (w.getD y 0 * r) = a2 at *
  generalize accept (w.getD y 0 * r) (w.getD (right w.length y) 0 * (1 - r)) = a3 at *
  generalize accept (w.getD y 0 * (1 - r)) (w.getD (left w.length y) 0 * r) = a4 at *
  rw [← s]; grind

theorem accept_within (a b : Rat) (hb : 0 ≤ b) : 0 ≤ accept a b ∧ accept a b ≤ 1 := by
  unfold accept
  by_cases h : b < a
  · have p : 0 < a := by grind
    rw [ite_eq_left h]
    have e : b / a * a = b := Rat.div_mul_cancel (by grind)
    generalize b / a = q at *
    constructor
    · by_cases s : 0 ≤ q
      · exact s
      · have := Rat.mul_pos (show 0 < -q by grind) p; grind
    · by_cases s : q ≤ 1
      · exact s
      · have := Rat.mul_pos (show 0 < q - 1 by grind) p; grind
  · rw [ite_eq_right h]; grind

/-- A chance is a whole number of parts of every multiple of its denominator. -/
theorem parts_of (a : Rat) (h0 : 0 ≤ a) (h1 : a ≤ 1) (grid : Nat) (d : a.den ∣ grid) : ∃ k : Nat, k ≤ grid ∧ a * grid = k := by
  obtain ⟨m, rfl⟩ := d
  have e : a * ((a.den * m : Nat) : Rat) = ((a.num.toNat * m : Nat) : Rat) := by
    have n : ((a.num.toNat : Nat) : Rat) = (a.num : Rat) := by
      have : ((a.num.toNat : Nat) : Int) = a.num := Int.toNat_of_nonneg (Rat.num_nonneg.2 h0)
      exact_mod_cast this
    have d : a * (a.den : Rat) = (a.num : Rat) := by
      have z : (a.den : Rat) ≠ 0 := by exact_mod_cast a.den_nz
      have := Rat.div_mul_cancel (a := (a.num : Rat)) z
      have s : (a.num : Rat) / (a.den : Rat) = a := by
        have := Rat.num_divInt_den a
        rwa [Rat.divInt_eq_div] at this
      rwa [s] at this
    push_cast
    rw [n, ← Rat.mul_assoc, d]
  refine ⟨a.num.toNat * m, ?_, e⟩
  have : ((a.num.toNat * m : Nat) : Rat) ≤ ((a.den * m : Nat) : Rat) := by
    rw [← e]
    have g : (0 : Rat) ≤ ((a.den * m : Nat) : Rat) := by exact_mod_cast Nat.zero_le _
    have := Rat.mul_nonneg (show 0 ≤ 1 - a by grind) g
    grind
  exact_mod_cast this

/-- Every walk has such grids: all multiples of one number. -/
theorem some_grid (w : List Rat) (hw : ∀ v ∈ w, 0 ≤ v) (r : Rat) (h0 : 0 ≤ r) (h1 : r ≤ 1) :
    ∃ d, 0 < d ∧ ∀ grid, 0 < grid → d ∣ grid → Fits w r grid := by
  have at_ (x : Nat) : 0 ≤ w.getD x 0 := by
    rw [List.getD_eq_getElem?_getD]
    cases e : w[x]? with
    | none => simp
    | some v => exact hw v (List.mem_of_getElem? e)
  have r2 : 0 ≤ 1 - r := by grind
  have a (x : Nat) : 0 ≤ goRight w r x ∧ goRight w r x ≤ 1 :=
    accept_within _ _ (Rat.mul_nonneg (at_ _) r2)
  have b (x : Nat) : 0 ≤ goLeft w r x ∧ goLeft w r x ≤ 1 :=
    accept_within _ _ (Rat.mul_nonneg (at_ _) h0)
  have go : ∀ n, ∃ d, 0 < d ∧ ∀ x, x < n → (goRight w r x).den ∣ d ∧ (goLeft w r x).den ∣ d := by
    intro n
    induction n with
    | zero => exact ⟨1, by omega, by omega⟩
    | succ n ih =>
      obtain ⟨d, p, h⟩ := ih
      refine ⟨d * ((goRight w r n).den * (goLeft w r n).den),
        Nat.mul_pos p (Nat.mul_pos (goRight w r n).den_pos (goLeft w r n).den_pos), fun x hx => ?_⟩
      by_cases e : x = n
      · subst e
        exact ⟨Nat.dvd_mul_left_of_dvd (Nat.dvd_mul_right _ _) _, Nat.dvd_mul_left_of_dvd (Nat.dvd_mul_left _ _) _⟩
      · have := h x (by omega)
        exact ⟨Nat.dvd_mul_right_of_dvd this.1 _, Nat.dvd_mul_right_of_dvd this.2 _⟩
  obtain ⟨d, p, h⟩ := go w.length
  refine ⟨r.den * d, Nat.mul_pos r.den_pos p, fun grid g m => ⟨g, ?_, fun x hx => ?_, fun x hx => ?_⟩⟩
  · exact parts_of r h0 h1 grid (Nat.dvd_trans (Nat.dvd_mul_right _ _) m)
  · exact parts_of _ (a x).1 (a x).2 grid (Nat.dvd_trans (h x hx).1 (Nat.dvd_trans (Nat.dvd_mul_left _ _) m))
  · exact parts_of _ (b x).1 (b x).2 grid (Nat.dvd_trans (h x hx).2 (Nat.dvd_trans (Nat.dvd_mul_left _ _) m))

theorem accept_none (a : Rat) (h : 0 < a) : accept a 0 = 0 := by
  unfold accept; rw [ite_eq_left h, Rat.div_def, Rat.zero_mul]

/-- The walk never comes to a state without weight, and every chance lies from 0 to 1. -/
theorem walk_support (w : List Rat) (hw : ∀ v ∈ w, 0 ≤ v) (r : Rat) (h0 : 0 < r) (h1 : r < 1) (us : List Rat)
    (hu : ∀ u ∈ us, 0 ≤ u) (x : Nat) (hx : 0 < w.getD x 0) :
    ∀ p ∈ walk w r x us, 0 < w.getD p.1 0 ∧ 0 ≤ p.2 ∧ p.2 ≤ 1 := by
  match us with
  | [] => simp [walk]
  | [_] => simp [walk]
  | u :: v :: us =>
    have at_ (x : Nat) : 0 ≤ w.getD x 0 := by
      rw [List.getD_eq_getElem?_getD]
      cases e : w[x]? with
      | none => simp
      | some v => exact hw v (List.mem_of_getElem? e)
    have r2 : 0 < 1 - r := by grind
    have hv : 0 ≤ v := hu v (by simp)
    have go (y : Nat) (a : Rat) (hy : 0 < w.getD y 0) (ha : 0 ≤ a ∧ a ≤ 1) :
        ∀ p ∈ (y, a) :: walk w r y us, 0 < w.getD p.1 0 ∧ 0 ≤ p.2 ∧ p.2 ≤ 1 := by
      intro p m
      rcases List.mem_cons.1 m with rfl | m
      · exact ⟨hy, ha⟩
      · exact walk_support w hw r h0 h1 us (fun u m => hu u (by simp [m])) y hy p m
    -- a step to `z` with the flow `a` and the way back `w z * c`
    have to (z : Nat) (a c : Rat) (ha : 0 < a) (hz : v < accept a (w.getD z 0 * c)) : 0 < w.getD z 0 := by
      by_cases e : w.getD z 0 = 0
      · rw [e, Rat.zero_mul, accept_none a ha] at hz; grind
      · have := at_ z; grind
    rw [walk_step]
    split
    · refine go _ _ ?_ (accept_within _ _ (Rat.mul_nonneg (at_ _) (Rat.le_of_lt r2)))
      split
      · next h => exact to _ _ _ (Rat.mul_pos hx h0) h
      · exact hx
    · refine go _ _ ?_ (accept_within _ _ (Rat.mul_nonneg (at_ _) (Rat.le_of_lt h0)))
      split
      · next h => exact to _ _ _ (Rat.mul_pos hx r2) h
      · exact hx

-- on a grid that a chance does not divide the weights are not kept: here 1/9 comes out as one part in eight
example : total (fun x => [3, 1].getD x 0 * reaches [3, 1] (1 / 4) 8 x 1) 2 = 66 ∧ (1 : Rat) * 8 * 8 = 64 := by decide +kernel

/-- What a case states: whole weights, `right_of` as a fraction, the start, the numbers as `picks` over `grid`, and for
every step the state after it and the chance of its proposal as a fraction. -/
def Answers (weights right : List Int) (start : Nat) (grid : Int) (picks : List Int) (states : List Nat)
    (nums dens : List Int) : Prop :=
  (0 < weights.length ∧ (∀ w ∈ weights, 0 ≤ w) ∧ start < weights.length ∧ 0 < weights.getD start 0) ∧
  (right.length = 2 ∧ 0 ≤ right.getD 0 0 ∧ right.getD 0 0 ≤ right.getD 1 0 ∧ 0 < right.getD 1 0) ∧
  (0 < grid ∧ (∀ k ∈ picks, 0 ≤ k ∧ k < grid) ∧ picks.length = 2 * states.length) ∧
  (nums.length = states.length ∧ dens.length = states.length ∧ ∀ d ∈ dens, 0 < d) ∧
  walk (weights.map fun (v : Int) => (v : Rat)) (((right.getD 0 0 : Int) : Rat) / ((right.getD 1 1 : Int) : Rat)) start
    (picks.map fun (k : Int) => (k : Rat) / (grid : Rat))
  = List.zipWith (fun s c => (s, c)) states (List.zipWith (fun (n d : Int) => (n : Rat) / (d : Rat)) nums dens)

example : Answers [1, 2, 4] [1, 2] 0 4 [1, 3, 3, 2, 3, 1] [1, 1, 0] [1, 1, 1] [1, 2, 2] := by
  unfold Answers; decide +kernel

end Algoglyph.MetropolisHastings
