/-!
# Evenly spaced lines in a spectrum, in Lean 4

A model of the search in `algorithm.rhai`, in Lean 4 core (no Mathlib): `near` is the script's choice of the lines near
the places, one to a place, `through` its least squares, `isRow` its rule of what a row is, `find` the walk over every
two lines and every number of steps between them, and `findMemo` the same walk as the script does it, which keeps its
steps and passes over what it has tried. A line stands on a place when it is within the tolerance of it; of several
lines on one place the nearest is kept, of two as near the lower. As the contract asks, the tolerance is above 0 and the
lines are in ascending order, where a theorem needs it.

In three places the model says the same in another way, and that it is the same is read off, not proved for the script:
- `findMemo` compares the lines on their places as they are; the script turns them into text and uses that as the key of
  a map. Different lines or places give different text.
- `fresh` counts the lines that take a new place; the script counts those that take none, and stops when there are more
  than it can spare.
- `through` fits where the lines stand; the plate fits how far they are from where the spacing before puts them. For the
  model of that, `throughRest`, `through_rest` proves the same start and spacing.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `find_distinct_occupancy`: the lines of a row stand on places that are all different, each later than the one before.
  There are as many as a row of that spacing needs, and they are four of every five places from the first taken one to
  the last. `needed_at_least` and `needed_grows`: that is five at least, a sixth of all lines in view and four, seven
  where the places stand closer than twenty tolerances, and never fewer because more are in view. `few_are_none`: of
  fewer than five lines none is marked.
- `find_fits`: what is marked are lines that were given, in their order, each within the tolerance of its own place,
  counted from `start`. `find_spacing_pos`: the spacing of a row is three tolerances at least.
- `find_nearest_lower`: of the given lines within the tolerance of a place of the row, the one marked is the nearest to
  it, of two as near the lower. That is said of the places the row ends with, which are not proved to be the best ones.
- `find_on_no_raster`: a row follows none of the rasters. `channels_are_none`: lines that all stand on the channels of
  a named raster, each to within half the tolerance, are never marked, wherever the raster begins. A raster is laid
  through the row's first line, so a line may be off it by as much as the first line and its own error together.
- `cached_find_eq_find`: passing over spacings tried from the same line, and over lines tried on the same places, changes
  no answer. `find_steps_rise`: each step takes more places than the one before, or as many wider ones.
- `gapped_even_row_is_found`: lines exactly on places nine tolerances apart or more, four of five places taken, enough
  for a row and on no raster, are all marked when nothing else is in view, with a spacing no smaller than their own.
  `even_row_is_found`: with a line on every place, that spacing and the true one part by no more than two tolerances
  over the whole row.
- `offer_short_eq_best`: what the second straight line leaves with fewer than five lines, or with none, changes nothing,
  so the script may pass over it before it looks at the first and the last.
- `find_shift`: a receiver that is off by the same amount everywhere finds the same row, and so the script may take the
  first line off all of them first. `near_start_mod` and `under_start_mod`: it may take every start modulo the spacing.
- The reference cases (`cases.lean`): spacing, start, number of places and lines of each, by evaluating `find`.

Not proved:
- That the row found is the fullest there is. The search takes what two lines suggest, passes over two lines with fewer
  between them than the best row has, and moves the places twice; a row of a line more can be missed.
- That `through` has the least squares of all straight lines. Proved of it is that it goes up, gives an even row back
  and agrees with the plate's.
- That a row is found whenever its lines stand within the tolerance of some even places. Least squares are another aim,
  and the start and spacing are then rounded to whole hertz; a line at the edge of the tolerance can fall out, and the
  row with it. The case `case_five_off_by_one` is such a row: none is found.
- That a row among strangers, or one whose lines stand off their places, is found beyond the cases.
- That a marked row means anything: lines at random form one now and then, and lines on a raster nobody named are a row
  here. How often the first happens is measured by the package's tests, not proved.
- That numbers fit. The model's are unbounded. The script's have 64 bits, the kernel
  `crates/algoglyph-kernels/src/dsp/even_row.rs` takes the straight line in 128, and the plate has the whole numbers of
  a double, exact to 2^53; that all stay within them under the contract is argued where they are computed and tested at
  the ends of the range.
- That `algorithm.rhai`, its check, the kernel or the plate computes this model. The kernel and the plate pass over
  nothing they have tried, and the kernel takes a tolerance below 1 as 1, which the contract never sends and a display
  with bins narrower than 0.4 Hz does.
- That the steps are complete: that every row which was the best so far is among them, in the order in which the search
  met them, with the two lines that suggested it. Proved is that they rise and that the last is the answer.
- Which two lines a step names, and which lines of a spectrum are narrow and steady.
-/

namespace Algoglyph.EvenlySpacedLines

/-! ## The search, as the script does it -/

/-- A line and the place it is on, counted from some place of the row. -/
abbrev Mark := Int × Int

/-- The nearest whole number to `a / b`; a half goes up. -/
def nearest (a b : Int) : Int := (2 * a + b) / (2 * b)

/-- A line at `x` stands within `tol` of a place; the places are `d` apart and one of them is `start`. -/
def onPlace (start d tol x : Int) : Bool := decide ((x - start + tol) % d ≤ 2 * tol)

/-- Which place that is, counted from the one at `start`. -/
def placeOf (start d tol x : Int) : Int := (x - start + tol) / d

/-- How far from its place a line stands. -/
def offBy (start d tol x : Int) : Nat := ((x - start + tol) % d - tol).natAbs

/-- Of several lines on one place only the nearest to it, of two as near the first. -/
def oneEach (off : Int → Nat) : Mark → List Mark → List Mark
  | a, [] => [a]
  | a, b :: l =>
    if b.1 = a.1 then oneEach off (if off b.2 < off a.2 then b else a) l else a :: oneEach off b l

/-- How many places lie from the first taken one to the last. -/
def span (row : List Mark) : Int := (row.getLastD (0, 0)).1 - (row.headD (0, 0)).1 + 1

/-- The gap at the lower end is wider than the one at the upper end. -/
def lowerGapWider (row : List Mark) : Bool :=
  decide ((row.getD (row.length - 1) (0, 0)).2 - (row.getD (row.length - 2) (0, 0)).2 <
    (row.getD 1 (0, 0)).2 - (row.getD 0 (0, 0)).2)

/-- Lines go from the end with the wider gap until four of five places are taken, or four lines are left. -/
def trim : Nat → List Mark → List Mark
  | 0, row => row
  | n + 1, row =>
    if 5 ≤ row.length ∧ 5 * (row.length : Int) < 4 * span row then
      trim n (if lowerGapWider row then row.tail else row.dropLast)
    else row

/-- The lines on places, one to a place, each with its place, without those far outside. -/
def near (start d tol : Int) (xs : List Int) : List Mark :=
  match xs.filter (onPlace start d tol) with
  | [] => []
  | x :: l =>
    let mark := fun y => (placeOf start d tol y - placeOf start d tol x, y)
    trim (l.length + 1) (oneEach (offBy start d tol) (mark x) (l.map mark))

def total (f : Mark → Int) (row : List Mark) : Int := (row.map f).sum

/-- `n` times the sum of the products less the product of the sums. -/
def cross (f g : Mark → Int) (row : List Mark) : Int :=
  (row.length : Int) * total (fun p => f p * g p) row - total f row * total g row

/-- Least squares in whole numbers: the start of the places, and how far apart they are. -/
def through (row : List Mark) : Option (Int × Int) :=
  let first := row.headD (0, 0)
  let k := fun p : Mark => p.1 - first.1
  let x := fun p : Mark => p.2 - first.2
  let below := cross k k row
  let above := cross k x row
  if row.length < 5 then none
  else some (first.2 + nearest (total x row * below - above * total k row) (row.length * below), nearest above below)

/-- The places a row takes among `n` lines, where they stand far apart. -/
def crowd (n : Nat) : Nat := max 5 (4 + (n + 5) / 6)

/-- The places a row takes among `n` lines. -/
def needed (d tol : Int) (n : Nat) : Nat := if 20 * tol ≤ d then crowd n else max 7 (5 + (n + 5) / 6)

/-- The lines stand as channels `r` apart do, the first on one of them. -/
def onRaster (r tol : Int) (row : List Int) : Bool := row.all (onPlace (row.headD 0) r tol)

/-- Enough places taken, few empty, and on no raster. -/
def isRow (d tol : Int) (rasters : List Int) (row : List Mark) (n : Nat) : Bool :=
  decide (needed d tol n ≤ row.length) && decide (4 * span row ≤ 5 * (row.length : Int)) &&
    !rasters.any (fun r => onRaster r tol (row.map Prod.snd))

/-- A row: its first place, how far apart the places are, and its lines, each with its place. -/
structure Row where
  start : Int
  d : Int
  row : List Mark
deriving DecidableEq, Repr

def nothing : Row := ⟨0, 0, []⟩

/-- The place under a line. -/
def under (start d tol x : Int) : Int := x + tol - (x - start + tol) % d

/-- Two straight lines, the second without the strangers of the first, and what stands on the places then. -/
def settle (tol : Int) (xs : List Int) (row : List Mark) : Option Row :=
  match through row with
  | none => none
  | some (s, d) =>
    match through (near s d tol xs) with
    | none => none
    | some (s', d') => some ⟨under s' d' tol ((near s' d' tol xs).headD (0, 0)).2, d', near s' d' tol xs⟩

/-- The new row is taken when it takes more places, or as many wider ones, and is a row at all. -/
def better (tol : Int) (rasters : List Int) (n : Nat) (best new : Row) : Row :=
  if (best.row.length < new.row.length ∨ best.row.length = new.row.length ∧ best.d < new.d) ∧
      isRow new.d tol rasters new.row n = true then new else best

def offer (tol : Int) (rasters : List Int) (n : Nat) (best : Row) : Option Row → Row
  | none => best
  | some new => better tol rasters n best new

/-- How many of the lines take a place that the one before has not. -/
def fresh (start d tol : Int) : Int → List Int → Nat
  | _, [] => 0
  | last, x :: l =>
    if onPlace start d tol x = true ∧ placeOf start d tol x ≠ last then fresh start d tol (placeOf start d tol x) l + 1
    else fresh start d tol last l

/-- The spacing that two lines and `m` steps between them suggest. -/
def guess (xs : List Int) (i j m : Nat) : Int := nearest (xs.getD j 0 - xs.getD i 0) m

/-- The lines from the one to the other take enough places. -/
def enough (tol : Int) (xs : List Int) (i j least m : Nat) : Bool :=
  decide (max least ((4 * m + 8) / 5) ≤
    fresh (xs.getD i 0) (guess xs i j m) (2 * tol) 0 ((xs.take (j + 1)).drop (i + 1)) + 1)

/-- One guess: two lines `m` steps apart. -/
def attempt (tol : Int) (rasters xs : List Int) (i j least : Nat) (best : Row) (m : Nat) : Row :=
  if enough tol xs i j least m then
    offer tol rasters xs.length best (settle tol xs (near (xs.getD i 0) (guess xs i j m) (2 * tol) xs))
  else best

/-- How many steps may lie between two lines. -/
def stepsBetween (tol span : Int) (inside least : Nat) : List Nat :=
  (List.range (5 * inside / 4)).filter (fun m => decide (least ≤ m + 1) && decide (9 * tol * (m : Int) ≤ span))

/-- The steps to try from two lines when the best row so far is `best`. -/
def tries (tol : Int) (xs : List Int) (best : Row) (p : Nat × Nat) : List Nat :=
  stepsBetween tol (xs.getD p.2 0 - xs.getD p.1 0) (p.2 - p.1 + 1) (max (crowd xs.length) best.row.length)

/-- All guesses from two lines. -/
def fromPair (tol : Int) (rasters xs : List Int) (best : Row) (p : Nat × Nat) : Row :=
  (tries tol xs best p).foldl (attempt tol rasters xs p.1 p.2 (max (crowd xs.length) best.row.length)) best

/-- Every two lines, the lower one first. -/
def pairs (n : Nat) : List (Nat × Nat) :=
  (List.range n).flatMap fun i => ((List.range n).filter (fun j => decide (i < j))).map (Prod.mk i)

/-- The whole search. -/
def find (tol : Int) (rasters xs : List Int) : Row :=
  (pairs xs.length).foldl (fromPair tol rasters xs) nothing

/-! ## One line to a place -/

theorem oneEach_sublist (off : Int → Nat) (l : List Mark) : ∀ a, (oneEach off a l).Sublist (a :: l) := by
  induction l with
  | nil => exact fun a => List.Sublist.refl _
  | cons b l ih =>
    intro a
    unfold oneEach
    split
    · split
      · exact (ih b).trans (List.sublist_cons_self _ _)
      · exact (ih a).trans ((List.sublist_cons_self _ _).cons_cons _)
    · exact (ih b).cons_cons _

theorem oneEach_apart (off : Int → Nat) (l : List Mark) : ∀ a : Mark, (a :: l).Pairwise (fun p q => p.1 ≤ q.1) →
    (oneEach off a l).Pairwise (fun p q => p.1 < q.1) ∧ ∀ p ∈ oneEach off a l, a.1 ≤ p.1 := by
  induction l with
  | nil => intro a _; simp [oneEach]
  | cons b l ih =>
    intro a h
    rw [List.pairwise_cons, List.pairwise_cons] at h
    have hab := h.1 b (List.mem_cons_self ..)
    unfold oneEach
    split
    · rename_i e
      split
      · have := ih b (List.pairwise_cons.mpr h.2)
        exact ⟨this.1, fun p hp => by have := this.2 p hp; omega⟩
      · exact ih a (List.pairwise_cons.mpr ⟨fun p hp => h.1 p (List.mem_cons_of_mem _ hp), h.2.2⟩)
    · have t := ih b (List.pairwise_cons.mpr h.2)
      refine ⟨List.pairwise_cons.mpr ⟨fun p hp => by have := t.2 p hp; omega, t.1⟩, ?_⟩
      intro p hp
      rcases List.mem_cons.mp hp with rfl | hp
      · omega
      · have := t.2 p hp; omega

theorem oneEach_same (off : Int → Nat) (l : List Mark) : ∀ a : Mark, (a :: l).Pairwise (fun p q => p.1 < q.1) →
    oneEach off a l = a :: l := by
  induction l with
  | nil => exact fun _ _ => rfl
  | cons b l ih =>
    intro a h
    rw [List.pairwise_cons] at h
    have := h.1 b (List.mem_cons_self ..)
    unfold oneEach
    rw [ite_eq_right (by omega), ih b h.2]

/-- `p` is nearer to its place than `q`, or as near and no higher. -/
def Nearer (off : Int → Nat) (p q : Int) : Prop := off p < off q ∨ off p = off q ∧ p ≤ q

/-- Of the lines on a place the one that is kept is the nearest to it, of two as near the lower. -/
theorem oneEach_nearest (off : Int → Nat) (l : List Mark) : ∀ a : Mark, ∀ q ∈ a :: l,
    (a :: l).Pairwise (fun p q => p.1 ≤ q.1 ∧ p.2 ≤ q.2) → ∃ p ∈ oneEach off a l, p.1 = q.1 ∧ Nearer off p.2 q.2 := by
  induction l with
  | nil => intro a q hq _; exact ⟨q, by simpa [oneEach] using hq, rfl, Or.inr ⟨rfl, Int.le_refl _⟩⟩
  | cons b l ih =>
    intro a q hq h
    rw [List.pairwise_cons, List.pairwise_cons] at h
    have hab := h.1 b (List.mem_cons_self ..)
    unfold oneEach
    split
    · rename_i e
      have keep : ∀ c : Mark, c.1 = a.1 → (∀ p ∈ l, c.1 ≤ p.1 ∧ c.2 ≤ p.2) → Nearer off c.2 a.2 → Nearer off c.2 b.2 →
          ∃ p ∈ oneEach off c l, p.1 = q.1 ∧ Nearer off p.2 q.2 := by
        intro c hc hl ca cb
        have hs := List.pairwise_cons.mpr ⟨hl, h.2.2⟩
        have self := ih c c (List.mem_cons_self ..) hs
        unfold Nearer at *
        rcases List.mem_cons.mp hq with rfl | hq
        · obtain ⟨p, hp, p1, p2⟩ := self
          exact ⟨p, hp, by omega, by omega⟩
        · rcases List.mem_cons.mp hq with rfl | hq
          · obtain ⟨p, hp, p1, p2⟩ := self
            exact ⟨p, hp, by omega, by omega⟩
          · exact ih c q (List.mem_cons_of_mem _ hq) hs
      split
      · exact keep b e h.2.1 (Or.inl (by assumption)) (Or.inr ⟨rfl, Int.le_refl _⟩)
      · exact keep a rfl (fun p hp => h.1 p (List.mem_cons_of_mem _ hp)) (Or.inr ⟨rfl, Int.le_refl _⟩)
          (by unfold Nearer; omega)
    · rcases List.mem_cons.mp hq with rfl | hq
      · exact ⟨q, List.mem_cons_self .., rfl, Or.inr ⟨rfl, Int.le_refl _⟩⟩
      · obtain ⟨p, hp, r⟩ := ih b q hq (List.pairwise_cons.mpr h.2)
        exact ⟨p, List.mem_cons_of_mem _ hp, r⟩

/-- Of two marks on one place in an ascending row there is only one. -/
theorem one_on_place {row : List Mark} (h : row.Pairwise (fun p q => p.1 < q.1)) :
    ∀ p ∈ row, ∀ q ∈ row, p.1 = q.1 → p = q := by
  induction row with
  | nil => simp
  | cons a l ih =>
    rw [List.pairwise_cons] at h
    intro p hp q hq e
    rcases List.mem_cons.mp hp with e1 | h1
    · rcases List.mem_cons.mp hq with e2 | h2
      · rw [e1, e2]
      · have := h.1 q h2; rw [e1] at e; omega
    · rcases List.mem_cons.mp hq with e2 | h2
      · have := h.1 p h1; rw [e2] at e; omega
      · exact ih h.2 p h1 q h2 e

theorem trim_sublist (n : Nat) (row : List Mark) : (trim n row).Sublist row := by
  induction n generalizing row with
  | zero => exact List.Sublist.refl _
  | succ n ih =>
    unfold trim
    split
    · refine (ih _).trans ?_
      split
      · exact List.tail_sublist _
      · exact List.dropLast_sublist _
    · exact List.Sublist.refl _

/-- `x` is within the tolerance of `place`. -/
def Within (tol place x : Int) : Prop := x - place ≤ tol ∧ place - x ≤ tol

/-- `x` is nearer to `place` than `y` is, or as near and no higher. -/
def NearestLower (place x y : Int) : Prop :=
  (x - place).natAbs < (y - place).natAbs ∨ (x - place).natAbs = (y - place).natAbs ∧ x ≤ y

/-- What `near` gives: lines that were given, in their order, each within the tolerance of its own place, and of the
given lines within the tolerance of that place the nearest, of two as near the lower. -/
structure Fits (start d tol : Int) (xs : List Int) (row : List Mark) : Prop where
  given : (row.map Prod.snd).Sublist xs
  apart : row.Pairwise (fun p q => p.1 < q.1)
  close : ∃ c : Int, ∀ p ∈ row, Within tol (start + d * (p.1 + c)) p.2 ∧
    (2 * tol < d → ∀ x ∈ xs, Within tol (start + d * (p.1 + c)) x → NearestLower (start + d * (p.1 + c)) p.2 x)

/-- Where a line stands within the tolerance of a place, the script's remainders say so, and how far. -/
theorem within_place {start d tol x k : Int} (hd : 2 * tol < d) (h : Within tol (start + d * k) x) :
    onPlace start d tol x = true ∧ placeOf start d tol x = k ∧ offBy start d tol x = (x - (start + d * k)).natAbs := by
  unfold Within at h
  have e : x - start + tol = (x - (start + d * k) + tol) + d * k := by omega
  unfold onPlace placeOf offBy
  rw [decide_eq_true_eq, e, Int.add_mul_emod_self_left, Int.emod_eq_of_lt (by omega) (by omega),
    Int.add_mul_ediv_left _ _ (by omega), Int.ediv_eq_zero_of_lt (by omega) (by omega)]
  refine ⟨by omega, by omega, ?_⟩
  congr 1
  omega

theorem near_fits (start d tol : Int) (xs : List Int) (hd : 0 < d) (hx : xs.Pairwise (· < ·)) :
    Fits start d tol xs (near start d tol xs) := by
  unfold near
  have sub : (xs.filter (onPlace start d tol)).Sublist xs := List.filter_sublist
  have on : ∀ x ∈ xs.filter (onPlace start d tol), onPlace start d tol x = true := fun x h => (List.mem_filter.mp h).2
  split
  · exact ⟨List.nil_sublist _, List.Pairwise.nil, 0, by simp⟩
  · rename_i x l e
    rw [e] at sub on
    have asc := hx.sublist sub
    have cut : (trim (l.length + 1) (oneEach (offBy start d tol) (placeOf start d tol x - placeOf start d tol x, x)
        (l.map fun y => (placeOf start d tol y - placeOf start d tol x, y)))).Sublist
        ((x :: l).map fun y => (placeOf start d tol y - placeOf start d tol x, y)) :=
      (trim_sublist _ _).trans (oneEach_sublist _ _ _)
    refine ⟨?_, ?_, placeOf start d tol x, ?_⟩
    · have := cut.map Prod.snd
      rw [List.map_map] at this
      refine this.trans ?_
      simpa [Function.comp_def] using sub
    · refine List.Pairwise.sublist (trim_sublist _ _) (oneEach_apart _ _ _ ?_).1
      have : ((x :: l).map fun y => ((placeOf start d tol y - placeOf start d tol x, y) : Mark)).Pairwise
          (fun p q => p.1 ≤ q.1) := by
        rw [List.pairwise_map]
        refine asc.imp ?_
        intro a b hab
        have : placeOf start d tol a ≤ placeOf start d tol b := Int.ediv_le_ediv hd (by omega)
        omega
      exact this
    · have ordered : ((x :: l).map fun y => ((placeOf start d tol y - placeOf start d tol x, y) : Mark)).Pairwise
          (fun p q => p.1 ≤ q.1 ∧ p.2 ≤ q.2) := by
        rw [List.pairwise_map]
        refine asc.imp ?_
        intro a b hab
        have : placeOf start d tol a ≤ placeOf start d tol b := Int.ediv_le_ediv hd (by omega)
        constructor <;> simp only <;> omega
      intro p hp
      have mem := hp
      obtain ⟨y, hy, rfl⟩ := List.mem_map.mp (cut.subset hp)
      have h := on y hy
      unfold onPlace at h
      rw [decide_eq_true_eq] at h
      have h1 := Int.emod_add_mul_ediv (y - start + tol) d
      have h2 := Int.emod_nonneg (y - start + tol) (show d ≠ 0 by omega)
      simp only
      rw [Int.sub_add_cancel]
      have here : Within tol (start + d * placeOf start d tol y) y := by unfold Within placeOf; omega
      refine ⟨here, ?_⟩
      intro wide z hz near
      obtain ⟨z1, z2, z3⟩ := within_place wide near
      have hz' : z ∈ x :: l := by rw [← e]; exact List.mem_filter.mpr ⟨hz, z1⟩
      obtain ⟨p, hp, p1, p2⟩ := oneEach_nearest (offBy start d tol)
        (l.map fun y => (placeOf start d tol y - placeOf start d tol x, y)) (placeOf start d tol x - placeOf start d tol x, x)
        (placeOf start d tol z - placeOf start d tol x, z)
        (List.mem_map_of_mem (f := fun y => ((placeOf start d tol y - placeOf start d tol x, y) : Mark)) hz') ordered
      have apart := (oneEach_apart (offBy start d tol) _ _ (ordered.imp (fun h => h.1))).1
      have same := one_on_place apart _ ((trim_sublist _ _).subset mem) p hp (by rw [p1, z2])
      rw [← same] at p2
      unfold Nearer at p2
      rw [(within_place wide here).2.2, z3] at p2
      exact p2

/-! ## The straight line goes up -/

theorem total_cons (f : Mark → Int) (a : Mark) (l : List Mark) : total f (a :: l) = f a + total f l := by simp [total]

/-- One more line adds its differences to every other. -/
theorem cross_cons (f g : Mark → Int) (a : Mark) (l : List Mark) :
    cross f g (a :: l) = cross f g l + total (fun p => (f a - f p) * (g a - g p)) l := by
  have t : total (fun p => (f a - f p) * (g a - g p)) l =
      (l.length : Int) * (f a * g a) - f a * total g l - g a * total f l + total (fun p => f p * g p) l := by
    induction l with
    | nil => simp [total]
    | cons b l ih => simp only [total_cons, ih, List.length_cons]; push_cast; grind
  rw [t]
  unfold cross
  simp only [total_cons, List.length_cons]
  push_cast
  grind

theorem total_le (f g : Mark → Int) (l : List Mark) (h : ∀ p ∈ l, f p ≤ g p) : total f l ≤ total g l := by
  induction l with
  | nil => simp [total]
  | cons a l ih =>
    rw [total_cons, total_cons]
    have := h a (List.mem_cons_self ..)
    have := ih (fun p hp => h p (List.mem_cons_of_mem _ hp))
    omega

theorem total_scale (c : Int) (f : Mark → Int) (l : List Mark) : total (fun p => c * f p) l = c * total f l := by
  induction l with
  | nil => simp [total]
  | cons a l ih => rw [total_cons, total_cons, ih, Int.mul_add]

/-- Where no two lines part from `d` a place by more than `t`, the line's slope is no less than `d - t`. -/
theorem cross_slope (k x : Mark → Int) (d t : Int) (ht : 0 ≤ t) (row : List Mark)
    (h : ∀ p ∈ row, ∀ q ∈ row, x p - x q - d * (k p - k q) ≤ t ∧ d * (k p - k q) - (x p - x q) ≤ t) :
    (d - t) * cross k k row ≤ cross k x row := by
  induction row with
  | nil => simp [cross, total]
  | cons a l ih =>
    rw [cross_cons, cross_cons, Int.mul_add, ← total_scale]
    have i := ih (fun p hp q hq => h p (List.mem_cons_of_mem _ hp) q (List.mem_cons_of_mem _ hq))
    have j := total_le (fun p => (d - t) * ((k a - k p) * (k a - k p))) (fun p => (k a - k p) * (x a - x p)) l (by
      intro p hp
      have b := h a (List.mem_cons_self ..) p (List.mem_cons_of_mem _ hp)
      generalize k a - k p = u at *
      generalize x a - x p = v at *
      rcases Int.lt_trichotomy u 0 with hu | hu | hu
      · have m := Int.mul_nonneg (show (0 : Int) ≤ -u by omega) (show 0 ≤ (d - t) * u - v by
          have : t * (-u - 1) ≥ 0 := Int.mul_nonneg ht (by omega)
          grind)
        grind
      · subst hu; simp
      · have m := Int.mul_nonneg (show (0 : Int) ≤ u by omega) (show 0 ≤ v - (d - t) * u by
          have : t * (u - 1) ≥ 0 := Int.mul_nonneg ht (by omega)
          grind)
        grind)
    omega

theorem cross_self_nonneg (k : Mark → Int) (row : List Mark) : 0 ≤ cross k k row := by
  induction row with
  | nil => simp [cross, total]
  | cons a l ih =>
    rw [cross_cons]
    have := total_le (fun _ => 0 * 0) (fun p => (k a - k p) * (k a - k p)) l (fun p _ => by
      rcases Int.le_total 0 (k a - k p) with h | h
      · exact Int.mul_nonneg h h
      · exact Int.mul_nonneg_of_nonpos_of_nonpos h h)
    have z : total (fun _ : Mark => (0 * 0 : Int)) l = 0 := by rw [total_scale]; simp
    omega

theorem cross_self_pos (k : Mark → Int) (a b : Mark) (l : List Mark) (h : k a ≠ k b) : 0 < cross k k (a :: b :: l) := by
  rw [cross_cons, total_cons]
  have := cross_self_nonneg k (b :: l)
  have s : 0 < (k a - k b) * (k a - k b) := by
    rcases Int.lt_or_gt_of_ne (show k a - k b ≠ 0 by omega) with h | h
    · exact Int.mul_pos_of_neg_of_neg h h
    · exact Int.mul_pos h h
  have := total_le (fun _ => 0 * 0) (fun p => (k a - k p) * (k a - k p)) l (fun p _ => by
    rcases Int.le_total 0 (k a - k p) with h | h
    · exact Int.mul_nonneg h h
    · exact Int.mul_nonneg_of_nonpos_of_nonpos h h)
  have z : total (fun _ : Mark => (0 * 0 : Int)) l = 0 := by rw [total_scale]; simp
  omega

theorem below_pos (row : List Mark) (hl : 5 ≤ row.length) (h : row.Pairwise (fun p q => p.1 < q.1)) (c : Int) :
    0 < cross (fun p => p.1 - c) (fun p => p.1 - c) row := by
  match row, hl, h with
  | a :: b :: l, _, h =>
    have := (List.pairwise_cons.mp h).1 b (List.mem_cons_self ..)
    exact cross_self_pos _ a b l (by omega)

theorem le_nearest (c a b : Int) (hb : 0 < b) (h : c * b ≤ a) : c ≤ nearest a b := by
  unfold nearest
  rw [Int.le_ediv_iff_mul_le (by omega)]
  have : c * (2 * b) = 2 * (c * b) := by grind
  omega

/-- The spacing that the straight line gives is less than the one before by four tolerances at most. -/
theorem through_up {start d tol : Int} {xs : List Int} {row : List Mark} (ht : 0 ≤ tol) (h : Fits start d tol xs row)
    {s d' : Int} (e : through row = some (s, d')) : d - 2 * tol ≤ d' := by
  unfold through at e
  simp only at e
  split at e
  · simp at e
  · rename_i hl
    injection e with e
    injection e with _ e
    rw [← e]
    refine le_nearest _ _ _ (below_pos row (by omega) h.apart _) (cross_slope _ _ _ _ (by omega) _ ?_)
    obtain ⟨c, hc⟩ := h.close
    intro p hp q hq
    have a := (hc p hp).1
    have b := (hc q hq).1
    unfold Within at a b
    have : d * (p.1 + c) - d * (q.1 + c) = d * (p.1 - (row.headD (0, 0)).1 - (q.1 - (row.headD (0, 0)).1)) := by grind
    omega

/-! ## What a row is -/

/-- The first line's place, in the row's own count. -/
def zeroth (row : List Mark) : Int := (row.headD (0, 0)).1

/-- The places are at least three tolerances apart; the lines are given ones in order, each on a later place than the
one before, and each within the tolerance of its own place, counted from the one at `start`. No given line is nearer to
that place, and none as near is lower. -/
structure Sound (tol : Int) (xs : List Int) (b : Row) : Prop where
  wide : 3 * tol ≤ b.d
  given : (b.row.map Prod.snd).Sublist xs
  apart : b.row.Pairwise (fun p q => p.1 < q.1)
  close : ∀ p ∈ b.row, Within tol (b.start + b.d * (p.1 - zeroth b.row)) p.2
  nearest : ∀ p ∈ b.row, ∀ x ∈ xs, Within tol (b.start + b.d * (p.1 - zeroth b.row)) x →
    NearestLower (b.start + b.d * (p.1 - zeroth b.row)) p.2 x

/-- The place under a line is the one it is counted on. -/
theorem under_is_place {s d tol x k : Int} (hd : 2 * tol < d) (h : x - (s + d * k) ≤ tol ∧ s + d * k - x ≤ tol) :
    under s d tol x = s + d * k := by
  unfold under
  rw [show x - s + tol = (x - (s + d * k) + tol) + d * k by omega, Int.add_mul_emod_self_left,
    Int.emod_eq_of_lt (by omega) (by omega)]
  omega

theorem settle_sound {tol g a : Int} {xs : List Int} {r : Row} (ht : 0 < tol) (hx : xs.Pairwise (· < ·))
    (hg : 9 * tol ≤ g) (h : settle tol xs (near a g (2 * tol) xs) = some r) : Sound tol xs r := by
  unfold settle at h
  split at h
  · simp at h
  · rename_i s d e1
    have d1 := through_up (by omega) (near_fits a g (2 * tol) xs (by omega) hx) e1
    split at h
    · simp at h
    · rename_i s' d' e2
      have d2 := through_up (by omega) (near_fits s d tol xs (by omega) hx) e2
      have f := near_fits s' d' tol xs (by omega) hx
      injection h with h
      subst h
      obtain ⟨c, hc⟩ := f.close
      have at' : ∀ p ∈ near s' d' tol xs, under s' d' tol ((near s' d' tol xs).headD (0, 0)).2 +
          d' * (p.1 - zeroth (near s' d' tol xs)) = s' + d' * (p.1 + c) := ?_
      · exact ⟨by simp only; omega, f.given, f.apart, fun p hp => by simp only; rw [at' p hp]; exact (hc p hp).1,
          fun p hp => by simp only; rw [at' p hp]; exact (hc p hp).2 (by omega)⟩
      intro p hp
      have head : (near s' d' tol xs).headD (0, 0) ∈ near s' d' tol xs := by
        cases hl : near s' d' tol xs with
        | nil => rw [hl] at hp; simp at hp
        | cons a l => simp
      rw [under_is_place (by omega) (hc _ head).1]
      unfold zeroth
      grind

theorem foldl_keeps {α β : Type} (P : β → Prop) (f : β → α → β) (l : List α) (hf : ∀ a ∈ l, ∀ b, P b → P (f b a)) :
    ∀ b, P b → P (l.foldl f b) := by
  induction l with
  | nil => exact fun _ h => h
  | cons a l ih =>
    exact fun b h => ih (fun a ha => hf a (List.mem_cons_of_mem _ ha)) _ (hf a (List.mem_cons_self ..) b h)

/-- Nothing so far, or a row. -/
def Kept (tol : Int) (rasters xs : List Int) (b : Row) : Prop :=
  b = nothing ∨ Sound tol xs b ∧ isRow b.d tol rasters b.row xs.length = true

theorem guess_wide {tol : Int} {xs : List Int} {b : Row} {p : Nat × Nat} {m : Nat} (h : m ∈ tries tol xs b p) :
    9 * tol ≤ guess xs p.1 p.2 m := by
  unfold tries stepsBetween at h
  simp only [List.mem_filter, Bool.and_eq_true, decide_eq_true_eq] at h
  have : 5 ≤ crowd xs.length := by unfold crowd; omega
  exact le_nearest _ _ _ (by omega) h.2.2

theorem attempt_kept {tol : Int} {rasters xs : List Int} {i j least : Nat} {b : Row} {m : Nat} (ht : 0 < tol)
    (hx : xs.Pairwise (· < ·)) (hg : 9 * tol ≤ guess xs i j m) (h : Kept tol rasters xs b) :
    Kept tol rasters xs (attempt tol rasters xs i j least b m) := by
  unfold attempt
  split
  · unfold offer
    split
    · exact h
    · rename_i new hs
      unfold better
      split
      · rename_i hb
        exact Or.inr ⟨settle_sound ht hx hg hs, hb.2⟩
      · exact h
  · exact h

theorem fromPair_kept {tol : Int} {rasters xs : List Int} (ht : 0 < tol) (hx : xs.Pairwise (· < ·)) (b : Row)
    (p : Nat × Nat) (h : Kept tol rasters xs b) : Kept tol rasters xs (fromPair tol rasters xs b p) :=
  foldl_keeps _ _ _ (fun _ hm _ h => attempt_kept ht hx (guess_wide hm) h) _ h

theorem find_kept {tol : Int} {rasters xs : List Int} (ht : 0 < tol) (hx : xs.Pairwise (· < ·)) :
    Kept tol rasters xs (find tol rasters xs) :=
  foldl_keeps _ _ _ (fun p _ b h => fromPair_kept ht hx b p h) _ (Or.inl rfl)

/-- The lines of the answer are lines that were given, in their order, each within the tolerance of its own place:
so many spacings from `start` as its place is from the first. -/
theorem find_fits {tol : Int} {rasters xs : List Int} (ht : 0 < tol) (hx : xs.Pairwise (· < ·)) :
    ((find tol rasters xs).row.map Prod.snd).Sublist xs ∧ ∀ p ∈ (find tol rasters xs).row,
      Within tol ((find tol rasters xs).start + (find tol rasters xs).d * (p.1 - zeroth (find tol rasters xs).row)) p.2 := by
  rcases find_kept (rasters := rasters) ht hx with h | h
  · rw [h]; exact ⟨List.nil_sublist _, by simp [nothing]⟩
  · exact ⟨h.1.given, h.1.close⟩

/-- Of the given lines within the tolerance of a place of the row, the one marked there is the nearest, of two as near
the lower. -/
theorem find_nearest_lower {tol : Int} {rasters xs : List Int} (ht : 0 < tol) (hx : xs.Pairwise (· < ·)) :
    ∀ p ∈ (find tol rasters xs).row, ∀ x ∈ xs,
      Within tol ((find tol rasters xs).start + (find tol rasters xs).d * (p.1 - zeroth (find tol rasters xs).row)) x →
      NearestLower ((find tol rasters xs).start + (find tol rasters xs).d * (p.1 - zeroth (find tol rasters xs).row))
        p.2 x := by
  rcases find_kept (rasters := rasters) ht hx with h | h
  · rw [h]; simp [nothing]
  · exact h.1.nearest

/-- Where there is a row its spacing is three tolerances at least, and so above 0. -/
theorem find_spacing_pos {tol : Int} {rasters xs : List Int} (ht : 0 < tol) (hx : xs.Pairwise (· < ·))
    (h : (find tol rasters xs).row ≠ []) :
    3 * tol ≤ (find tol rasters xs).d ∧ 0 < (find tol rasters xs).d := by
  rcases find_kept (rasters := rasters) ht hx with e | e
  · rw [e] at h; exact absurd rfl h
  · have := e.1.wide; omega

/-- Where there is a row, its lines stand on places that are all different, each later than the one before; there are
as many of them as a row of that spacing needs, and they are four of every five from the first to the last. -/
theorem find_distinct_occupancy {tol : Int} {rasters xs : List Int} (ht : 0 < tol) (hx : xs.Pairwise (· < ·))
    (h : (find tol rasters xs).row ≠ []) :
    ((find tol rasters xs).row.map Prod.fst).Pairwise (· < ·) ∧
      needed (find tol rasters xs).d tol xs.length ≤ ((find tol rasters xs).row.map Prod.fst).length ∧
      4 * span (find tol rasters xs).row ≤ 5 * (((find tol rasters xs).row.map Prod.fst).length : Int) := by
  rcases find_kept (rasters := rasters) ht hx with e | e
  · rw [e] at h; exact absurd rfl h
  · have := e.2
    simp only [isRow, Bool.and_eq_true, decide_eq_true_eq] at this
    rw [List.pairwise_map, List.length_map]
    exact ⟨e.1.apart, this.1.1, this.1.2⟩

/-- A row follows none of the rasters. -/
theorem find_on_no_raster {tol : Int} {rasters xs : List Int} (ht : 0 < tol) (hx : xs.Pairwise (· < ·))
    (h : (find tol rasters xs).row ≠ []) :
    ∀ r ∈ rasters, onRaster r tol ((find tol rasters xs).row.map Prod.snd) = false := by
  rcases find_kept (rasters := rasters) ht hx with e | e
  · rw [e] at h; exact absurd rfl h
  · have := e.2
    simp only [isRow, Bool.and_eq_true, Bool.not_eq_true', List.any_eq_false] at this
    exact fun r hr => by simpa using this.2 r hr

/-- Five places at least, a sixth of all lines in view and four, and seven where the places stand close. -/
theorem needed_at_least (d tol : Int) (n : Nat) :
    5 ≤ needed d tol n ∧ n + 24 ≤ 6 * needed d tol n ∧ (d < 20 * tol → 7 ≤ needed d tol n) := by
  unfold needed crowd
  split <;> omega

/-- More lines in view never ask for fewer. -/
theorem needed_grows (d tol : Int) {few many : Nat} (h : few ≤ many) : needed d tol few ≤ needed d tol many := by
  unfold needed crowd
  split <;> omega

/-- Of fewer than five lines nothing is marked. -/
theorem few_are_none {tol : Int} {rasters xs : List Int} (ht : 0 < tol) (hx : xs.Pairwise (· < ·))
    (h : xs.length < 5) : (find tol rasters xs).row = [] := by
  false_or_by_contra
  rename_i hn
  have a := (find_distinct_occupancy ht hx hn).2.1
  have b := (needed_at_least (find tol rasters xs).d tol xs.length).1
  have c := (find_fits (rasters := rasters) ht hx).1.length_le
  rw [List.length_map] at a c
  omega

/-! ## Channels are no row -/

/-- Two lines, each within half the tolerance of a channel, stand as channels do. -/
theorem channels_apart (r tol c k l e f : Int) (hr : 0 < r) (he : 2 * e ≤ tol ∧ -tol ≤ 2 * e)
    (hf : 2 * f ≤ tol ∧ -tol ≤ 2 * f) : onPlace (c + r * k + e) r tol (c + r * l + f) = true := by
  unfold onPlace
  rw [decide_eq_true_eq, show c + r * l + f - (c + r * k + e) + tol = (f - e + tol) + r * (l - k) by
    rw [Int.mul_sub]; omega, Int.add_mul_emod_self_left]
  by_cases h : f - e + tol < r
  · rw [Int.emod_eq_of_lt (by omega) h]; omega
  · have := Int.emod_lt_of_pos (f - e + tol) hr; omega

/-- Lines on the channels of a raster, each to within half the tolerance, are never marked, however many, whichever
channels they are and wherever the raster begins. -/
theorem channels_are_none {tol r : Int} (c : Int) {rasters xs : List Int} (ht : 0 < tol) (hx : xs.Pairwise (· < ·))
    (hr : 0 < r) (hm : r ∈ rasters) (h : ∀ x ∈ xs, ∃ k e : Int, x = c + r * k + e ∧ 2 * e ≤ tol ∧ -tol ≤ 2 * e) :
    (find tol rasters xs).row = [] := by
  false_or_by_contra
  rename_i hn
  have no := find_on_no_raster ht hx hn r hm
  have sub := (find_fits (rasters := rasters) ht hx).1.subset
  have yes : onRaster r tol ((find tol rasters xs).row.map Prod.snd) = true := by
    unfold onRaster
    rw [List.all_eq_true]
    intro x hx
    have hh : ((find tol rasters xs).row.map Prod.snd).headD 0 ∈ (find tol rasters xs).row.map Prod.snd := by
      cases hl : (find tol rasters xs).row with
      | nil => exact absurd hl hn
      | cons a l => simp
    obtain ⟨k, e, e1, e2⟩ := h _ (sub hh)
    obtain ⟨l, f, f1, f2⟩ := h _ (sub hx)
    rw [e1, f1]
    exact channels_apart r tol c k l e f hr e2 f2
  rw [no] at yes
  exact absurd yes (by simp)

/-! ## The steps, and what has been tried before -/

/-- `b` is at least as good as `a`: more lines, or as many and no narrower. -/
def AtLeast (b a : Row) : Prop := a.row.length < b.row.length ∨ a.row.length = b.row.length ∧ a.d ≤ b.d

/-- `b` is better than `a`: more lines, or as many and wider. -/
def Better (b a : Row) : Prop := a.row.length < b.row.length ∨ a.row.length = b.row.length ∧ a.d < b.d

theorem AtLeast.trans {a b c : Row} (h : AtLeast c b) (g : AtLeast b a) : AtLeast c a := by
  unfold AtLeast at *
  omega

/-- An offer changes nothing, or what it gives is better. -/
theorem offer_strict (tol : Int) (rasters : List Int) (n : Nat) (b : Row) (o : Option Row) :
    offer tol rasters n b o = b ∨ Better (offer tol rasters n b o) b := by
  unfold offer
  split
  · exact Or.inl rfl
  · unfold better
    split
    · rename_i h; exact Or.inr h.1
    · exact Or.inl rfl

theorem offer_at_least (tol : Int) (rasters : List Int) (n : Nat) (b : Row) (o : Option Row) :
    AtLeast (offer tol rasters n b o) b := by
  rcases offer_strict tol rasters n b o with h | h
  · rw [h]; exact Or.inr ⟨rfl, Int.le_refl _⟩
  · unfold Better at h; unfold AtLeast; omega

theorem attempt_strict (tol : Int) (rasters xs : List Int) (i j least : Nat) (b : Row) (m : Nat) :
    attempt tol rasters xs i j least b m = b ∨ Better (attempt tol rasters xs i j least b m) b := by
  unfold attempt
  split
  · exact offer_strict _ _ _ _ _
  · exact Or.inl rfl

theorem attempt_at_least (tol : Int) (rasters xs : List Int) (i j least : Nat) (b : Row) (m : Nat) :
    AtLeast (attempt tol rasters xs i j least b m) b := by
  unfold attempt
  split
  · exact offer_at_least _ _ _ _ _
  · exact Or.inr ⟨rfl, Int.le_refl _⟩

/-- What has fewer than five lines, or none, is no row, and the best so far stays. -/
theorem offer_short_eq_best {tol : Int} {rasters : List Int} {n : Nat} {best new : Row} (h : new.row.length < 5) :
    offer tol rasters n best (some new) = best := by
  unfold offer better
  simp only
  split
  · rename_i hc
    have hr := hc.2
    simp only [isRow, Bool.and_eq_true, decide_eq_true_eq] at hr
    have := (needed_at_least new.d tol n).1
    omega
  · rfl

/-- What changed nothing once, or was taken, changes nothing later, when the best row is at least as good. -/
theorem again_is_nothing {tol : Int} {rasters : List Int} {n : Nat} {before later : Row} {o : Option Row}
    (h : AtLeast later (offer tol rasters n before o)) : offer tol rasters n later o = later := by
  cases o with
  | none => rfl
  | some new =>
    unfold offer better AtLeast at *
    simp only at *
    split
    · rename_i hc
      split at h
      · omega
      · rename_i hn
        exact absurd ⟨by omega, hc.2⟩ hn
    · rfl

/-- What the script carries along: its steps, the newest first, and what it has tried: spacings from a lower line, and
lines on places. -/
structure Memo where
  steps : List Row
  guessed : List (Nat × Int)
  tried : List (List Mark)

def Memo.best (s : Memo) : Row := s.steps.headD nothing

/-- One guess as the script makes it: passed over when the spacing was tried from this line, or the lines it finds were
tried on these places. A better row is a new step. -/
def attemptMemo (tol : Int) (rasters xs : List Int) (i j least : Nat) (s : Memo) (m : Nat) : Memo :=
  let g := guess xs i j m
  if enough tol xs i j least m = false ∨ (i, g) ∈ s.guessed then s
  else
    let row := near (xs.getD i 0) g (2 * tol) xs
    if row ∈ s.tried then { s with guessed := (i, g) :: s.guessed }
    else
      let new := offer tol rasters xs.length s.best (settle tol xs row)
      ⟨if new = s.best then s.steps else new :: s.steps, (i, g) :: s.guessed, row :: s.tried⟩

def fromPairMemo (tol : Int) (rasters xs : List Int) (s : Memo) (p : Nat × Nat) : Memo :=
  (tries tol xs s.best p).foldl (attemptMemo tol rasters xs p.1 p.2 (max (crowd xs.length) s.best.row.length)) s

/-- The search as the script does it, with its steps. -/
def findMemo (tol : Int) (rasters xs : List Int) : Memo :=
  (pairs xs.length).foldl (fromPairMemo tol rasters xs) ⟨[], [], []⟩

/-- The script's state stands for the plain search's best row: what it has tried changes nothing any more, and each
step is better than the one before it. -/
structure Same (tol : Int) (rasters xs : List Int) (b : Row) (s : Memo) : Prop where
  best : s.best = b
  guessed : ∀ q ∈ s.guessed,
    offer tol rasters xs.length b (settle tol xs (near (xs.getD q.1 0) q.2 (2 * tol) xs)) = b
  tried : ∀ row ∈ s.tried, offer tol rasters xs.length b (settle tol xs row) = b
  rising : (s.steps ++ [nothing]).Pairwise Better

theorem Better.trans {a b c : Row} (h : Better c b) (g : Better b a) : Better c a := by
  unfold Better at *
  omega

theorem rising_cons {new : Row} {steps : List Row} (h : Better new (steps.headD nothing))
    (r : (steps ++ [nothing]).Pairwise Better) : (new :: steps ++ [nothing]).Pairwise Better := by
  rw [List.cons_append, List.pairwise_cons]
  refine ⟨?_, r⟩
  cases steps with
  | nil => intro b hb; simp at hb; subst hb; exact h
  | cons a l =>
    intro b hb
    rcases List.mem_cons.mp hb with rfl | hb
    · exact h
    · exact h.trans ((List.pairwise_cons.mp r).1 b hb)

theorem attempt_same (tol : Int) (rasters xs : List Int) (i j least m : Nat) {b : Row} {s : Memo}
    (h : Same tol rasters xs b s) :
    Same tol rasters xs (attempt tol rasters xs i j least b m) (attemptMemo tol rasters xs i j least s m) := by
  unfold attempt attemptMemo
  simp only
  by_cases he : enough tol xs i j least m = true
  · rw [ite_eq_left he]
    by_cases hg : (i, guess xs i j m) ∈ s.guessed
    · rw [ite_eq_left (Or.inr hg), h.guessed _ hg]; exact h
    · rw [ite_eq_right (by simp [he, hg])]
      by_cases ht : near (xs.getD i 0) (guess xs i j m) (2 * tol) xs ∈ s.tried
      · rw [ite_eq_left ht, h.tried _ ht]
        refine ⟨h.best, ?_, h.tried, h.rising⟩
        intro q hq
        rcases List.mem_cons.mp hq with rfl | hq
        · exact h.tried _ ht
        · exact h.guessed q hq
      · rw [ite_eq_right ht, h.best]
        have up := offer_at_least tol rasters xs.length b
          (settle tol xs (near (xs.getD i 0) (guess xs i j m) (2 * tol) xs))
        have self : AtLeast (offer tol rasters xs.length b
            (settle tol xs (near (xs.getD i 0) (guess xs i j m) (2 * tol) xs))) _ := Or.inr ⟨rfl, Int.le_refl _⟩
        refine ⟨?_, ?_, ?_, ?_⟩
        · unfold Memo.best
          simp only
          split
          · rename_i e; rw [e]; exact h.best
          · rfl
        · intro q hq
          rcases List.mem_cons.mp hq with rfl | hq
          · exact again_is_nothing self
          · exact again_is_nothing (before := b) (by rw [h.guessed q hq]; exact up)
        · intro q hq
          rcases List.mem_cons.mp hq with rfl | hq
          · exact again_is_nothing self
          · exact again_is_nothing (before := b) (by rw [h.tried q hq]; exact up)
        · simp only
          split
          · exact h.rising
          · rename_i hn
            refine rising_cons ?_ h.rising
            rw [show s.steps.headD nothing = b from h.best]
            exact (offer_strict _ _ _ _ _).resolve_left hn
  · rw [ite_eq_right he, ite_eq_left (Or.inl (by simpa using he))]
    exact h

theorem foldl_pairs {α β γ : Type} (R : β → γ → Prop) (f : β → α → β) (g : γ → α → γ) (l : List α)
    (hf : ∀ a ∈ l, ∀ b b', R b b' → R (f b a) (g b' a)) : ∀ b b', R b b' → R (l.foldl f b) (l.foldl g b') := by
  induction l with
  | nil => exact fun _ _ h => h
  | cons a l ih =>
    intro b b' h
    exact ih (fun a ha => hf a (List.mem_cons_of_mem _ ha)) _ _ (hf a (List.mem_cons_self ..) _ _ h)

theorem find_same (tol : Int) (rasters xs : List Int) :
    Same tol rasters xs (find tol rasters xs) (findMemo tol rasters xs) := by
  refine foldl_pairs (Same tol rasters xs) _ _ _ ?_ _ _ ⟨rfl, by simp, by simp, by simp⟩
  intro p _ b s h
  unfold fromPair fromPairMemo
  rw [h.best]
  exact foldl_pairs (Same tol rasters xs) _ _ _ (fun m _ b s h => attempt_same tol rasters xs p.1 p.2 _ m h) _ _ h

/-- Passing over what was tried changes no answer: the last step is what the plain search finds. -/
theorem cached_find_eq_find (tol : Int) (rasters xs : List Int) :
    (findMemo tol rasters xs).steps.headD nothing = find tol rasters xs := (find_same tol rasters xs).best

/-- Every step takes more places than the one before it, or as many wider ones, and the first is better than nothing. -/
theorem find_steps_rise (tol : Int) (rasters xs : List Int) :
    ((findMemo tol rasters xs).steps ++ [nothing]).Pairwise Better := (find_same tol rasters xs).rising

/-! ## An error of the receiver's own changes no answer -/

/-- A line `e` higher, on the same place. -/
def up (e : Int) (p : Mark) : Mark := (p.1, p.2 + e)

/-- The same row, `e` higher. -/
structure Shifted (e : Int) (b b' : Row) : Prop where
  spacing : b'.d = b.d
  lines : b'.row = b.row.map (up e)
  first : b.row ≠ [] → b'.start = b.start + e

theorem onPlace_shift (start d tol x e : Int) : onPlace (start + e) d tol (x + e) = onPlace start d tol x := by
  unfold onPlace
  rw [show x + e - (start + e) = x - start by omega]

theorem placeOf_shift (start d tol x e : Int) : placeOf (start + e) d tol (x + e) = placeOf start d tol x := by
  unfold placeOf
  rw [show x + e - (start + e) = x - start by omega]

theorem getD_shift (row : List Int) (e : Int) {i : Nat} (h : i < row.length) :
    (row.map (· + e)).getD i 0 = row.getD i 0 + e := by
  simp [List.getD, h]

theorem getD_up (row : List Mark) (e : Int) {i : Nat} (h : i < row.length) :
    ((row.map (up e)).getD i (0, 0)).2 = (row.getD i (0, 0)).2 + e := by
  simp [List.getD, h, up]

theorem span_shift (e : Int) (row : List Mark) : span (row.map (up e)) = span row := by
  cases row with
  | nil => rfl
  | cons a l =>
    unfold span
    rw [List.getLastD_eq_getLast?, List.getLastD_eq_getLast?, List.getLast?_map,
      List.getLast?_eq_some_getLast (List.cons_ne_nil a l)]
    simp [up]

theorem trim_shift (e : Int) (n : Nat) (row : List Mark) : trim n (row.map (up e)) = (trim n row).map (up e) := by
  induction n generalizing row with
  | zero => rfl
  | succ n ih =>
    unfold trim
    rw [span_shift, List.length_map]
    split
    · rename_i h
      have g : lowerGapWider (row.map (up e)) = lowerGapWider row := by
        unfold lowerGapWider
        rw [List.length_map, getD_up _ _ (by omega), getD_up _ _ (by omega), getD_up _ _ (by omega),
          getD_up _ _ (by omega)]
        apply decide_eq_decide.mpr
        omega
      rw [g, ← ih]
      congr 1
      split
      · exact List.map_tail.symm
      · exact List.map_dropLast.symm
    · rfl

theorem oneEach_shift (off off' : Int → Nat) (e : Int) (h : ∀ x, off' (x + e) = off x) (l : List Mark) :
    ∀ a, oneEach off' (up e a) (l.map (up e)) = (oneEach off a l).map (up e) := by
  induction l with
  | nil => exact fun _ => rfl
  | cons b l ih =>
    intro a
    rw [List.map_cons]
    unfold oneEach
    have h1 : off' (up e a).2 = off a.2 := h _
    have h2 : off' (up e b).2 = off b.2 := h _
    by_cases c : b.1 = a.1
    · rw [ite_eq_left c, ite_eq_left (show (up e b).1 = (up e a).1 from c), h1, h2]
      split
      · exact ih b
      · exact ih a
    · rw [ite_eq_right c, ite_eq_right (show ¬(up e b).1 = (up e a).1 from c), List.map_cons, ih b]

theorem near_shift (start d tol e : Int) (xs : List Int) :
    near (start + e) d tol (xs.map (· + e)) = (near start d tol xs).map (up e) := by
  unfold near
  have f : (xs.map (· + e)).filter (onPlace (start + e) d tol) = (xs.filter (onPlace start d tol)).map (· + e) := by
    rw [List.filter_map]
    congr 2
    funext x
    exact onPlace_shift start d tol x e
  rw [f]
  cases xs.filter (onPlace start d tol) with
  | nil => rfl
  | cons x l =>
    simp only [List.map_cons, List.length_map]
    rw [← trim_shift, ← oneEach_shift (offBy start d tol) (offBy (start + e) d tol) e (fun y => by
      unfold offBy; rw [show y + e - (start + e) = y - start by omega])]
    congr 2
    · simp [up, placeOf_shift]
    · rw [List.map_map, List.map_map]
      apply List.map_congr_left
      intro y _
      simp [up, placeOf_shift]

theorem total_up (f g : Mark → Int) (e : Int) (row : List Mark) (h : ∀ p, f (up e p) = g p) :
    total f (row.map (up e)) = total g row := by
  unfold total
  rw [List.map_map]
  congr 2
  funext p
  exact h p

theorem headD_up (row : List Mark) (e : Int) (h : row ≠ []) :
    (row.map (up e)).headD (0, 0) = up e (row.headD (0, 0)) := by
  cases row with
  | nil => exact absurd rfl h
  | cons a l => rfl

theorem through_shift (e : Int) (row : List Mark) :
    through (row.map (up e)) = (through row).map (fun l => (l.1 + e, l.2)) := by
  by_cases h : row = []
  · rw [h]; rfl
  · have k : ∀ p : Mark, (up e p).1 - (up e (row.headD (0, 0))).1 = p.1 - (row.headD (0, 0)).1 := fun _ => rfl
    have x : ∀ p : Mark, (up e p).2 - (up e (row.headD (0, 0))).2 = p.2 - (row.headD (0, 0)).2 := fun p => by
      unfold up; simp only; omega
    unfold through cross
    simp only [headD_up row e h, List.length_map]
    rw [total_up (fun p => p.2 - (up e (row.headD (0, 0))).2) _ e row x,
      total_up (fun p => p.1 - (up e (row.headD (0, 0))).1) _ e row k,
      total_up _ (fun p => (p.1 - (row.headD (0, 0)).1) * (p.1 - (row.headD (0, 0)).1)) e row (fun p => by rw [k]),
      total_up _ (fun p => (p.1 - (row.headD (0, 0)).1) * (p.2 - (row.headD (0, 0)).2)) e row (fun p => by rw [k, x])]
    split
    · rfl
    · simp only [Option.map_some, Option.some.injEq, Prod.mk.injEq, and_true]
      unfold up
      simp only
      omega

/-- Both find nothing, or the same row, `e` higher. -/
def BothShifted (e : Int) : Option Row → Option Row → Prop
  | none, none => True
  | some r, some r' => Shifted e r r'
  | _, _ => False

theorem settle_shift (tol e : Int) (xs : List Int) (row : List Mark) :
    BothShifted e (settle tol xs row) (settle tol (xs.map (· + e)) (row.map (up e))) := by
  unfold settle
  rw [through_shift]
  cases through row with
  | none => trivial
  | some l =>
    simp only [Option.map_some]
    rw [near_shift, through_shift]
    cases through (near l.1 l.2 tol xs) with
    | none => trivial
    | some l' =>
      simp only [Option.map_some]
      refine ⟨rfl, near_shift _ _ _ _ _, ?_⟩
      intro h
      simp only at h ⊢
      rw [near_shift, headD_up _ _ h]
      unfold under up
      simp only
      rw [show ∀ x : Int, x + e - (l'.1 + e) = x - l'.1 from fun x => by omega]
      omega

theorem onRaster_shift (r tol e : Int) (row : List Mark) :
    onRaster r tol ((row.map (up e)).map Prod.snd) = onRaster r tol (row.map Prod.snd) := by
  cases row with
  | nil => rfl
  | cons a l =>
    unfold onRaster
    simp only [List.map_cons, List.headD_cons, up]
    simp only [List.all_cons, List.all_map, onPlace_shift]
    congr 2
    funext p
    exact onPlace_shift _ _ _ _ _

theorem isRow_shift (d tol e : Int) (rasters : List Int) (row : List Mark) (n : Nat) :
    isRow d tol rasters (row.map (up e)) n = isRow d tol rasters row n := by
  unfold isRow
  simp only [span_shift, List.length_map, onRaster_shift]

theorem offer_shift (tol e : Int) (rasters : List Int) (n : Nat) {b b' : Row} {o o' : Option Row} (h : Shifted e b b')
    (ho : BothShifted e o o') : Shifted e (offer tol rasters n b o) (offer tol rasters n b' o') := by
  cases o with
  | none => cases o' with
    | none => exact h
    | some _ => exact ho.elim
  | some r => cases o' with
    | none => exact ho.elim
    | some r' =>
      have ho : Shifted e r r' := ho
      unfold offer better
      simp only
      rw [h.spacing, h.lines, ho.spacing, ho.lines, List.length_map, List.length_map, isRow_shift]
      split
      · exact ho
      · exact h

theorem fresh_shift (start d tol e : Int) (l : List Int) :
    ∀ last, fresh (start + e) d tol last (l.map (· + e)) = fresh start d tol last l := by
  induction l with
  | nil => exact fun _ => rfl
  | cons x l ih =>
    intro last
    rw [List.map_cons]
    unfold fresh
    rw [onPlace_shift, placeOf_shift, ih, ih]

theorem attempt_shift (tol e : Int) (rasters xs : List Int) (i j least m : Nat) (hi : i < xs.length)
    (hj : j < xs.length) (b b' : Row) (h : Shifted e b b') :
    Shifted e (attempt tol rasters xs i j least b m) (attempt tol rasters (xs.map (· + e)) i j least b' m) := by
  have g : guess (xs.map (· + e)) i j m = guess xs i j m := by
    unfold guess
    rw [getD_shift _ _ hi, getD_shift _ _ hj,
      show xs.getD j 0 + e - (xs.getD i 0 + e) = xs.getD j 0 - xs.getD i 0 by omega]
  have s : enough tol (xs.map (· + e)) i j least m = enough tol xs i j least m := by
    unfold enough
    rw [g, getD_shift _ _ hi, ← List.map_take, ← List.map_drop, fresh_shift]
  unfold attempt
  rw [s, g, getD_shift _ _ hi, near_shift, List.length_map]
  split
  · exact offer_shift tol e rasters _ h (settle_shift tol e xs _)
  · exact h

theorem mem_pairs {n : Nat} {p : Nat × Nat} (h : p ∈ pairs n) : p.1 < p.2 ∧ p.2 < n := by
  unfold pairs at h
  simp only [List.mem_flatMap, List.mem_range, List.mem_map, List.mem_filter, decide_eq_true_eq] at h
  obtain ⟨i, hi, j, ⟨hj, hij⟩, rfl⟩ := h
  exact ⟨hij, hj⟩

/-- A receiver that is off by `e` everywhere finds the same row on the same places, `e` higher, with the same spacing;
and where there is one its start is `e` higher. The script takes the first line off all of them before it begins. -/
theorem find_shift (tol e : Int) (rasters xs : List Int) :
    Shifted e (find tol rasters xs) (find tol rasters (xs.map (· + e))) := by
  unfold find
  rw [List.length_map]
  refine foldl_pairs (Shifted e) _ _ _ ?_ _ _ ⟨rfl, rfl, fun h => absurd rfl h⟩
  intro p hp b b' h
  have hm := mem_pairs hp
  unfold fromPair tries
  rw [getD_shift _ _ (show p.1 < xs.length by omega), getD_shift _ _ hm.2, h.lines, List.length_map, List.length_map,
    show xs.getD p.2 0 + e - (xs.getD p.1 0 + e) = xs.getD p.2 0 - xs.getD p.1 0 by omega]
  exact foldl_pairs (Shifted e) _ _ _
    (fun m _ b b' h => attempt_shift tol e rasters xs p.1 p.2 _ m (by omega) hm.2 b b' h) _ _ h

/-! ## A start moved by whole spacings is the same start -/

/-- The script takes every start modulo the spacing. The same lines stand near the places then, on places that count the
same from the first, so nothing that follows changes. -/
theorem near_start_mod (start d tol t : Int) (xs : List Int) (hd : d ≠ 0) :
    near (start + d * t) d tol xs = near start d tol xs := by
  have r : ∀ x, (x - (start + d * t) + tol) = (x - start + tol) + d * (-t) := fun x => by rw [Int.mul_neg]; omega
  have on : onPlace (start + d * t) d tol = onPlace start d tol := by
    funext x; unfold onPlace; rw [r, Int.add_mul_emod_self_left]
  have pl : ∀ x, placeOf (start + d * t) d tol x = placeOf start d tol x - t := fun x => by
    unfold placeOf; rw [r, Int.add_mul_ediv_left _ _ hd]; omega
  have of : offBy (start + d * t) d tol = offBy start d tol := by
    funext x; unfold offBy; rw [r, Int.add_mul_emod_self_left]
  unfold near
  rw [on, of]
  split
  · rfl
  · simp only [pl, show ∀ a b : Int, a - t - (b - t) = a - b from fun a b => by omega]

/-- And the place under a line is the same. -/
theorem under_start_mod (start d tol t x : Int) : under (start + d * t) d tol x = under start d tol x := by
  unfold under
  rw [show x - (start + d * t) + tol = (x - start + tol) + d * (-t) by rw [Int.mul_neg]; omega,
    Int.add_mul_emod_self_left]

/-! ## The plate's straight line is the same -/

/-- The plate's least squares: each line counts by how far it is from the place that the spacing before, `g`, gives it,
and not by where it stands, which keeps the numbers small. -/
def throughRest (g : Int) (row : List Mark) : Option (Int × Int) :=
  let first := row.headD (0, 0)
  let k := fun p : Mark => p.1 - first.1
  let e := fun p : Mark => p.2 - first.2 - (p.1 - first.1) * g
  let below := cross k k row
  let above := cross k e row
  if row.length < 5 then none
  else some (first.2 + nearest (total e row * below - above * total k row) (row.length * below), g + nearest above below)

theorem total_rest (k x : Mark → Int) (g : Int) (row : List Mark) :
    total (fun p => x p - k p * g) row = total x row - g * total k row := by
  induction row with
  | nil => simp [total]
  | cons a l ih => rw [total_cons, total_cons, total_cons, ih]; grind

theorem cross_rest (k x : Mark → Int) (g : Int) (row : List Mark) :
    cross k (fun p => x p - k p * g) row = cross k x row - g * cross k k row := by
  have : total (fun p => k p * (x p - k p * g)) row =
      total (fun p => k p * x p) row - g * total (fun p => k p * k p) row := by
    rw [← total_rest (fun p => k p * k p) (fun p => k p * x p)]
    congr 1
    funext p
    grind
  unfold cross
  rw [this, total_rest]
  grind

theorem nearest_less (a b g : Int) (hb : 0 < b) : g + nearest (a - g * b) b = nearest a b := by
  unfold nearest
  rw [show 2 * (a - g * b) + b = (2 * a + b) + 2 * b * (-g) by grind, Int.add_mul_ediv_left _ _ (by omega)]
  omega

/-- Whatever the spacing before, it gives the same start and spacing. -/
theorem through_rest (g : Int) (row : List Mark) (h : row.Pairwise (fun p q => p.1 < q.1)) :
    throughRest g row = through row := by
  unfold throughRest through
  simp only
  by_cases hl : row.length < 5
  · rw [ite_eq_left hl, ite_eq_left hl]
  · rw [ite_eq_right hl, ite_eq_right hl]
    have pos := below_pos row (by omega) h (row.headD (0, 0)).1
    rw [cross_rest (fun p => p.1 - (row.headD (0, 0)).1) (fun p => p.2 - (row.headD (0, 0)).2),
      total_rest (fun p => p.1 - (row.headD (0, 0)).1) (fun p => p.2 - (row.headD (0, 0)).2), nearest_less _ _ _ pos]
    congr 3
    congr 1
    grind

/-! ## An even row is found, whole, with some of its places empty -/

/-- A line exactly on each of the places `ks`. -/
def rowOn (c d : Int) (ks : List Int) : List Int := ks.map (fun k => c + d * k)

/-- The same lines with their places. -/
def marksOn (c d : Int) (ks : List Int) : List Mark := ks.map (fun k => (k, c + d * k))

theorem on_exact (c d tol k : Int) (ht : 0 ≤ tol) (hd : tol < d) :
    onPlace c d tol (c + d * k) = true ∧ placeOf c d tol (c + d * k) = k := by
  unfold onPlace placeOf
  rw [decide_eq_true_eq, show c + d * k - c + tol = tol + d * k by omega, Int.add_mul_emod_self_left,
    Int.emod_eq_of_lt ht hd, Int.add_mul_ediv_left _ _ (by omega), Int.ediv_eq_zero_of_lt ht hd]
  omega

theorem getD_last (f : Int → Int) (l : List Int) : ∀ a, ((a :: l).map f).getD l.length 0 = f (l.getLastD a) := by
  induction l with
  | nil => intro a; simp
  | cons b l ih => intro a; rw [List.map_cons, List.length_cons, List.getD_cons_succ, ih b, List.getLastD_cons]

theorem span_on (c d : Int) (l : List Int) : span (marksOn c d (0 :: l)) = l.getLastD 0 + 1 := by
  have : ∀ (a : Int) (z : Mark), ((marksOn c d (a :: l)).getLastD z).1 = l.getLastD a := by
    induction l with
    | nil => intro a z; rfl
    | cons b l ih =>
      intro a z
      rw [List.getLastD_cons, ← ih b (a, c + d * a)]
      rfl
  unfold span
  rw [this]
  simp [marksOn]

theorem near_on (c d tol : Int) (l : List Int) (ht : 0 ≤ tol) (hd : tol < d) (up : (0 :: l).Pairwise (· < ·))
    (full : 4 * (l.getLastD 0 + 1) ≤ 5 * ((l.length : Int) + 1)) :
    near c d tol (rowOn c d (0 :: l)) = marksOn c d (0 :: l) := by
  have all : (rowOn c d (0 :: l)).filter (onPlace c d tol) = rowOn c d (0 :: l) := by
    rw [List.filter_eq_self]
    intro x hx
    obtain ⟨k, _, rfl⟩ := List.mem_map.mp hx
    exact (on_exact c d tol k ht hd).1
  unfold near
  rw [all]
  unfold rowOn
  simp only [List.map_cons, List.length_map, List.map_map]
  have marks : ((placeOf c d tol (c + d * 0) - placeOf c d tol (c + d * 0), c + d * 0) : Mark) ::
      l.map ((fun y => (placeOf c d tol y - placeOf c d tol (c + d * 0), y)) ∘ fun k => c + d * k) =
        marksOn c d (0 :: l) := by
    unfold marksOn
    rw [List.map_cons]
    congr 1
    · rw [Int.sub_self]
    · apply List.map_congr_left
      intro k _
      simp only [Function.comp_apply]
      rw [(on_exact c d tol k ht hd).2, (on_exact c d tol 0 ht hd).2, Int.sub_zero]
  rw [oneEach_same, marks]
  · unfold trim
    rw [span_on, ite_eq_right]
    unfold marksOn
    rw [List.length_map, List.length_cons]
    push_cast
    omega
  · rw [marks]
    unfold marksOn
    rw [List.pairwise_map]
    exact up

theorem nearest_exact (a b : Int) (hb : 0 < b) : nearest (a * b) b = a := by
  unfold nearest
  rw [show 2 * (a * b) + b = b + 2 * b * a by grind, Int.add_mul_ediv_left _ _ (by omega),
    Int.ediv_eq_zero_of_lt (by omega) (by omega)]
  omega

/-- The straight line through lines that stand exactly on their places is the row's own: its start and its spacing. -/
theorem through_on (c d : Int) (l : List Int) (hn : 4 ≤ l.length) (up : (0 :: l).Pairwise (· < ·)) :
    through (marksOn c d (0 :: l)) = some (c, d) := by
  have pos := below_pos (marksOn c d (0 :: l)) (by simp [marksOn]; omega)
    (by unfold marksOn; rw [List.pairwise_map]; exact up) 0
  have x : total (fun p : Mark => p.2 - (c + d * 0)) (marksOn c d (0 :: l)) =
      d * total (fun p : Mark => p.1 - 0) (marksOn c d (0 :: l)) := by
    unfold total marksOn
    rw [List.map_map, List.map_map]
    induction (0 :: l) with
    | nil => simp
    | cons a l ih => simp only [List.map_cons, List.sum_cons, Function.comp_apply, ih, Int.mul_add]; grind
  have kx : total (fun p : Mark => (p.1 - 0) * (p.2 - (c + d * 0))) (marksOn c d (0 :: l)) =
      d * total (fun p : Mark => (p.1 - 0) * (p.1 - 0)) (marksOn c d (0 :: l)) := by
    unfold total marksOn
    rw [List.map_map, List.map_map]
    induction (0 :: l) with
    | nil => simp
    | cons a l ih => simp only [List.map_cons, List.sum_cons, Function.comp_apply, ih, Int.mul_add]; grind
  have len : (marksOn c d (0 :: l)).length = l.length + 1 := by simp [marksOn]
  unfold cross at pos
  unfold through cross
  simp only [show (marksOn c d (0 :: l)).headD (0, 0) = (0, c + d * 0) from rfl, x, kx]
  rw [ite_eq_right (by omega)]
  have hl : (0 : Int) < ((marksOn c d (0 :: l)).length : Int) := by omega
  generalize total (fun p : Mark => (p.1 - 0) * (p.1 - 0)) (marksOn c d (0 :: l)) = q at *
  generalize total (fun p : Mark => p.1 - 0) (marksOn c d (0 :: l)) = s at *
  generalize ((marksOn c d (0 :: l)).length : Int) = n at *
  rw [show n * (d * q) - s * (d * s) = d * (n * q - s * s) by grind, nearest_exact _ _ pos,
    show d * s * (n * q - s * s) - d * (n * q - s * s) * s = 0 * (n * (n * q - s * s)) by grind,
    nearest_exact _ _ (Int.mul_pos hl pos)]
  simp

theorem fresh_on (c d tol : Int) (ht : 0 ≤ tol) (hd : tol < d) (l : List Int) :
    ∀ last, (last :: l).Pairwise (· < ·) → fresh c d tol last (rowOn c d l) = l.length := by
  induction l with
  | nil => exact fun _ _ => rfl
  | cons k l ih =>
    intro last h
    have hk := on_exact c d tol k ht hd
    have := (List.pairwise_cons.mp h).1 k (List.mem_cons_self ..)
    unfold rowOn
    rw [List.map_cons]
    unfold fresh
    rw [hk.2, ite_eq_left ⟨hk.1, by omega⟩]
    have := ih k (List.pairwise_cons.mp h).2
    unfold rowOn at this
    rw [this, List.length_cons]

theorem length_le_last (l : List Int) : ∀ a, (a :: l).Pairwise (· < ·) → a + l.length ≤ l.getLastD a := by
  induction l with
  | nil => intro a _; simp
  | cons b l ih =>
    intro a h
    have := ih b (List.pairwise_cons.mp h).2
    have := (List.pairwise_cons.mp h).1 b (List.mem_cons_self ..)
    rw [List.getLastD_cons, List.length_cons]
    push_cast
    omega

theorem foldl_at_least {α : Type} (f : Row → α → Row) (hf : ∀ b a, AtLeast (f b a) b) (l : List α) :
    ∀ b, AtLeast (l.foldl f b) b := by
  induction l with
  | nil => exact fun _ => Or.inr ⟨rfl, Int.le_refl _⟩
  | cons a l ih => exact fun b => (ih _).trans (hf b a)

/-- Where one step gives something as good as `t` whatever was best before, the whole fold does. -/
theorem foldl_reaches {α : Type} (P : Row → Prop) (f : Row → α → Row) (t : Row) (hP : ∀ b a, P b → P (f b a))
    (hf : ∀ b a, AtLeast (f b a) b) (a : α) (ha : ∀ b, P b → AtLeast (f b a) t) (l : List α)
    (hl : a ∈ l) : ∀ b, P b → AtLeast (l.foldl f b) t := by
  induction l with
  | nil => simp at hl
  | cons x l ih =>
    intro b hb
    rcases List.mem_cons.mp hl with rfl | h
    · exact (foldl_at_least f hf l _).trans (ha b hb)
    · exact ih h _ (hP b x hb)

/-- Lines that stand exactly on places nine tolerances apart or more, with four of five places taken, as many as a row
needs, and on no raster, are marked, every one, when nothing else is in view. The spacing named is no smaller than
the true one. -/
theorem gapped_even_row_is_found (c d tol : Int) (rasters l : List Int) (ht : 0 < tol) (hd : 9 * tol ≤ d)
    (up : (0 :: l).Pairwise (· < ·)) (full : 4 * (l.getLastD 0 + 1) ≤ 5 * ((l.length : Int) + 1))
    (hn : needed d tol (l.length + 1) ≤ l.length + 1)
    (hr : ∀ r ∈ rasters, onRaster r tol (rowOn c d (0 :: l)) = false) :
    (find tol rasters (rowOn c d (0 :: l))).row.map Prod.snd = rowOn c d (0 :: l) ∧
      d ≤ (find tol rasters (rowOn c d (0 :: l))).d := by
  have five := (needed_at_least d tol (l.length + 1)).1
  have cr : crowd (l.length + 1) ≤ l.length + 1 := by unfold needed crowd at *; split at hn <;> omega
  have len : (rowOn c d (0 :: l)).length = l.length + 1 := by simp [rowOn]
  have sorted : (rowOn c d (0 :: l)).Pairwise (· < ·) := by
    unfold rowOn
    rw [List.pairwise_map]
    exact up.imp (fun {a b} h => by
      have := Int.mul_lt_mul_of_pos_left h (show 0 < d by omega)
      omega)
  have last := length_le_last l 0 up
  have lines : (marksOn c d (0 :: l)).map Prod.snd = rowOn c d (0 :: l) := by
    unfold marksOn rowOn; rw [List.map_map]; rfl
  have mlen : (marksOn c d (0 :: l)).length = l.length + 1 := by simp [marksOn]
  have row : isRow d tol rasters (marksOn c d (0 :: l)) (l.length + 1) = true := by
    unfold isRow
    rw [span_on, mlen, lines]
    simp only [Bool.and_eq_true, decide_eq_true_eq, Bool.not_eq_true', List.any_eq_false]
    exact ⟨⟨hn, by push_cast; omega⟩, fun r h => by simp [hr r h]⟩
  have near1 := near_on c d (2 * tol) l (by omega) (by omega) up full
  have near2 := near_on c d tol l (by omega) (by omega) up full
  have thr := through_on c d l (by omega) up
  have set : ∃ s, settle tol (rowOn c d (0 :: l)) (marksOn c d (0 :: l)) = some ⟨s, d, marksOn c d (0 :: l)⟩ := by
    unfold settle
    rw [thr]
    simp only [near2, thr]
    exact ⟨_, rfl⟩
  obtain ⟨s, set⟩ := set
  have g0 : (rowOn c d (0 :: l)).getD 0 0 = c := by simp [rowOn]
  have g1 : (rowOn c d (0 :: l)).getD l.length 0 = c + d * l.getLastD 0 := getD_last _ l 0
  have steps : ((l.getLastD 0).toNat : Int) = l.getLastD 0 := Int.toNat_of_nonneg (by omega)
  have gs : guess (rowOn c d (0 :: l)) 0 l.length (l.getLastD 0).toNat = d := by
    unfold guess
    rw [g0, g1, steps, show c + d * l.getLastD 0 - c = d * l.getLastD 0 by omega]
    exact nearest_exact _ _ (by omega)
  have enough' : AtLeast (find tol rasters (rowOn c d (0 :: l))) ⟨s, d, marksOn c d (0 :: l)⟩ := by
    unfold find
    rw [len]
    refine foldl_reaches (Kept tol rasters (rowOn c d (0 :: l))) _ _ (fun b p => fromPair_kept ht sorted b p)
      (fun b p => foldl_at_least _ (fun b m => attempt_at_least tol rasters _ p.1 p.2 _ b m) _ b)
      (0, l.length) ?_ _ ?_ _ (Or.inl rfl)
    · intro b hb
      have short : b.row.length ≤ l.length + 1 := by
        rcases hb with h | h
        · rw [h]; exact Nat.zero_le _
        · have := h.1.given.length_le; rwa [List.length_map, len] at this
      unfold fromPair
      refine foldl_reaches (fun _ => True) _ _ (fun _ _ _ => trivial)
        (fun b m => attempt_at_least tol rasters _ 0 l.length _ b m) (l.getLastD 0).toNat ?_ _ ?_ _ trivial
      · intro b' _
        have pass : enough tol (rowOn c d (0 :: l)) 0 l.length
            (max (crowd (rowOn c d (0 :: l)).length) b.row.length) (l.getLastD 0).toNat = true := by
          unfold enough
          rw [gs, g0, len, decide_eq_true_eq, List.take_of_length_le (by omega)]
          rw [show (rowOn c d (0 :: l)).drop (0 + 1) = rowOn c d l from rfl,
            fresh_on c d (2 * tol) (by omega) (by omega) l 0 up]
          omega
        unfold attempt
        rw [pass, ite_eq_left rfl, gs, g0, near1, set, len]
        unfold offer better
        simp only
        split
        · exact Or.inr ⟨rfl, Int.le_refl _⟩
        · rename_i h
          rw [mlen] at h
          simp only [row, and_true] at h
          unfold AtLeast
          simp only [mlen]
          omega
      · unfold tries stepsBetween
        simp only [g0, g1, len]
        rw [List.mem_filter, List.mem_range]
        refine ⟨by omega, ?_⟩
        simp only [Bool.and_eq_true, decide_eq_true_eq]
        refine ⟨by omega, ?_⟩
        rw [steps, show c + d * l.getLastD 0 - c = d * l.getLastD 0 by omega]
        exact Int.mul_le_mul_of_nonneg_right hd (by omega)
    · unfold pairs
      simp only [List.mem_flatMap, List.mem_range, List.mem_map, List.mem_filter, decide_eq_true_eq]
      exact ⟨0, by omega, l.length, ⟨by omega, by omega⟩, rfl⟩
  have sub := (find_fits (rasters := rasters) ht sorted).1
  have long := sub.length_le
  rw [List.length_map, len] at long
  unfold AtLeast at enough'
  simp only [mlen] at enough'
  exact ⟨sub.eq_of_length_le (by rw [List.length_map, len]; omega), by omega⟩

/-- `n + 1` lines, one on every place. -/
def places (n : Nat) : List Int := (List.range (n + 1)).map (fun k : Nat => (k : Int))

/-- Lines `d` apart that all stand near places `w ≥ d` apart stand on different ones, so over the whole row the two
spacings part by no more than twice the tolerance. -/
theorem spacings_agree (c d start w tol : Int) (n : Nat) (hd : 2 * tol < d) (hw : d ≤ w)
    (h : ∀ k : Nat, k < n + 1 → ∃ a e : Int, c + d * (k : Int) = start + w * a + e ∧ e ≤ tol ∧ -tol ≤ e) :
    (n : Int) * (w - d) ≤ 2 * tol := by
  obtain ⟨a0, e0, h0, u0, l0⟩ := h 0 (by omega)
  have go : ∀ k : Nat, k < n + 1 → ∃ a e : Int, c + d * (k : Int) = start + w * a + e ∧ e ≤ tol ∧ -tol ≤ e ∧ a0 + k ≤ a := by
    intro k
    induction k with
    | zero => exact fun _ => ⟨a0, e0, h0, u0, l0, by omega⟩
    | succ k ih =>
      intro hk
      obtain ⟨a, e, h1, u1, l1, b1⟩ := ih (by omega)
      obtain ⟨a', e', h2, u2, l2⟩ := h (k + 1) hk
      refine ⟨a', e', h2, u2, l2, ?_⟩
      have up : 0 < w * (a' - a) := by
        have : d * ((k + 1 : Nat) : Int) = d * k + d := by push_cast; rw [Int.mul_add, Int.mul_one]
        rw [Int.mul_sub]; omega
      have := Int.pos_of_mul_pos_right up (by omega)
      push_cast; omega
  obtain ⟨a, e, h1, u1, l1, b1⟩ := go n (by omega)
  have : w * n ≤ w * (a - a0) := Int.mul_le_mul_of_nonneg_left (by omega) (by omega)
  rw [Int.mul_sub] at this
  rw [show (n : Int) * (w - d) = w * n - d * n by grind]
  simp only [Int.natCast_zero, Int.mul_zero] at h0
  omega

/-- A row with a line on every place is found whole, and over the whole row the spacing named and the true one part by
no more than twice the tolerance. -/
theorem even_row_is_found (c d tol : Int) (rasters : List Int) (n : Nat) (ht : 0 < tol) (hd : 9 * tol ≤ d)
    (hn : 4 ≤ n) (hc : 20 * tol ≤ d ∨ 6 ≤ n) (hr : ∀ r ∈ rasters, onRaster r tol (rowOn c d (places n)) = false) :
    (find tol rasters (rowOn c d (places n))).row.map Prod.snd = rowOn c d (places n) ∧
      d ≤ (find tol rasters (rowOn c d (places n))).d ∧
      (n : Int) * ((find tol rasters (rowOn c d (places n))).d - d) ≤ 2 * tol := by
  have sorted : (places n).Pairwise (· < ·) := by
    unfold places
    rw [List.pairwise_map]
    exact List.pairwise_lt_range.imp (fun {a b} h => by omega)
  obtain ⟨l, hl, len, last⟩ : ∃ l, places n = 0 :: l ∧ l.length = n ∧ l.getLastD 0 = n := by
    refine ⟨(List.range n).map (fun k : Nat => ((k + 1 : Nat) : Int)), ?_, by simp, ?_⟩
    · unfold places; rw [List.range_succ_eq_map]; simp [Function.comp_def]
    · obtain ⟨m, rfl⟩ : ∃ m, n = m + 1 := ⟨n - 1, by omega⟩
      simp [List.range_succ]
  have xs : (rowOn c d (places n)).Pairwise (· < ·) := by
    unfold rowOn
    rw [List.pairwise_map]
    exact sorted.imp (fun {a b} h => by
      have := Int.mul_lt_mul_of_pos_left h (show 0 < d by omega)
      omega)
  have whole := gapped_even_row_is_found c d tol rasters l ht hd (hl ▸ sorted) (by rw [last, len]; omega)
    (by rw [len]; unfold needed crowd; split <;> omega) (hl ▸ hr)
  rw [← hl] at whole
  refine ⟨whole.1, whole.2, ?_⟩
  refine spacings_agree c d ((find tol rasters (rowOn c d (places n))).start) _ tol n (by omega) whole.2 ?_
  intro k hk
  have mem : c + d * (k : Int) ∈ (find tol rasters (rowOn c d (places n))).row.map Prod.snd := by
    rw [whole.1]
    exact List.mem_map.mpr ⟨k, List.mem_map.mpr ⟨k, List.mem_range.mpr hk, rfl⟩, rfl⟩
  obtain ⟨p, hp, e⟩ := List.mem_map.mp mem
  have f := (find_fits (rasters := rasters) ht xs).2 p hp
  unfold Within at f
  refine ⟨p.1 - zeroth (find tol rasters (rowOn c d (places n))).row,
    p.2 - ((find tol rasters (rowOn c d (places n))).start + (find tol rasters (rowOn c d (places n))).d *
      (p.1 - zeroth (find tol rasters (rowOn c d (places n))).row)), ?_, f.1, by omega⟩
  rw [← e]
  omega

/-! ## The reference cases -/

/-- What a reference case states: the spacing, the first place, how many places lie from there to the last line's, and
the lines. -/
def Answers (tol : Int) (rasters xs : List Int) (spacing start count : Int) (row : List Int) : Prop :=
  (find tol rasters xs).d = spacing ∧ (find tol rasters xs).start = start ∧
    (find tol rasters xs).row.map Prod.snd = row ∧
      (if row = [] then 0 else span (find tol rasters xs).row) = count

end Algoglyph.EvenlySpacedLines
