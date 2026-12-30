/-!
# Rejection sampling, in Lean 4

A model of `algorithm.rhai` over fractions, in Lean 4 core (no Mathlib): `curve` runs in straight pieces through the
heights as the script's does, `attempt` is one try, `loop` takes the numbers two by two and `chance` adds up the area
with the end heights halved.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `loop_correct`: every pair of numbers makes one step, in order, and what is drawn is exactly the places of the
  steps that were kept, in order.
- `curve_piece` and `some_piece`: every place lies in one piece, and there the curve runs straight from one height to
  the next. `curve_within`: it stays from 0 to the bound when the heights do.
- `kept_exactly`: a try at a place is kept for exactly the second numbers below the height of the curve there over the
  bound, a span from 0 whose end lies from 0 to 1. So a place is kept in proportion to the curve.
- `stretch_kept`: cut any stretch of a piece into any number of equal parts and try at their middles: the chances to be
  kept average exactly to the area under the curve over the stretch, over that of the box there.
- `area_pieces` and `chance_correct`: the script's area is that of the straight pieces, and `chance` is in the same
  sense exactly the chance of a try to be kept, over all pieces.
- `chance_valid`: under a bound that holds, with some height above 0, that chance is above 0 and at most 1.
- Counted in cells: `column_count`: cut the box at a place into `m` equal cells where the curve reaches up to a line
  between two of them: as many tries at the cells' lower ends are kept as lie below the curve, but never more than
  `m`. So a bound that holds gives each its exact share, and where the curve stands above the box, tries are missing.
  `grid_kept`: for whole heights the script's loop over an even grid of the whole box draws exactly `chance` of all.
- The reference cases (`cases.lean`): for a request the script accepts, which tries were kept, every value drawn and
  the chance, exactly.

Not proved:
- The integral over all places, and how the values drawn spread for numbers that are even and independent; the averages
  are over the middles of equal parts, exact for every number of parts, and the counts over even grids.
- That a kept value costs one over `chance` tries on average, or how near a measured share comes to it.
- Anything about the source of the numbers or about rounding, or that `algorithm.rhai` computes this model.
-/

namespace Algoglyph.RejectionSampling

/-! ## The run, step by step as the script makes it -/

/-- `curve` of the script: the height at a place, given as its share of the width. -/
def curve (heights : List Rat) (share : Rat) : Rat :=
  let z := share * ((heights.length : Rat) - 1)
  let i := min z.floor.toNat (heights.length - 2)
  heights.getD i 0 + (z - (i : Rat)) * (heights.getD (i + 1) 0 - heights.getD i 0)

/-- An entry of `steps`. -/
structure Try where
  x : Rat
  y : Rat
  top : Rat
  kept : Bool

/-- One try, from its two numbers. -/
def attempt (low high bound : Rat) (heights : List Rat) (share v : Rat) : Try :=
  let y := v * bound
  let top := curve heights share
  { x := low + share * (high - low), y := y, top := top, kept := decide (y < top) }

/-- The loop: the numbers two by two, every try noted and the places of the kept ones drawn. -/
def loop (low high bound : Rat) (heights : List Rat) : List Rat → List Try → List Rat → List Try × List Rat
  | share :: v :: us, steps, drawn =>
    let t := attempt low high bound heights share v
    loop low high bound heights us (steps ++ [t]) (if t.kept then drawn ++ [t.x] else drawn)
  | _, steps, drawn => (steps, drawn)

/-- The loop for the area: the heights at both ends count half. -/
def areaFrom (last : Nat) : List Rat → Nat → Rat → Rat
  | [], _, area => area
  | h :: hs, i, area => areaFrom last hs (i + 1) (area + if i = 0 ∨ i = last then h / 2 else h)

/-- `chance` of the script. -/
def chance (bound : Rat) (heights : List Rat) : Rat :=
  areaFrom (heights.length - 1) heights 0 0 / (((heights.length : Rat) - 1) * bound)

/-! ## The steps and what is drawn -/

/-- The numbers two by two; a last one without a partner is left out, as `len / 2` leaves it out. -/
def pairs : List Rat → List (Rat × Rat)
  | a :: b :: us => (a, b) :: pairs us
  | _ => []

/-- Every pair of numbers makes one step, in order, and what is drawn is the places of the kept steps, in order. -/
theorem loop_correct (low high bound : Rat) (heights us : List Rat) (steps : List Try) (drawn : List Rat) :
    loop low high bound heights us steps drawn =
      (steps ++ (pairs us).map (fun p => attempt low high bound heights p.1 p.2),
        drawn ++ (((pairs us).map fun p => attempt low high bound heights p.1 p.2).filter Try.kept).map Try.x) := by
  induction us using pairs.induct generalizing steps drawn with
  | case1 a b us ih =>
    simp only [loop, ih, pairs, List.map_cons, List.filter_cons]
    split <;> simp
  | case2 us no =>
    match us, no with
    | [], _ => simp [loop, pairs]
    | [_], _ => simp [loop, pairs]
    | a :: b :: us, no => exact absurd rfl (no a b us)

/-! ## The height at a place -/

/-- In piece `i` the curve runs straight from one height to the next. -/
theorem curve_piece (heights : List Rat) (i : Nat) (hi : i + 1 < heights.length) (t : Rat) (t0 : 0 ≤ t) (t1 : t < 1) :
    curve heights (((i : Rat) + t) / ((heights.length : Rat) - 1)) =
      heights.getD i 0 + t * (heights.getD (i + 1) 0 - heights.getD i 0) := by
  have n1 : (0 : Rat) < (heights.length : Rat) - 1 := by
    have : ((1 : Nat) : Rat) < (heights.length : Rat) := by exact_mod_cast (show 1 < heights.length by omega)
    grind
  have z : ((i : Rat) + t) / ((heights.length : Rat) - 1) * ((heights.length : Rat) - 1) = (i : Rat) + t := by grind
  have f : ((i : Rat) + t).floor = (i : Int) := by
    have a : (i : Int) ≤ ((i : Rat) + t).floor := Rat.le_floor_iff.mpr (by push_cast; grind)
    have b : ((i : Rat) + t).floor < (i : Int) + 1 := Rat.floor_lt_iff.mpr (by push_cast; grind)
    omega
  have m : min ((i : Rat) + t).floor.toNat (heights.length - 2) = i := by rw [f]; omega
  simp only [curve, z, m]; grind

/-- Every place from 0 to 1 lies in one piece. -/
theorem some_piece (n : Nat) (hn : 2 ≤ n) (share : Rat) (s0 : 0 ≤ share) (s1 : share < 1) :
    ∃ i t, i + 1 < n ∧ 0 ≤ t ∧ t < 1 ∧ share = ((i : Rat) + t) / ((n : Rat) - 1) := by
  obtain ⟨m, rfl⟩ : ∃ m, n = m + 1 := ⟨n - 1, by omega⟩
  have e : ((m + 1 : Nat) : Rat) - 1 = (m : Rat) := by push_cast; grind
  rw [e]
  have n0 : (0 : Rat) < (m : Rat) := by exact_mod_cast (show 0 < m by omega)
  have a := Rat.mul_nonneg s0 (Rat.le_of_lt n0)
  have b := Rat.mul_lt_mul_of_pos_right s1 n0
  rw [Rat.one_mul] at b
  have f0 : 0 ≤ (share * (m : Rat)).floor := Rat.le_floor_iff.mpr (by simpa using a)
  have f1 : (share * (m : Rat)).floor < (m : Int) := Rat.floor_lt_iff.mpr (by exact_mod_cast b)
  have e' : (((share * (m : Rat)).floor.toNat : Nat) : Rat) = ((share * (m : Rat)).floor : Rat) := by
    exact_mod_cast congrArg (fun x : Int => (x : Rat)) (Int.toNat_of_nonneg f0)
  have p := Rat.floor_le (share * (m : Rat))
  have q := Rat.lt_floor_add_one (share * (m : Rat))
  push_cast at q
  exact ⟨(share * (m : Rat)).floor.toNat, share * (m : Rat) - ((share * (m : Rat)).floor : Rat), by omega,
    by grind, by grind, by rw [e']; grind⟩

/-- The curve stays from 0 to the bound, as the heights do. -/
theorem curve_within (heights : List Rat) (two : 2 ≤ heights.length) (bound : Rat)
    (within : ∀ i, i < heights.length → 0 ≤ heights.getD i 0 ∧ heights.getD i 0 ≤ bound) (share : Rat) (s0 : 0 ≤ share)
    (s1 : share < 1) : 0 ≤ curve heights share ∧ curve heights share ≤ bound := by
  obtain ⟨i, t, hi, t0, t1, e⟩ := some_piece _ two share s0 s1
  rw [e, curve_piece heights i hi t t0 t1]
  have a := within i (by omega)
  have b := within (i + 1) hi
  generalize heights.getD i 0 = p at *
  generalize heights.getD (i + 1) 0 = q at *
  have r0 : 0 ≤ 1 - t := by grind
  have c := Rat.mul_nonneg t0 b.1
  have d := Rat.mul_nonneg r0 a.1
  have e := Rat.mul_nonneg t0 (show 0 ≤ bound - q by grind)
  have f := Rat.mul_nonneg r0 (show 0 ≤ bound - p by grind)
  constructor <;> grind

/-! ## Which tries are kept -/

/-- A try at a place is kept for exactly the second numbers below the height of the curve there over the bound, a span
from 0 whose end lies from 0 to 1: so a place is kept in proportion to the curve. -/
theorem kept_exactly (low high bound : Rat) (heights : List Rat) (two : 2 ≤ heights.length) (hb : 0 < bound)
    (within : ∀ i, i < heights.length → 0 ≤ heights.getD i 0 ∧ heights.getD i 0 ≤ bound) (share v : Rat)
    (s0 : 0 ≤ share) (s1 : share < 1) :
    ((attempt low high bound heights share v).kept = true ↔ v < curve heights share / bound) ∧
      0 ≤ curve heights share / bound ∧ curve heights share / bound ≤ 1 := by
  obtain ⟨a, b⟩ := curve_within heights two bound within share s0 s1
  refine ⟨?_, ?_, ?_⟩
  · rw [Rat.lt_div_iff hb]; simp only [attempt, decide_eq_true_eq]
  · rw [← Rat.not_lt, Rat.div_lt_iff hb, Rat.zero_mul, Rat.not_lt]; exact a
  · rw [← Rat.not_lt, Rat.lt_div_iff hb, Rat.one_mul, Rat.not_lt]; exact b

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

theorem total_line (p q : Rat) (m : Nat) :
    total (fun k => p + (2 * (k : Rat) + 1) * q) m = (m : Rat) * p + (m : Rat) * (m : Rat) * q := by
  induction m with
  | zero => simp only [total]; grind
  | succ m ih => simp only [total, ih]; push_cast; grind

/-- The middles of `m` equal parts of the stretch from `a` to `b` of piece `i`, as shares of the width. -/
def middle (n i : Nat) (a b : Rat) (m k : Nat) : Rat :=
  ((i : Rat) + (a + (2 * (k : Rat) + 1) * ((b - a) / (2 * (m : Rat))))) / ((n : Rat) - 1)

/-- Take any stretch of a piece, cut it into any number of equal parts and try at the middle of each. The chances to
be kept add up to that number times the height of the curve half way, over the bound: the area under the curve
over the stretch, over that of the box there. It is exact for every number of parts. -/
theorem stretch_kept (heights : List Rat) (bound : Rat) (i : Nat) (hi : i + 1 < heights.length) (a b : Rat) (a0 : 0 ≤ a)
    (ab : a < b) (b1 : b ≤ 1) (m : Nat) (hm : 0 < m) :
    total (fun k => curve heights (middle heights.length i a b m k) / bound) m =
      (m : Rat) * ((heights.getD i 0 + (a + b) / 2 * (heights.getD (i + 1) 0 - heights.getD i 0)) / bound) := by
  have m0 : (0 : Rat) < (m : Rat) := by exact_mod_cast hm
  have w0 : 0 < (b - a) / (2 * (m : Rat)) := by rw [Rat.lt_div_iff (by grind)]; grind
  have w : (b - a) / (2 * (m : Rat)) * (2 * (m : Rat)) = b - a := by grind
  have each : ∀ k, k < m → curve heights (middle heights.length i a b m k) / bound =
      ((heights.getD i 0 + a * (heights.getD (i + 1) 0 - heights.getD i 0)) + (2 * (k : Rat) + 1) *
        ((b - a) / (2 * (m : Rat)) * (heights.getD (i + 1) 0 - heights.getD i 0))) * (1 / bound) := by
    intro k hk
    have k0 : (0 : Rat) ≤ (k : Rat) := by exact_mod_cast Nat.zero_le k
    have k1 : (k : Rat) + 1 ≤ (m : Rat) := by exact_mod_cast hk
    have p := Rat.mul_nonneg (show 0 ≤ 2 * (k : Rat) + 1 by grind) (Rat.le_of_lt w0)
    have q := Rat.mul_nonneg (show 0 ≤ 2 * (m : Rat) - (2 * (k : Rat) + 2) by grind) (Rat.le_of_lt w0)
    unfold middle
    rw [curve_piece heights i hi _ (by grind) (by grind)]
    grind
  rw [total_congr _ _ _ each, total_scaled, total_line]
  generalize heights.getD (i + 1) 0 - heights.getD i 0 = d
  generalize heights.getD i 0 = h
  have s : (m : Rat) * (m : Rat) * ((b - a) / (2 * (m : Rat)) * d) = (m : Rat) * ((b - a) / 2 * d) := by grind
  rw [s]; grind

/-- The area as the script adds it up is that of the straight pieces: for each the mean of its two ends. -/
theorem area_pieces (heights : List Rat) (two : 2 ≤ heights.length) :
    areaFrom (heights.length - 1) heights 0 0 =
      total (fun i => (heights.getD i 0 + heights.getD (i + 1) 0) / 2) (heights.length - 1) := by
  have shift : ∀ (f : Nat → Rat) n, total f (n + 1) = f 0 + total (fun i => f (i + 1)) n := by
    intro f n
    induction n with
    | zero => simp only [total]; grind
    | succ n ih => rw [total, ih]; simp only [total]; grind
  have key : ∀ (hs : List Rat) (h : Rat) (i : Nat) (area : Rat) (last : Nat), hs ≠ [] → 0 < i → last + 1 = i + hs.length →
      areaFrom last hs i area = area - h / 2 +
        total (fun k => ((h :: hs).getD k 0 + (h :: hs).getD (k + 1) 0) / 2) hs.length := by
    intro hs
    induction hs with
    | nil => intro _ _ _ _ no; exact absurd rfl no
    | cons k hs ih =>
      intro h i area last _ i0 len
      rw [List.length_cons] at len
      rw [List.length_cons, shift]
      simp only [List.getD_cons_zero, List.getD_cons_succ, Nat.zero_add, areaFrom]
      cases hs with
      | nil =>
        have : i = last := by simp at len; omega
        rw [ite_eq_left (Or.inr this)]
        simp only [areaFrom, List.length_nil, total]; grind
      | cons k' hs =>
        have no : ¬ (i = 0 ∨ i = last) := by rw [List.length_cons] at len; omega
        rw [ite_eq_right no, ih k (i + 1) _ last (by simp) (by omega) (by omega)]
        simp only [List.getD_cons_succ]; grind
  match heights, two with
  | h :: k :: hs, _ =>
    simp only [areaFrom, List.length_cons, Nat.add_sub_cancel, true_or, ite_true]
    have := key (k :: hs) h 1 (0 + h / 2) ((k :: hs).length) (by simp) (by omega) (by omega)
    simp only [areaFrom, List.length_cons, Nat.zero_add] at this ⊢
    rw [this]; grind

/-- `chance` of the script is the chance of a try to be kept: cut every piece into any number of equal parts, try at
the middle of each, and the chances to be kept average to it exactly. -/
theorem chance_correct (heights : List Rat) (two : 2 ≤ heights.length) (bound : Rat) (m : Nat) (hm : 0 < m) :
    total (fun i => total (fun k => curve heights (middle heights.length i 0 1 m k) / bound) m) (heights.length - 1) =
      (m : Rat) * ((heights.length : Rat) - 1) * chance bound heights := by
  have n1 : (0 : Rat) < (heights.length : Rat) - 1 := by
    have : ((1 : Nat) : Rat) < (heights.length : Rat) := by exact_mod_cast (show 1 < heights.length by omega)
    grind
  have each : ∀ i, i < heights.length - 1 → total (fun k => curve heights (middle heights.length i 0 1 m k) / bound) m =
      (heights.getD i 0 + heights.getD (i + 1) 0) / 2 * ((m : Rat) * (1 / bound)) := by
    intro i hi
    rw [stretch_kept heights bound i (by omega) 0 1 (by decide) (by decide) (by decide) m hm]; grind
  rw [total_congr _ _ _ each, total_scaled, ← area_pieces heights two]
  unfold chance
  generalize areaFrom _ _ _ _ = area
  generalize (heights.length : Rat) - 1 = n at *
  by_cases b : bound = 0
  · subst b; grind
  · grind

/-- A sum of numbers from 0 on, one of them above 0, is above 0. -/
theorem total_pos (f : Nat → Rat) (n : Nat) (h : ∀ i, i < n → 0 ≤ f i) :
    0 ≤ total f n ∧ ∀ j, j < n → 0 < f j → 0 < total f n := by
  induction n with
  | zero => exact ⟨by simp [total], fun j hj => absurd hj (by omega)⟩
  | succ n ih =>
    obtain ⟨a, b⟩ := ih fun i hi => h i (by omega)
    have c := h n (by omega)
    refine ⟨by rw [total]; grind, fun j hj p => ?_⟩
    rw [total]
    by_cases e : j = n
    · subst e; grind
    · have := b j (by omega) p
      grind

theorem total_most (f : Nat → Rat) (b : Rat) (n : Nat) (h : ∀ i, i < n → f i ≤ b) : total f n ≤ (n : Rat) * b := by
  induction n with
  | zero => simp [total]
  | succ n ih =>
    have a := ih fun i hi => h i (by omega)
    have c := h n (by omega)
    rw [total]; push_cast; grind

/-- Under a bound that holds, and with some height above 0, `chance` is above 0 and at most 1. -/
theorem chance_valid (heights : List Rat) (two : 2 ≤ heights.length) (bound : Rat)
    (within : ∀ i, i < heights.length → 0 ≤ heights.getD i 0 ∧ heights.getD i 0 ≤ bound)
    (some : ∃ i, i < heights.length ∧ 0 < heights.getD i 0) : 0 < chance bound heights ∧ chance bound heights ≤ 1 := by
  obtain ⟨i, hi, p⟩ := some
  have hb : 0 < bound := by have := (within i hi).2; grind
  have e : ((heights.length - 1 : Nat) : Rat) = (heights.length : Rat) - 1 := by
    have : ((heights.length - 1 + 1 : Nat) : Rat) = (heights.length : Rat) := by rw [Nat.sub_add_cancel (by omega)]
    push_cast at this; grind
  have n1 : (0 : Rat) < (heights.length : Rat) - 1 := by rw [← e]; exact_mod_cast (show 0 < heights.length - 1 by omega)
  have box := Rat.mul_pos n1 hb
  have each : ∀ k, k < heights.length - 1 → 0 ≤ (heights.getD k 0 + heights.getD (k + 1) 0) / 2 ∧
      (heights.getD k 0 + heights.getD (k + 1) 0) / 2 ≤ bound := by
    intro k hk
    have a := within k (by omega)
    have b := within (k + 1) (by omega)
    constructor <;> grind
  have low : 0 < total (fun k => (heights.getD k 0 + heights.getD (k + 1) 0) / 2) (heights.length - 1) := by
    have q := (total_pos (fun k => (heights.getD k 0 + heights.getD (k + 1) 0) / 2) _ fun k hk => (each k hk).1).2
    by_cases l : i < heights.length - 1
    · exact q i l (by have := (within (i + 1) (by omega)).1; grind)
    · refine q (i - 1) (by omega) ?_
      have := (within (i - 1) (by omega)).1
      rw [Nat.sub_add_cancel (by omega)]; grind
  have high := total_most (fun k => (heights.getD k 0 + heights.getD (k + 1) 0) / 2) bound _ fun k hk => (each k hk).2
  rw [e] at high
  unfold chance
  rw [area_pieces heights two]
  constructor
  · rw [Rat.lt_div_iff box, Rat.zero_mul]; exact low
  · rw [← Rat.not_lt, Rat.lt_div_iff box, Rat.one_mul, Rat.not_lt]; exact high

/-! ## Counted in cells -/

theorem below_count (h m : Nat) : ((List.range m).filter fun k => decide (k < h)).length = min h m := by
  induction m with
  | zero => simp
  | succ m ih =>
    rw [List.range_succ, List.filter_append, List.length_append, ih]
    by_cases c : m < h
    · simp only [List.filter_cons, decide_eq_true c, ite_true, List.filter_nil, List.length_cons, List.length_nil]; omega
    · simp only [List.filter_cons, decide_eq_false c, Bool.false_eq_true, ite_false, List.filter_nil, List.length_nil]; omega

/-- The box at a place is cut into `m` equal cells, and the curve is `h` cells high there. Tried at the lower end of
every cell, exactly `h` are kept, or all `m` where the curve stands above the box. -/
theorem column_count (low high : Rat) (heights : List Rat) (share : Rat) (b m h : Nat) (hb : 0 < b) (hm : 0 < m)
    (at_line : curve heights share = (h : Rat) * (b : Rat) / (m : Rat)) :
    ((List.range m).filter fun k : Nat => (attempt low high b heights share ((k : Rat) / (m : Rat))).kept).length = min h m := by
  have b0 : (0 : Rat) < (b : Rat) := by exact_mod_cast hb
  have m0 : (0 : Rat) < (m : Rat) := by exact_mod_cast hm
  have same : (fun k : Nat => (attempt low high b heights share ((k : Rat) / (m : Rat))).kept) = fun k => decide (k < h) := by
    funext k
    simp only [attempt, at_line, decide_eq_decide]
    have l : (k : Rat) / (m : Rat) * (b : Rat) = (k : Rat) * ((b : Rat) / (m : Rat)) := by grind
    have r : (h : Rat) * (b : Rat) / (m : Rat) = (h : Rat) * ((b : Rat) / (m : Rat)) := by grind
    have q : 0 < (b : Rat) / (m : Rat) := by rw [Rat.lt_div_iff m0, Rat.zero_mul]; exact b0
    rw [l, r, Rat.mul_lt_mul_right q]
    exact_mod_cast Iff.rfl
  rw [same, below_count]

/-- An even grid of the box over the first `n` pieces: the middle of each, and `2 b` cells above it. -/
def cells (len b : Nat) : Nat → List (Rat × Rat)
  | 0 => []
  | n + 1 => cells len b n ++ (List.range (2 * b)).map fun k : Nat => (middle len n 0 1 1 0, (k : Rat) / ((2 * b : Nat) : Rat))

/-- The numbers the script is given for these tries. -/
def numbers (ps : List (Rat × Rat)) : List Rat := ps.flatMap fun p => [p.1, p.2]

theorem pairs_numbers (ps : List (Rat × Rat)) : pairs (numbers ps) = ps := by
  induction ps with
  | nil => rfl
  | cons p ps ih =>
    show (p.1, p.2) :: pairs (numbers ps) = p :: ps
    rw [ih]

theorem numbers_length (ps : List (Rat × Rat)) : (numbers ps).length = 2 * ps.length := by
  induction ps with
  | nil => rfl
  | cons p ps ih =>
    show (numbers ps).length + 1 + 1 = 2 * (ps.length + 1)
    omega

theorem cells_length (len b n : Nat) : (cells len b n).length = n * (2 * b) := by
  induction n with
  | zero => simp [cells]
  | succ n ih => rw [cells, List.length_append, ih, List.length_map, List.length_range, Nat.add_mul, Nat.one_mul]

theorem cells_kept (low high : Rat) (hs : List Nat) (b : Nat) (hb : 0 < b) (within : ∀ i, i < hs.length → hs.getD i 0 ≤ b)
    (n : Nat) (hn : n + 1 ≤ hs.length) :
    ((((cells hs.length b n).map fun p => attempt low high b (hs.map fun (h : Nat) => (h : Rat)) p.1 p.2).filter Try.kept).length
      : Rat) = total (fun i => (hs.getD i 0 : Rat) + (hs.getD (i + 1) 0 : Rat)) n := by
  induction n with
  | zero => simp [cells, total]
  | succ n ih =>
    have whole (i : Nat) : (hs.map fun (h : Nat) => (h : Rat)).getD i 0 = (hs.getD i 0 : Rat) := by
      rw [List.getD_eq_getElem?_getD, List.getD_eq_getElem?_getD, List.getElem?_map]
      cases hs[i]? <;> simp
    have line : curve (hs.map fun (h : Nat) => (h : Rat)) (middle hs.length n 0 1 1 0)
        = ((hs.getD n 0 + hs.getD (n + 1) 0 : Nat) : Rat) * (b : Rat) / ((2 * b : Nat) : Rat) := by
      have p := curve_piece (hs.map fun (h : Nat) => (h : Rat)) n (by rw [List.length_map]; omega) (1 / 2) (by decide +kernel) (by decide +kernel)
      rw [List.length_map, whole, whole] at p
      have q : middle hs.length n 0 1 1 0 = ((n : Rat) + 1 / 2) / ((hs.length : Rat) - 1) := by
        unfold middle
        have : (0 : Rat) + (2 * ((0 : Nat) : Rat) + 1) * ((1 - 0) / (2 * ((1 : Nat) : Rat))) = 1 / 2 := by decide +kernel
        rw [this]
      have b0 : (0 : Rat) < (b : Rat) := by exact_mod_cast hb
      rw [q, p]; push_cast; grind
    have count := column_count low high (hs.map fun (h : Nat) => (h : Rat)) _ b (2 * b) _ hb (by omega) line
    have most : min (hs.getD n 0 + hs.getD (n + 1) 0) (2 * b) = hs.getD n 0 + hs.getD (n + 1) 0 := by
      have x := within n (by omega)
      have y := within (n + 1) (by omega)
      omega
    rw [most] at count
    rw [cells, List.map_append, List.filter_append, List.length_append, Rat.natCast_add, ih (by omega), total, List.map_map,
      List.filter_map, List.length_map]
    have : (List.filter (Try.kept ∘ (fun p : Rat × Rat => attempt low high b (hs.map fun (h : Nat) => (h : Rat)) p.1 p.2) ∘
        fun k : Nat => (middle hs.length n 0 1 1 0, (k : Rat) / ((2 * b : Nat) : Rat))) (List.range (2 * b))).length
        = hs.getD n 0 + hs.getD (n + 1) 0 := count
    rw [this, Rat.natCast_add]

/-! ## The reference cases -/

def run (low high bound : Rat) (heights us : List Rat) : List Try × List Rat × Rat :=
  let z := loop low high bound heights us [] []
  (z.1, z.2, chance bound heights)

/-- For whole heights under a bound that holds, the loop over an even grid of the whole box draws exactly `chance` of
all its tries. -/
theorem grid_kept (low high : Rat) (hs : List Nat) (b : Nat) (two : 2 ≤ hs.length) (hb : 0 < b)
    (within : ∀ i, i < hs.length → hs.getD i 0 ≤ b) :
    let out := run low high b (hs.map fun (h : Nat) => (h : Rat)) (numbers (cells hs.length b (hs.length - 1)))
    (out.2.1.length : Rat) = (out.1.length : Rat) * out.2.2 := by
  have whole (i : Nat) : (hs.map fun (h : Nat) => (h : Rat)).getD i 0 = (hs.getD i 0 : Rat) := by
    rw [List.getD_eq_getElem?_getD, List.getD_eq_getElem?_getD, List.getElem?_map]
    cases hs[i]? <;> simp
  have e : ((hs.length - 1 : Nat) : Rat) = (hs.length : Rat) - 1 := by
    have : ((hs.length - 1 + 1 : Nat) : Rat) = (hs.length : Rat) := by rw [Nat.sub_add_cancel (by omega)]
    push_cast at this; grind
  have n1 : (0 : Rat) < (hs.length : Rat) - 1 := by rw [← e]; exact_mod_cast (show 0 < hs.length - 1 by omega)
  have b0 : (0 : Rat) < (b : Rat) := by exact_mod_cast hb
  dsimp only [run]
  rw [loop_correct, pairs_numbers]
  simp only [List.nil_append, List.length_map]
  rw [cells_kept low high hs b hb within _ (by omega), cells_length]
  unfold chance
  rw [List.length_map, ← List.length_map (f := fun (h : Nat) => (h : Rat)) (as := hs),
    area_pieces _ (by rw [List.length_map]; exact two), List.length_map]
  have half : total (fun i => ((hs.map fun (h : Nat) => (h : Rat)).getD i 0 + (hs.map fun (h : Nat) => (h : Rat)).getD (i + 1) 0) / 2)
      (hs.length - 1) = total (fun i => (hs.getD i 0 : Rat) + (hs.getD (i + 1) 0 : Rat)) (hs.length - 1) * (1 / 2) := by
    rw [← total_scaled]
    exact total_congr _ _ _ fun i _ => by rw [whole, whole]; grind
  rw [half]
  generalize total _ _ = s
  rw [Rat.natCast_mul, e]
  have box := Rat.mul_pos n1 b0
  generalize (hs.length : Rat) - 1 = n at *
  push_cast; grind

/-- What a case states: whole ends, bound and heights, the numbers as `picks` over `grid`, which tries were kept,
every value drawn as a fraction, and the chance as one. It must be a request that the script accepts. -/
def Answers (low high bound : Int) (heights : List Int) (grid : Int) (picks kept nums dens chance_of : List Int) : Prop :=
  (2 ≤ heights.length ∧ low < high ∧ (∀ h ∈ heights, 0 ≤ h ∧ h ≤ bound) ∧ ∃ h ∈ heights, 0 < h) ∧
  (picks.length % 2 = 0 ∧ ∀ k ∈ picks, 0 ≤ k ∧ k < grid) ∧
  (nums.length = dens.length ∧ chance_of.length = 2 ∧ ∀ d ∈ chance_of.getD 1 0 :: dens, 0 < d) ∧
  let out := run low high bound (heights.map fun (h : Int) => (h : Rat)) (picks.map fun (k : Int) => (k : Rat) / (grid : Rat))
  out.1.map (fun t => if t.kept then (1 : Int) else 0) = kept ∧
    out.2.1 = List.zipWith (fun (n d : Int) => (n : Rat) / (d : Rat)) nums dens ∧
    out.2.2 = (chance_of.getD 0 0 : Rat) / (chance_of.getD 1 0 : Rat)

example : Answers 0 2 2 [0, 2] 4 [2, 1, 1, 3, 3, 2] [1, 0, 1] [1, 3] [1, 2] [1, 2] := by unfold Answers; decide +kernel

/-- The reference request of the script: the steps with what was kept, what was drawn, and the chance. -/
example : let answer := run 0 4 2 [0, 2, 1] [1 / 4, 1 / 4, 1 / 8, 3 / 4, 1 / 2, 7 / 8, 3 / 4, 1 / 2, 7 / 8, 7 / 8]
    (answer.1.map (fun t => (t.x, t.y, t.top, t.kept)), answer.2) =
      ([(1, 1 / 2, 1, true), (1 / 2, 3 / 2, 1 / 2, false), (2, 7 / 4, 2, true), (3, 1, 3 / 2, true),
        (7 / 2, 7 / 4, 5 / 4, false)], [1, 2, 3], 5 / 8) := by decide +kernel

end Algoglyph.RejectionSampling
