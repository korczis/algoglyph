/-!
# The alias method, in Lean 4

A model of `algorithm.rhai` over fractions, in Lean 4 core (no Mathlib): `start`, `fill` and `build` make the table
with the two stacks of the script, round by round, and `draw` draws from it. The weights are any list of numbers from 0
on that are not all 0.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `fillOne_sound`: a round of the loop keeps what `Sound` lists: every entry has a column or lies on one stack, poor
  entries have less than 1 left and rich ones at least 1, those on the stacks have 1 each on average, and the
  columns with what is left hold of every entry what it began with.
- `fill_sound`: so the loop never gets stuck; it ends within as many rounds as there are entries, with no poor one.
- `build_correct`: the finished table has exactly one column for every entry; each keeps a part from 0 to 1 and has an
  entry of the list on top; over the table every entry has exactly its weight, scaled so that a column holds 1.
- `draw_exactly` and `some_column`: every number from 0 to 1 falls in one column, and gives its own entry on the first
  `keep` of the column's span and the other one on the rest.
- `draw_share`: the lengths of the spans that give an entry add up to its weight over the sum of the weights.
- `drawn_has_weight`: what is drawn is an entry of the list with a weight above 0.
- The reference cases (`cases.lean`): that every table gives every entry exactly its scaled weight.

Not proved:
- That a number drawn evenly falls in a span with a chance of its length, anything about the source of the random
  numbers or about rounding, or that `algorithm.rhai` computes this model.
- That the tables of the cases are those of `build`; they were written apart and may pair the entries otherwise.
-/

namespace Algoglyph.AliasMethod

/-! ## The construction, step by step as the script makes it -/

/-- A column: the entry it belongs to, how much of it that entry keeps, and who has the rest. -/
structure Column where
  own : Nat
  keep : Rat
  other : Nat

/-- What the script holds while it fills the columns. The top of a stack is the head of its list. -/
structure State where
  left : Nat → Rat
  keep : Nat → Rat
  alias : Nat → Nat
  poor : List Nat
  rich : List Nat
  steps : List Column

def set {α : Type} (f : Nat → α) (i : Nat) (v : α) : Nat → α := fun j => if j = i then v else f j

/-- What is left of every entry at the start: its weight, scaled so that the average is 1. -/
def scaled (weights : List Rat) (i : Nat) : Rat := weights.getD i 0 * (weights.length : Rat) / weights.sum

def start (weights : List Rat) : State where
  left := scaled weights
  keep := fun _ => 1
  alias := fun i => i
  poor := ((List.range weights.length).filter fun i => scaled weights i < 1).reverse
  rich := ((List.range weights.length).filter fun i => ¬ scaled weights i < 1).reverse
  steps := []

/-- One round of the loop: the poor entry on top fills its column with all it has, the rich one the rest. -/
def fillOne (z : State) (s l : Nat) (poor rich : List Nat) : State :=
  let left := set z.left l (z.left l - (1 - z.left s))
  { left := left
    keep := set z.keep s (z.left s)
    alias := set z.alias s l
    poor := if left l < 1 then l :: poor else poor
    rich := if left l < 1 then rich else l :: rich
    steps := z.steps ++ [⟨s, z.left s, l⟩] }

/-- The loop, `n` rounds at most. -/
def fill : Nat → State → State
  | 0, z => z
  | n + 1, z => match z.poor, z.rich with
    | s :: poor, l :: rich => fill n (fillOne z s l poor rich)
    | _, _ => z

/-- The whole construction: the loop, then a column of its own for every entry left over. -/
def build (weights : List Rat) : State :=
  let z := fill weights.length (start weights)
  { z with steps := z.steps ++ (z.poor.reverse ++ z.rich.reverse).map fun i => ⟨i, 1, i⟩ }

/-- A draw: the whole part of the number picks the column, the rest decides between the two in it. -/
def draw (n : Nat) (z : State) (u : Rat) : Nat :=
  let place := u * (n : Rat)
  let column := min place.floor.toNat (n - 1)
  if place - (column : Rat) < z.keep column then column else z.alias column

/-! ## What stays true from round to round -/

/-- What a column holds of the entry `j`, and what a list of columns does. -/
def Column.holds (c : Column) (j : Nat) : Rat :=
  (if c.own = j then c.keep else 0) + (if c.other = j then 1 - c.keep else 0)

def mass : List Column → Nat → Rat
  | [], _ => 0
  | c :: cs, j => c.holds j + mass cs j

theorem mass_append (a b : List Column) (j : Nat) : mass (a ++ b) j = mass a j + mass b j := by
  induction a with
  | nil => simp only [List.nil_append, mass]; grind
  | cons c a ih => simp only [List.cons_append, mass, ih]; grind

def sumOver (f : Nat → Rat) : List Nat → Rat
  | [] => 0
  | i :: is => f i + sumOver f is

theorem sumOver_append (f : Nat → Rat) (a b : List Nat) : sumOver f (a ++ b) = sumOver f a + sumOver f b := by
  induction a with
  | nil => simp only [List.nil_append, sumOver]; grind
  | cons c a ih => simp only [List.cons_append, sumOver, ih]; grind

theorem sumOver_congr (f g : Nat → Rat) (l : List Nat) (h : ∀ i ∈ l, f i = g i) : sumOver f l = sumOver g l := by
  induction l with
  | nil => rfl
  | cons a l ih => simp only [sumOver]; rw [h a (by simp), ih fun i m => h i (by simp [m])]

theorem sumOver_perm (f : Nat → Rat) {a b : List Nat} (h : a.Perm b) : sumOver f a = sumOver f b := by
  induction h with
  | nil => rfl
  | cons x _ ih => simp only [sumOver, ih]
  | swap x y l => simp only [sumOver]; grind
  | trans _ _ p q => rw [p, q]

/-- The invariant, for `n` entries that began with `have'` each. -/
structure Sound (n : Nat) (have' : Nat → Rat) (z : State) : Prop where
  each : (z.steps.map Column.own ++ (z.poor ++ z.rich)).Perm (List.range n)
  poor : ∀ i ∈ z.poor, 0 ≤ z.left i ∧ z.left i < 1
  rich : ∀ i ∈ z.rich, 1 ≤ z.left i
  average : sumOver z.left (z.poor ++ z.rich) = ((z.poor ++ z.rich).length : Rat)
  kept : ∀ j, mass z.steps j + (if j ∈ z.poor ++ z.rich then z.left j else 0) = if j < n then have' j else 0
  columns : ∀ c ∈ z.steps, 0 ≤ c.keep ∧ c.keep ≤ 1 ∧ c.other < n ∧ z.keep c.own = c.keep ∧ z.alias c.own = c.other
  others : ∀ i ∈ z.poor ++ z.rich, z.keep i = 1 ∧ z.alias i = i

theorem fillOne_sound {n : Nat} {have' : Nat → Rat} {z : State} (h : Sound n have' z) (s l : Nat) (poor rich : List Nat)
    (hp : z.poor = s :: poor) (hr : z.rich = l :: rich) : Sound n have' (fillOne z s l poor rich) := by
  obtain ⟨each, hpoor, hrich, average, kept, columns, others⟩ := h
  rw [hp, hr] at each average kept others
  rw [hp] at hpoor
  rw [hr] at hrich
  have nodup : (z.steps.map Column.own ++ (s :: poor ++ l :: rich)).Nodup := each.nodup_iff.mpr List.nodup_range
  have s0 := hpoor s (by simp)
  have l1 := hrich l (by simp)
  have ln : l < n := List.mem_range.mp (each.mem_iff.mp (by simp))
  have sl : s ≠ l := by intro e; subst e; have := s0.2; have := l1; grind
  have open' : (s :: poor ++ l :: rich).Nodup := (List.nodup_append.mp nodup).2.1
  have apart : ∀ a ∈ z.steps.map Column.own, ∀ b ∈ s :: poor ++ l :: rich, a ≠ b := (List.nodup_append.mp nodup).2.2
  -- the entries still open afterwards, in either order
  have now : ((fillOne z s l poor rich).poor ++ (fillOne z s l poor rich).rich).Perm (l :: (poor ++ rich)) := by
    simp only [fillOne]
    split
    · exact List.Perm.refl _
    · exact List.perm_middle
  have was : (s :: poor ++ l :: rich).Perm (s :: l :: (poor ++ rich)) := by
    rw [List.cons_append]; exact List.Perm.cons _ List.perm_middle
  have nd : (s :: l :: (poor ++ rich)).Nodup := was.nodup_iff.mp open'
  rw [List.nodup_cons, List.nodup_cons] at nd
  obtain ⟨ns, nl, _⟩ := nd
  have others' : ∀ i ∈ poor ++ rich, i ≠ l ∧ i ≠ s := by
    intro i m; exact ⟨fun e => nl (e ▸ m), fun e => ns (by rw [← e]; exact List.mem_cons_of_mem _ m)⟩
  have left' : (fillOne z s l poor rich).left = set z.left l (z.left l - (1 - z.left s)) := rfl
  have atl : (fillOne z s l poor rich).left l = z.left l - (1 - z.left s) := by simp [left', set]
  have ato : ∀ i, i ≠ l → (fillOne z s l poor rich).left i = z.left i := by intro i h; simp [left', set, h]
  refine ⟨?_, ?_, ?_, ?_, ?_, ?_, ?_⟩
  · refine List.Perm.trans ?_ each
    refine (List.Perm.append_left _ now).trans ?_
    refine List.Perm.trans ?_ (List.Perm.append_left _ was.symm)
    simp only [fillOne, List.map_append, List.map_cons, List.map_nil, List.append_assoc, List.cons_append, List.nil_append]
    exact List.Perm.refl _
  · intro i m
    have m' : (i = l ∧ (fillOne z s l poor rich).left l < 1) ∨ i ∈ poor := by
      simp only [fillOne] at m ⊢
      split at m
      · next g => rcases List.mem_cons.mp m with e | e
                  · exact Or.inl ⟨e, g⟩
                  · exact Or.inr e
      · exact Or.inr m
    rcases m' with ⟨e, g⟩ | e
    · subst e; rw [atl] at g ⊢; exact ⟨by grind, g⟩
    · rw [ato i (others' i (by simp [e])).1]; exact hpoor i (by simp [e])
  · intro i m
    have m' : (i = l ∧ ¬ (fillOne z s l poor rich).left l < 1) ∨ i ∈ rich := by
      simp only [fillOne] at m ⊢
      split at m
      · exact Or.inr m
      · next g => rcases List.mem_cons.mp m with e | e
                  · exact Or.inl ⟨e, g⟩
                  · exact Or.inr e
    rcases m' with ⟨e, g⟩ | e
    · subst e; exact Rat.not_lt.mp g
    · rw [ato i (others' i (by simp [e])).1]; exact hrich i (by simp [e])
  · rw [sumOver_perm _ now, now.length_eq]
    rw [sumOver_perm _ was, was.length_eq] at average
    simp only [sumOver, List.length_cons] at average ⊢
    rw [atl, sumOver_congr _ z.left _ fun i m => ato i (others' i m).1]
    push_cast at average ⊢
    grind
  · intro j
    have k := kept j
    simp only [was.mem_iff, List.mem_cons] at k
    simp only [now.mem_iff, List.mem_cons]
    show mass (z.steps ++ [⟨s, z.left s, l⟩]) j + _ = _
    rw [mass_append, ← k]
    simp only [mass, Column.holds]
    by_cases a : j = s
    · subst a
      have o : ¬ j ∈ poor ++ rich := fun m => (others' j m).2 rfl
      simp only [o, sl, Ne.symm sl, ite_true, ite_false, or_false]; grind
    · by_cases b : j = l
      · subst b; simp only [a, Ne.symm a, ite_true, ite_false, true_or, or_true]; rw [atl]; grind
      · rw [ato j b]; simp only [a, b, Ne.symm a, Ne.symm b, ite_false, false_or]; grind
  · intro c m
    rcases List.mem_append.mp m with e | e
    · have o := apart c.own (List.mem_map_of_mem e) s (by simp)
      have := columns c e
      simp only [fillOne, set, o, ite_false]; exact this
    · have : c = ⟨s, z.left s, l⟩ := by simpa using e
      subst this
      simp only [fillOne, set, ite_true]
      exact ⟨s0.1, by have := s0.2; grind, ln, trivial, trivial⟩
  · intro i m
    have m' := now.mem_iff.mp m
    have is : i ≠ s := by
      rcases List.mem_cons.mp m' with e | e
      · subst e; exact Ne.symm sl
      · exact (others' i e).2
    have := others i (was.mem_iff.mpr (List.mem_cons_of_mem _ m'))
    simp only [fillOne, set, is, ite_false]; exact this

/-- The loop never gets stuck: as many rounds as there are open entries bring it to its end, with no poor entry. -/
theorem fill_sound {have' : Nat → Rat} {n : Nat} (rounds : Nat) (z : State) (h : Sound n have' z)
    (enough : (z.poor ++ z.rich).length ≤ rounds) : Sound n have' (fill rounds z) ∧ (fill rounds z).poor = [] := by
  induction rounds generalizing z with
  | zero =>
    have : z.poor ++ z.rich = [] := List.length_eq_zero_iff.mp (by omega)
    exact ⟨h, (List.append_eq_nil_iff.mp this).1⟩
  | succ rounds ih =>
    simp only [fill]
    split
    · next s poor l rich hp hr =>
      refine ih _ (fillOne_sound h s l poor rich hp hr) ?_
      rw [hp, hr] at enough
      simp only [fillOne, List.length_append, List.length_cons] at enough ⊢
      split <;> simp only [List.length_cons] <;> omega
    · next no =>
      refine ⟨h, ?_⟩
      cases hp : z.poor with
      | nil => rfl
      | cons s poor =>
        cases hr : z.rich with
        | cons l rich => exact (no s poor l rich hp hr).elim
        | nil =>
          exfalso
          have a := h.average
          rw [hp, hr, List.append_nil] at a
          have small : ∀ l : List Nat, (∀ i ∈ l, z.left i < 1) → sumOver z.left l ≤ (l.length : Rat) := by
            intro l
            induction l with
            | nil => intro _; simp [sumOver]
            | cons b l ih =>
              intro m; have := ih fun i k => m i (by simp [k]); have := m b (by simp)
              simp only [sumOver, List.length_cons]; push_cast; grind
          have b := small poor fun i m => (h.poor i (by rw [hp]; simp [m])).2
          have c := (h.poor s (by rw [hp]; simp)).2
          simp only [sumOver, List.length_cons] at a; push_cast at a; grind

/-! ## The start -/

theorem sum_range (l : List Rat) (c : Rat) :
    sumOver (fun i => l.getD i 0 * c) (List.range l.length) = l.sum * c := by
  have key : ∀ (l : List Rat) (k : Nat) (f : Nat → Rat), (∀ i, i < l.length → f (k + i) = l.getD i 0 * c) →
      sumOver f (List.range' k l.length) = l.sum * c := by
    intro l
    induction l with
    | nil => intro k f _; simp [sumOver]
    | cons w ws ih =>
      intro k f h
      have := ih (k + 1) f fun i hi => by
        have := h (i + 1) (by simpa using hi)
        rw [List.getD_cons_succ] at this; rw [← this]; congr 1; omega
      have z := h 0 (by simp)
      rw [List.getD_cons_zero, Nat.add_zero] at z
      rw [List.length_cons, List.range'_succ, sumOver, this, z, List.sum_cons]; grind
  rw [List.range_eq_range']
  exact key l 0 _ fun i _ => by rw [Nat.zero_add]

theorem scaled_nonneg (weights : List Rat) (nonneg : ∀ w ∈ weights, 0 ≤ w) (some : 0 < weights.sum) (i : Nat) :
    0 ≤ scaled weights i := by
  have a : 0 ≤ weights.getD i 0 := by
    rw [List.getD_eq_getElem?_getD]
    cases h : weights[i]? with
    | none => simp
    | some w => exact nonneg w (List.mem_of_getElem? h)
  unfold scaled
  rw [← Rat.not_lt, Rat.div_lt_iff some, Rat.zero_mul, Rat.not_lt]
  exact Rat.mul_nonneg a (by exact_mod_cast Nat.zero_le _)

theorem start_sound (weights : List Rat) (nonneg : ∀ w ∈ weights, 0 ≤ w) (some : 0 < weights.sum) :
    Sound weights.length (scaled weights) (start weights) := by
  have parts : ((start weights).poor ++ (start weights).rich).Perm (List.range weights.length) := by
    refine ((List.reverse_perm _).append (List.reverse_perm _)).trans ?_
    have := List.filter_append_perm (fun i => decide (scaled weights i < 1)) (List.range weights.length)
    simpa only [decide_not] using this
  refine ⟨by simpa [start] using parts, ?_, ?_, ?_, ?_, ?_, ?_⟩
  · intro i m
    simp only [start, List.mem_reverse, List.mem_filter, decide_eq_true_eq] at m
    exact ⟨scaled_nonneg weights nonneg some i, m.2⟩
  · intro i m
    simp only [start, List.mem_reverse, List.mem_filter, decide_eq_true_eq] at m
    exact Rat.not_lt.mp m.2
  · rw [sumOver_perm _ parts, parts.length_eq, List.length_range]
    have e : ∀ i, (start weights).left i = weights.getD i 0 * ((weights.length : Rat) / weights.sum) := by
      intro i; simp only [start, scaled, Rat.div_def, Rat.mul_assoc]
    rw [sumOver_congr _ _ _ fun i _ => e i, sum_range]
    grind
  · intro j
    simp only [parts.mem_iff, List.mem_range]
    show mass [] j + (if j < weights.length then scaled weights j else 0) = _
    simp only [mass]; grind
  · intro c m; simp [start] at m
  · intro i _; exact ⟨rfl, rfl⟩

/-! ## The finished table -/

theorem mass_perm {a b : List Column} (h : a.Perm b) (j : Nat) : mass a j = mass b j := by
  induction h with
  | nil => rfl
  | cons x _ ih => simp only [mass, ih]
  | swap x y l => simp only [mass]; grind
  | trans _ _ p q => rw [p, q]

theorem all_one (f : Nat → Rat) (l : List Nat) (most : ∀ i ∈ l, 1 ≤ f i) (h : sumOver f l = (l.length : Rat)) :
    ∀ i ∈ l, f i = 1 := by
  have least : ∀ l : List Nat, (∀ i ∈ l, 1 ≤ f i) → (l.length : Rat) ≤ sumOver f l := by
    intro l
    induction l with
    | nil => intro _; simp [sumOver]
    | cons b l ih =>
      intro m; have := ih fun i k => m i (by simp [k]); have := m b (by simp)
      simp only [sumOver, List.length_cons]; push_cast; grind
  induction l with
  | nil => intro i m; cases m
  | cons a l ih =>
    have p := least l fun i k => most i (by simp [k])
    have q := most a (by simp)
    simp only [sumOver, List.length_cons] at h; push_cast at h
    intro i m
    rcases List.mem_cons.mp m with e | e
    · subst e; grind
    · exact ih (fun i k => most i (by simp [k])) (by grind) i e

theorem mass_own (l : List Nat) (nodup : l.Nodup) (j : Nat) :
    mass (l.map fun i => ⟨i, 1, i⟩) j = if j ∈ l then 1 else 0 := by
  induction l with
  | nil => rfl
  | cons a l ih =>
    obtain ⟨no, nd⟩ := List.nodup_cons.mp nodup
    simp only [List.map_cons, mass, ih nd, Column.holds, List.mem_cons]
    by_cases e : a = j
    · subst e; simp only [no, ite_true, ite_false, or_false]; grind
    · simp only [e, Ne.symm e, ite_false, false_or]; grind

/-- The finished table in the order of the entries: column `i` as `keep` and `alias` give it. -/
def table (n : Nat) (z : State) : List Column := (List.range n).map fun i => ⟨i, z.keep i, z.alias i⟩

/-- For any weights from 0 on that are not all 0: the construction fills one column for every entry, each holds at
most two, keeps a part from 0 to 1, and has an entry of the list on top; and over the whole table every entry has
exactly its weight, scaled so that a column holds 1. The columns listed in `steps` are those of the table. -/
theorem build_correct (weights : List Rat) (nonneg : ∀ w ∈ weights, 0 ≤ w) (some : 0 < weights.sum) :
    let z := build weights
    (z.steps.map Column.own).Perm (List.range weights.length) ∧ z.steps.Perm (table weights.length z) ∧
      (∀ i, i < weights.length → 0 ≤ z.keep i ∧ z.keep i ≤ 1 ∧ z.alias i < weights.length) ∧
      ∀ j, j < weights.length → mass (table weights.length z) j = scaled weights j := by
  have s := start_sound weights nonneg some
  have enough : ((start weights).poor ++ (start weights).rich).length ≤ weights.length := by
    have := s.each.length_eq
    simp only [List.length_append, List.length_range] at this ⊢; omega
  obtain ⟨h, done⟩ := fill_sound weights.length _ s enough
  obtain ⟨each, _, hrich, average, kept, columns, others⟩ := h
  have b : build weights = { fill weights.length (start weights) with
    steps := (fill weights.length (start weights)).steps ++
      ((fill weights.length (start weights)).rich.reverse).map fun i => ⟨i, 1, i⟩ } := by
    simp only [build, done, List.reverse_nil, List.nil_append]
  generalize fill weights.length (start weights) = y at *
  simp only [done, List.nil_append] at *
  have ones := all_one _ _ hrich average
  have nodup : y.rich.Nodup := (List.nodup_append.mp (each.nodup_iff.mpr List.nodup_range)).2.1
  have own : ((build weights).steps.map Column.own).Perm (List.range weights.length) := by
    rw [b]
    simp only [List.map_append, List.map_map]
    refine (List.Perm.append_left _ ?_).trans each
    have : (Column.own ∘ fun i => (⟨i, 1, i⟩ : Column)) = id := rfl
    rw [this, List.map_id]; exact List.reverse_perm _
  have good : ∀ c ∈ (build weights).steps, 0 ≤ c.keep ∧ c.keep ≤ 1 ∧ c.other < weights.length ∧
      (build weights).keep c.own = c.keep ∧ (build weights).alias c.own = c.other := by
    rw [b]
    intro c m
    rcases List.mem_append.mp m with e | e
    · exact columns c e
    · obtain ⟨i, mi, e⟩ := List.mem_map.mp e
      subst e
      have mi := List.mem_reverse.mp mi
      exact ⟨by show (0 : Rat) ≤ 1; decide, by show (1 : Rat) ≤ 1; decide, List.mem_range.mp (each.mem_iff.mp (by simp [mi])), others i mi⟩
  have same : (build weights).steps.Perm (table weights.length (build weights)) := by
    have e : (build weights).steps =
        ((build weights).steps.map Column.own).map fun i => ⟨i, (build weights).keep i, (build weights).alias i⟩ := by
      rw [List.map_map]
      refine (List.map_id _).symm.trans (List.map_congr_left fun c m => ?_)
      obtain ⟨_, _, _, p, q⟩ := good c m
      simp only [Function.comp, p, q, id]
    rw [e]; exact own.map _
  refine ⟨own, same, fun i hi => ?_, fun j hj => ?_⟩
  · obtain ⟨c, m, e⟩ := List.mem_map.mp (own.mem_iff.mpr (List.mem_range.mpr hi))
    obtain ⟨p, q, k, u, v⟩ := good c m
    rw [← e, u, v]; exact ⟨p, q, k⟩
  · rw [← mass_perm same]
    have k := kept j
    rw [ite_eq_left hj] at k
    rw [b, mass_append, mass_own _ ((List.reverse_perm _).nodup_iff.mpr nodup), ← k]
    simp only [List.mem_reverse]
    split
    · next m => rw [ones j m]
    · rfl

/-! ## The draw -/

/-- A number from `i / n` on and below `(i + 1) / n` picks column `i`, and gives its own entry on the first `keep` of
the span and the other one on the rest. So the numbers that give an entry `j` in column `i` have the length of what
the column holds of `j`, over `n`. -/
theorem draw_exactly (n : Nat) (z : State) (u : Rat) (i : Nat) (hi : i < n) (low : (i : Rat) ≤ u * (n : Rat))
    (high : u * (n : Rat) < (i : Rat) + 1) :
    draw n z u = if u * (n : Rat) < (i : Rat) + z.keep i then i else z.alias i := by
  have f : (u * (n : Rat)).floor = (i : Int) := by
    have a : (i : Int) ≤ (u * (n : Rat)).floor := Rat.le_floor_iff.mpr (by exact_mod_cast low)
    have b : (u * (n : Rat)).floor < (i : Int) + 1 := Rat.floor_lt_iff.mpr (by push_cast; exact high)
    omega
  have c : min (u * (n : Rat)).floor.toNat (n - 1) = i := by rw [f]; omega
  simp only [draw, c]
  by_cases h : u * (n : Rat) < (i : Rat) + z.keep i
  · rw [ite_eq_left h, ite_eq_left (by grind)]
  · rw [ite_eq_right h, ite_eq_right (by grind)]

/-- Every number from 0 to 1 falls in one of the columns. -/
theorem some_column (n : Nat) (hn : 0 < n) (u : Rat) (u0 : 0 ≤ u) (u1 : u < 1) :
    ∃ i, i < n ∧ (i : Rat) ≤ u * (n : Rat) ∧ u * (n : Rat) < (i : Rat) + 1 := by
  have n0 : (0 : Rat) < (n : Rat) := by exact_mod_cast hn
  have a := Rat.mul_nonneg u0 (Rat.le_of_lt n0)
  have b := Rat.mul_lt_mul_of_pos_right u1 n0
  rw [Rat.one_mul] at b
  have f0 : 0 ≤ (u * (n : Rat)).floor := Rat.le_floor_iff.mpr (by simpa using a)
  have f1 : (u * (n : Rat)).floor < (n : Int) := Rat.floor_lt_iff.mpr (by exact_mod_cast b)
  have e : (((u * (n : Rat)).floor.toNat : Nat) : Int) = (u * (n : Rat)).floor := Int.toNat_of_nonneg f0
  have e' : (((u * (n : Rat)).floor.toNat : Nat) : Rat) = ((u * (n : Rat)).floor : Rat) := by
    exact_mod_cast congrArg (fun x : Int => (x : Rat)) e
  have p := Rat.floor_le (u * (n : Rat))
  have q := Rat.lt_floor_add_one (u * (n : Rat))
  push_cast at q
  exact ⟨(u * (n : Rat)).floor.toNat, by omega, by rw [e']; exact p, by rw [e']; exact q⟩

/-- The lengths for an entry, over all columns, add up to its share of the weights. -/
theorem draw_share (weights : List Rat) (nonneg : ∀ w ∈ weights, 0 ≤ w) (some : 0 < weights.sum) (j : Nat)
    (hj : j < weights.length) :
    mass (table weights.length (build weights)) j / (weights.length : Rat) = weights.getD j 0 / weights.sum := by
  rw [(build_correct weights nonneg some).2.2.2 j hj]
  have n0 : (0 : Rat) < (weights.length : Rat) := by exact_mod_cast (show 0 < weights.length by omega)
  unfold scaled; grind

theorem holds_nonneg (c : Column) (j : Nat) (a : 0 ≤ c.keep) (b : c.keep ≤ 1) : 0 ≤ c.holds j := by
  unfold Column.holds; split <;> split <;> grind

theorem mass_most (cs : List Column) (j : Nat) (good : ∀ c ∈ cs, 0 ≤ c.keep ∧ c.keep ≤ 1) :
    0 ≤ mass cs j ∧ ∀ c ∈ cs, c.holds j ≤ mass cs j := by
  induction cs with
  | nil => simp [mass]
  | cons c cs ih =>
    obtain ⟨a, b⟩ := ih fun x m => good x (by simp [m])
    have g := good c (by simp)
    have h := holds_nonneg c j g.1 g.2
    refine ⟨by simp only [mass]; grind, fun x m => ?_⟩
    rcases List.mem_cons.mp m with e | e
    · subst e; simp only [mass]; grind
    · have := b x e; simp only [mass]; grind

/-- What is drawn is an entry of the list with a weight above 0. -/
theorem drawn_has_weight (weights : List Rat) (nonneg : ∀ w ∈ weights, 0 ≤ w) (some : 0 < weights.sum) (u : Rat)
    (u0 : 0 ≤ u) (u1 : u < 1) :
    let j := draw weights.length (build weights) u
    j < weights.length ∧ 0 < weights.getD j 0 := by
  obtain ⟨_, _, good, full⟩ := build_correct weights nonneg some
  have hn : 0 < weights.length := by
    cases weights with
    | nil => simp at some
    | cons _ _ => simp
  obtain ⟨i, hi, low, high⟩ := some_column _ hn u u0 u1
  obtain ⟨k0, k1, al⟩ := good i hi
  have e := draw_exactly weights.length (build weights) u i hi low high
  intro j
  have lt : j < weights.length := by
    show draw _ _ _ < _
    rw [e]; split
    · exact hi
    · exact al
  refine ⟨lt, ?_⟩
  have most := (mass_most (table weights.length (build weights)) j (by
    intro c m
    obtain ⟨i', m', rfl⟩ := List.mem_map.mp m
    obtain ⟨a, b, _⟩ := good i' (List.mem_range.mp m'); exact ⟨a, b⟩)).2 ⟨i, _, _⟩
      (List.mem_map.mpr ⟨i, List.mem_range.mpr hi, rfl⟩)
  rw [full j lt] at most
  have some' : 0 < (⟨i, (build weights).keep i, (build weights).alias i⟩ : Column).holds j := by
    have ej : j = if u * (weights.length : Rat) < (i : Rat) + (build weights).keep i then i else (build weights).alias i := e
    clear most full good
    unfold Column.holds
    split at ej
    · next c =>
      rw [ej, ite_eq_left rfl]
      split <;> grind
    · next c =>
      rw [ej, ite_eq_left (rfl : (build weights).alias i = (build weights).alias i)]
      split <;> grind
  have pos : 0 < scaled weights j := by grind
  apply Rat.not_le.mp
  intro z
  have zero : weights.getD j 0 = 0 := by
    have := nonneg (weights.getD j 0) (by
      rw [List.getD_eq_getElem?_getD, List.getElem?_eq_getElem lt]; exact List.getElem_mem lt)
    grind
  unfold scaled at pos
  rw [zero] at pos
  grind

/-! ## The reference cases -/

/-- What a case states: whole weights, and for every column how much of the total its own entry keeps and who has
the rest. Over the table each entry must have its weight, scaled so that a column holds 1. The cases were written apart
from the script, so their columns may be paired in another way than `build` pairs them. -/
def Answers (weights keeps others : List Int) : Prop :=
  let ws : List Rat := weights.map fun (v : Int) => (v : Rat)
  let cs := (List.range ws.length).map fun (i : Nat) =>
    Column.mk i ((keeps.getD i 0 : Int) / ws.sum) (others.getD i 0).toNat
  keeps.length = weights.length ∧ others.length = weights.length ∧
    (∀ i, i < weights.length → 0 ≤ keeps.getD i 0 ∧ (keeps.getD i 0 : Int) ≤ ws.sum) ∧
    ∀ j, j < weights.length → mass cs j = scaled ws j

example : Answers [1, 3] [2, 4] [1, 1] := by unfold Answers; decide +kernel

/-- The reference request of the script: columns, their order and draws. A draw exactly on a border is left out. -/
example : let z := build [1, 2, 3, 4]
    ((List.range 4).map z.keep, (List.range 4).map z.alias, z.steps.map Column.own,
      ([1 / 20, 1 / 5, 3 / 10, 11 / 20, 7 / 10] : List Rat).map (draw 4 z)) =
    ([2 / 5, 4 / 5, 1, 4 / 5], [3, 3, 2, 2], [1, 0, 3, 2], [0, 3, 1, 2, 2]) := by decide +kernel

end Algoglyph.AliasMethod
