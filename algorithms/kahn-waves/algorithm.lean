/-!
# Kahn's waves: why three facts about the edges make a wave the longest chain, in Lean 4

A graph is a list of directed edges `(u, v)`, where `v` depends on `u`. An answer gives every vertex
a wave, or none when it was never removed. The answer is certified by three facts, each read off the
edges: whatever leads into a removed vertex was removed in an earlier wave; something leads into a
vertex of any wave but the first from the wave just before; and something never removed leads into
every vertex never removed. This file proves, for a model of those facts, what they are worth.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `chain_at_most_wave`: a chain of dependencies that ends at a vertex of wave `k` has at most `k`
  edges; `chain_of_wave`: there is one with exactly `k`. So the wave is the longest chain.
- `no_schedule_is_earlier`: in any schedule that does everything after what it depends on, a vertex
  of wave `k` is not done before step `k`; `waves_are_a_schedule`: the waves are such a schedule.
- `one_wave_in_parallel`: no chain of dependencies joins two vertices of one wave.
- `removed_on_no_cycle`: no removed vertex lies on a directed cycle.
- `left_iff_endless`: a vertex is left exactly when chains of every length end at it.
- `certified_unique`: two certified answers for one graph are the same answer.
- `certified_of_checks`: reading the three facts off a finite graph on `n` numbered vertices (`checks`,
  which runs) certifies the answer. `cases.lean` does so for every reference case, so by
  `certified_unique` each reference answer is the only certified one for its graph.
- `chain_append`, `chain_climbs`, `endless_of_left`: the steps on the way.

Not proved:
- Anything about `algorithm.rhai`: its counts of incoming edges and its rounds are not modelled here,
  nor that they always give a certified answer. The tests judge each of its answers instead.
- That the vertices left of a finite graph hold a cycle, and that `cycle` names one; the check walks
  the cycle it is given edge by edge.
- That the Rust `waves` or the JavaScript oracle computes this model.
- Its other results: the counts and the events. Any bound on the time.
-/

namespace Algoglyph.KahnWaves

variable {V : Type}

/-- `Chain g n u v`: a walk of exactly `n` edges from `u` to `v`. -/
inductive Chain (g : List (V × V)) : Nat → V → V → Prop
  | nil (u : V) : Chain g 0 u u
  | snoc {n : Nat} {u w v : V} (p : Chain g n u w) (h : (w, v) ∈ g) : Chain g (n + 1) u v

/-- The three facts the check inside the script reads off the edges. -/
structure Certified (g : List (V × V)) (wave : V → Option Nat) : Prop where
  after : ∀ u v k, (u, v) ∈ g → wave v = some k → ∃ j, wave u = some j ∧ j < k
  held : ∀ v k, wave v = some (k + 1) → ∃ u, (u, v) ∈ g ∧ wave u = some k
  stuck : ∀ v, wave v = none → ∃ u, (u, v) ∈ g ∧ wave u = none

theorem chain_append {g : List (V × V)} {m n : Nat} {u w v : V} (p : Chain g m u w)
    (q : Chain g n w v) : Chain g (m + n) u v := by
  induction q with
  | nil _ => exact p
  | snoc _ h ih => exact .snoc (ih p) h

/-- Along a chain the wave grows by at least one an edge, and what leads to a removed vertex was removed. -/
theorem chain_climbs {g : List (V × V)} {wave : V → Option Nat} (h : Certified g wave) {n : Nat}
    {u v : V} (p : Chain g n u v) : ∀ k, wave v = some k → ∃ j, wave u = some j ∧ j + n ≤ k := by
  induction p with
  | nil _ => exact fun k e => ⟨k, e, Nat.le_refl _⟩
  | snoc _ he ih =>
    intro k e
    obtain ⟨i, hi, lt⟩ := h.after _ _ _ he e
    obtain ⟨j, hj, le⟩ := ih i hi
    exact ⟨j, hj, by omega⟩

theorem chain_at_most_wave {g : List (V × V)} {wave : V → Option Nat} (h : Certified g wave)
    {n k : Nat} {u v : V} (p : Chain g n u v) (e : wave v = some k) : n ≤ k := by
  obtain ⟨j, _, le⟩ := chain_climbs h p k e
  omega

theorem chain_of_wave {g : List (V × V)} {wave : V → Option Nat} (h : Certified g wave) :
    ∀ (k : Nat) (v : V), wave v = some k → ∃ u, Chain g k u v
  | 0, v, _ => ⟨v, .nil v⟩
  | k + 1, v, e =>
    let ⟨w, he, hw⟩ := h.held v k e
    let ⟨u, p⟩ := chain_of_wave h k w hw
    ⟨u, .snoc p he⟩

theorem waves_are_a_schedule {g : List (V × V)} {wave : V → Option Nat} (h : Certified g wave)
    {u v : V} {k : Nat} (he : (u, v) ∈ g) (e : wave v = some k) : ∃ j, wave u = some j ∧ j < k :=
  h.after u v k he e

theorem no_schedule_is_earlier {g : List (V × V)} {wave : V → Option Nat} (h : Certified g wave)
    (step : V → Nat) (ordered : ∀ u v, (u, v) ∈ g → step u < step v) :
    ∀ (k : Nat) (v : V), wave v = some k → k ≤ step v
  | 0, _, _ => Nat.zero_le _
  | k + 1, v, e =>
    let ⟨w, he, hw⟩ := h.held v k e
    Nat.lt_of_le_of_lt (no_schedule_is_earlier h step ordered k w hw) (ordered w v he)

theorem one_wave_in_parallel {g : List (V × V)} {wave : V → Option Nat} (h : Certified g wave)
    {u v : V} {k n : Nat} (eu : wave u = some k) (ev : wave v = some k) : ¬ Chain g (n + 1) u v := by
  intro p
  obtain ⟨j, hj, le⟩ := chain_climbs h p k ev
  rw [eu] at hj
  cases hj
  omega

theorem removed_on_no_cycle {g : List (V × V)} {wave : V → Option Nat} (h : Certified g wave)
    {v : V} {k n : Nat} (e : wave v = some k) : ¬ Chain g (n + 1) v v :=
  one_wave_in_parallel h e e

theorem endless_of_left {g : List (V × V)} {wave : V → Option Nat} (h : Certified g wave) :
    ∀ (n : Nat) (v : V), wave v = none → ∃ u, Chain g n u v
  | 0, v, _ => ⟨v, .nil v⟩
  | n + 1, v, e =>
    let ⟨w, he, hw⟩ := h.stuck v e
    let ⟨u, p⟩ := endless_of_left h n w hw
    ⟨u, .snoc p he⟩

theorem left_iff_endless {g : List (V × V)} {wave : V → Option Nat} (h : Certified g wave) (v : V) :
    wave v = none ↔ ∀ n, ∃ u, Chain g n u v := by
  constructor
  · exact fun e n => endless_of_left h n v e
  · intro all
    cases e : wave v with
    | none => rfl
    | some k =>
      obtain ⟨u, p⟩ := all (k + 1)
      have := chain_at_most_wave h p e
      omega

theorem certified_unique {g : List (V × V)} {a b : V → Option Nat} (ha : Certified g a)
    (hb : Certified g b) (v : V) : a v = b v := by
  cases ea : a v with
  | none => exact ((left_iff_endless hb v).mpr ((left_iff_endless ha v).mp ea)).symm
  | some i =>
    cases eb : b v with
    | none =>
      have := (left_iff_endless ha v).mpr ((left_iff_endless hb v).mp eb)
      rw [ea] at this
      cases this
    | some j =>
      obtain ⟨_, p⟩ := chain_of_wave ha i v ea
      obtain ⟨_, q⟩ := chain_of_wave hb j v eb
      have := chain_at_most_wave hb p eb
      have := chain_at_most_wave ha q ea
      exact congrArg some (by omega)

/-! ## Answers written as lists: the three facts, read off by running -/

/-- The wave of vertex `v` in a list of waves: the first that holds it. -/
def waveIn : List (List Nat) → Nat → Option Nat
  | [], _ => none
  | w :: rest, v => if w.contains v then some 0 else (waveIn rest v).map (· + 1)

def waveOf (n : Nat) (waves : List (List Nat)) (v : Fin n) : Option Nat := waveIn waves v.val

/-- The edges `[from, to]` between the vertices `0` to `n - 1`; a pair that names no such vertex is dropped. -/
def edgesOf (n : Nat) (pairs : List (List Nat)) : List (Fin n × Fin n) :=
  pairs.filterMap fun
    | [u, v] => if h : u < n ∧ v < n then some (⟨u, h.1⟩, ⟨v, h.2⟩) else none
    | _ => none

def before (a b : Option Nat) : Bool :=
  match b with
  | none => true
  | some k => match a with
    | none => false
    | some j => decide (j < k)

/-- Something at one of the ends of `v` that explains its wave: the wave just before, or none for none. -/
def explained (n : Nat) (g : List (Fin n × Fin n)) (wave : Fin n → Option Nat) (v : Fin n) : Bool :=
  match wave v with
  | some 0 => true
  | some (k + 1) => g.any fun e => decide (e.2 = v ∧ wave e.1 = some k)
  | none => g.any fun e => decide (e.2 = v ∧ wave e.1 = none)

/-- The three facts, read off the edges. -/
def checks (n : Nat) (g : List (Fin n × Fin n)) (wave : Fin n → Option Nat) : Bool :=
  g.all (fun e => before (wave e.1) (wave e.2)) && decide (∀ v, explained n g wave v = true)

theorem certified_of_checks {n : Nat} {g : List (Fin n × Fin n)} {wave : Fin n → Option Nat}
    (c : checks n g wave = true) : Certified g wave := by
  simp only [checks, Bool.and_eq_true, List.all_eq_true, decide_eq_true_eq] at c
  obtain ⟨ordered, explains⟩ := c
  refine ⟨fun u v k he e => ?_, fun v k e => ?_, fun v e => ?_⟩
  · have := ordered (u, v) he
    simp only [before, e] at this
    cases hu : wave u with
    | none => simp [hu] at this
    | some j => exact ⟨j, rfl, by simpa [hu] using this⟩
  · have := explains v
    simp only [explained, e, List.any_eq_true, decide_eq_true_eq] at this
    obtain ⟨⟨a, b⟩, he, hb, ha⟩ := this
    exact ⟨a, hb ▸ he, ha⟩
  · have := explains v
    simp only [explained, e, List.any_eq_true, decide_eq_true_eq] at this
    obtain ⟨⟨a, b⟩, he, hb, ha⟩ := this
    exact ⟨a, hb ▸ he, ha⟩

/-! ## The definitions run: a chain of two edges with a shortcut -/

/-- `0 → 1 → 2` and `0 → 2`: vertex 2 waits for the longer way. -/
def sample : List (Nat × Nat) := [(0, 1), (1, 2), (0, 2)]

example : Chain sample 2 0 2 := .snoc (.snoc (.nil 0) (w := 0) (v := 1) (by decide)) (by decide)
example : Chain sample 1 0 2 := .snoc (.nil 0) (by decide)

/-- A wave written one too late is refused: nothing in the wave before explains it. -/
example : checks 2 (edgesOf 2 [[0, 1]]) (waveOf 2 [[0], [], [1]]) = false := by decide

end Algoglyph.KahnWaves
