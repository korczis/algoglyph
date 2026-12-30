/-!
# Gibbs sampling, in Lean 4

A model of `algorithm.rhai` over fractions, in Lean 4 core (no Mathlib): `choose` is the loop that picks a cell,
`turn` one draw, `walk` the draws in alternation and `visits` the counts, step by step as the script takes them. The
table is any list of rows of one length with no weight below zero; cells, rows and columns of weight zero are allowed.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `choose_exactly`: a draw picks a cell for exactly the numbers of one span, which begins at the share of the line
  before the cell and is as long as the cell's own share. A cell without weight is never picked.
- `turn_exactly`: so the numbers from 0 to 1 that lead a turn from one cell to another are a span as long as
  `chance` says; from a cell with a weight.
- `turn_keeps`: a turn for the column, and one for the row, leaves the weights of the whole table as they are, lines
  without weight included.
- `walk_keeps`: so does any number of turns in alternation: a walker that starts on a cell by its weight stands on
  every cell by its weight after every draw.
- `turn_stands` and `walk_stands`: from a cell with a weight the walk makes one step for every number, never leaves
  the table, and stands only on cells with a weight.
- `visits_count`: `visits` holds for every cell how many draws ended there.
- The reference cases (`cases.lean`): every cell visited and the share of every draw, exactly.

Not proved:
- That a walk from one fixed start comes to the weights of the table, or how long it takes. Between parts that share
  no row and no column it never crosses.
- That a number drawn evenly falls in a span with a chance of its length, and that the numbers are independent; both
  are what `chance` and `spread` stand on.
- Anything about the source of the numbers or about rounding, or that `algorithm.rhai` computes this model.
-/

namespace Algoglyph.GibbsSampling

/-! ## One draw, as the script makes it -/

/-- The loop that picks: `i` counts the cells, `picked` is the last cell with a weight, `below` what the line weighs
up to it. -/
def choose (target : Rat) : List Rat → Nat → Nat → Rat → Nat
  | [], _, picked, _ => picked
  | w :: ws, i, picked, below =>
    if 0 < w then
      if target < below + w then i else choose target ws (i + 1) i (below + w)
    else choose target ws (i + 1) picked below

/-- A cell of the table, and the line a turn looks at: the row for the column, the column for the row. -/
def cell (t : List (List Rat)) (r c : Nat) : Rat := (t.getD r []).getD c 0
def lineOf (t : List (List Rat)) (across : Bool) (row col : Nat) : List Rat :=
  if across then t.getD row [] else t.map fun r => r.getD col 0

/-- One turn: the cell it leads to. -/
def turn (t : List (List Rat)) (across : Bool) (row col : Nat) (u : Rat) : Nat × Nat :=
  let line := lineOf t across row col
  let picked := choose (u * line.sum) line 0 0 0
  if across then (row, picked) else (picked, col)

/-- The walk: every cell after its draw and the share it had of its line. The turns alternate. -/
def walk (t : List (List Rat)) (across : Bool) (row col : Nat) : List Rat → List (Nat × Nat × Rat)
  | [] => []
  | u :: us =>
    let to := turn t across row col u
    (to.1, to.2, cell t to.1 to.2 / (lineOf t across row col).sum) :: walk t (!across) to.1 to.2 us

/-! ## Which numbers lead to a cell -/

theorem sum_nonneg (l : List Rat) (h : ∀ w ∈ l, 0 ≤ w) : 0 ≤ l.sum := by
  induction l with
  | nil => simp
  | cons w ws ih =>
    have := ih fun x m => h x (List.mem_cons_of_mem _ m)
    have := h w (by simp)
    rw [List.sum_cons]; grind

theorem choose_from (target : Rat) (ws : List Rat) (nonneg : ∀ w ∈ ws, 0 ≤ w) (i picked : Nat) (below : Rat)
    (low : below ≤ target) (high : target < below + ws.sum) :
    ∃ j, j < ws.length ∧ choose target ws i picked below = i + j ∧
      below + (ws.take j).sum ≤ target ∧ target < below + (ws.take j).sum + ws.getD j 0 := by
  induction ws generalizing i picked below with
  | nil => simp at high; grind
  | cons w ws ih =>
    have rest := fun x m => nonneg x (List.mem_cons_of_mem _ m)
    rw [List.sum_cons] at high
    simp only [choose]
    split
    · next p =>
      split
      · next q => exact ⟨0, by simp, rfl, by rw [List.take_zero, List.sum_nil]; grind,
          by rw [List.take_zero, List.sum_nil, List.getD_cons_zero]; grind⟩
      · next q =>
        obtain ⟨j, a, b, c, d⟩ := ih rest (i + 1) i (below + w) (by grind) (by grind)
        refine ⟨j + 1, by simpa using a, by rw [b]; omega, ?_, ?_⟩
        · rw [List.take_succ_cons, List.sum_cons]; grind
        · rw [List.take_succ_cons, List.sum_cons, List.getD_cons_succ]; grind
    · next p =>
      have z : w = 0 := by have := nonneg w (by simp); grind
      obtain ⟨j, a, b, c, d⟩ := ih rest (i + 1) picked below low (by grind)
      refine ⟨j + 1, by simpa using a, by rw [b]; omega, ?_, ?_⟩
      · rw [List.take_succ_cons, List.sum_cons]; grind
      · rw [List.take_succ_cons, List.sum_cons, List.getD_cons_succ]; grind

/-- What a line weighs before a cell, and with it, grows with the cell. -/
theorem before_mono (ws : List Rat) (nonneg : ∀ w ∈ ws, 0 ≤ w) (i j : Nat) (h : i < j) (hj : j < ws.length) :
    (ws.take i).sum + ws.getD i 0 ≤ (ws.take j).sum := by
  induction ws generalizing i j with
  | nil => simp at hj
  | cons w ws ih =>
    have rest := fun x m => nonneg x (List.mem_cons_of_mem _ m)
    obtain ⟨j, rfl⟩ : ∃ k, j = k + 1 := ⟨j - 1, by omega⟩
    rw [List.take_succ_cons, List.sum_cons]
    cases i with
    | zero =>
      have := sum_nonneg (ws.take j) fun x m => rest x (List.mem_of_mem_take m)
      simp; grind
    | succ i =>
      have := ih rest i j (by omega) (by simpa using hj)
      rw [List.take_succ_cons, List.sum_cons, List.getD_cons_succ]; grind

theorem before_most (ws : List Rat) (nonneg : ∀ w ∈ ws, 0 ≤ w) (i : Nat) :
    0 ≤ (ws.take i).sum ∧ (ws.take i).sum + ws.getD i 0 ≤ ws.sum := by
  refine ⟨sum_nonneg _ fun w m => nonneg w (List.mem_of_mem_take m), ?_⟩
  induction ws generalizing i with
  | nil => simp only [List.take_nil, List.sum_nil, List.getD_nil]; grind
  | cons w ws ih =>
    have rest := fun x m => nonneg x (List.mem_cons_of_mem _ m)
    rw [List.sum_cons]
    cases i with
    | zero => have := sum_nonneg ws rest; rw [List.take_zero, List.sum_nil, List.getD_cons_zero]; grind
    | succ i => have := ih rest i; rw [List.take_succ_cons, List.sum_cons, List.getD_cons_succ]; grind

/-- The draw takes a cell exactly for the numbers `u` with `u` times the sum of the line from what the line weighs
before the cell, and below that with the cell added: a span as long as the cell's share. -/
theorem choose_exactly (ws : List Rat) (nonneg : ∀ w ∈ ws, 0 ≤ w) (some : 0 < ws.sum) (u : Rat) (u0 : 0 ≤ u)
    (u1 : u < 1) (i : Nat) (hi : i < ws.length) :
    choose (u * ws.sum) ws 0 0 0 = i ↔
      (ws.take i).sum / ws.sum ≤ u ∧ u < (ws.take i).sum / ws.sum + ws.getD i 0 / ws.sum := by
  have low : 0 ≤ u * ws.sum := Rat.mul_nonneg u0 (Rat.le_of_lt some)
  have high : u * ws.sum < 0 + ws.sum := by
    have := Rat.mul_lt_mul_of_pos_right u1 some; grind
  obtain ⟨j, a, b, c, d⟩ := choose_from _ ws nonneg 0 0 0 low high
  have scale : ((ws.take i).sum / ws.sum ≤ u ↔ (ws.take i).sum ≤ u * ws.sum) ∧
      (u < (ws.take i).sum / ws.sum + ws.getD i 0 / ws.sum ↔ u * ws.sum < (ws.take i).sum + ws.getD i 0) := by
    constructor
    · rw [← Rat.not_lt, ← Rat.not_lt, Rat.lt_div_iff some]
    · rw [show (ws.take i).sum / ws.sum + ws.getD i 0 / ws.sum = ((ws.take i).sum + ws.getD i 0) / ws.sum by
        rw [Rat.div_def, Rat.div_def, Rat.div_def, Rat.add_mul]]
      exact Rat.lt_div_iff some
  rw [scale.1, scale.2, b]
  constructor
  · intro h
    have : j = i := by omega
    subst this; exact ⟨by grind, by grind⟩
  · intro ⟨p, q⟩
    rcases Nat.lt_trichotomy i j with h | h | h
    · have := before_mono ws nonneg i j h a; grind
    · omega
    · have := before_mono ws nonneg j i h hi; grind

/-! ## The turn as a law of chances -/

/-- The chance of a turn to lead from one cell to another. -/
def chance (t : List (List Rat)) (across : Bool) (r c r' c' : Nat) : Rat :=
  if across then (if r' = r then cell t r c' / (lineOf t true r c).sum else 0)
  else (if c' = c then cell t r' c / (lineOf t false r c).sum else 0)

/-- A table as the script takes it: no weight below zero, and every row as long as the first. -/
structure Good (t : List (List Rat)) (wide : Nat) : Prop where
  nonneg : ∀ line ∈ t, ∀ w ∈ line, 0 ≤ w
  even : ∀ line ∈ t, line.length = wide

theorem line_good {t : List (List Rat)} {wide : Nat} (g : Good t wide) (across : Bool) (r c : Nat)
    (hr : r < t.length) (hc : c < wide) : (∀ w ∈ lineOf t across r c, 0 ≤ w) ∧
      (lineOf t across r c).length = (if across then wide else t.length) ∧
      ∀ i, (lineOf t across r c).getD i 0 = if across then cell t r i else cell t i c := by
  cases across with
  | true =>
    have m : t.getD r [] ∈ t := by
      rw [List.getD_eq_getElem?_getD, List.getElem?_eq_getElem hr]; exact List.getElem_mem hr
    exact ⟨g.nonneg _ m, g.even _ m, fun _ => rfl⟩
  | false =>
    refine ⟨fun w m => ?_, by simp [lineOf], fun i => ?_⟩
    · simp only [lineOf, Bool.false_eq_true, ite_false, List.mem_map] at m
      obtain ⟨line, a, b⟩ := m
      have len := g.even line a
      rw [← b, List.getD_eq_getElem?_getD, List.getElem?_eq_getElem (by omega)]
      exact g.nonneg line a _ (List.getElem_mem _)
    · simp only [lineOf, cell, Bool.false_eq_true, ite_false, List.getD_eq_getElem?_getD, List.getElem?_map]
      cases t[i]? <;> simp

theorem mem_most (ws : List Rat) (nonneg : ∀ w ∈ ws, 0 ≤ w) (i : Nat) : 0 ≤ ws.getD i 0 ∧ ws.getD i 0 ≤ ws.sum := by
  induction ws generalizing i with
  | nil => simp
  | cons w ws ih =>
    have rest := fun x m => nonneg x (List.mem_cons_of_mem _ m)
    have a := sum_nonneg ws rest
    have b := nonneg w (by simp)
    rw [List.sum_cons]
    cases i with
    | zero => simp only [List.getD_cons_zero]; grind
    | succ i => have := ih rest i; rw [List.getD_cons_succ]; grind

/-- From a cell with a weight, the numbers from 0 to 1 that lead a turn to another cell are a span as long as the
chance says. -/
theorem turn_exactly {t : List (List Rat)} {wide : Nat} (g : Good t wide) (across : Bool) (r c r' c' : Nat)
    (hr : r < t.length) (hc : c < wide) (hr' : r' < t.length) (hc' : c' < wide) (on : 0 < cell t r c) :
    ∃ from', 0 ≤ from' ∧ from' + chance t across r c r' c' ≤ 1 ∧ ∀ u, 0 ≤ u → u < 1 →
      (turn t across r c u = (r', c') ↔ from' ≤ u ∧ u < from' + chance t across r c r' c') := by
  obtain ⟨nn, len, at'⟩ := line_good g across r c hr hc
  have positive : 0 < (lineOf t across r c).sum := by
    cases across with
    | true => have := mem_most _ nn c; rw [at', ite_eq_left rfl] at this; grind
    | false => have := mem_most _ nn r; rw [at', ite_eq_right (by decide)] at this; grind
  -- the two directions at once: `to` is the cell of the line, `stay` says that the other coordinate is kept
  have key : ∀ (stay : Prop) [Decidable stay] (to : Nat) (w : Rat), to < (lineOf t across r c).length →
      (lineOf t across r c).getD to 0 = w → ∃ from', 0 ≤ from' ∧
        from' + (if stay then w / (lineOf t across r c).sum else 0) ≤ 1 ∧ ∀ u, 0 ≤ u → u < 1 →
        ((stay ∧ choose (u * (lineOf t across r c).sum) (lineOf t across r c) 0 0 0 = to) ↔
          from' ≤ u ∧ u < from' + (if stay then w / (lineOf t across r c).sum else 0)) := by
    intro stay _ to w hto hw
    by_cases s : stay
    · obtain ⟨a, b⟩ := before_most _ nn to
      refine ⟨((lineOf t across r c).take to).sum / (lineOf t across r c).sum, ?_, ?_, fun u u0 u1 => ?_⟩
      · rw [← Rat.not_lt, Rat.div_lt_iff positive, Rat.zero_mul, Rat.not_lt]; exact a
      · rw [ite_eq_left s, ← hw, ← Rat.not_lt]
        rw [show ((lineOf t across r c).take to).sum / (lineOf t across r c).sum + (lineOf t across r c).getD to 0 /
          (lineOf t across r c).sum = (((lineOf t across r c).take to).sum + (lineOf t across r c).getD to 0) /
          (lineOf t across r c).sum by rw [Rat.div_def, Rat.div_def, Rat.div_def, Rat.add_mul]]
        rw [Rat.lt_div_iff positive, Rat.one_mul, Rat.not_lt]; exact b
      · rw [ite_eq_left s, choose_exactly _ nn positive u u0 u1 to hto, hw]
        exact ⟨fun h => h.2, fun h => ⟨s, h⟩⟩
    · refine ⟨0, by decide, by rw [ite_eq_right s]; grind, fun u u0 u1 => ?_⟩
      rw [ite_eq_right s]
      exact ⟨fun h => absurd h.1 s, fun h => by grind⟩
  cases across with
  | true =>
    obtain ⟨f, a, b, k⟩ := key (r' = r) c' (cell t r c') (by rw [len]; exact hc') (at' c')
    refine ⟨f, a, b, fun u u0 u1 => ?_⟩
    simp only [chance, ite_true]
    rw [← k u u0 u1]
    simp only [turn, ite_true, Prod.mk.injEq, eq_comm (a := r)]
  | false =>
    obtain ⟨f, a, b, k⟩ := key (c' = c) r' (cell t r' c) (by rw [len]; exact hr') (at' r')
    refine ⟨f, a, by simpa [chance] using b, fun u u0 u1 => ?_⟩
    simp only [chance, Bool.false_eq_true, ite_false]
    rw [← k u u0 u1]
    simp only [turn, Bool.false_eq_true, ite_false, Prod.mk.injEq, eq_comm (a := c), and_comm]

/-! ## The table stays as it is -/

def total (f : Nat → Rat) : Nat → Rat
  | 0 => 0
  | n + 1 => total f n + f n

theorem total_congr (f g : Nat → Rat) (n : Nat) (h : ∀ i, i < n → f i = g i) : total f n = total g n := by
  induction n with
  | zero => rfl
  | succ n ih => rw [total, total, ih fun i k => h i (by omega), h n (by omega)]

theorem total_scaled (f : Nat → Rat) (c : Rat) (n : Nat) : total (fun i => f i * c) n = total f n * c := by
  induction n with
  | zero => simp [total]
  | succ n ih => simp only [total, ih]; grind

theorem total_only (g : Nat → Rat) (k n : Nat) (h : k < n) : total (fun i => if k = i then g i else 0) n = g k := by
  have before : ∀ m, m ≤ k → total (fun i => if k = i then g i else 0) m = 0 := by
    intro m
    induction m with
    | zero => intro _; rfl
    | succ m ih => intro hm; simp only [total, ih (by omega)]; rw [ite_eq_right (by omega)]; grind
  induction n with
  | zero => omega
  | succ n ih =>
    simp only [total]
    by_cases e : k = n
    · subst e; rw [before k (by omega), ite_eq_left rfl]; grind
    · rw [ih (by omega), ite_eq_right e]; grind

theorem total_line (l : List Rat) : total (fun i => l.getD i 0) l.length = l.sum := by
  have shift : ∀ (f : Nat → Rat) n, total f (n + 1) = f 0 + total (fun i => f (i + 1)) n := by
    intro f n
    induction n with
    | zero => simp only [total]; grind
    | succ n ih => rw [total, ih]; simp only [total]; grind
  induction l with
  | nil => rfl
  | cons w ws ih => rw [List.length_cons, shift, List.sum_cons]; simp only [List.getD_cons_zero, List.getD_cons_succ, ih]

theorem back_again (w s : Rat) (zero : s = 0 → w = 0) : s * (w / s) = w := by
  by_cases h : s = 0
  · rw [h, zero h]; grind
  · grind

/-- Where a walker stands after a turn, when `d` says with what weight it stood on each cell before. -/
def spread (t : List (List Rat)) (wide : Nat) (across : Bool) (d : Nat → Nat → Rat) (r' c' : Nat) : Rat :=
  total (fun r => total (fun c => d r c * chance t across r c r' c') wide) t.length

/-- A turn, for the columns or for the rows, leaves the weights of the table as they are, cells and lines without
weight among them. -/
theorem turn_keeps {t : List (List Rat)} {wide : Nat} (g : Good t wide) (across : Bool) (r' c' : Nat)
    (hr : r' < t.length) (hc : c' < wide) : spread t wide across (cell t) r' c' = cell t r' c' := by
  unfold spread
  cases across with
  | true =>
    have inner : ∀ r, r < t.length → total (fun c => cell t r c * chance t true r c r' c') wide =
        if r' = r then cell t r c' else 0 := by
      intro r h
      obtain ⟨nn, len, at'⟩ := line_good g true r c' h hc
      simp only [ite_true] at len at'
      have whole : total (fun c => cell t r c) wide = (lineOf t true r c').sum := by
        rw [← total_line, len]; exact total_congr _ _ _ fun i _ => (at' i).symm
      have e : ∀ c, cell t r c * chance t true r c r' c' =
          cell t r c * (if r' = r then cell t r c' / (lineOf t true r c').sum else 0) := fun _ => rfl
      rw [total_congr _ _ _ fun c _ => e c, total_scaled, whole]
      split
      · refine back_again _ _ fun z => ?_
        have := mem_most _ nn c'; rw [at', z] at this; grind
      · grind
    rw [total_congr _ _ _ inner, total_only (fun r => cell t r c') r' _ hr]
  | false =>
    obtain ⟨nn, len, at'⟩ := line_good g false r' c' hr hc
    simp only [Bool.false_eq_true, ite_false] at len at'
    have whole : total (fun r => cell t r c') t.length = (lineOf t false r' c').sum := by
      rw [← total_line, len]; exact total_congr _ _ _ fun i _ => (at' i).symm
    have inner : ∀ r, r < t.length → total (fun c => cell t r c * chance t false r c r' c') wide =
        cell t r c' * (cell t r' c' / (lineOf t false r' c').sum) := by
      intro r _
      rw [← total_only (fun c => cell t r c * (cell t r' c / (lineOf t false r' c).sum)) c' wide hc]
      refine total_congr _ _ _ fun c _ => ?_
      simp only [chance, Bool.false_eq_true, ite_false]
      split
      · rfl
      · grind
    rw [total_congr _ _ _ inner, total_scaled, whole]
    refine back_again _ _ fun z => ?_
    have := mem_most _ nn r'; rw [at', z] at this; grind

/-- The weights after `n` turns in alternation. -/
def after (t : List (List Rat)) (wide : Nat) : Bool → Nat → (Nat → Nat → Rat) → Nat → Nat → Rat
  | _, 0, d => d
  | across, n + 1, d => after t wide (!across) n (spread t wide across d)

/-- However many turns the walk makes and with whichever it begins: a walker that starts on a cell by its weight
stands on every cell by its weight. -/
theorem walk_keeps {t : List (List Rat)} {wide : Nat} (g : Good t wide) (across : Bool) (n : Nat) (r c : Nat)
    (hr : r < t.length) (hc : c < wide) : after t wide across n (cell t) r c = cell t r c := by
  have key : ∀ (across : Bool) (n : Nat) (d : Nat → Nat → Rat), (∀ r c, r < t.length → c < wide → d r c = cell t r c) →
      ∀ r c, r < t.length → c < wide → after t wide across n d r c = cell t r c := by
    intro across n
    induction n generalizing across with
    | zero => intro d h r c a b; exact h r c a b
    | succ n ih =>
      intro d h r c a b
      refine ih (!across) _ (fun r' c' a' b' => ?_) r c a b
      rw [← turn_keeps g across r' c' a' b']
      exact total_congr _ _ _ fun i hi => total_congr _ _ _ fun j hj => by rw [h i j hi hj]
  exact key across n _ (fun _ _ _ _ => rfl) r c hr hc

/-! ## The walk -/

/-- From a cell with a weight every draw leads to a cell with a weight inside the table, in the line looked at. -/
theorem turn_stands {t : List (List Rat)} {wide : Nat} (g : Good t wide) (across : Bool) (r c : Nat)
    (hr : r < t.length) (hc : c < wide) (on : 0 < cell t r c) (u : Rat) (u0 : 0 ≤ u) (u1 : u < 1) :
    let to := turn t across r c u
    to.1 < t.length ∧ to.2 < wide ∧ 0 < cell t to.1 to.2 ∧ (if across then to.1 = r else to.2 = c) := by
  obtain ⟨nn, len, at'⟩ := line_good g across r c hr hc
  have positive : 0 < (lineOf t across r c).sum := by
    cases across with
    | true => have := mem_most _ nn c; rw [at', ite_eq_left rfl] at this; grind
    | false => have := mem_most _ nn r; rw [at', ite_eq_right (by decide)] at this; grind
  have high : u * (lineOf t across r c).sum < 0 + (lineOf t across r c).sum := by
    have := Rat.mul_lt_mul_of_pos_right u1 positive; grind
  obtain ⟨j, a, b, p, q⟩ := choose_from _ _ nn 0 0 0 (Rat.mul_nonneg u0 (Rat.le_of_lt positive)) high
  have w := at' j
  have : 0 < (lineOf t across r c).getD j 0 := by grind
  rw [w] at this
  cases across with
  | true => simp only [turn, ite_true, b, Nat.zero_add] at *; exact ⟨hr, by omega, this, trivial⟩
  | false => simp only [turn, Bool.false_eq_true, ite_false, b, Nat.zero_add] at *; exact ⟨by omega, hc, this, trivial⟩

/-- So the walk never leaves the cells with a weight, and the share it notes is the share of its cell in the line. -/
theorem walk_stands {t : List (List Rat)} {wide : Nat} (g : Good t wide) (us : List Rat) (across : Bool) (r c : Nat)
    (hr : r < t.length) (hc : c < wide) (on : 0 < cell t r c) (even : ∀ u ∈ us, 0 ≤ u ∧ u < 1) :
    (walk t across r c us).length = us.length ∧
      ∀ s ∈ walk t across r c us, s.1 < t.length ∧ s.2.1 < wide ∧ 0 < cell t s.1 s.2.1 := by
  induction us generalizing across r c with
  | nil => simp [walk]
  | cons u us ih =>
    obtain ⟨a, b, d, _⟩ := turn_stands g across r c hr hc on u (even u (by simp)).1 (even u (by simp)).2
    obtain ⟨p, q⟩ := ih (!across) _ _ a b d fun x m => even x (List.mem_cons_of_mem _ m)
    refine ⟨by simp only [walk, List.length_cons, p], fun s m => ?_⟩
    simp only [walk, List.mem_cons] at m
    rcases m with e | m
    · subst e; exact ⟨a, b, d⟩
    · exact q s m

/-- `visits` of the script: one more on the cell of every step. -/
def visits (steps : List (Nat × Nat × Rat)) : Nat → Nat → Nat :=
  steps.foldl (fun v s r c => if r = s.1 ∧ c = s.2.1 then v r c + 1 else v r c) fun _ _ => 0

theorem visits_count (steps : List (Nat × Nat × Rat)) (r c : Nat) :
    visits steps r c = steps.countP fun s => decide (r = s.1 ∧ c = s.2.1) := by
  have key : ∀ (steps : List (Nat × Nat × Rat)) (v : Nat → Nat → Nat),
      steps.foldl (fun v s r c => if r = s.1 ∧ c = s.2.1 then v r c + 1 else v r c) v r c =
        v r c + steps.countP fun s => decide (r = s.1 ∧ c = s.2.1) := by
    intro steps
    induction steps with
    | nil => intro v; rfl
    | cons s steps ih =>
      intro v
      rw [List.foldl_cons, ih, List.countP_cons]
      by_cases h : r = s.1 ∧ c = s.2.1
      · simp only [h, and_self, ite_true, decide_true]; omega
      · simp only [h, ite_false, decide_false, Bool.false_eq_true]; omega
  rw [visits, key]; omega

/-! ## The reference cases -/

/-- What a case states: the table in whole numbers, the start, the numbers as `picks` over `grid`, and for every draw
the cell it leads to and its chance as a fraction. -/
def Answers (table : List (List Int)) (row col : Nat) (grid : Int) (picks : List Int) (rows cols : List Nat)
    (nums dens : List Int) : Prop :=
  (0 < grid ∧ (∀ k ∈ picks, 0 ≤ k ∧ k < grid) ∧ ∀ d ∈ dens, 0 < d) ∧
  (rows.length = picks.length ∧ cols.length = picks.length ∧ nums.length = picks.length ∧ dens.length = picks.length) ∧
  walk (table.map fun r => r.map fun (v : Int) => (v : Rat)) true row col (picks.map fun (k : Int) => (k : Rat) / (grid : Rat))
  = List.zipWith (fun s c => (s, c)) rows (List.zipWith (fun s c => (s, c)) cols
      (List.zipWith (fun (n d : Int) => (n : Rat) / (d : Rat)) nums dens))

example : Answers [[1, 3], [1, 1]] 0 0 4 [1, 3, 2] [0, 1, 1] [1, 1, 1] [3, 1, 1] [4, 4, 2] := by
  unfold Answers; decide +kernel

end Algoglyph.GibbsSampling
