/-!
# First-fit decreasing bin packing, in Lean 4

A model of `algorithm.rhai` on lists of natural numbers, in Lean 4 core (no Mathlib): the items are
put in descending order, and each goes into the first bin with room for it, or opens a new one. A
packing is described by the loads of its bins.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `descending_perm`, `descending_sorted`: the order packed is the items themselves, largest first.
- `firstFit_fits`: no bin holds more than the capacity, when every item fits a bin.
- `firstFit_sum`: the loads add up to the items' total, so nothing is lost or packed twice.
- `firstFit_overflow`: any two bins hold more than one capacity together; otherwise the later one's
  first item would have gone into the earlier.
- `volume_bound`: whatever the packing, its bins number at least the total over the capacity,
  rounded up; that is the lower bound the package reports.
- `at_most_twice`: first fit opens one bin at most, or fewer than twice as many as any packing of
  the same total, the best one included.
- The reference cases (`cases.lean`): the model opens the number of bins `cases.json` states, and
  its volume bound is the stated one.

Not proved:
- That `algorithm.rhai` computes this model: the script sorts positions with a merge sort and records
  each placement; the tests compare it with first fit decreasing re-run by the oracle.
- The sharper guarantee of first fit decreasing, 11/9 of the best packing and a constant: the bound
  here uses only that the bins overflow in pairs, and holds for first fit in any order.
- That the number of bins is the fewest possible. It is not, in general: `near-thirds` opens 4 bins
  where the volume bound is 3.
- The counts of comparisons and of fit tests.
-/

namespace Algoglyph.BinPacking

/-- An item put before the first smaller one, so equal items keep their order. -/
def insert (s : Nat) : List Nat → List Nat
  | [] => [s]
  | t :: l => if t ≤ s then s :: t :: l else t :: insert s l

/-- The items, largest first. -/
def descending : List Nat → List Nat
  | [] => []
  | s :: l => insert s (descending l)

/-- The item `s` into the first bin with room for it, or into a new one at the end. -/
def place (cap s : Nat) : List Nat → List Nat
  | [] => [s]
  | b :: l => if b + s ≤ cap then (b + s) :: l else b :: place cap s l

/-- The loads after every item is placed in turn. -/
def firstFit (cap : Nat) (items : List Nat) : List Nat :=
  items.foldl (fun loads s => place cap s loads) []

/-- First fit decreasing. -/
def pack (cap : Nat) (items : List Nat) : List Nat := firstFit cap (descending items)

/-- The fewest bins the total volume allows. -/
def volumeBound (cap : Nat) (items : List Nat) : Nat := (items.sum + cap - 1) / cap

/-! ## The order -/

theorem insert_perm (s : Nat) : ∀ l : List Nat, (insert s l).Perm (s :: l)
  | [] => .refl _
  | t :: l => by
    unfold insert
    split
    · exact .refl _
    · exact ((insert_perm s l).cons t).trans (List.Perm.swap s t l)

theorem descending_perm : ∀ l : List Nat, (descending l).Perm l
  | [] => .refl _
  | s :: l => (insert_perm s _).trans ((descending_perm l).cons s)

theorem insert_sorted {s : Nat} : ∀ {l : List Nat}, l.Pairwise (· ≥ ·) → (insert s l).Pairwise (· ≥ ·)
  | [], _ => List.pairwise_singleton _ s
  | t :: l, h => by
    have ⟨ht, hl⟩ := List.pairwise_cons.1 h
    unfold insert
    split
    · rename_i le
      refine List.pairwise_cons.2 ⟨fun x hx => ?_, h⟩
      rcases List.mem_cons.1 hx with rfl | hx
      · exact le
      · exact Nat.le_trans (ht x hx) le
    · rename_i lt
      refine List.pairwise_cons.2 ⟨fun x hx => ?_, insert_sorted hl⟩
      rcases List.mem_cons.1 ((insert_perm s l).mem_iff.1 hx) with rfl | hx
      · show x ≤ t; omega
      · exact ht x hx

theorem descending_sorted : ∀ l : List Nat, (descending l).Pairwise (· ≥ ·)
  | [] => .nil
  | _ :: l => insert_sorted (descending_sorted l)

/-! ## The bins -/

theorem place_fits {cap s : Nat} (hs : s ≤ cap) : ∀ {l : List Nat}, (∀ b ∈ l, b ≤ cap) →
    ∀ b ∈ place cap s l, b ≤ cap
  | [], _ => by simpa [place] using hs
  | b :: l, h => by
    have ⟨hb, hl⟩ := List.forall_mem_cons.1 h
    unfold place
    split
    · exact List.forall_mem_cons.2 ⟨by assumption, hl⟩
    · exact List.forall_mem_cons.2 ⟨hb, place_fits hs hl⟩

theorem place_sum (cap s : Nat) : ∀ l : List Nat, (place cap s l).sum = l.sum + s
  | [] => by simp [place]
  | b :: l => by
    unfold place
    split
    · simp only [List.sum_cons]; omega
    · simp only [List.sum_cons, place_sum cap s l]; omega

/-- After a placement each load is an old one, an old one grown, or the item alone, and then every
bin was too full for it. -/
theorem place_overflow {cap s : Nat} : ∀ {l : List Nat} {c : Nat}, (∀ b ∈ l, cap < c + b) →
    cap < c + s → ∀ b ∈ place cap s l, cap < c + b
  | [], c, _, hc => by simpa [place] using hc
  | b :: l, c, h, hc => by
    have ⟨hb, hl⟩ := List.forall_mem_cons.1 h
    unfold place
    split
    · exact List.forall_mem_cons.2 ⟨by omega, hl⟩
    · exact List.forall_mem_cons.2 ⟨hb, place_overflow hl hc⟩

theorem place_pairwise {cap s : Nat} : ∀ {l : List Nat}, l.Pairwise (fun a b => cap < a + b) →
    (place cap s l).Pairwise (fun a b => cap < a + b)
  | [], _ => List.pairwise_singleton _ s
  | b :: l, h => by
    have ⟨hb, hl⟩ := List.pairwise_cons.1 h
    unfold place
    split
    · exact List.pairwise_cons.2 ⟨fun x hx => by have := hb x hx; omega, hl⟩
    · exact List.pairwise_cons.2 ⟨place_overflow hb (by omega), place_pairwise hl⟩

/-- What holds of no bins and survives every placement holds of the packing. -/
theorem firstFit_induct {cap : Nat} {P : List Nat → Prop} {items : List Nat} (start : P [])
    (step : ∀ s ∈ items, ∀ l, P l → P (place cap s l)) : P (firstFit cap items) := by
  unfold firstFit
  suffices ∀ (items l : List Nat), (∀ s ∈ items, ∀ l, P l → P (place cap s l)) → P l →
      P (items.foldl (fun loads s => place cap s loads) l) from this items [] step start
  intro items
  induction items with
  | nil => intro l _ h; exact h
  | cons s items ih =>
    intro l st h
    exact ih _ (fun t ht => st t (List.mem_cons_of_mem _ ht)) (st s (List.mem_cons_self ..) l h)

theorem firstFit_fits {cap : Nat} {items : List Nat} (h : ∀ s ∈ items, s ≤ cap) :
    ∀ b ∈ firstFit cap items, b ≤ cap :=
  firstFit_induct (P := fun l => ∀ b ∈ l, b ≤ cap) (by simp) fun s hs _ hl => place_fits (h s hs) hl

theorem firstFit_sum (cap : Nat) (items : List Nat) : (firstFit cap items).sum = items.sum := by
  unfold firstFit
  suffices ∀ l : List Nat, (items.foldl (fun loads s => place cap s loads) l).sum =
      l.sum + items.sum by simpa using this []
  induction items with
  | nil => simp
  | cons s items ih => intro l; rw [List.foldl_cons, ih, place_sum, List.sum_cons]; omega

theorem firstFit_overflow (cap : Nat) (items : List Nat) :
    (firstFit cap items).Pairwise fun a b => cap < a + b :=
  firstFit_induct (P := List.Pairwise fun a b => cap < a + b) .nil fun _ _ _ hl => place_pairwise hl

/-! ## How many bins -/

theorem sum_le_bins {cap : Nat} : ∀ {l : List Nat}, (∀ b ∈ l, b ≤ cap) → l.sum ≤ l.length * cap
  | [], _ => by simp
  | b :: l, h => by
    have ⟨hb, hl⟩ := List.forall_mem_cons.1 h
    have := sum_le_bins hl
    rw [List.sum_cons, List.length_cons, Nat.succ_mul]
    omega

/-- Any packing `bins` of the items' total needs the volume bound. -/
theorem volume_bound {cap : Nat} (pos : 0 < cap) {items bins : List Nat}
    (fits : ∀ b ∈ bins, b ≤ cap) (all : bins.sum = items.sum) :
    volumeBound cap items ≤ bins.length := by
  have := sum_le_bins fits
  unfold volumeBound
  refine Nat.le_of_lt_succ ((Nat.div_lt_iff_lt_mul pos).2 ?_)
  rw [Nat.succ_mul]
  omega

/-- Bins that overflow in pairs hold a capacity for every two of them. -/
theorem half_full {cap : Nat} : ∀ {l : List Nat}, l.Pairwise (fun a b => cap < a + b) →
    l.length / 2 * cap + l.length / 2 ≤ l.sum
  | [], _ => by simp
  | [b], _ => by simp
  | a :: b :: l, h => by
    have ⟨ha, h'⟩ := List.pairwise_cons.1 h
    have := ha b (List.mem_cons_self ..)
    have ih := half_full (List.pairwise_cons.1 h').2
    have e : (a :: b :: l).length / 2 = l.length / 2 + 1 := by simp only [List.length_cons]; omega
    rw [e, Nat.succ_mul, List.sum_cons, List.sum_cons]
    omega

theorem at_most_twice {cap : Nat} {items bins : List Nat} (fits : ∀ b ∈ bins, b ≤ cap)
    (all : bins.sum = items.sum) :
    (firstFit cap items).length ≤ 1 ∨ (firstFit cap items).length < 2 * bins.length := by
  have low := half_full (firstFit_overflow cap items)
  rw [firstFit_sum, ← all] at low
  have high := sum_le_bins fits
  generalize (firstFit cap items).length = k at low ⊢
  by_cases one : k ≤ 1
  · exact .inl one
  · right
    have : k / 2 < bins.length := by
      refine Nat.lt_of_not_le fun ge => ?_
      have := Nat.mul_le_mul_right cap ge
      omega
    omega

/-- What an answer states: the bins first fit decreasing opens, and the volume bound. -/
def Answers (cap : Nat) (items : List Nat) (bins bound : Nat) : Prop :=
  (pack cap items).length = bins ∧ volumeBound cap items = bound

instance (cap : Nat) (items : List Nat) (bins bound : Nat) : Decidable (Answers cap items bins bound) :=
  inferInstanceAs (Decidable (_ ∧ _))

end Algoglyph.BinPacking
