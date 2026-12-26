/-!
# Merging duplicates with union-find

Records are natural numbers and a match is a pair of them, in Lean 4 core (no Mathlib). The merged
relation `Merged` is being joined by a chain of matches. The theorems say that it is the smallest
equivalence containing the matches, that uniting the two clusters of each match in turn computes
exactly it, and that a labelling accepted by `fn check` names exactly its classes.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `merged_equivalence`, `merged_of_mem`, `merged_least`: `Merged` is an equivalence, holds of every
  match, and is contained in every equivalence that holds of every match: it is the smallest one.
- `clusters_iff_merged`: after uniting the clusters of each match in turn, starting from every
  record alone, two records carry one label exactly when they are `Merged`.
- `clusters_order_irrelevant`: two lists with the same matches, in any order and with any
  repeats, give the same clusters; the similarity order cannot change who ends up together.
- `skipped_changes_nothing`: a match whose records are already merged adds nothing to the relation,
  so leaving it out of `merges` loses no pair.
- `lower_threshold_coarsens`: every pair merged at a threshold is merged at any lower one, so
  lowering the threshold never separates two records.
- `check_sound`: a labelling that agrees across every match, and names each record by a record it
  is merged with, gives one label to exactly the merged pairs. This is what `fn check` asserts of
  `comp`.

Not proved:
- That `algorithm.rhai` computes these clusters: the script keeps parent links with weighting and
  path compression, while the model relabels one cluster of the two at each match, and no proof
  connects the two. The package's tests hold the script to the graph engine's kernel, to an oracle
  of their own and to its `fn check` instead.
- That the graph search inside `fn check` finds the relation `Merged`.
- Which record names a cluster, the order of `merges`, and that they number the records less the
  clusters.
- The numbers the result reports (`precision`, `recall` and the counts behind them) and the running
  time. Similarities here are natural numbers, in the script floating-point numbers.
-/

namespace UnionFindEntityMerge

/-- The matches: pairs of records, either way round. -/
abbrev Matches := List (Nat × Nat)

/-- Joined by a chain of matches, each walked in either direction. -/
inductive Merged (ms : Matches) : Nat → Nat → Prop
  | refl (u : Nat) : Merged ms u u
  | fwd {u v w : Nat} : (u, v) ∈ ms → Merged ms v w → Merged ms u w
  | bwd {u v w : Nat} : (v, u) ∈ ms → Merged ms v w → Merged ms u w

theorem merged_of_mem {ms : Matches} {u v : Nat} (h : (u, v) ∈ ms) : Merged ms u v :=
  .fwd h (.refl v)

theorem merged_trans {ms : Matches} {u v w : Nat} (h₁ : Merged ms u v) (h₂ : Merged ms v w) :
    Merged ms u w := by
  induction h₁ with
  | refl => exact h₂
  | fwd m _ ih => exact .fwd m (ih h₂)
  | bwd m _ ih => exact .bwd m (ih h₂)

theorem merged_symm {ms : Matches} {u v : Nat} (h : Merged ms u v) : Merged ms v u := by
  induction h with
  | refl => exact .refl _
  | fwd m _ ih => exact merged_trans ih (.bwd m (.refl _))
  | bwd m _ ih => exact merged_trans ih (.fwd m (.refl _))

theorem merged_equivalence (ms : Matches) : Equivalence (Merged ms) :=
  ⟨.refl, merged_symm, merged_trans⟩

/-- Every equivalence that holds of the matches holds of every merged pair. -/
theorem merged_least {ms : Matches} {r : Nat → Nat → Prop} (hr : Equivalence r)
    (h : ∀ m ∈ ms, r m.1 m.2) {u v : Nat} (huv : Merged ms u v) : r u v := by
  induction huv with
  | refl => exact hr.refl _
  | fwd m _ ih => exact hr.trans (h _ m) ih
  | bwd m _ ih => exact hr.trans (hr.symm (h _ m)) ih

theorem merged_mono {ms ns : Matches} (h : ∀ m ∈ ms, m ∈ ns) {u v : Nat}
    (huv : Merged ms u v) : Merged ns u v :=
  merged_least (merged_equivalence ns) (fun m hm => merged_of_mem (h m hm)) huv

/-- One match: the second record's cluster takes the label of the first's. -/
def unite (comp : Nat → Nat) (m : Nat × Nat) : Nat → Nat :=
  fun v => if comp v = comp m.2 then comp m.1 else comp v

/-- The labels after every match in turn, from every record alone. -/
def clusters (ms : Matches) : Nat → Nat := ms.foldl unite id

/-- The matches as `cases.json` lists them, each `[record, record]`. -/
def matchesOf (ms : List (List Nat)) : Matches := ms.map fun m => (m.getD 0 0, m.getD 1 0)

/-- How many clusters `n` records are left in. -/
def resolved (n : Nat) (ms : Matches) : Nat :=
  ((List.range n).map (clusters ms)).eraseDups.length

/-- A record's label is a record of its own cluster, before and after every match. -/
theorem label_merged {ms : Matches} : ∀ (ns : Matches) (comp : Nat → Nat), (∀ m ∈ ns, m ∈ ms) →
    (∀ v, Merged ms v (comp v)) → ∀ v, Merged ms v (ns.foldl unite comp v) := by
  intro ns
  induction ns with
  | nil => intro comp _ h v; exact h v
  | cons m ns ih =>
    intro comp hs h
    refine ih (unite comp m) (fun k hk => hs k (List.mem_cons_of_mem _ hk)) ?_
    intro v
    unfold unite
    split
    · next e =>
      have h₁ : Merged ms v (comp m.2) := e ▸ h v
      have h₂ : Merged ms m.1 m.2 := merged_of_mem (hs m List.mem_cons_self)
      exact merged_trans h₁ (merged_trans (merged_symm (h m.2))
        (merged_trans (merged_symm h₂) (h m.1)))
    · exact h v

/-- Records with one label keep one label through every later match. -/
theorem same_label_kept : ∀ (ns : Matches) (comp : Nat → Nat) {u v : Nat}, comp u = comp v →
    ns.foldl unite comp u = ns.foldl unite comp v := by
  intro ns
  induction ns with
  | nil => intro comp u v h; exact h
  | cons m ns ih => intro comp u v h; exact ih (unite comp m) (by simp [unite, h])

/-- The two records of every match end with one label. -/
theorem match_same_label : ∀ (ns : Matches) (comp : Nat → Nat), ∀ m ∈ ns,
    ns.foldl unite comp m.1 = ns.foldl unite comp m.2 := by
  intro ns
  induction ns with
  | nil => intro _ m hm; cases hm
  | cons k ns ih =>
    intro comp m hm
    rcases List.mem_cons.mp hm with rfl | hm
    · exact same_label_kept ns (unite comp m) (by simp [unite])
    · exact ih (unite comp k) m hm

/-- What `fn check` asserts of `comp`: the records of every match share a label, and each label is
a record merged with those that carry it. -/
theorem check_sound {ms : Matches} {comp : Nat → Nat} (agree : ∀ m ∈ ms, comp m.1 = comp m.2)
    (named : ∀ v, Merged ms v (comp v)) (u v : Nat) : comp u = comp v ↔ Merged ms u v := by
  constructor
  · intro h
    exact merged_trans (named u) (h ▸ merged_symm (named v))
  · exact merged_least (r := fun a b => comp a = comp b)
      ⟨fun _ => rfl, fun h => h.symm, fun h k => h.trans k⟩ agree

theorem clusters_iff_merged (ms : Matches) (u v : Nat) :
    clusters ms u = clusters ms v ↔ Merged ms u v :=
  check_sound (match_same_label ms id) (label_merged ms id (fun _ h => h) (fun v => .refl v)) u v

theorem clusters_order_irrelevant {ms ns : Matches} (h : ∀ m, m ∈ ms ↔ m ∈ ns) (u v : Nat) :
    clusters ms u = clusters ms v ↔ clusters ns u = clusters ns v := by
  rw [clusters_iff_merged, clusters_iff_merged]
  exact ⟨merged_mono (fun m => (h m).mp), merged_mono (fun m => (h m).mpr)⟩

theorem skipped_changes_nothing {ms : Matches} {a b : Nat} (h : Merged ms a b) (u v : Nat) :
    Merged ((a, b) :: ms) u v ↔ Merged ms u v := by
  constructor
  · refine merged_least (merged_equivalence ms) ?_
    intro m hm
    rcases List.mem_cons.mp hm with rfl | hm
    · exact h
    · exact merged_of_mem hm
  · exact merged_mono (fun _ hm => List.mem_cons_of_mem _ hm)

/-- The candidate pairs at or above a threshold, each with its similarity. -/
def matchesAt (threshold : Nat) (pairs : List ((Nat × Nat) × Nat)) : Matches :=
  (pairs.filter (fun p => decide (threshold ≤ p.2))).map Prod.fst

theorem lower_threshold_coarsens {low high : Nat} (h : low ≤ high)
    (pairs : List ((Nat × Nat) × Nat)) {u v : Nat} (huv : Merged (matchesAt high pairs) u v) :
    Merged (matchesAt low pairs) u v := by
  refine merged_mono ?_ huv
  intro m hm
  obtain ⟨p, hp, rfl⟩ := List.mem_map.mp hm
  obtain ⟨hp, ht⟩ := List.mem_filter.mp hp
  exact List.mem_map.mpr
    ⟨p, List.mem_filter.mpr ⟨hp, decide_eq_true (Nat.le_trans h (of_decide_eq_true ht))⟩, rfl⟩

end UnionFindEntityMerge
