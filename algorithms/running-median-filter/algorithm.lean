/-!
# The running median, in Lean 4

A model of `algorithm.rhai` over whole numbers, in Lean 4 core (no Mathlib): `place` halves the sorted window, `exchange`
takes the oldest value out and puts the newest in, `begin`, `advance` and `run` go through the samples as the script
does. Only the order of the values matters, so whole numbers stand for any. The window has `2 h + 1` places; beyond the
ends the first and the last sample are repeated. `m` is its median when it is one of the values, at most `h` are below
it and at most `h` above.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `run_correct`: for every signal and width the run gives one step for every sample, with the value that left and the
  one that came, the lowest and the highest value of the window around the sample, and its median; `changed` counts
  the samples that are not their median, and `moved` is at most `2 h` for each sample.
- `place_first`: the halving ends at the first place whose value is not below the one sought.
- `remove_correct` and `insert_correct`: taking a value out and putting one in leaves the window sorted, with exactly
  that value less or more. `slide`: from one window to the next only the oldest and the newest value change.
- `middle_median`: the middle of a sorted window is its median. `only_one`: a window has no two medians, so any way
  of finding one finds the same.
- `outvoted` and `run_outvoted`: where at most `h` places of the window hold a value outside a range, the median, and
  so the output, lies in it, however far out they are. Near an end the end sample fills several places, and each
  counts: a click on the very first sample can stay, as an example shows.
- `follows_a_curve`: the median of values and of their images under a rising function correspond.
- `slope_kept`: in a window that only rises, the median is the middle value: ramps and edges stay.
- The reference cases (`cases.lean`): the values of the run, each the median of its window.

Not proved:
- That a sample beside a click gets back the value it would have had without it; only that it stays in the range of the
  others. Anything about the values as floats, or that `algorithm.rhai` computes this model.
-/

namespace Algoglyph.RunningMedianFilter

/-- How many lie below `m`, and how many above. -/
def below (m : Int) (l : List Int) : Nat := l.countP (· < m)
def above (m : Int) (l : List Int) : Nat := l.countP (m < ·)

/-- `m` is the median of the `2 h + 1` numbers in `l`. -/
def IsMedian (h : Nat) (l : List Int) (m : Int) : Prop :=
  l.length = 2 * h + 1 ∧ m ∈ l ∧ below m l ≤ h ∧ above m l ≤ h

theorem both_sides (m : Int) (l : List Int) : l.countP (· ≤ m) + above m l = l.length := by
  unfold above
  induction l with
  | nil => rfl
  | cons a l ih => simp only [List.countP_cons, List.length_cons]; simp only [decide_eq_true_eq]; split <;> split <;> omega

theorem only_one (h : Nat) (l : List Int) (m n : Int) (hm : IsMedian h l m) (hn : IsMedian h l n) : m = n := by
  have key : ∀ a b, IsMedian h l a → IsMedian h l b → ¬ a < b := by
    intro a b ha hb lt
    have s := both_sides a l
    have le : l.countP (· ≤ a) ≤ below b l := by
      unfold below
      apply List.countP_mono_left
      intro x _ hx
      simp only [decide_eq_true_eq] at *
      omega
    have := ha.1; have := ha.2.2.2; have := hb.2.2.1
    omega
  have := key m n hm hn; have := key n m hn hm; omega

theorem outvoted (h : Nat) (l : List Int) (m a b : Int) (hm : IsMedian h l m)
    (few : l.countP (fun x => decide (x < a ∨ b < x)) ≤ h) : a ≤ m ∧ m ≤ b := by
  have s := both_sides m l
  have t : below m l + l.countP (m ≤ ·) = l.length := by
    unfold below
    clear hm few s
    induction l with
    | nil => rfl
    | cons x l ih => simp only [List.countP_cons, List.length_cons]; simp only [decide_eq_true_eq]; split <;> split <;> omega
  constructor
  · apply Decidable.byContradiction; intro c
    have : l.countP (· ≤ m) ≤ l.countP (fun x => decide (x < a ∨ b < x)) := by
      apply List.countP_mono_left; intro x _ hx; simp only [decide_eq_true_eq] at *; omega
    have := hm.1; have := hm.2.2.2; omega
  · apply Decidable.byContradiction; intro c
    have : l.countP (m ≤ ·) ≤ l.countP (fun x => decide (x < a ∨ b < x)) := by
      apply List.countP_mono_left; intro x _ hx; simp only [decide_eq_true_eq] at *; omega
    have := hm.1; have := hm.2.2.1; omega

theorem follows_a_curve (h : Nat) (l : List Int) (m : Int) (f : Int → Int) (rises : ∀ x y, x < y → f x < f y)
    (hm : IsMedian h l m) : IsMedian h (l.map f) (f m) := by
  have back : ∀ x y, f x < f y → x < y := by
    intro x y lt
    apply Decidable.byContradiction; intro c
    rcases Int.lt_or_eq_of_le (Int.not_lt.mp c) with g | g
    · have := rises y x g; omega
    · subst g; omega
  refine ⟨by simpa using hm.1, List.mem_map_of_mem hm.2.1, ?_, ?_⟩
  · refine Nat.le_trans ?_ hm.2.2.1
    unfold below; rw [List.countP_map]
    apply List.countP_mono_left; intro x _ hx
    simp only [Function.comp, decide_eq_true_eq] at *; exact back _ _ hx
  · refine Nat.le_trans ?_ hm.2.2.2
    unfold above; rw [List.countP_map]
    apply List.countP_mono_left; intro x _ hx
    simp only [Function.comp, decide_eq_true_eq] at *; exact back _ _ hx

theorem slope_kept (before after : List Int) (m : Int) (same : before.length = after.length)
    (low : ∀ x ∈ before, x ≤ m) (high : ∀ x ∈ after, m ≤ x) :
    IsMedian before.length (before ++ m :: after) m := by
  have none_above : before.countP (m < ·) = 0 := by
    rw [List.countP_eq_zero]; intro x hx; have := low x hx; simp only [decide_eq_true_eq]; omega
  have none_below : after.countP (· < m) = 0 := by
    rw [List.countP_eq_zero]; intro x hx; have := high x hx; simp only [decide_eq_true_eq]; omega
  have p : before.countP (· < m) ≤ before.length := List.countP_le_length
  have q : after.countP (m < ·) ≤ after.length := List.countP_le_length
  refine ⟨by simp; omega, by simp, ?_, ?_⟩
  · unfold below; simp only [List.countP_append, List.countP_cons]; simp; omega
  · unfold above; simp only [List.countP_append, List.countP_cons]; simp; omega

/-! ## The sorted window, step by step as the script keeps it -/

/-- The loop of `place`: the span from `low` to `high` is halved until nothing is left of it. -/
def seek (window : List Int) (v : Int) : Nat → Nat → Nat → Nat
  | 0, low, _ => low
  | n + 1, low, high =>
    if low < high then
      let mid := (low + high) / 2
      if window.getD mid 0 < v then seek window v n (mid + 1) high else seek window v n low mid
    else low

/-- The first place in the sorted window whose value is not below `v`. -/
def place (window : List Int) (v : Int) : Nat := seek window v window.length 0 window.length

/-- `remove` and `insert` of the script. -/
def removeAt (window : List Int) (i : Nat) : List Int := window.take i ++ window.drop (i + 1)
def insertAt (window : List Int) (i : Nat) (v : Int) : List Int := window.take i ++ v :: window.drop i

/-- One exchange: the value that leaves is found and taken out, the one that comes is put in its place. -/
def exchange (window : List Int) (left came : Int) : List Int :=
  let rest := removeAt window (place window left)
  insertAt rest (place rest came) came

/-- An entry of `steps`. -/
structure Step where
  left : Int
  came : Int
  low : Int
  high : Int
  value : Int

structure State where
  window : List Int
  changed : Nat
  moved : Nat
  steps : List Step

/-- The window before the first sample: all of it the first sample, then the first half of the signal put in. -/
def begin (samples : List Int) (h : Nat) : List Int :=
  (List.range h).foldl (fun w i => exchange w (samples.getD 0 0) (samples.getD (min i (samples.length - 1)) 0))
    (List.replicate (2 * h + 1) (samples.getD 0 0))

/-- The main loop at sample `n`. -/
def advance (samples : List Int) (h : Nat) (z : State) (n : Nat) : State :=
  let left := samples.getD (n - h - 1) 0
  let came := samples.getD (min (samples.length - 1) (n + h)) 0
  let start := place z.window left
  let rest := removeAt z.window start
  let to := place rest came
  let window := insertAt rest to came
  let value := window.getD h 0
  { window := window
    changed := if value ≠ samples.getD n 0 then z.changed + 1 else z.changed
    moved := z.moved + ((start : Int) - (to : Int)).natAbs
    steps := z.steps ++ [⟨left, came, window.getD 0 0, window.getD (2 * h) 0, value⟩] }

/-- `run` of the script, for a window of `2 h + 1` samples. -/
def run (samples : List Int) (h : Nat) : State :=
  (List.range samples.length).foldl (advance samples h) ⟨begin samples h, 0, 0, []⟩

/-! ## The place found by halving -/

def Sorted (w : List Int) : Prop := w.Pairwise (· ≤ ·)

theorem sorted_at {w : List Int} (s : Sorted w) (i j : Nat) (h : i ≤ j) (hj : j < w.length) :
    w.getD i 0 ≤ w.getD j 0 := by
  rw [List.getD_eq_getElem?_getD, List.getD_eq_getElem?_getD, List.getElem?_eq_getElem hj,
    List.getElem?_eq_getElem (by omega)]
  by_cases e : i = j
  · subst e; exact Int.le_refl _
  · exact List.pairwise_iff_getElem.mp s i j (by omega) hj (by omega)

theorem seek_stops {w : List Int} (s : Sorted w) (v : Int) (n low high : Nat) (enough : high - low ≤ n) (lh : low ≤ high)
    (within : high ≤ w.length) (under : ∀ i, i < low → w.getD i 0 < v)
    (over : ∀ i, high ≤ i → i < w.length → v ≤ w.getD i 0) :
    let p := seek w v n low high
    p ≤ w.length ∧ (∀ i, i < p → w.getD i 0 < v) ∧ ∀ i, p ≤ i → i < w.length → v ≤ w.getD i 0 := by
  induction n generalizing low high with
  | zero =>
    have : low = high := by omega
    subst this; exact ⟨within, under, over⟩
  | succ n ih =>
    simp only [seek]
    split
    · next c =>
      split
      · next g =>
        refine ih _ _ (by omega) (by omega) within (fun i hi => ?_) over
        have := sorted_at s i ((low + high) / 2) (by omega) (by omega); omega
      · next g =>
        refine ih _ _ (by omega) (by omega) (by omega) under fun i hi hw => ?_
        have := sorted_at s ((low + high) / 2) i hi hw; omega
    · next c =>
      have : low = high := by omega
      subst this; exact ⟨within, under, over⟩

/-- In a sorted window the halving ends at the first place whose value is not below `v`. -/
theorem place_first {w : List Int} (s : Sorted w) (v : Int) :
    place w v ≤ w.length ∧ (∀ i, i < place w v → w.getD i 0 < v) ∧
      ∀ i, place w v ≤ i → i < w.length → v ≤ w.getD i 0 :=
  seek_stops s v _ _ _ (by omega) (by omega) (Nat.le_refl _) (fun i h => by omega) (fun i h g => by omega)

theorem mem_at {w : List Int} {v : Int} (m : v ∈ w) : ∃ i, i < w.length ∧ w.getD i 0 = v := by
  obtain ⟨i, h, e⟩ := List.getElem_of_mem m
  exact ⟨i, h, by rw [List.getD_eq_getElem?_getD, List.getElem?_eq_getElem h]; exact e⟩

theorem split_at (w : List Int) (i : Nat) (h : i < w.length) : w = w.take i ++ w.getD i 0 :: w.drop (i + 1) := by
  have e : w.getD i 0 = w[i] := by rw [List.getD_eq_getElem?_getD, List.getElem?_eq_getElem h]; rfl
  rw [e, ← List.drop_eq_getElem_cons h, List.take_append_drop]

/-- A value of the window is found and taken out: the rest stays sorted, and is the window without that value. -/
theorem remove_correct {w : List Int} (s : Sorted w) (v : Int) (m : v ∈ w) :
    Sorted (removeAt w (place w v)) ∧ w.Perm (v :: removeAt w (place w v)) ∧ place w v < w.length := by
  obtain ⟨_, under, over⟩ := place_first s v
  obtain ⟨k, hk, e⟩ := mem_at m
  have pk : place w v ≤ k := by
    apply Decidable.byContradiction; intro c; have := under k (by omega); omega
  have here : w.getD (place w v) 0 = v := by
    have := over _ (Nat.le_refl _) (by omega)
    have := sorted_at s _ k pk hk; omega
  have cut := split_at w (place w v) (by omega)
  rw [here] at cut
  refine ⟨?_, ?_, by omega⟩
  · have s' := s
    unfold Sorted at s' ⊢
    rw [cut, List.pairwise_append, List.pairwise_cons] at s'
    unfold removeAt
    rw [List.pairwise_append]
    exact ⟨s'.1, s'.2.1.2, fun a ha b hb => s'.2.2 a ha b (List.mem_cons_of_mem _ hb)⟩
  · have p : (w.take (place w v) ++ v :: w.drop (place w v + 1)).Perm (v :: removeAt w (place w v)) := List.perm_middle
    rw [← cut] at p; exact p

/-- A value put in the place found for it leaves the window sorted, with that value more. -/
theorem insert_correct {w : List Int} (s : Sorted w) (v : Int) :
    Sorted (insertAt w (place w v) v) ∧ (insertAt w (place w v) v).Perm (v :: w) := by
  obtain ⟨len, under, over⟩ := place_first s v
  have whole : w.take (place w v) ++ w.drop (place w v) = w := List.take_append_drop _ _
  have low : ∀ x ∈ w.take (place w v), x < v := by
    intro x m
    obtain ⟨i, hi, e⟩ := List.getElem_of_mem m
    rw [List.length_take] at hi
    have := under i (by omega)
    rw [List.getD_eq_getElem?_getD, List.getElem?_eq_getElem (by omega)] at this
    rw [List.getElem_take] at e; rw [← e]; exact this
  have high : ∀ x ∈ w.drop (place w v), v ≤ x := by
    intro x m
    obtain ⟨i, hi, e⟩ := List.getElem_of_mem m
    rw [List.length_drop] at hi
    have := over (place w v + i) (by omega) (by omega)
    rw [List.getD_eq_getElem?_getD, List.getElem?_eq_getElem (by omega)] at this
    rw [List.getElem_drop] at e; rw [← e]; exact this
  constructor
  · have s' := s
    unfold Sorted at s' ⊢
    rw [← whole, List.pairwise_append] at s'
    unfold insertAt
    rw [List.pairwise_append, List.pairwise_cons]
    refine ⟨s'.1, ⟨high, s'.2.1⟩, fun a ha b hb => ?_⟩
    rcases List.mem_cons.mp hb with e | e
    · subst e; exact Int.le_of_lt (low a ha)
    · exact s'.2.2 a ha b e
  · have p : (insertAt w (place w v) v).Perm (v :: (w.take (place w v) ++ w.drop (place w v))) := List.perm_middle
    rw [whole] at p; exact p

/-! ## The window holds the samples it should -/

/-- The window of `2 h + 1` samples around the `n`-th, the first and the last repeated beyond the ends. -/
def window (samples : List Int) (h n : Nat) : List Int :=
  (List.range (2 * h + 1)).map fun i => samples.getD (min (n + i - h) (samples.length - 1)) 0

/-- The window one sample earlier, so that there is one before the first. -/
def ahead (samples : List Int) (h n : Nat) : List Int :=
  (List.range (2 * h + 1)).map fun i => samples.getD (min (n + i - (h + 1)) (samples.length - 1)) 0

theorem ahead_window (samples : List Int) (h n : Nat) : ahead samples h (n + 1) = window samples h n := by
  unfold ahead window
  exact List.map_congr_left fun i _ => by rw [show n + 1 + i - (h + 1) = n + i - h by omega]

/-- From one window to the next the oldest value leaves and the newest comes, and the others stay. -/
theorem slide (samples : List Int) (h n : Nat) (hn : n < samples.length) : ∃ stay,
    ahead samples h n = samples.getD (n - h - 1) 0 :: stay ∧
      ahead samples h (n + 1) = stay ++ [samples.getD (min (samples.length - 1) (n + h)) 0] := by
  refine ⟨(List.range (2 * h)).map fun i => samples.getD (min (n + (i + 1) - (h + 1)) (samples.length - 1)) 0, ?_, ?_⟩
  · unfold ahead
    rw [List.range_succ_eq_map, List.map_cons, List.map_map]
    congr 1
    congr 1; omega
  · unfold ahead
    rw [List.range_succ, List.map_append, List.map_cons, List.map_nil]
    congr 1
    · exact List.map_congr_left fun i _ => by rw [show n + 1 + i - (h + 1) = n + (i + 1) - (h + 1) by omega]
    · rw [show n + 1 + 2 * h - (h + 1) = n + h by omega, Nat.min_comm]

theorem exchange_correct {w stay : List Int} (s : Sorted w) (left came : Int) (p : w.Perm (left :: stay)) :
    Sorted (exchange w left came) ∧ (exchange w left came).Perm (came :: stay) := by
  obtain ⟨a, b, _⟩ := remove_correct s left (p.mem_iff.mpr (by simp))
  obtain ⟨c, d⟩ := insert_correct a came
  exact ⟨c, d.trans (List.Perm.cons _ (List.Perm.cons_inv (b.symm.trans p)))⟩

theorem begin_correct (samples : List Int) (h : Nat) :
    Sorted (begin samples h) ∧ (begin samples h).Perm (ahead samples h 0) := by
  have key : ∀ k, k ≤ h → let w := (List.range k).foldl (fun w i => exchange w (samples.getD 0 0)
        (samples.getD (min i (samples.length - 1)) 0)) (List.replicate (2 * h + 1) (samples.getD 0 0))
      Sorted w ∧ w.Perm (List.replicate (2 * h + 1 - k) (samples.getD 0 0) ++
        (List.range k).map fun i => samples.getD (min i (samples.length - 1)) 0) := by
    intro k
    induction k with
    | zero =>
      intro _
      refine ⟨?_, by simp⟩
      simp only [List.range_zero, List.foldl_nil]
      exact List.pairwise_replicate.mpr (Or.inr (Int.le_refl _))
    | succ k ih =>
      intro hk
      obtain ⟨a, b⟩ := ih (by omega)
      simp only [List.range_succ, List.foldl_append, List.foldl_cons, List.foldl_nil]
      have one : List.replicate (2 * h + 1 - k) (samples.getD 0 0) =
          samples.getD 0 0 :: List.replicate (2 * h + 1 - (k + 1)) (samples.getD 0 0) := by
        rw [← List.replicate_succ]; congr 1; omega
      rw [one, List.cons_append] at b
      obtain ⟨c, d⟩ := exchange_correct a _ (samples.getD (min k (samples.length - 1)) 0) b
      refine ⟨c, d.trans ?_⟩
      rw [List.map_append, ← List.append_assoc]
      exact (List.perm_append_singleton _ _).symm
  obtain ⟨a, b⟩ := key h (Nat.le_refl _)
  refine ⟨a, b.trans ?_⟩
  have e : ahead samples h 0 = List.replicate (2 * h + 1 - h) (samples.getD 0 0) ++
      (List.range h).map fun i => samples.getD (min i (samples.length - 1)) 0 := by
    unfold ahead
    rw [show 2 * h + 1 = (h + 1) + h by omega, List.range_add, List.map_append, List.map_map]
    congr 1
    · rw [show h + 1 + h - h = h + 1 by omega]
      refine List.eq_replicate_iff.mpr ⟨by simp, fun x m => ?_⟩
      obtain ⟨i, hi, e⟩ := List.mem_map.mp m
      have := List.mem_range.mp hi
      rw [← e, show 0 + i - (h + 1) = 0 by omega, Nat.zero_min]
    · refine List.map_congr_left fun i _ => ?_
      simp only [Function.comp]
      rw [show 0 + (h + 1 + i) - (h + 1) = i by omega]
  rw [e]

/-! ## Every value is the median of its window -/

theorem median_perm {h : Nat} {a b : List Int} {m : Int} (p : a.Perm b) (g : IsMedian h a m) : IsMedian h b m := by
  obtain ⟨x, y, z, w⟩ := g
  refine ⟨by rw [← p.length_eq]; exact x, p.mem_iff.mp y, ?_, ?_⟩
  · unfold below at *; rw [← p.countP_eq]; exact z
  · unfold above at *; rw [← p.countP_eq]; exact w

/-- The middle of a sorted window is its median. -/
theorem middle_median {h : Nat} {w : List Int} (s : Sorted w) (len : w.length = 2 * h + 1) : IsMedian h w (w.getD h 0) := by
  have cut := split_at w h (by omega)
  have s' := s
  unfold Sorted at s'
  rw [cut, List.pairwise_append, List.pairwise_cons] at s'
  have k := slope_kept (w.take h) (w.drop (h + 1)) (w.getD h 0) (by simp; omega)
    (fun x m => s'.2.2 x m _ (by simp)) s'.2.1.1
  rw [← cut, List.length_take, show min h w.length = h by omega] at k
  exact k

/-- What a step says of sample `n`. -/
def StepRight (samples : List Int) (h n : Nat) (t : Step) : Prop :=
  t.left = samples.getD (n - h - 1) 0 ∧ t.came = samples.getD (min (samples.length - 1) (n + h)) 0 ∧
    (t.low ∈ window samples h n ∧ ∀ x ∈ window samples h n, t.low ≤ x) ∧
    (t.high ∈ window samples h n ∧ ∀ x ∈ window samples h n, x ≤ t.high) ∧ IsMedian h (window samples h n) t.value

theorem getD_mem {w : List Int} {i : Nat} (h : i < w.length) : w.getD i 0 ∈ w := by
  rw [List.getD_eq_getElem?_getD, List.getElem?_eq_getElem h]; exact List.getElem_mem h

theorem advance_correct (samples : List Int) (h n : Nat) (hn : n < samples.length) (z : State) (s : Sorted z.window)
    (p : z.window.Perm (ahead samples h n)) :
    let y := advance samples h z n
    Sorted y.window ∧ y.window.Perm (ahead samples h (n + 1)) ∧ y.moved ≤ z.moved + 2 * h ∧
      ∃ t, y.steps = z.steps ++ [t] ∧ StepRight samples h n t ∧
        y.changed = z.changed + if t.value ≠ samples.getD n 0 then 1 else 0 := by
  obtain ⟨stay, a, b⟩ := slide samples h n hn
  rw [a] at p
  obtain ⟨c, d⟩ := exchange_correct s _ (samples.getD (min (samples.length - 1) (n + h)) 0) p
  have q : (exchange z.window (samples.getD (n - h - 1) 0) (samples.getD (min (samples.length - 1) (n + h)) 0)).Perm
      (ahead samples h (n + 1)) := by
    rw [b]; exact d.trans (List.perm_append_singleton _ _).symm
  have len : (exchange z.window (samples.getD (n - h - 1) 0) (samples.getD (min (samples.length - 1) (n + h)) 0)).length =
      2 * h + 1 := by rw [q.length_eq]; simp [ahead]
  have q' := q
  rw [ahead_window] at q'
  have r := remove_correct s (samples.getD (n - h - 1) 0) (p.mem_iff.mpr (by simp))
  have zlen : z.window.length = 2 * h + 1 := by rw [p.length_eq, ← a]; simp [ahead]
  have rlen := r.2.1.length_eq
  rw [List.length_cons] at rlen
  have to := (place_first r.1 (samples.getD (min (samples.length - 1) (n + h)) 0)).1
  refine ⟨c, q, ?_, _, rfl, ⟨rfl, rfl, ⟨?_, ?_⟩, ⟨?_, ?_⟩, ?_⟩, ?_⟩
  · have := r.2.2
    simp only [advance]; omega
  · exact q'.mem_iff.mp (getD_mem (by rw [len]; omega))
  · intro x m
    obtain ⟨i, hi, e⟩ := mem_at (q'.mem_iff.mpr m)
    rw [← e]; exact sorted_at c 0 i (by omega) hi
  · exact q'.mem_iff.mp (getD_mem (by rw [len]; omega))
  · intro x m
    obtain ⟨i, hi, e⟩ := mem_at (q'.mem_iff.mpr m)
    rw [← e]; exact sorted_at c i (2 * h) (by omega) (by omega)
  · exact median_perm q' (middle_median c len)
  · simp only [advance]; split <;> rfl

/-- The run gives one step for every sample. Each names the value that left and the one that came, the lowest and the
highest of the window around the sample, the ends repeated, and its median; `changed` counts the samples that are not
their median, and no step shifts more than `2 h` values. -/
theorem run_correct (samples : List Int) (h : Nat) :
    let y := run samples h
    y.steps.length = samples.length ∧ (∀ n t, y.steps[n]? = some t → StepRight samples h n t) ∧
      y.changed = (List.range samples.length).countP
        (fun n => decide (((y.steps.map Step.value).getD n 0) ≠ samples.getD n 0)) ∧
      y.moved ≤ samples.length * (2 * h) := by
  have key : ∀ k, k ≤ samples.length → let y := (List.range k).foldl (advance samples h) ⟨begin samples h, 0, 0, []⟩
      Sorted y.window ∧ y.window.Perm (ahead samples h k) ∧ y.steps.length = k ∧
        (∀ n t, y.steps[n]? = some t → StepRight samples h n t) ∧
        y.changed = (List.range k).countP (fun n => decide (((y.steps.map Step.value).getD n 0) ≠ samples.getD n 0)) ∧
        y.moved ≤ k * (2 * h) := by
    intro k
    induction k with
    | zero =>
      intro _
      obtain ⟨a, b⟩ := begin_correct samples h
      exact ⟨a, b, rfl, fun n t e => by simp at e, rfl, by simp⟩
    | succ k ih =>
      intro hk
      obtain ⟨a, b, c, d, e, f⟩ := ih (by omega)
      simp only [List.range_succ, List.foldl_append, List.foldl_cons, List.foldl_nil]
      generalize (List.range k).foldl (advance samples h) ⟨begin samples h, 0, 0, []⟩ = z at *
      obtain ⟨a', b', f', t, st, right, ch⟩ := advance_correct samples h k (by omega) z a b
      refine ⟨a', b', by rw [st]; simp [c], fun n s g => ?_, ?_, ?_⟩
      · rw [st, List.getElem?_append] at g
        split at g
        · exact d n s g
        · next no =>
          have : n = k := by
            apply Decidable.byContradiction; intro ne
            rw [List.getElem?_eq_none (by simp; omega)] at g; cases g
          subst this
          rw [c, Nat.sub_self] at g
          simp at g; subst g; exact right
      · rw [ch, e, st, List.countP_append]
        congr 1
        · refine List.countP_congr fun n m => ?_
          have := List.mem_range.mp m
          have same : ((z.steps ++ [t]).map Step.value).getD n 0 = (z.steps.map Step.value).getD n 0 := by
            rw [List.map_append, List.getD_eq_getElem?_getD, List.getD_eq_getElem?_getD,
              List.getElem?_append_left (by rw [List.length_map]; omega)]
          rw [same]
        · have v : ((z.steps ++ [t]).map Step.value).getD k 0 = t.value := by
            rw [List.map_append, List.getD_eq_getElem?_getD, List.getElem?_append_right (by simp; omega)]
            simp [c]
          rw [List.countP_cons, List.countP_nil, v]
          by_cases g : t.value = samples.getD k 0 <;> simp [g]
      · rw [Nat.succ_mul]; omega
  obtain ⟨_, _, c, d, e, f⟩ := key samples.length (Nat.le_refl _)
  exact ⟨c, d, e, f⟩

/-- Where at most `h` of the `2 h + 1` places of the window hold a value outside a range, the filter gives a value in
it. Beyond an end the end sample fills several places, and each of them counts. -/
theorem run_outvoted (samples : List Int) (h n : Nat) (t : Step) (at' : (run samples h).steps[n]? = some t) (a b : Int)
    (few : (window samples h n).countP (fun x => decide (x < a ∨ b < x)) ≤ h) : a ≤ t.value ∧ t.value ≤ b :=
  outvoted h _ _ a b ((run_correct samples h).2.1 n t at').2.2.2.2 few

/-- A click on the very first sample fills two of three places there, and stays. -/
example : (run [100, 0, 0] 1).steps.map Step.value = [100, 0, 0] := by decide +kernel

/-! ## The reference cases -/

instance (h : Nat) (l : List Int) (m : Int) : Decidable (IsMedian h l m) := by unfold IsMedian; infer_instance

/-- What a case states: the values are those of the run, and every one is the median of its window. -/
def Answers (h : Nat) (samples values : List Int) : Prop :=
  (run samples h).steps.map Step.value = values ∧
    values.length = samples.length ∧ ∀ n, n < values.length → IsMedian h (window samples h n) (values.getD n 0)

example : Answers 1 [1, 9, 2, 3] [1, 2, 3, 3] := by unfold Answers; decide +kernel

/-- The reference request of the script: how many samples changed and how many values were shifted. -/
example : ((run [1, 2, 30, 1, 2, 9, 10, -20, 9, 10] 1).changed, (run [1, 2, 30, 1, 2, 9, 10, -20, 9, 10] 1).moved) = (4, 7) := by
  decide +kernel

end Algoglyph.RunningMedianFilter
