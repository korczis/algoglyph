/-!
# Floyd–Warshall: the round and its invariant, in Lean 4

The method in Lean 4 core (no Mathlib), over integer weights. A matrix is a function of two
vertices, `none` where no way is known; `enter` is the round that enters the edges and `through k`
the round that lets every way pass vertex k. `Walk g p i j c` is a chain of edges from i to j of
cost c whose vertices strictly between the ends all satisfy p.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `rounds_walk`: every entry is at every moment the cost of a walk, so a negative entry on the
  diagonal is a closed walk of negative cost, a negative cycle (`diagonal_negative`).
- `rounds_reach`: when no closed walk has a negative cost, the matrix after k rounds is at most the
  cost of every walk whose inner vertices are below k. This is the invariant of the method.
- `least_after_all`: then after n rounds on a graph of n vertices every entry is the least cost of
  any walk, and an empty entry means that there is none.

Not proved:
- That a negative cycle always shows on the diagonal by the end, and the counts of the rounds.
- That `algorithm.rhai` computes this model: no proof connects the script to it. The script updates
  its matrix in place where the model builds a new one, and stops at the first negative entry of the
  diagonal; the tests hold its distances to an oracle of their own.
-/

namespace Algoglyph.FloydWarshall

/-- A directed edge: from, to, weight. -/
abbrev Edge := Nat × Nat × Int

/-- The matrix: the best way known from i to j. -/
abbrev Matrix := Nat → Nat → Option Int

/-- The smaller of two ways, where either may be missing. -/
def better : Option Int → Option Int → Option Int
  | none, y => y
  | x, none => x
  | some a, some b => some (if b < a then b else a)

/-- One way after the other. -/
def joined : Option Int → Option Int → Option Int
  | some a, some b => some (a + b)
  | _, _ => none

/-- The round that enters the edges: 0 on the diagonal, and the least edge of each pair. -/
def enter : List Edge → Matrix
  | [], i, j => if i = j then some 0 else none
  | e :: g, i, j => better (enter g i j) (if e.1 = i ∧ e.2.1 = j then some e.2.2 else none)

/-- The round that lets every way pass vertex k. -/
def through (k : Nat) (d : Matrix) : Matrix := fun i j => better (d i j) (joined (d i k) (d k j))

/-- The edges entered and the rounds of the vertices 0 to k − 1. -/
def rounds (g : List Edge) : Nat → Matrix
  | 0 => enter g
  | k + 1 => through k (rounds g k)

/-- A chain of edges from i to j whose inner vertices satisfy `p`, with the sum of the weights. -/
inductive Walk (g : List Edge) (p : Nat → Prop) : Nat → Nat → Int → Prop
  | nil (i : Nat) : Walk g p i i 0
  | edge (e : Edge) (he : e ∈ g) : Walk g p e.1 e.2.1 e.2.2
  | cons {j : Nat} {c : Int} (e : Edge) (he : e ∈ g) (hp : p e.2.1) (w : Walk g p e.2.1 j c) :
      Walk g p e.1 j (e.2.2 + c)

/-- Any walk at all. -/
abbrev Way (g : List Edge) := Walk g (fun _ => True)

theorem weaken {g : List Edge} {p q : Nat → Prop} (h : ∀ v, p v → q v) {i j : Nat} {c : Int}
    (w : Walk g p i j c) : Walk g q i j c := by
  induction w with
  | nil i => exact .nil i
  | edge e he => exact .edge e he
  | cons e he hp _ ih => exact .cons e he (h _ hp) ih

theorem way_append {g : List Edge} {i k j : Nat} {a b : Int} (w : Way g i k a) (z : Way g k j b) :
    Way g i j (a + b) := by
  induction w with
  | nil i => simpa using z
  | edge e he => exact .cons e he trivial z
  | cons e he _ _ ih =>
    have := Walk.cons (p := fun _ => True) e he trivial (ih z)
    rwa [← Int.add_assoc] at this

/-- The entry is there, and at most `c`. -/
def AtMost (x : Option Int) (c : Int) : Prop := ∃ a, x = some a ∧ a ≤ c

theorem better_left {x : Option Int} (y : Option Int) {c : Int} (h : AtMost x c) :
    AtMost (better x y) c := by
  obtain ⟨a, rfl, ha⟩ := h
  cases y with
  | none => exact ⟨a, rfl, ha⟩
  | some b => exact ⟨_, rfl, by split <;> omega⟩

theorem better_right (x : Option Int) {y : Option Int} {c : Int} (h : AtMost y c) :
    AtMost (better x y) c := by
  obtain ⟨b, rfl, hb⟩ := h
  cases x with
  | none => exact ⟨b, rfl, hb⟩
  | some a => exact ⟨_, rfl, by split <;> omega⟩

theorem better_cases {x y : Option Int} {a : Int} (h : better x y = some a) :
    x = some a ∨ y = some a := by
  cases x with
  | none => exact .inr h
  | some u =>
    cases y with
    | none => exact .inl h
    | some v =>
      simp only [better, Option.some.injEq] at h
      split at h
      · exact .inr (by rw [h])
      · exact .inl (by rw [h])

theorem joined_most {x y : Option Int} {a b : Int} (hx : AtMost x a) (hy : AtMost y b) :
    AtMost (joined x y) (a + b) := by
  obtain ⟨u, rfl, hu⟩ := hx
  obtain ⟨v, rfl, hv⟩ := hy
  exact ⟨u + v, rfl, by omega⟩

theorem enter_diagonal (g : List Edge) (i : Nat) : AtMost (enter g i i) 0 := by
  induction g with
  | nil => exact ⟨0, by simp [enter], Int.le_refl 0⟩
  | cons e g ih => exact better_left _ ih

theorem enter_edge {g : List Edge} {e : Edge} (he : e ∈ g) : AtMost (enter g e.1 e.2.1) e.2.2 := by
  induction g with
  | nil => cases he
  | cons f g ih =>
    cases he with
    | head => exact better_right _ ⟨e.2.2, by simp, Int.le_refl _⟩
    | tail _ he => exact better_left _ (ih he)

theorem enter_walk (g : List Edge) : ∀ {h : List Edge}, (∀ e ∈ h, e ∈ g) → ∀ i j a,
    enter h i j = some a → Way g i j a := by
  intro h
  induction h with
  | nil =>
    intro _ i j a ha
    simp only [enter] at ha
    split at ha
    · rename_i hij; cases ha; exact hij ▸ .nil i
    · cases ha
  | cons e h ih =>
    intro sub i j a ha
    rcases better_cases ha with ha | ha
    · exact ih (fun f hf => sub f (by simp [hf])) i j a ha
    · split at ha
      · rename_i hij
        cases ha
        exact hij.1 ▸ hij.2 ▸ .edge e (sub e (by simp))
      · cases ha

/-- Every entry is the cost of a walk. -/
theorem rounds_walk (g : List Edge) (k : Nat) : ∀ i j a, rounds g k i j = some a → Way g i j a := by
  induction k with
  | zero => exact enter_walk g (fun _ h => h)
  | succ k ih =>
    intro i j a ha
    rcases better_cases ha with ha | ha
    · exact ih i j a ha
    · cases hx : rounds g k i k with
      | none => simp [hx, joined] at ha
      | some x =>
        cases hy : rounds g k k j with
        | none => simp [hx, hy, joined] at ha
        | some y =>
          simp only [hx, hy, joined, Option.some.injEq] at ha
          exact ha ▸ way_append (ih i k x hx) (ih k j y hy)

/-- A negative entry on the diagonal is a closed walk of negative cost. -/
theorem diagonal_negative {g : List Edge} {k i : Nat} {a : Int} (h : rounds g k i i = some a)
    (negative : a < 0) : ∃ c, c < 0 ∧ Way g i i c :=
  ⟨a, negative, rounds_walk g k i i a h⟩

/-- No closed walk has a negative cost. -/
def NoNegativeCycle (g : List Edge) : Prop := ∀ i c, Way g i i c → 0 ≤ c

/-- A walk with inner vertices up to k avoids k inside, or splits there into two that do and cost
no more: what lies between the first and the last visit of k is a closed walk. -/
theorem split_at {g : List Edge} (nn : NoNegativeCycle g) {k i j : Nat} {c : Int}
    (w : Walk g (· < k + 1) i j c) : Walk g (· < k) i j c ∨
      ∃ a b, Walk g (· < k) i k a ∧ Walk g (· < k) k j b ∧ a + b ≤ c := by
  induction w with
  | nil i => exact .inl (.nil i)
  | edge e he => exact .inl (.edge e he)
  | cons e he hp w ih =>
    rename_i j c
    by_cases hk : e.2.1 = k
    · right
      rcases ih with ih | ⟨a, b, ha, hb, hle⟩
      · exact ⟨e.2.2, c, hk ▸ .edge e he, hk ▸ ih, by omega⟩
      · have closed : 0 ≤ a := nn k a (weaken (fun _ _ => trivial) (hk ▸ ha))
        exact ⟨e.2.2, b, hk ▸ .edge e he, hb, by omega⟩
    · have low : e.2.1 < k := by have := hp; omega
      rcases ih with ih | ⟨a, b, ha, hb, hle⟩
      · exact .inl (.cons e he low ih)
      · exact .inr ⟨e.2.2 + a, b, .cons e he low ha, hb, by omega⟩

/-- The invariant: after k rounds an entry is at most every walk with inner vertices below k. -/
theorem rounds_reach {g : List Edge} (nn : NoNegativeCycle g) (k : Nat) :
    ∀ {i j c}, Walk g (· < k) i j c → AtMost (rounds g k i j) c := by
  induction k with
  | zero =>
    intro i j c w
    cases w with
    | nil i => exact enter_diagonal g i
    | edge e he => exact enter_edge he
    | cons e he hp w => exact absurd hp (Nat.not_lt_zero _)
  | succ k ih =>
    intro i j c w
    rcases split_at nn w with w | ⟨a, b, ha, hb, hle⟩
    · exact better_left _ (ih w)
    · obtain ⟨x, hx, hxc⟩ := better_right (rounds g k i j) (joined_most (ih ha) (ih hb))
      exact ⟨x, hx, by omega⟩

/-- On a graph of n vertices the matrix after n rounds holds the least cost of any walk. -/
theorem least_after_all {g : List Edge} (nn : NoNegativeCycle g) {n : Nat}
    (inside : ∀ e ∈ g, e.2.1 < n) (i j : Nat) :
    match rounds g n i j with
    | some x => Way g i j x ∧ ∀ c, Way g i j c → x ≤ c
    | none => ∀ c, ¬ Way g i j c := by
  have bound : ∀ {c}, Way g i j c → AtMost (rounds g n i j) c := by
    intro c w
    refine rounds_reach nn n ?_
    clear nn
    induction w with
    | nil i => exact .nil i
    | edge e he => exact .edge e he
    | cons e he _ _ ih => exact .cons e he (inside e he) ih
  split
  · rename_i x hx
    refine ⟨rounds_walk g n i j x hx, fun c w => ?_⟩
    obtain ⟨y, hy, hle⟩ := bound w
    rw [hx] at hy
    cases hy
    exact hle
  · rename_i hx
    intro c w
    obtain ⟨y, hy, _⟩ := bound w
    rw [hx] at hy
    cases hy

/-- The edges as cases.json writes them, `[from, to, weight]`; anything else is dropped. -/
def edgesOf (rows : List (List Int)) : List Edge :=
  rows.filterMap fun
    | [u, v, w] => some (u.toNat, v.toNat, w)
    | _ => none

/-- On a graph of n vertices after the rounds of the first k: the entries that are there, row by
row, each as `[from, to, distance]`, and whether the diagonal holds a negative one. -/
def onLists (n k : Nat) (rows : List (List Int)) : List (List Int) × Bool :=
  let d := rounds (edgesOf rows) k
  ((List.range n).flatMap fun i => (List.range n).filterMap fun j =>
      (d i j).map fun x => [(i : Int), (j : Int), x],
    (List.range n).any fun i => (d i i).any (· < 0))

end Algoglyph.FloydWarshall
