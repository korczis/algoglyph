/-!
# n queens by backtracking, in Lean 4

`queens n` lists every placement the search of `algorithm.rhai` counts: rows top to bottom, in
each row the columns left to right, a queen kept only where no queen above shares its column or a
diagonal. A partial placement is kept as the columns of the rows placed so far, the most recent row
first, so the queen `d + 1` rows above the new one is at index `d`. `solutions n` is the count and
`firstSolution n` the first placement the search meets, top row first, as the script's `first`.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `safe_iff`: `safe c qs` holds exactly when no queen of `qs` shares column `c` or a diagonal with
  a queen in column `c` one row below them.
- `queens_sound`: every placement `queens n` lists has n queens, each on the board, and every queen
  is safe from all the queens above it: no two queens attack each other.
- `queens_length`: every placement has one queen per row.
- The reference cases of `cases.json`, stated in the derived `cases.lean`: for each of them the
  model counts the expected number of solutions and meets the expected first solution.

Not proved:
- That `algorithm.rhai` computes this search: the script walks the same tree with an explicit row
  loop and three arrays of flags, and no proof connects it to this recursion. The package tests and
  the independent oracle compare it with a reference search and the published counts instead.
- Completeness: that every non-attacking placement is listed, so that `solutions n` is the number
  of all of them in general. The counts are checked against OEIS A000170 for the stated cases only.
- The search's other counts: `tries`, `backtracks`, `placements`, `placed_on` and `placed_by_row`.
-/

namespace Algoglyph.NQueens

/-- A queen in column `c` is safe from the queens `qs` above it, the nearest `d` rows away first. -/
def safeFrom (c : Nat) : List Nat → Nat → Bool
  | [], _ => true
  | q :: qs, d => q != c && q + d != c && c + d != q && safeFrom c qs (d + 1)

/-- A queen in column `c` is safe from the queens `qs`, the row just above first. -/
def safe (c : Nat) (qs : List Nat) : Bool := safeFrom c qs 1

/-- Every way to fill `k` more rows of an `n`-column board below the placement `qs`. -/
def place (n : Nat) : Nat → List Nat → List (List Nat)
  | 0, qs => [qs]
  | k + 1, qs => (List.range n).flatMap (fun c => if safe c qs then place n k (c :: qs) else [])

/-- Every placement of `n` non-attacking queens the search meets, each the most recent row first. -/
def queens (n : Nat) : List (List Nat) := place n n []

/-- How many placements the search counts. -/
def solutions (n : Nat) : Nat := (queens n).length

/-- The first placement the search meets, top row first, or none. -/
def firstSolution (n : Nat) : List Nat := ((queens n).head?.map List.reverse).getD []

/-- No queen of the placement attacks one below it: each is safe from all the queens above it. -/
def Peaceful : List Nat → Prop
  | [] => True
  | c :: qs => safe c qs = true ∧ Peaceful qs

theorem safeFrom_iff (c : Nat) (qs : List Nat) (d : Nat) :
    safeFrom c qs d = true ↔
      ∀ i (h : i < qs.length), qs[i] ≠ c ∧ qs[i] + (d + i) ≠ c ∧ c + (d + i) ≠ qs[i] := by
  induction qs generalizing d with
  | nil => simp [safeFrom]
  | cons q qs ih =>
    simp only [safeFrom, Bool.and_eq_true, bne_iff_ne, ne_eq, ih]
    constructor
    · rintro ⟨⟨⟨h1, h2⟩, h3⟩, h4⟩ i hi
      cases i with
      | zero => exact ⟨h1, by simpa using h2, by simpa using h3⟩
      | succ i =>
        obtain ⟨a1, a2, a3⟩ := h4 i (by simp at hi; omega)
        simp only [List.getElem_cons_succ]
        exact ⟨a1, by omega, by omega⟩
    · intro h
      have h0 := h 0 (by simp)
      simp only [List.getElem_cons_zero, Nat.add_zero] at h0
      refine ⟨⟨⟨h0.1, h0.2.1⟩, h0.2.2⟩, fun i hi => ?_⟩
      have := h (i + 1) (by simp; omega)
      simp only [List.getElem_cons_succ] at this
      obtain ⟨a1, a2, a3⟩ := this
      exact ⟨a1, by omega, by omega⟩

/-- `safe c qs`: the queen `i + 1` rows above, in column `qs[i]`, shares neither the column nor a diagonal. -/
theorem safe_iff (c : Nat) (qs : List Nat) :
    safe c qs = true ↔
      ∀ i (h : i < qs.length), qs[i] ≠ c ∧ qs[i] + (i + 1) ≠ c ∧ c + (i + 1) ≠ qs[i] := by
  unfold safe
  rw [safeFrom_iff]
  constructor <;> intro h i hi <;> obtain ⟨a1, a2, a3⟩ := h i hi <;> exact ⟨a1, by omega, by omega⟩

theorem place_sound (n k : Nat) (qs : List Nat) (hp : Peaceful qs) (hb : ∀ c ∈ qs, c < n) :
    ∀ s ∈ place n k qs, s.length = qs.length + k ∧ Peaceful s ∧ ∀ c ∈ s, c < n := by
  induction k generalizing qs with
  | zero => intro s hs; simp [place] at hs; subst hs; exact ⟨rfl, hp, hb⟩
  | succ k ih =>
    intro s hs
    simp only [place, List.mem_flatMap, List.mem_range] at hs
    obtain ⟨c, hc, hs⟩ := hs
    split at hs
    · next hsafe =>
      have hb' : ∀ x ∈ c :: qs, x < n := by
        intro x hx
        rcases List.mem_cons.mp hx with rfl | hx
        · exact hc
        · exact hb x hx
      obtain ⟨hl, hpp, hbb⟩ := ih (c :: qs) ⟨hsafe, hp⟩ hb' s hs
      refine ⟨?_, hpp, hbb⟩
      simp at hl; omega
    · simp at hs

/-- Every placement the search lists has `n` queens on the board, no two attacking each other. -/
theorem queens_sound (n : Nat) : ∀ s ∈ queens n, s.length = n ∧ Peaceful s ∧ ∀ c ∈ s, c < n := by
  intro s hs
  have := place_sound n n [] trivial (by simp) s hs
  simpa using this

theorem queens_length (n : Nat) : ∀ s ∈ queens n, s.length = n :=
  fun s hs => (queens_sound n s hs).1

end Algoglyph.NQueens
