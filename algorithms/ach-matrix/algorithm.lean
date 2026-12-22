/-!
# Analysis of competing hypotheses

The scoring and the ranking `fn check` rebuilds, in Lean 4 core (no Mathlib). An item of evidence is
a weight, in half units as the script counts it, and a rating for each hypothesis; `score` adds
the weight for every I (−1) and twice the weight for every II (−2). `place` is 1 plus the number of
hypotheses with a strictly lower score, and `position` the number that beat a hypothesis in a
pairwise comparison, a lower score or an equal one in an earlier column: the two numbers `fn check`
counts instead of sorting. Every theorem but the last two holds for any number of hypotheses, any
evidence and any ratings.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `score_perm`, `place_perm`: the order in which the evidence is weighed changes no score and no
  place.
- `place_alike`, `position_alike`: an item rated alike for every hypothesis changes no place and
  no position in the ranking.
- `place_add_against`: adding an item that contradicts a hypothesis at least as much as it
  contradicts any other never improves that hypothesis's place.
- `place_lower_rating`: lowering one hypothesis's rating in one item, the other ratings kept, never
  improves that hypothesis's place.
- `place_uncontradicted`: a hypothesis no item contradicts scores 0 and is in first place, the
  entry's claim about the true hypothesis when no evidence misleads.
- `position_lt`, `position_inj`: positions are below the number of hypotheses and no two
  hypotheses share one, so the positions `fn check` counts name one ranking and no other.
- `reference_scores`, `reference_ranking`: the reference request's scores (in half units),
  positions and places, by `decide`.

Not proved:
- That `algorithm.rhai` computes these definitions: no proof connects the script to this model. The
  script adds the scores row by row and ranks them with an insertion sort, and its `fn check`
  counts in floating point, exact for weights in steps of 0.5. The tests hold the script to the
  plate's functions and to an oracle of their own.
- The other numbers the result reports (`lead`, `diagnosticity`, `rated_alike`, `running`).
- That the least contradicted hypothesis is the true one: with misleading evidence it need not be.
-/

namespace Algoglyph.AchMatrix

/-- One item of evidence: its weight in half units and its rating of each hypothesis. -/
structure Item where
  weight : Nat
  rating : Nat → Int

/-- What a rating counts against its hypothesis: II is 2, I is 1, and N, C and CC are 0. -/
def against (r : Int) : Nat := (-r).toNat

/-- The weighted inconsistency of hypothesis `h`. -/
def score : List Item → Nat → Nat
  | [], _ => 0
  | i :: es, h => i.weight * against (i.rating h) + score es h

/-- How many of the hypotheses 0 to k − 1 satisfy `p`. -/
def count : Nat → (Nat → Bool) → Nat
  | 0, _ => 0
  | k + 1, p => count k p + (if p k then 1 else 0)

/-- 1 plus the number of hypotheses strictly less contradicted. -/
def place (k : Nat) (s : Nat → Nat) (h : Nat) : Nat := 1 + count k (fun j => decide (s j < s h))

/-- `j` comes before `h`: a lower score, or an equal one in an earlier column. -/
def beats (s : Nat → Nat) (j h : Nat) : Bool := decide (s j < s h ∨ (s j = s h ∧ j < h))

/-- The number of hypotheses that come before `h`: its index in the ranking. -/
def position (k : Nat) (s : Nat → Nat) (h : Nat) : Nat := count k (fun j => beats s j h)

theorem count_mono (k : Nat) (p q : Nat → Bool) (hpq : ∀ j, j < k → p j = true → q j = true) :
    count k p ≤ count k q := by
  induction k with
  | zero => exact Nat.le_refl 0
  | succ k ih =>
    have h1 := ih (fun j hj => hpq j (by omega))
    have h2 := hpq k (by omega)
    simp only [count]
    cases hp : p k <;> cases hq : q k <;> simp_all <;> omega

theorem count_congr (k : Nat) (p q : Nat → Bool) (hpq : ∀ j, j < k → p j = q j) :
    count k p = count k q :=
  Nat.le_antisymm (count_mono k p q (fun j hj h => hpq j hj ▸ h))
    (count_mono k q p (fun j hj h => (hpq j hj).symm ▸ h))

theorem count_strict (k : Nat) (p q : Nat → Bool) (hpq : ∀ j, j < k → p j = true → q j = true)
    (i : Nat) (hi : i < k) (hp : p i = false) (hq : q i = true) : count k p < count k q := by
  induction k with
  | zero => omega
  | succ k ih =>
    simp only [count]
    by_cases h : i = k
    · subst h
      have := count_mono i p q (fun j hj => hpq j (by omega))
      simp [hp, hq]
      omega
    · have h1 := ih (fun j hj => hpq j (by omega)) (by omega)
      have h2 := hpq k (by omega)
      cases hp' : p k <;> cases hq' : q k <;> simp_all <;> omega

theorem count_le (k : Nat) (p : Nat → Bool) : count k p ≤ k := by
  induction k with
  | zero => exact Nat.le_refl 0
  | succ k ih => simp only [count]; split <;> omega

theorem count_none (k : Nat) (p : Nat → Bool) (h : ∀ j, j < k → p j = false) : count k p = 0 := by
  induction k with
  | zero => rfl
  | succ k ih => simp [count, ih (fun j hj => h j (by omega)), h k (by omega)]

theorem score_perm {es fs : List Item} (hp : es.Perm fs) (h : Nat) : score es h = score fs h := by
  induction hp with
  | nil => rfl
  | cons i _ ih => simp only [score, ih]
  | swap i j es => simp only [score]; omega
  | trans _ _ ih₁ ih₂ => exact ih₁.trans ih₂

theorem place_perm {es fs : List Item} (hp : es.Perm fs) (k h : Nat) :
    place k (score es) h = place k (score fs) h := by
  have hs : score es = score fs := funext (score_perm hp)
  rw [hs]

theorem place_alike (k : Nat) (es : List Item) (i : Item)
    (alike : ∀ a b, a < k → b < k → i.rating a = i.rating b) (h : Nat) (hh : h < k) :
    place k (score (i :: es)) h = place k (score es) h := by
  unfold place
  congr 1
  apply count_congr
  intro j hj
  simp only [score, alike j h hj hh, decide_eq_decide]
  omega

theorem position_alike (k : Nat) (es : List Item) (i : Item)
    (alike : ∀ a b, a < k → b < k → i.rating a = i.rating b) (h : Nat) (hh : h < k) :
    position k (score (i :: es)) h = position k (score es) h := by
  unfold position
  apply count_congr
  intro j hj
  simp only [beats, score, alike j h hj hh, decide_eq_decide]
  omega

theorem place_add_against (k : Nat) (es : List Item) (i : Item) (h : Nat)
    (most : ∀ j, j < k → against (i.rating j) ≤ against (i.rating h)) :
    place k (score es) h ≤ place k (score (i :: es)) h := by
  unfold place
  apply Nat.add_le_add_left
  apply count_mono
  intro j hj hlt
  have hw := Nat.mul_le_mul_left i.weight (most j hj)
  have hlt := of_decide_eq_true hlt
  apply decide_eq_true
  simp only [score]
  omega

theorem place_lower_rating (k : Nat) (es : List Item) (w : Nat) (r r' : Nat → Int) (h : Nat)
    (lower : r' h ≤ r h) (others : ∀ j, j ≠ h → r' j = r j) :
    place k (score (⟨w, r⟩ :: es)) h ≤ place k (score (⟨w, r'⟩ :: es)) h := by
  unfold place
  apply Nat.add_le_add_left
  apply count_mono
  intro j _ hlt
  have ha : against (r h) ≤ against (r' h) := by unfold against; omega
  have hw := Nat.mul_le_mul_left w ha
  have hlt := of_decide_eq_true hlt
  apply decide_eq_true
  simp only [score] at hlt ⊢
  by_cases hj : j = h
  · subst hj; omega
  · rw [others j hj]; omega

theorem place_uncontradicted (k : Nat) (es : List Item) (h : Nat)
    (fits : ∀ i ∈ es, 0 ≤ i.rating h) : score es h = 0 ∧ place k (score es) h = 1 := by
  have hs : score es h = 0 := by
    induction es with
    | nil => rfl
    | cons i es ih =>
      have h0 : against (i.rating h) = 0 := by
        have := fits i (by simp)
        unfold against
        omega
      simp [score, h0, ih (fun e he => fits e (by simp [he]))]
  refine ⟨hs, ?_⟩
  unfold place
  rw [count_none k _ (fun j _ => by simp [hs])]

theorem position_strict (k : Nat) (s : Nat → Nat) (g h : Nat) (hg : g < k)
    (hb : beats s g h = true) : position k s g < position k s h := by
  unfold position
  apply count_strict k _ _ _ g hg
  · simp [beats]
  · exact hb
  · intro j _ hj
    simp only [beats, decide_eq_true_eq] at hj hb ⊢
    omega

theorem position_inj (k : Nat) (s : Nat → Nat) (g h : Nat) (hg : g < k) (hh : h < k)
    (same : position k s g = position k s h) : g = h := by
  by_cases h1 : beats s g h = true
  · have := position_strict k s g h hg h1; omega
  · by_cases h2 : beats s h g = true
    · have := position_strict k s h g hh h2; omega
    · simp only [beats, decide_eq_true_eq] at h1 h2
      omega

theorem position_lt (k : Nat) (s : Nat → Nat) (h : Nat) (hh : h < k) : position k s h < k := by
  have h1 : position k s h < count k (fun _ => true) := by
    unfold position
    exact count_strict k _ _ (fun _ _ _ => rfl) h hh (by simp [beats]) rfl
  have h2 := count_le k (fun _ => true)
  omega

/-- A row of ratings as a function of the hypothesis. -/
def item (weight : Nat) (row : List Int) : Item := ⟨weight, fun h => row.getD h 0⟩

/-- The reference request, its weights in half units. -/
def reference : List Item :=
  [item 1 [0, 1, 0, -1], item 2 [1, 1, 2, -1], item 3 [-1, 0, -1, -1], item 1 [-2, -1, 1, 0],
   item 2 [-1, -2, 0, 0], item 3 [1, -2, 0, -1], item 2 [-1, 1, 2, -1], item 3 [-2, -1, 0, 1],
   item 3 [-1, 1, 2, 1], item 1 [1, -1, 2, -1], item 3 [1, 1, 1, 1], item 1 [1, 1, 1, 0]]

theorem reference_scores : (List.range 4).map (score reference) = [18, 15, 3, 12] := by decide

theorem reference_ranking :
    (List.range 4).map (position 4 (score reference)) = [3, 2, 0, 1] ∧
      (List.range 4).map (place 4 (score reference)) = [4, 3, 1, 2] := by decide

end Algoglyph.AchMatrix
