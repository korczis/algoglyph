/-!
# Binary search, in Lean 4

`search a key lo hi` looks for `key` in the half-open interval `lo..hi` of the array `a` by
probing its middle, as `algorithm.rhai` does: the key is there, or it can only be in the left
half, or only in the right. `probes` counts the probes of that same search.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `search` terminates: its definition is accepted by well-founded recursion on `hi - lo`.
- `search_found`: a found index holds the key, on any array (sorted or not):
  `search a key 0 a.size = some i → ∃ h : i < a.size, a[i] = key`.
- `search_absent`: on an ascending array a miss is real:
  `Sorted a → search a key 0 a.size = none → ∀ i (h : i < a.size), a[i] ≠ key`.
- `search_none_iff`: on an ascending array, the search misses exactly when no element is the key.
- `probes_le_log2`: a search makes at most `⌊lg n⌋ + 1` probes on an array of size `n`, hit or
  miss; `probes_le` is the general form, at most `k` probes when `n < 2 ^ k`.

Not proved:
- That `algorithm.rhai` computes `search`: the script uses an inclusive interval `lo..=hi` over
  64-bit integers, an index of -1 for a miss and a list rather than an array; no proof connects
  it to this definition. The tests compare it with a linear scan instead.
- That the script's `steps` record the probes this definition makes, or that its refusal of
  unsorted input is complete.
-/

namespace Algoglyph.BinarySearch

/-- The array is ascending: an earlier element is never larger than a later one. -/
def Sorted (a : Array Int) : Prop :=
  ∀ i j, i ≤ j → j < a.size → a[i]! ≤ a[j]!

/-- Binary search for `key` in `a[lo..hi)`: the index of a probe that holds it, or none. -/
def search (a : Array Int) (key : Int) (lo hi : Nat) : Option Nat :=
  if lo < hi then
    let mid := (lo + hi) / 2
    if key = a[mid]! then some mid
    else if key < a[mid]! then search a key lo mid
    else search a key (mid + 1) hi
  else none
termination_by hi - lo
decreasing_by all_goals omega

/-- The probes the same search makes. -/
def probes (a : Array Int) (key : Int) (lo hi : Nat) : Nat :=
  if lo < hi then
    let mid := (lo + hi) / 2
    if key = a[mid]! then 1
    else if key < a[mid]! then 1 + probes a key lo mid
    else 1 + probes a key (mid + 1) hi
  else 0
termination_by hi - lo
decreasing_by all_goals omega

theorem search_found' (a : Array Int) (key : Int) (lo hi : Nat) :
    ∀ i, search a key lo hi = some i → lo ≤ i ∧ i < hi ∧ a[i]! = key := by
  induction lo, hi using search.induct a key with
  | case1 lo hi hlt mid heq =>
    intro i h
    simp only [mid] at heq
    rw [search] at h
    simp only [hlt, heq, ↓reduceIte, Option.some.injEq] at h
    subst h
    exact ⟨by omega, by omega, heq.symm⟩
  | case2 lo hi hlt mid hne hlt' ih =>
    intro i h
    simp only [mid] at hne hlt' ih
    rw [search] at h
    simp only [hlt, hne, hlt', ↓reduceIte] at h
    have := ih i h
    exact ⟨this.1, by omega, this.2.2⟩
  | case3 lo hi hlt mid hne hge ih =>
    intro i h
    simp only [mid] at hne hge ih
    rw [search] at h
    simp only [hlt, hne, hge, ↓reduceIte] at h
    have := ih i h
    exact ⟨by omega, this.2.1, this.2.2⟩
  | case4 lo hi hge =>
    intro i h
    rw [search] at h
    simp [hge] at h

theorem search_found {a : Array Int} {key : Int} {i : Nat}
    (h : search a key 0 a.size = some i) : ∃ h : i < a.size, a[i] = key := by
  obtain ⟨-, hi, hv⟩ := search_found' a key 0 a.size i h
  exact ⟨hi, by rw [← getElem!_pos a i hi]; exact hv⟩

theorem search_absent' {a : Array Int} (hs : Sorted a) (key : Int) (lo hi : Nat) :
    hi ≤ a.size → search a key lo hi = none → ∀ i, lo ≤ i → i < hi → a[i]! ≠ key := by
  induction lo, hi using search.induct a key with
  | case1 lo hi hlt mid heq =>
    intro _ h
    simp only [mid] at heq
    rw [search] at h
    simp [hlt, heq] at h
  | case2 lo hi hlt mid hne hlt' ih =>
    intro hsz h i hlo hhi
    simp only [mid] at hne hlt' ih
    rw [search] at h
    simp only [hlt, hne, hlt', ↓reduceIte] at h
    by_cases hm : i < (lo + hi) / 2
    · exact ih (by omega) h i hlo hm
    · have := hs ((lo + hi) / 2) i (by omega) (by omega)
      intro he
      rw [he] at this
      omega
  | case3 lo hi hlt mid hne hge ih =>
    intro hsz h i hlo hhi
    simp only [mid] at hne hge ih
    rw [search] at h
    simp only [hlt, hne, hge, ↓reduceIte] at h
    by_cases hm : (lo + hi) / 2 + 1 ≤ i
    · exact ih hsz h i hm hhi
    · have := hs i ((lo + hi) / 2) (by omega) (by omega)
      intro he
      rw [he] at this
      omega
  | case4 lo hi hge =>
    intro _ _ i hlo hhi
    omega

theorem search_absent {a : Array Int} {key : Int} (hs : Sorted a)
    (h : search a key 0 a.size = none) : ∀ i (hi : i < a.size), a[i] ≠ key := by
  intro i hi
  rw [← getElem!_pos a i hi]
  exact search_absent' hs key 0 a.size (Nat.le_refl _) h i (Nat.zero_le i) hi

theorem search_none_iff {a : Array Int} {key : Int} (hs : Sorted a) :
    search a key 0 a.size = none ↔ ∀ i (hi : i < a.size), a[i] ≠ key := by
  constructor
  · exact search_absent hs
  · intro hall
    cases h : search a key 0 a.size with
    | none => rfl
    | some i =>
      obtain ⟨hi, hv⟩ := search_found h
      exact absurd hv (hall i hi)

theorem probes_le (a : Array Int) (key : Int) (k : Nat) :
    ∀ lo hi, hi - lo < 2 ^ k → probes a key lo hi ≤ k := by
  induction k with
  | zero =>
    intro lo hi h
    rw [probes]
    simp at h
    simp [show ¬lo < hi by omega]
  | succ k ih =>
    intro lo hi h
    rw [Nat.pow_succ] at h
    rw [probes]
    split
    · simp only
      split
      · omega
      · split
        · have := ih lo ((lo + hi) / 2) (by omega); omega
        · have := ih ((lo + hi) / 2 + 1) hi (by omega); omega
    · omega

theorem probes_le_log2 (a : Array Int) (key : Int) :
    probes a key 0 a.size ≤ a.size.log2 + 1 :=
  probes_le a key _ 0 a.size (by simpa using Nat.lt_log2_self)

end Algoglyph.BinarySearch
