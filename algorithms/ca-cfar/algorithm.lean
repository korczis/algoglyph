/-!
# Cell-averaging CFAR detection, in Lean 4

What `algorithm.rhai` rests on, over fractions, in Lean 4 core (no Mathlib). A cell is compared with the sum of
its neighbours, a guard to either side left out, times a factor that depends only on how many neighbours there
are.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `threshold_scales`: when every power is multiplied by the same number, so is every threshold.
- `same_hits`: so for every signal and every positive factor the very same cells are hits. The loudness of the
  noise has no say in what is found; this is the "constant" in the name.
- `near_exact`: the neighbours are exactly the cells at a distance of `guard + 1` to `guard + train` to either side,
  as far as there are cells.
- `hit_by_rate`: where the factor obeys the law, a cell is a hit exactly when it is `Loud`: with the sum `s` of its own
  `k` neighbours, `s ^ k < rate · (s + x) ^ k`. This test needs the rate alone, no factor and no root, so it also
  stands for the rates whose factor is no fraction, such as 1/20 for two neighbours. `loud_scales`: the loudness of
  the noise has no say in it either.
- `calibrated_hit`: the same for any numbers: a factor of the law `(1 + factor) ^ k · rate = 1` makes a cell `x` with `k` neighbours of the
  sum `s` a hit exactly when `s ^ k < rate · (s + x) ^ k`. The rate alone decides, and no root is taken.
- `own_cell_free`: a cell's threshold does not depend on the power of the cell itself, so a target does not
  hide itself.
- `answers_unique`: a case has one answer: no other thresholds and no other hits can be stated for the same powers.
  Its factors are fixed too for every count of neighbours that occurs (`factor_unique`); an entry for a count that no
  cell has is not looked at.
- The reference cases (`cases.lean`): that the factor of every count of neighbours that occurs gives the rate of false
  alarms asked for by the law `(1 + factor) ^ count · rate = 1`, and every threshold and every hit, exactly.

Not proved:
- The law itself, which is a statement of probability: that in noise whose power is exponentially distributed,
  independent and equal in all the cells, a quiet cell passes with that rate. That a rate has a factor among the fractions:
  most have none, and the theorems on hits hold for any. Nor anything about rounding, or that
  `algorithm.rhai` computes this model.
-/

namespace Algoglyph.CaCfar

/-- The sum of a list. -/
def total : List Rat → Rat
  | [] => 0
  | v :: vs => v + total vs

/-- The neighbours of cell `n`: up to `train` cells before the guard and up to `train` after it. -/
def near (guard train n : Nat) (xs : List Rat) : List Rat :=
  (xs.take (n - guard)).drop (n - guard - train) ++ (xs.drop (n + guard + 1)).take train

/-- The factor for the count of neighbours, times their sum. -/
def threshold (factor : Nat → Rat) (guard train : Nat) (xs : List Rat) (n : Nat) : Rat :=
  factor (near guard train n xs).length * total (near guard train n xs)

/-- A cell is a hit when it stands above its threshold. -/
def Hit (factor : Nat → Rat) (guard train : Nat) (xs : List Rat) (n : Nat) : Prop :=
  threshold factor guard train xs n < xs.getD n 0

theorem total_scales (c : Rat) (xs : List Rat) : total (xs.map (c * ·)) = c * total xs := by
  induction xs with
  | nil => simp only [List.map_nil, total]; grind
  | cons v vs ih => simp only [List.map_cons, total, ih]; grind

theorem near_scales (c : Rat) (g t n : Nat) (xs : List Rat) :
    near g t n (xs.map (c * ·)) = (near g t n xs).map (c * ·) := by
  simp only [near, List.map_append, List.map_take, List.map_drop]

theorem threshold_scales (c : Rat) (f : Nat → Rat) (g t n : Nat) (xs : List Rat) :
    threshold f g t (xs.map (c * ·)) n = c * threshold f g t xs n := by
  simp only [threshold, near_scales, total_scales, List.length_map]; grind

theorem getD_scales (c : Rat) (xs : List Rat) (n : Nat) : (xs.map (c * ·)).getD n 0 = c * xs.getD n 0 := by
  induction xs generalizing n with
  | nil => simp only [List.map_nil, List.getD_nil]; grind
  | cons v vs ih =>
    cases n with
    | zero => simp only [List.map_cons, List.getD_cons_zero]
    | succ n => simp only [List.map_cons, List.getD_cons_succ, ih]

theorem same_hits (c : Rat) (loud : 0 < c) (f : Nat → Rat) (g t n : Nat) (xs : List Rat) :
    Hit f g t (xs.map (c * ·)) n ↔ Hit f g t xs n := by
  unfold Hit
  rw [threshold_scales, getD_scales]
  exact Rat.mul_lt_mul_left loud

theorem own_cell_free (f : Nat → Rat) (g t n : Nat) (xs : List Rat) (v : Rat) :
    threshold f g t (xs.set n v) n = threshold f g t xs n := by
  have before : (xs.set n v).take (n - g) = xs.take (n - g) := List.take_set_of_le (by omega)
  have after : (xs.set n v).drop (n + g + 1) = xs.drop (n + g + 1) := List.drop_set_of_lt (by omega)
  simp only [threshold, near, before, after]

/-! ## Which cells are neighbours -/

/-- A stretch of a list, by the places of its values. -/
theorem stretch (xs : List Rat) (a b : Nat) : (xs.take b).drop a =
    ((List.range xs.length).filter fun j => decide (a ≤ j ∧ j < b)).map fun j => xs.getD j 0 := by
  induction xs generalizing a b with
  | nil => simp
  | cons v vs ih =>
    rw [List.length_cons, List.range_succ_eq_map, List.filter_cons, List.filter_map]
    cases b with
    | zero => simp
    | succ b =>
      have shift (a : Nat) : (List.filter ((fun j => decide (a + 1 ≤ j ∧ j < b + 1)) ∘ Nat.succ) (List.range vs.length)) =
          List.filter (fun j => decide (a ≤ j ∧ j < b)) (List.range vs.length) :=
        List.filter_congr fun j _ => by simp
      cases a with
      | zero =>
        have all : (List.filter ((fun j => decide (0 ≤ j ∧ j < b + 1)) ∘ Nat.succ) (List.range vs.length)) =
            List.filter (fun j => decide (0 ≤ j ∧ j < b)) (List.range vs.length) :=
          List.filter_congr fun j _ => by simp
        have := ih 0 b
        rw [List.drop_zero] at this
        simp only [all, List.take_succ_cons, List.drop_zero, this]
        simp [List.map_map, Function.comp_def]
      | succ a =>
        simp only [shift, List.take_succ_cons, List.drop_succ_cons, ih a b]
        simp [List.map_map, Function.comp_def]

theorem near_exact (g t n : Nat) (xs : List Rat) : near g t n xs =
    ((List.range xs.length).filter fun j => decide (g < n - j ∧ n - j ≤ g + t)).map (fun j => xs.getD j 0) ++
      ((List.range xs.length).filter fun j => decide (g < j - n ∧ j - n ≤ g + t)).map fun j => xs.getD j 0 := by
  have after : (xs.drop (n + g + 1)).take t = (xs.take (n + g + 1 + t)).drop (n + g + 1) := by
    rw [List.drop_take]; congr 1; omega
  unfold near
  rw [after, stretch, stretch]
  congr 2 <;> refine List.filter_congr fun j _ => ?_ <;> simp only [decide_eq_decide] <;> omega

/-! ## The factor and the rate -/

theorem pow_nonneg {a : Rat} (ha : 0 ≤ a) (k : Nat) : 0 ≤ a ^ k := by
  induction k with
  | zero => rw [Rat.pow_zero]; decide
  | succ k ih => rw [Rat.pow_succ]; exact Rat.mul_nonneg ih ha

theorem pow_grows {a b : Rat} (ha : 0 ≤ a) (h : a < b) (k : Nat) : a ^ (k + 1) < b ^ (k + 1) := by
  induction k with
  | zero => rw [Rat.pow_succ, Rat.pow_succ, Rat.pow_zero, Rat.pow_zero]; grind
  | succ k ih =>
    rw [Rat.pow_succ, Rat.pow_succ (q := b)]
    have p := pow_nonneg ha (k + 1)
    have q := Rat.mul_nonneg p (show 0 ≤ b - a by grind)
    have r := Rat.mul_pos (show 0 < b ^ (k + 1) - a ^ (k + 1) by grind) (show 0 < b by grind)
    grind

theorem pow_lt_iff {a b : Rat} (ha : 0 ≤ a) (hb : 0 ≤ b) {k : Nat} (hk : 0 < k) : a ^ k < b ^ k ↔ a < b := by
  obtain ⟨k, rfl⟩ : ∃ j, k = j + 1 := ⟨k - 1, by omega⟩
  refine ⟨fun h => ?_, fun h => pow_grows ha h k⟩
  apply Rat.not_le.1; intro le
  by_cases e : b = a
  · subst e; grind
  · have := pow_grows hb (show b < a by grind) k; grind

theorem pow_of_product (a b : Rat) (k : Nat) : (a * b) ^ k = a ^ k * b ^ k := by
  induction k with
  | zero => rw [Rat.pow_zero, Rat.pow_zero, Rat.pow_zero]; grind
  | succ k ih => rw [Rat.pow_succ, Rat.pow_succ, Rat.pow_succ, ih]; grind

theorem calibrated_hit {rate f s x : Rat} {k : Nat} (hk : 0 < k) (hf : 0 ≤ f) (hs : 0 ≤ s) (hx : 0 ≤ x)
    (law : (1 + f) ^ k * rate = 1) : f * s < x ↔ s ^ k < rate * (s + x) ^ k := by
  have h1 : 0 < 1 + f := by grind
  have p : 0 < (1 + f) ^ k := Rat.pow_pos h1
  have a := pow_lt_iff (a := (1 + f) * s) (b := s + x) (Rat.mul_nonneg (Rat.le_of_lt h1) hs) (by grind) hk
  rw [pow_of_product] at a
  have b : (1 + f) ^ k * s ^ k < (1 + f) ^ k * (rate * (s + x) ^ k) ↔ s ^ k < rate * (s + x) ^ k :=
    Rat.mul_lt_mul_left p
  rw [← b, ← Rat.mul_assoc, law, Rat.one_mul, a]
  constructor <;> intro h <;> grind

/-- The test by the rate alone. -/
def Loud (rate : Rat) (guard train : Nat) (xs : List Rat) (n : Nat) : Prop :=
  total (near guard train n xs) ^ (near guard train n xs).length <
    rate * (total (near guard train n xs) + xs.getD n 0) ^ (near guard train n xs).length

theorem total_nonneg (xs : List Rat) (h : ∀ x ∈ xs, 0 ≤ x) : 0 ≤ total xs := by
  induction xs with
  | nil => simp only [total]; grind
  | cons v vs ih =>
    have a := h v List.mem_cons_self
    have b := ih fun x m => h x (List.mem_cons_of_mem _ m)
    simp only [total]; grind

theorem near_mem {g t n : Nat} {xs : List Rat} {x : Rat} (h : x ∈ near g t n xs) : x ∈ xs := by
  rcases List.mem_append.1 h with m | m
  · exact List.mem_of_mem_take (List.mem_of_mem_drop m)
  · exact List.mem_of_mem_drop (List.mem_of_mem_take m)

theorem hit_by_rate {rate : Rat} {f : Nat → Rat} {g t n : Nat} {xs : List Rat} (pos : ∀ x ∈ xs, 0 ≤ x)
    (some : 0 < (near g t n xs).length) (hf : 0 ≤ f (near g t n xs).length)
    (law : (1 + f (near g t n xs).length) ^ (near g t n xs).length * rate = 1) :
    Hit f g t xs n ↔ Loud rate g t xs n := by
  have own : 0 ≤ xs.getD n 0 := by
    rw [List.getD_eq_getElem?_getD]
    cases e : xs[n]? with
    | none => simp
    | some v => exact pos v (List.mem_of_getElem? e)
  exact calibrated_hit some hf (total_nonneg _ fun x m => pos x (near_mem m)) own law

theorem loud_scales (c : Rat) (loud : 0 < c) (rate : Rat) (g t n : Nat) (xs : List Rat) :
    Loud rate g t (xs.map (c * ·)) n ↔ Loud rate g t xs n := by
  unfold Loud
  rw [near_scales, total_scales, getD_scales, List.length_map]
  generalize (near g t n xs).length = k
  generalize total (near g t n xs) = s
  generalize xs.getD n 0 = x
  have e : rate * (c * s + c * x) ^ k = c ^ k * (rate * (s + x) ^ k) := by
    rw [show c * s + c * x = c * (s + x) by grind, pow_of_product]; grind
  rw [pow_of_product, e]
  exact Rat.mul_lt_mul_left (Rat.pow_pos loud)

instance (rate : Rat) (g t : Nat) (xs : List Rat) (n : Nat) : Decidable (Loud rate g t xs n) :=
  inferInstanceAs (Decidable (_ < _))

-- the rate 1/20 for two neighbours has no factor among the fractions, and the test decides all the same
example : ¬ Loud (1 / 20) 0 1 [1, 6, 1] 1 ∧ Loud (1 / 20) 0 1 [1, 7, 1] 1 := by decide +kernel

/-! ## The reference cases -/

def ratio (n d : Int) : Rat := (n : Rat) / (d : Rat)

/-- What a case states: a rate above zero and at most one as a fraction, no negative power, every cell with a neighbour and
a factor above zero or zero for it; for every count of neighbours, from none, the factor (a whole
number, 0 where the count does not occur); the guard and the neighbours to a side; whole powers; every
threshold; and the cells that are hits. -/
def Answers (rate factors : List Int) (guard train : Nat) (powers thresholds : List Int) (hits : List Nat) : Prop :=
  let factor (k : Nat) : Rat := ((factors.getD k 0 : Int) : Rat)
  let xs : List Rat := powers.map fun (v : Int) => (v : Rat)
  let cells := List.range powers.length
  (rate.length = 2 ∧ 0 < rate.getD 0 0 ∧ rate.getD 0 0 ≤ rate.getD 1 0) ∧ (∀ x ∈ powers, 0 ≤ x) ∧
  (∀ n ∈ cells, let k := (near guard train n xs).length
    0 < k ∧ 0 ≤ factor k ∧ (1 + factor k) ^ k * ratio (rate.getD 0 0) (rate.getD 1 1) = 1) ∧
  cells.map (threshold factor guard train xs) = thresholds.map (fun (v : Int) => (v : Rat)) ∧
  cells.filter (fun n => decide (threshold factor guard train xs n < xs.getD n 0)) = hits

theorem factor_unique {rate f f' : Rat} {k : Nat} (hk : 0 < k) (hf : 0 ≤ f) (hf' : 0 ≤ f')
    (h : (1 + f) ^ k * rate = 1) (h' : (1 + f') ^ k * rate = 1) : f = f' := by
  have hr : rate ≠ 0 := by intro z; rw [z] at h; grind
  have e : (1 + f) ^ k = (1 + f') ^ k := by
    have : ((1 + f) ^ k - (1 + f') ^ k) * rate = 0 := by grind
    rcases Rat.mul_eq_zero.1 this with z | z
    · grind
    · exact absurd z hr
  have a := pow_lt_iff (a := 1 + f) (b := 1 + f') (by grind) (by grind) hk
  have b := pow_lt_iff (a := 1 + f') (b := 1 + f) (by grind) (by grind) hk
  rw [e] at a; rw [e] at b
  grind

theorem answers_unique {rate factors factors' : List Int} {guard train : Nat} {powers ts ts' : List Int} {hs hs' : List Nat}
    (h : Answers rate factors guard train powers ts hs) (h' : Answers rate factors' guard train powers ts' hs') :
    ts = ts' ∧ hs = hs' := by
  obtain ⟨_, _, a, b, c⟩ := h
  obtain ⟨_, _, a', b', c'⟩ := h'
  have same : ∀ n ∈ List.range powers.length,
      threshold (fun k => ((factors.getD k 0 : Int) : Rat)) guard train (powers.map fun (v : Int) => (v : Rat)) n =
        threshold (fun k => ((factors'.getD k 0 : Int) : Rat)) guard train (powers.map fun (v : Int) => (v : Rat)) n := by
    intro n hn
    obtain ⟨k0, f0, law⟩ := a n hn
    obtain ⟨_, f0', law'⟩ := a' n hn
    unfold threshold
    rw [factor_unique k0 f0 f0' law law']
  constructor
  · have m := b.symm.trans ((List.map_congr_left same).trans b')
    exact List.map_inj_right (fun x y e => Rat.intCast_inj.1 e) |>.1 m
  · rw [← c, ← c']
    exact List.filter_congr fun n hn => by rw [same n hn]

example : ¬ Answers [1, 4] [0, 3, -3] 0 1 [1, 1, 1] [3, -6, 3] [1] := by unfold Answers; decide +kernel
example : Answers [1, 4] [0, 3, 1] 0 1 [1, 9, 1] [27, 2, 27] [1] := by unfold Answers; decide +kernel

end Algoglyph.CaCfar
