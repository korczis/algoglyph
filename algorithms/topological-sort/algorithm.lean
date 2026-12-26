/-!
# Topological order: its two certificates and Kahn's algorithm, in Lean 4

A graph is a list of directed edges `(u, v)`, self-loops and repeated edges allowed, and its
vertices are a list `vs`. An answer is certified without trusting the run that made it: an order
by checking every edge, a cycle by checking each of its steps. This file proves, for a model of
those two checks, why they are sound and that one of them always exists. The second half is
Kahn's algorithm as a model: take the first vertex with no incoming edge from a remaining vertex
out, again and again. With `vs` in ascending order that is the least ready vertex, the rule
`topo_order` of `crates/algoglyph-kernels/src/workflow/planner.rs` documents.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `acyclic_of_order`: if an order holds exactly the vertices and every edge points forward in it,
  no vertex reaches itself along the edges: the graph has no directed cycle.
- `closed_walk_is_cycle`, `no_order_of_closed_walk`: a non-empty list whose every vertex has an
  edge to the next one, and the last to the first, is a directed cycle, and then no topological
  order of the graph exists, whatever the vertices.
- `check_sound`: the two together. A certified order proves the graph acyclic; a certified cycle
  proves it is not and that it has no order. So no graph has both certificates.
- `kahn_perm`: Kahn's order followed by what it leaves over is a permutation of the vertices.
- `kahn_pred_first`: when a vertex is ordered, each of its predecessors is ordered before it.
- `kahn_leftover_blocked`: each vertex left over has a predecessor that is left over too.
- `kahn_orders_or_blocks`: on distinct vertices that hold both ends of every edge, Kahn's
  algorithm either leaves nothing and its order is a topological order, or leaves a non-empty set
  in which every vertex has a predecessor.
- `cycle_of_blocked`: a non-empty finite set in which every vertex has a predecessor holds a
  vertex on a directed cycle.
- `kahn_complete`, `order_exists_iff_acyclic`: so nothing is left over exactly when the graph is
  acyclic, and a topological order exists exactly when it is.
- `cycle_is_left_over`: every vertex on a directed cycle is left over.
- `path_trans`, `path_goes_forward`, `ready_iff`, `kahn_none`, `kahn_some`, `idxOf_cons_of_ne`:
  the steps on the way. `kahn` terminates on every input: Lean accepts its recursion, which takes
  one vertex out each time.
- `accepts_sound`: an answer that a one-pass check accepts is a topological order of the vertices, or a
  closed walk; the check packs the places into one number, so the reference cases are proved by it.

Not proved:
- Anything about `algorithm.rhai`: the script runs a depth-first search and takes the reverse
  postorder, or the part of the search path that closes a cycle. Neither that search nor the
  script is modelled here; the tests judge its answers by the same two certificates instead.
- Its other results: `place`, `backward`, `searches`, `edges_examined` and `events`.
- That the Rust `topo_order` or the JavaScript oracle computes this `kahn`. The Rust keeps a count
  of incoming edges and a sorted set of ready vertices, where this model looks at the edges again
  at each step, and it answers the leftover in the order of its input.
- That a leftover vertex lies on a cycle: one that a cycle merely leads to is left over as well.
- Any bound on the time: this model is simple, not linear.
-/

namespace Algoglyph.TopologicalSort

variable {V : Type}

/-- `Path g u v`: a directed walk of at least one edge of `g` from `u` to `v`. -/
inductive Path (g : List (V × V)) : V → V → Prop
  | edge {u v : V} (h : (u, v) ∈ g) : Path g u v
  | cons {u w v : V} (h : (u, w) ∈ g) (p : Path g w v) : Path g u v

/-- No vertex reaches itself along the edges of `g`. -/
def Acyclic (g : List (V × V)) : Prop := ∀ v, ¬ Path g v v

theorem path_trans {g : List (V × V)} {u w v : V} (p : Path g u w) (q : Path g w v) :
    Path g u v := by
  induction p with
  | edge h => exact .cons h q
  | cons h _ ih => exact .cons h (ih q)

/-! ## The two certificates -/

/-- `c` lists a closed walk: every vertex has an edge to the next one, and the last to the first. -/
def ClosedWalk (g : List (V × V)) (c : List V) : Prop :=
  c ≠ [] ∧ ∀ i (h : i < c.length),
    (c[i], c[(i + 1) % c.length]'(Nat.mod_lt _ (Nat.zero_lt_of_lt h))) ∈ g

theorem closed_walk_is_cycle {g : List (V × V)} {c : List V} (h : ClosedWalk g c) :
    ∃ v ∈ c, Path g v v := by
  obtain ⟨hne, hc⟩ := h
  have h0 : 0 < c.length := List.length_pos_iff.mpr hne
  have reach : ∀ k, ∀ hk : (k + 1) % c.length < c.length, Path g c[0] (c[(k + 1) % c.length]'hk) := by
    intro k
    induction k with
    | zero => intro hk; exact .edge (hc 0 h0)
    | succ k ih =>
      intro hk
      have hlt : (k + 1) % c.length < c.length := Nat.mod_lt _ h0
      have e := hc ((k + 1) % c.length) hlt
      simp only [Nat.mod_add_mod] at e
      exact path_trans (ih hlt) (.edge e)
  refine ⟨c[0], List.getElem_mem h0, ?_⟩
  have := reach (c.length - 1) (Nat.mod_lt _ h0)
  simpa [Nat.sub_add_cancel h0] using this

variable [DecidableEq V]

/-- `order` holds every vertex of `vs` as often as `vs` does, and every edge points forward. -/
def TopoOrder (vs : List V) (g : List (V × V)) (order : List V) : Prop :=
  order.Perm vs ∧ ∀ e ∈ g, order.idxOf e.1 < order.idxOf e.2

theorem path_goes_forward {g : List (V × V)} {order : List V}
    (h : ∀ e ∈ g, order.idxOf e.1 < order.idxOf e.2) {u v : V} (p : Path g u v) :
    order.idxOf u < order.idxOf v := by
  induction p with
  | edge he => exact h _ he
  | cons he _ ih => exact Nat.lt_trans (h _ he) ih

theorem acyclic_of_order {vs : List V} {g : List (V × V)} {order : List V}
    (h : TopoOrder vs g order) : Acyclic g :=
  fun _ p => Nat.lt_irrefl _ (path_goes_forward h.2 p)

theorem no_order_of_closed_walk {vs : List V} {g : List (V × V)} {c : List V}
    (h : ClosedWalk g c) : ¬ ∃ order, TopoOrder vs g order := by
  rintro ⟨_, ho⟩
  obtain ⟨v, _, p⟩ := closed_walk_is_cycle h
  exact acyclic_of_order ho v p

/-- An answer: an order, or the vertices of a cycle in edge order. -/
inductive Answer (V : Type) where
  | order (o : List V)
  | cycle (c : List V)

/-- What the checks outside and inside the script accept. -/
def Certified (vs : List V) (g : List (V × V)) : Answer V → Prop
  | .order o => TopoOrder vs g o
  | .cycle c => ClosedWalk g c

theorem check_sound {vs : List V} {g : List (V × V)} :
    (∀ o, Certified vs g (.order o) → Acyclic g) ∧
      (∀ c, Certified vs g (.cycle c) → ¬ Acyclic g ∧ ¬ ∃ o, TopoOrder vs g o) :=
  ⟨fun _ h => acyclic_of_order h, fun _ h =>
    ⟨fun ha => let ⟨v, _, p⟩ := closed_walk_is_cycle h; ha v p, no_order_of_closed_walk h⟩⟩

/-! ## Kahn's algorithm -/

theorem idxOf_cons_of_ne {x y : V} (l : List V) (h : x ≠ y) :
    (x :: l).idxOf y = l.idxOf y + 1 := by
  simp [List.idxOf_cons, h]

/-- `v` has no incoming edge from a vertex still in `rem`. -/
def ready (g : List (V × V)) (rem : List V) (v : V) : Bool :=
  g.all fun e => !(decide (e.2 = v)) || !(decide (e.1 ∈ rem))

theorem ready_iff {g : List (V × V)} {rem : List V} {v : V} :
    ready g rem v = true ↔ ∀ u, (u, v) ∈ g → u ∉ rem := by
  simp only [ready, List.all_eq_true, Bool.or_eq_true, Bool.not_eq_true', decide_eq_false_iff_not]
  constructor
  · intro h u hu
    rcases h (u, v) hu with h' | h'
    · exact absurd rfl h'
    · exact h'
  · rintro h ⟨a, b⟩ he
    by_cases hb : b = v
    · subst hb; exact .inr (h a he)
    · exact .inl hb

/-- Kahn's algorithm: take the first ready vertex of `rem` out, as long as there is one. The
answer is the order of removal and what was left when no vertex was ready. -/
def kahn (g : List (V × V)) (rem : List V) : List V × List V :=
  match _h : rem.find? (ready g rem) with
  | none => ([], rem)
  | some v => let r := kahn g (rem.erase v); (v :: r.1, r.2)
termination_by rem.length
decreasing_by
  have hm := List.mem_of_find?_eq_some _h
  have := List.length_erase_of_mem hm
  have := List.length_pos_of_mem hm
  omega

theorem kahn_none {g : List (V × V)} {rem : List V} (h : rem.find? (ready g rem) = none) :
    kahn g rem = ([], rem) := by
  rw [kahn]; split
  · rfl
  · rename_i h'; rw [h] at h'; cases h'

theorem kahn_some {g : List (V × V)} {rem : List V} {v : V}
    (h : rem.find? (ready g rem) = some v) :
    kahn g rem = (v :: (kahn g (rem.erase v)).1, (kahn g (rem.erase v)).2) := by
  rw [kahn]; split
  · rename_i h'; rw [h] at h'; cases h'
  · rename_i h'; rw [h] at h'; cases h'; rfl

theorem kahn_perm (g : List (V × V)) (rem : List V) :
    ((kahn g rem).1 ++ (kahn g rem).2).Perm rem := by
  induction hn : rem.length using Nat.strongRecOn generalizing rem with
  | ind n ih =>
    cases h : rem.find? (ready g rem) with
    | none => simp [kahn_none h]
    | some v =>
      have hm := List.mem_of_find?_eq_some h
      have hl := List.length_erase_of_mem hm
      have hp := List.length_pos_of_mem hm
      rw [kahn_some h]
      have := ih _ (by omega) (rem.erase v) rfl
      exact (List.Perm.cons v this).trans (List.perm_cons_erase hm).symm

theorem kahn_leftover_blocked (g : List (V × V)) (rem : List V) :
    ∀ v ∈ (kahn g rem).2, ∃ u ∈ (kahn g rem).2, (u, v) ∈ g := by
  induction hn : rem.length using Nat.strongRecOn generalizing rem with
  | ind n ih =>
    cases h : rem.find? (ready g rem) with
    | none =>
      rw [kahn_none h]
      intro v hv
      have hr := List.find?_eq_none.mp h v hv
      rw [ready_iff] at hr
      simp only [Classical.not_forall, Classical.not_not] at hr
      obtain ⟨u, he, hu⟩ := hr
      exact ⟨u, hu, he⟩
    | some v =>
      have hm := List.mem_of_find?_eq_some h
      have hl := List.length_erase_of_mem hm
      have hp := List.length_pos_of_mem hm
      rw [kahn_some h]
      exact ih _ (by omega) (rem.erase v) rfl

theorem kahn_pred_first {g : List (V × V)} {rem : List V} (hd : rem.Nodup) {u v : V}
    (he : (u, v) ∈ g) (hu : u ∈ rem) (hv : v ∈ (kahn g rem).1) :
    u ∈ (kahn g rem).1 ∧ (kahn g rem).1.idxOf u < (kahn g rem).1.idxOf v := by
  induction hn : rem.length using Nat.strongRecOn generalizing rem with
  | ind n ih =>
    cases h : rem.find? (ready g rem) with
    | none => rw [kahn_none h] at hv; cases hv
    | some w =>
      have hm := List.mem_of_find?_eq_some h
      have hl := List.length_erase_of_mem hm
      have hp := List.length_pos_of_mem hm
      have hr := ready_iff.mp (List.find?_some h)
      rw [kahn_some h] at hv ⊢
      simp only at hv ⊢
      have hvw : v ≠ w := fun e => hr u (e ▸ he) hu
      have hv' : v ∈ (kahn g (rem.erase w)).1 := (List.mem_cons.mp hv).resolve_left hvw
      by_cases huw : u = w
      · subst huw
        refine ⟨List.mem_cons_self, ?_⟩
        rw [List.idxOf_cons_self, idxOf_cons_of_ne _ hvw.symm]
        omega
      · have hu' : u ∈ rem.erase w := (List.mem_erase_of_ne huw).mpr hu
        have := ih _ (by omega) (hd.erase w) hu' hv' rfl
        refine ⟨List.mem_cons_of_mem _ this.1, ?_⟩
        rw [idxOf_cons_of_ne _ (Ne.symm huw), idxOf_cons_of_ne _ hvw.symm]
        omega

/-- Every edge joins two vertices of `vs`. -/
def Within (vs : List V) (g : List (V × V)) : Prop := ∀ e ∈ g, e.1 ∈ vs ∧ e.2 ∈ vs

theorem kahn_orders_or_blocks {vs : List V} {g : List (V × V)} (hd : vs.Nodup)
    (hw : Within vs g) :
    ((kahn g vs).2 = [] ∧ TopoOrder vs g (kahn g vs).1) ∨
      ((kahn g vs).2 ≠ [] ∧ ∀ v ∈ (kahn g vs).2, ∃ u ∈ (kahn g vs).2, (u, v) ∈ g) := by
  by_cases h : (kahn g vs).2 = []
  · refine .inl ⟨h, ?_, ?_⟩
    · have := kahn_perm g vs
      rwa [h, List.append_nil] at this
    · rintro ⟨u, v⟩ he
      have hp := kahn_perm g vs
      rw [h, List.append_nil] at hp
      exact (kahn_pred_first hd he (hw _ he).1 (hp.mem_iff.mpr (hw _ he).2)).2
  · exact .inr ⟨h, kahn_leftover_blocked g vs⟩

omit [DecidableEq V] in
theorem cycle_of_blocked {g : List (V × V)} (s : List V) (hne : s ≠ [])
    (hb : ∀ v ∈ s, ∃ u ∈ s, (u, v) ∈ g) : ∃ v ∈ s, Path g v v := by
  classical
  induction hn : s.length using Nat.strongRecOn generalizing s with
  | ind n ih =>
    obtain ⟨v, hv⟩ := List.exists_mem_of_ne_nil s hne
    by_cases hc : Path g v v
    · exact ⟨v, hv, hc⟩
    · obtain ⟨u, hu, he⟩ := hb v hv
      have hlt : (s.filter fun x => decide (Path g x v)).length < s.length := by
        apply List.length_filter_lt_length_iff_exists.mpr
        exact ⟨v, hv, by simpa using hc⟩
      have hu' : u ∈ s.filter fun x => decide (Path g x v) := by
        simpa using ⟨hu, Path.edge he⟩
      obtain ⟨w, hw, p⟩ := ih _ (hn ▸ hlt) (s.filter fun x => decide (Path g x v))
        (List.ne_nil_of_mem hu') (by
          intro x hx
          obtain ⟨hxs, hxp⟩ := by simpa using hx
          obtain ⟨y, hy, hey⟩ := hb x hxs
          exact ⟨y, by simpa using ⟨hy, Path.cons hey hxp⟩, hey⟩) rfl
      exact ⟨w, (List.mem_filter.mp hw).1, p⟩

theorem kahn_complete {vs : List V} {g : List (V × V)} (hd : vs.Nodup) (hw : Within vs g) :
    (kahn g vs).2 = [] ↔ Acyclic g := by
  rcases kahn_orders_or_blocks hd hw with ⟨h, ho⟩ | ⟨h, hb⟩
  · exact ⟨fun _ => acyclic_of_order ho, fun _ => h⟩
  · refine ⟨fun h' => absurd h' h, fun ha => ?_⟩
    obtain ⟨v, _, p⟩ := cycle_of_blocked _ h hb
    exact absurd p (ha v)

theorem order_exists_iff_acyclic {vs : List V} {g : List (V × V)} (hd : vs.Nodup)
    (hw : Within vs g) : (∃ order, TopoOrder vs g order) ↔ Acyclic g := by
  refine ⟨fun ⟨_, h⟩ => acyclic_of_order h, fun ha => ?_⟩
  rcases kahn_orders_or_blocks hd hw with ⟨_, ho⟩ | ⟨h, _⟩
  · exact ⟨_, ho⟩
  · exact absurd ((kahn_complete hd hw).mpr ha) h

theorem cycle_is_left_over {vs : List V} {g : List (V × V)} (hd : vs.Nodup)
    (hw : Within vs g) {v : V} (p : Path g v v) : v ∈ (kahn g vs).2 := by
  have back : ∀ {a b : V}, Path g a b → b ∈ (kahn g vs).1 →
      a ∈ (kahn g vs).1 ∧ (kahn g vs).1.idxOf a < (kahn g vs).1.idxOf b := by
    intro a b q hb
    induction q with
    | edge he => exact kahn_pred_first hd he (hw _ he).1 hb
    | cons he _ ih =>
      obtain ⟨hm, hlt⟩ := ih hb
      obtain ⟨hm', hlt'⟩ := kahn_pred_first hd he (hw _ he).1 hm
      exact ⟨hm', Nat.lt_trans hlt' hlt⟩
  have hv : v ∈ vs := by
    cases p with
    | edge he => exact (hw _ he).1
    | cons he _ => exact (hw _ he).1
  rcases List.mem_append.mp ((kahn_perm g vs).mem_iff.mpr hv) with h | h
  · exact absurd (back p h).2 (Nat.lt_irrefl _)
  · exact h

/-! ## An answer checked in one pass -/

/-- The places of the vertices of an order, packed into one number: digit `v` in base `b`. -/
def pack (b : Nat) (o : List Nat) : Nat := (o.zipIdx).foldl (fun a e => a + e.2 * b ^ e.1) 0
def digit (b p v : Nat) : Nat := p / b ^ v % b

/-- An order checked in one pass over it and one over the edges, whatever number `p` is given. -/
def forward (n : Nat) (p : Nat) (g : List (Nat × Nat)) (o : List Nat) : Bool :=
  Nat.beq o.length n && (o.zipIdx).all (fun e => Nat.blt e.1 n && Nat.beq (digit (n + 1) p e.1) e.2) &&
    g.all fun e => Nat.blt (digit (n + 1) p e.1) (digit (n + 1) p e.2)

theorem forward_sound {n p : Nat} {g : List (Nat × Nat)} {o : List Nat}
    (hg : ∀ e ∈ g, e.1 < n ∧ e.2 < n) (h : forward n p g o = true) :
    TopoOrder (List.range n) g o := by
  simp only [forward, Bool.and_eq_true, List.all_eq_true] at h
  obtain ⟨⟨hl, ho⟩, he⟩ := h
  have at' : ∀ i (hi : i < o.length), o[i] < n ∧ digit (n + 1) p o[i] = i := by
    intro i hi
    have := ho (o[i], i) (by rw [List.mk_mem_zipIdx_iff_getElem?]; simp [hi])
    simpa [Nat.blt_eq] using this
  have nd : o.Nodup := by
    rw [List.nodup_iff_pairwise_ne, List.pairwise_iff_getElem]
    intro i j hi hj hij e
    have a := (at' i hi).2
    have b := (at' j hj).2
    rw [e, b] at a
    omega
  have sub : ∀ v ∈ o, v < n := by
    intro v hv
    obtain ⟨i, hi, rfl⟩ := List.getElem_of_mem hv
    exact (at' i hi).1
  have perm : o.Perm (List.range n) := by
    refine (List.perm_ext_iff_of_nodup nd List.nodup_range).2 fun a =>
      ⟨fun ha => List.mem_range.2 (sub a ha), fun ha => Classical.byContradiction fun hn => ?_⟩
    have := (List.nodup_cons.2 ⟨hn, nd⟩).length_le_of_subset
      (List.cons_subset.2 ⟨ha, fun v hv => List.mem_range.2 (sub v hv)⟩)
    have hl' : o.length = n := by simpa using hl
    simp only [List.length_cons, List.length_range] at this
    omega
  have idx : ∀ v, v < n → digit (n + 1) p v = o.idxOf v := by
    intro v hv
    have hm : v ∈ o := perm.mem_iff.2 (List.mem_range.2 hv)
    have hi := List.idxOf_lt_length_iff.2 hm
    have := (at' _ hi).2
    rwa [List.getElem_idxOf] at this
  refine ⟨perm, fun e hm => ?_⟩
  have := he e hm
  rw [Nat.blt_eq, idx _ (hg e hm).1, idx _ (hg e hm).2] at this
  exact this

instance (g : List (Nat × Nat)) (c : List Nat) : Decidable (ClosedWalk g c) := by
  unfold ClosedWalk; infer_instance

/-! ## The reference cases, as cases.json writes them -/

def edges (l : List (List Nat)) : List (Nat × Nat) := l.map fun e => (e.getD 0 0, e.getD 1 0)

def answer (acyclic : Bool) (o c : List Nat) : Answer Nat := if acyclic then .order o else .cycle c

/-- The whole check of an answer: ends in range, then the order or the closed walk. -/
def accepts (n : Nat) (g : List (Nat × Nat)) (acyclic : Bool) (o c : List Nat) : Bool :=
  g.all (fun e => Nat.blt e.1 n && Nat.blt e.2 n) &&
    match acyclic with
    | true => forward n (pack (n + 1) o) g o
    | false => decide (ClosedWalk g c)

theorem accepts_sound {n : Nat} {g : List (Nat × Nat)} {acyclic : Bool} {o c : List Nat}
    (h : accepts n g acyclic o c = true) : Certified (List.range n) g (answer acyclic o c) := by
  simp only [accepts, Bool.and_eq_true, List.all_eq_true, Nat.blt_eq] at h
  cases acyclic with
  | true => exact forward_sound h.1 h.2
  | false => exact (of_decide_eq_true h.2 : ClosedWalk g c)

end Algoglyph.TopologicalSort
