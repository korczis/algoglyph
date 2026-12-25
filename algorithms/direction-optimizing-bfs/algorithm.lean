/-!
# Distances by links, in Lean 4

A graph is a list of directed links `(u, v)`, self-links and repeated links allowed, and `s` is the
source. `Walk g k u v` says that `k` links lead from `u` to `v`. A labelling `d` gives each vertex a
distance or nothing. The package's `check` never searches: it reads each link and each named parent
once (`Certified`). This file proves that nothing but the true distances can pass that reading, and
that a level found top-down and the same level found bottom-up hold the same vertices.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `walk_snoc`: a walk made one link longer at its end.
- `walk_of_label`: a certified distance `k` is the length of a walk from the source.
- `label_le_walk`: a walk of `n` links ends at a vertex whose certified distance is at most `n`.
- `label_iff_shortest`: a vertex has the certified distance `k` exactly when some walk of `k` links
  leads to it and none is shorter.
- `unlabelled_iff_unreached`: a vertex has no distance exactly when no walk leads to it.
- `certified_unique`: two labellings that both pass the reading are the same.
- `mem_topDown`, `mem_bottomUp`: what one level found from each side holds.
- `directions_agree`: from the same frontier and the same reached vertices, both sides find the same
  vertices at one level. That no choice of sides changes a whole run's distances is not a theorem
  here; it is what `certified_unique` says of any two runs whose labels both pass the reading.

Not proved:
- Anything about `algorithm.rhai`: `topDown` and `bottomUp` model one level over lists; the queue,
  the counters, the rule with `alpha` and `beta` and the order inside a level are not modelled. The
  conformance tests, the oracle and the broken variants hold the script to the documented run.
- That the JavaScript oracle computes `Certified`.
- That fewer links are examined than top-down alone examines: it is not so on every graph, and the
  package reports both counts instead of claiming it.
-/

namespace Algoglyph.DirectionOptimizingBfs

variable {V : Type}

/-- `Walk g k u v`: `k` links of `g` lead from `u` to `v`. -/
inductive Walk (g : List (V × V)) : Nat → V → V → Prop
  | nil (v : V) : Walk g 0 v v
  | cons {k : Nat} {u v w : V} (h : (u, v) ∈ g) (p : Walk g k v w) : Walk g (k + 1) u w

/-- What the package's `check` reads: the source at 0, no link that leads more than one farther,
and for every labelled vertex other than the source a labelled one that links to it, one nearer. -/
structure Certified (g : List (V × V)) (s : V) (d : V → Option Nat) : Prop where
  source : d s = some 0
  link : ∀ u v k, (u, v) ∈ g → d u = some k → ∃ j, d v = some j ∧ j ≤ k + 1
  parent : ∀ v k, d v = some k → v ≠ s → ∃ u j, (u, v) ∈ g ∧ d u = some j ∧ k = j + 1

theorem walk_snoc {g : List (V × V)} {k : Nat} {u v w : V} (p : Walk g k u v)
    (h : (v, w) ∈ g) : Walk g (k + 1) u w := by
  induction p with
  | nil _ => exact .cons h (.nil _)
  | cons h' _ ih => exact .cons h' (ih h)

theorem walk_of_label {g : List (V × V)} {s : V} {d : V → Option Nat} (c : Certified g s d) :
    ∀ k v, d v = some k → Walk g k s v := by
  intro k
  induction k with
  | zero =>
    intro v hv
    by_cases e : v = s
    · exact e ▸ .nil _
    · obtain ⟨_, _, _, _, hk⟩ := c.parent v 0 hv e
      omega
  | succ k ih =>
    intro v hv
    by_cases e : v = s
    · rw [e, c.source] at hv
      simp at hv
    · obtain ⟨u, j, hl, hu, hk⟩ := c.parent v (k + 1) hv e
      have hj : j = k := by omega
      exact walk_snoc (ih u (hj ▸ hu)) hl

theorem label_le_walk_from {g : List (V × V)} {s : V} {d : V → Option Nat} (c : Certified g s d)
    {n : Nat} {u v : V} (p : Walk g n u v) :
    ∀ k, d u = some k → ∃ j, d v = some j ∧ j ≤ k + n := by
  induction p with
  | nil _ => intro k hk; exact ⟨k, hk, by omega⟩
  | cons h _ ih =>
    intro k hk
    obtain ⟨j, hj, hle⟩ := c.link _ _ k h hk
    obtain ⟨i, hi, hle'⟩ := ih j hj
    exact ⟨i, hi, by omega⟩

theorem label_le_walk {g : List (V × V)} {s : V} {d : V → Option Nat} (c : Certified g s d)
    {n : Nat} {v : V} (p : Walk g n s v) : ∃ j, d v = some j ∧ j ≤ n := by
  obtain ⟨j, hj, hle⟩ := label_le_walk_from c p 0 c.source
  exact ⟨j, hj, by omega⟩

theorem label_iff_shortest {g : List (V × V)} {s : V} {d : V → Option Nat} (c : Certified g s d)
    (v : V) (k : Nat) : d v = some k ↔ Walk g k s v ∧ ∀ n, Walk g n s v → k ≤ n := by
  constructor
  · intro h
    refine ⟨walk_of_label c k v h, fun n p => ?_⟩
    obtain ⟨j, hj, hle⟩ := label_le_walk c p
    rw [h] at hj
    have : k = j := Option.some.inj hj
    omega
  · rintro ⟨p, least⟩
    obtain ⟨j, hj, hle⟩ := label_le_walk c p
    have := least j (walk_of_label c j v hj)
    have e : j = k := by omega
    exact e ▸ hj

theorem unlabelled_iff_unreached {g : List (V × V)} {s : V} {d : V → Option Nat}
    (c : Certified g s d) (v : V) : d v = none ↔ ∀ n, ¬ Walk g n s v := by
  constructor
  · intro h n p
    obtain ⟨j, hj, _⟩ := label_le_walk c p
    rw [h] at hj
    simp at hj
  · intro h
    cases e : d v with
    | none => rfl
    | some k => exact absurd (walk_of_label c k v e) (h k)

theorem certified_unique {g : List (V × V)} {s : V} {d d' : V → Option Nat}
    (c : Certified g s d) (c' : Certified g s d') : d = d' := by
  funext v
  cases e : d v with
  | none => exact ((unlabelled_iff_unreached c' v).2 ((unlabelled_iff_unreached c v).1 e)).symm
  | some k => exact ((label_iff_shortest c' v k).2 ((label_iff_shortest c v k).1 e)).symm

/-- One level top-down: follow every link out of the frontier `f`, keep the ends not yet `seen`. -/
def topDown [DecidableEq V] (g : List (V × V)) (f seen : List V) : List V :=
  ((g.filter fun e => e.1 ∈ f).map Prod.snd).filter fun v => v ∉ seen

/-- One level bottom-up: every vertex not yet `seen` that some link from the frontier `f` enters. -/
def bottomUp [DecidableEq V] (all : List V) (g : List (V × V)) (f seen : List V) : List V :=
  all.filter fun v => v ∉ seen ∧ g.any fun e => e.1 ∈ f ∧ e.2 = v

theorem mem_topDown [DecidableEq V] {g : List (V × V)} {f seen : List V} {v : V} :
    v ∈ topDown g f seen ↔ v ∉ seen ∧ ∃ u ∈ f, (u, v) ∈ g := by
  simp only [topDown, List.mem_filter, List.mem_map, decide_eq_true_eq]
  constructor
  · rintro ⟨⟨⟨u, w⟩, ⟨h, hu⟩, rfl⟩, hs⟩
    exact ⟨hs, u, hu, h⟩
  · rintro ⟨hs, u, hu, h⟩
    exact ⟨⟨(u, v), ⟨h, hu⟩, rfl⟩, hs⟩

theorem mem_bottomUp [DecidableEq V] {all : List V} {g : List (V × V)} {f seen : List V} {v : V} :
    v ∈ bottomUp all g f seen ↔ v ∈ all ∧ v ∉ seen ∧ ∃ u ∈ f, (u, v) ∈ g := by
  simp only [bottomUp, List.mem_filter, decide_eq_true_eq, List.any_eq_true]
  constructor
  · rintro ⟨ha, hs, ⟨u, w⟩, h, hu, rfl⟩
    exact ⟨ha, hs, u, hu, h⟩
  · rintro ⟨ha, hs, u, hu, h⟩
    exact ⟨ha, hs, (u, v), h, hu, rfl⟩

theorem directions_agree [DecidableEq V] {all : List V} {g : List (V × V)} {f seen : List V}
    (h : ∀ e ∈ g, e.2 ∈ all) (v : V) : v ∈ topDown g f seen ↔ v ∈ bottomUp all g f seen := by
  rw [mem_topDown, mem_bottomUp]
  constructor
  · rintro ⟨hs, u, hu, hl⟩
    exact ⟨h _ hl, hs, u, hu, hl⟩
  · rintro ⟨_, hs, u, hu, hl⟩
    exact ⟨hs, u, hu, hl⟩

end Algoglyph.DirectionOptimizingBfs
