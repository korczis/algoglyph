/-!
# Strong components: why two linear checks certify them, in Lean 4

A graph is a list of directed edges `(u, v)`, self-loops and repeated edges allowed, and an answer
gives every vertex the number of its component. The answer is certified without trusting the search
that made it, by two checks that each look at every edge a fixed number of times: no edge leads into
a component with a greater number, and inside each component one vertex, the root, reaches every
other and is reached from every other without leaving the component. This file proves, for a model of
those two checks, that they say exactly what a strong component is.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `number_never_grows`: when no edge leads into a greater number, no path does.
- `certified_iff_mutual`: in a certified answer two vertices have the same number exactly when each
  reaches the other. So the answer is the strong components, neither split nor merged.
- `certified_unique`: two certified answers for one graph put the same vertices together, however
  they number them.
- `different_numbers_one_way`: between two components with different numbers paths lead in at most
  one direction, from the greater number to the smaller, so the components form no cycle and their
  numbers read backward are a topological order of them.
- `on_cycle_iff`: a vertex of a certified answer lies on a directed cycle exactly when its component
  has another vertex or it has an edge to itself. This is the list `cyclic`.
- `components_always_certifiable`: whenever some numbering puts together exactly the vertices that
  reach each other and no edge leads into a greater number, it is certified: the checks refuse no
  right answer so numbered.
- `certified_of_checks`: reading both checks off a finite graph on `n` numbered vertices (`checks`,
  which runs) certifies the answer. `cases.lean` does so for every reference case, so by
  `certified_iff_mutual` each reference answer is exactly the strong components of its graph.
- `inside_snoc`, `inside_flip`, `spread_sound`: the steps on the way to it.
- `reach_trans`, `reach_of_inside`, `walk_reach`, `walk_first`: the steps on the way.

Not proved:
- Anything about `algorithm.rhai`: Tarjan's search, its two stacks and its low links are not modelled
  here. That the search always gives a certified answer is his theorem of 1972; here the tests judge
  each of its answers instead, by these two checks and by a search from every vertex.
- That the Rust `strong_components` or the JavaScript oracle computes this model.
- Its other results: `later`, `between`, `most_waiting`, the counts and the events.
- That the breadth-first search inside the script's `check`, or `spread` here, meets every vertex
  reachable inside a component: `checks` may refuse a right answer, but accepts no wrong one.
- Any bound on the time.
-/

namespace Algoglyph.TarjanScc

variable {V : Type}

/-- `Reach g u v`: a directed walk of any length from `u` to `v`, the empty one included. -/
inductive Reach (g : List (V × V)) : V → V → Prop
  | refl (u : V) : Reach g u u
  | step {u w v : V} (h : (u, w) ∈ g) (p : Reach g w v) : Reach g u v

/-- `Walk g u v`: a directed walk of at least one edge. `Walk g v v` puts `v` on a cycle. -/
inductive Walk (g : List (V × V)) : V → V → Prop
  | edge {u v : V} (h : (u, v) ∈ g) : Walk g u v
  | step {u w v : V} (h : (u, w) ∈ g) (p : Walk g w v) : Walk g u v

/-- `Inside g c u v`: a walk from `u` to `v` whose every vertex has the number of `u`. -/
inductive Inside (g : List (V × V)) (c : V → Nat) : V → V → Prop
  | refl (u : V) : Inside g c u u
  | step {u w v : V} (h : (u, w) ∈ g) (same : c w = c u) (p : Inside g c w v) : Inside g c u v

theorem reach_trans {g : List (V × V)} {u w v : V} (p : Reach g u w) (q : Reach g w v) :
    Reach g u v := by
  induction p with
  | refl _ => exact q
  | step h _ ih => exact .step h (ih q)

theorem reach_of_inside {g : List (V × V)} {c : V → Nat} {u v : V} (p : Inside g c u v) :
    Reach g u v := by
  induction p with
  | refl u => exact .refl u
  | step h _ _ ih => exact .step h ih

theorem walk_reach {g : List (V × V)} {u v : V} (p : Walk g u v) : Reach g u v := by
  induction p with
  | edge h => exact .step h (.refl _)
  | step h _ ih => exact .step h ih

/-- A walk of at least one edge is an edge and then a walk of any length. -/
theorem walk_first {g : List (V × V)} {u v : V} (p : Walk g u v) :
    ∃ w, (u, w) ∈ g ∧ Reach g w v := by
  cases p with
  | edge h => exact ⟨v, h, .refl v⟩
  | step h q => exact ⟨_, h, walk_reach q⟩

/-- An edge and then a walk of any length is a walk of at least one edge. -/
theorem walk_of_step {g : List (V × V)} {u w v : V} (h : (u, w) ∈ g) (p : Reach g w v) :
    Walk g u v := by
  induction p generalizing u with
  | refl _ => exact .edge h
  | step h' _ ih => exact .step h (ih h')

/-- What the checks outside and inside the script accept: no edge leads into a greater number, and
the root of each vertex's component reaches it and is reached from it inside the component. -/
structure Certified (g : List (V × V)) (c : V → Nat) (root : Nat → V) : Prop where
  down : ∀ e ∈ g, c e.2 ≤ c e.1
  out : ∀ v, Inside g c (root (c v)) v
  back : ∀ v, Inside g c v (root (c v))

theorem number_never_grows {g : List (V × V)} {c : V → Nat} (down : ∀ e ∈ g, c e.2 ≤ c e.1)
    {u v : V} (p : Reach g u v) : c v ≤ c u := by
  induction p with
  | refl _ => exact Nat.le_refl _
  | step h _ ih => exact Nat.le_trans ih (down _ h)

theorem certified_iff_mutual {g : List (V × V)} {c : V → Nat} {root : Nat → V}
    (h : Certified g c root) (u v : V) : c u = c v ↔ Reach g u v ∧ Reach g v u := by
  constructor
  · intro e
    have hu := h.back u
    have hv := h.back v
    have ou := h.out u
    have ov := h.out v
    rw [e] at hu ou
    exact ⟨reach_trans (reach_of_inside hu) (reach_of_inside ov),
      reach_trans (reach_of_inside hv) (reach_of_inside ou)⟩
  · rintro ⟨p, q⟩
    exact Nat.le_antisymm (number_never_grows h.down q) (number_never_grows h.down p)

theorem certified_unique {g : List (V × V)} {c d : V → Nat} {r s : Nat → V}
    (hc : Certified g c r) (hd : Certified g d s) (u v : V) : c u = c v ↔ d u = d v :=
  (certified_iff_mutual hc u v).trans (certified_iff_mutual hd u v).symm

theorem different_numbers_one_way {g : List (V × V)} {c : V → Nat} {root : Nat → V}
    (h : Certified g c root) {u v : V} (ne : c u ≠ c v) (p : Reach g u v) :
    c v < c u ∧ ¬ Reach g v u :=
  ⟨Nat.lt_of_le_of_ne (number_never_grows h.down p) (fun e => ne e.symm),
    fun q => ne ((certified_iff_mutual h u v).mpr ⟨p, q⟩)⟩

theorem on_cycle_iff {g : List (V × V)} {c : V → Nat} {root : Nat → V}
    (h : Certified g c root) (v : V) :
    Walk g v v ↔ (∃ w, w ≠ v ∧ c w = c v) ∨ (v, v) ∈ g := by
  constructor
  · intro p
    obtain ⟨w, he, q⟩ := walk_first p
    by_cases e : w = v
    · subst e; exact .inr he
    · exact .inl ⟨w, e, (certified_iff_mutual h w v).mpr ⟨q, .step he (.refl w)⟩⟩
  · rintro (⟨w, ne, e⟩ | he)
    · obtain ⟨p, q⟩ := (certified_iff_mutual h w v).mp e
      cases q with
      | refl _ => exact absurd rfl ne
      | step he q' => exact walk_of_step he (reach_trans q' p)
    · exact .edge he

/-- A walk between two vertices that reach each other stays among vertices that do. -/
theorem inside_of_mutual {g : List (V × V)} {c : V → Nat}
    (mutual_iff : ∀ u v, c u = c v ↔ Reach g u v ∧ Reach g v u) {u v : V} (p : Reach g u v)
    (q : Reach g v u) : Inside g c u v := by
  induction p with
  | refl u => exact .refl u
  | step he p' ih =>
    have back := reach_trans q (.step he (.refl _))
    exact .step he ((mutual_iff _ _).mpr ⟨reach_trans p' q, .step he (.refl _)⟩) (ih back)

theorem components_always_certifiable {g : List (V × V)} {c : V → Nat} {root : Nat → V}
    (down : ∀ e ∈ g, c e.2 ≤ c e.1)
    (mutual_iff : ∀ u v, c u = c v ↔ Reach g u v ∧ Reach g v u)
    (rooted : ∀ v, c (root (c v)) = c v) : Certified g c root where
  down := down
  out v := let ⟨p, q⟩ := (mutual_iff _ _).mp (rooted v); inside_of_mutual mutual_iff p q
  back v := let ⟨p, q⟩ := (mutual_iff _ _).mp (rooted v); inside_of_mutual mutual_iff q p

/-! ## The definitions run: a cycle of two, a vertex below it, a vertex with an edge to itself -/

/-- `0 ⇄ 1 → 2` and `3 → 3`. -/
def sample : List (Nat × Nat) := [(0, 1), (1, 0), (1, 2), (3, 3)]

/-- The numbers the search gives: 2 is taken off first, then 1 and 0, then 3. -/
def number : Nat → Nat
  | 0 => 1
  | 1 => 1
  | 2 => 0
  | _ => 2

example : ∀ e ∈ sample, number e.2 ≤ number e.1 := by decide
example : Inside sample number 0 1 := .step (w := 1) (by decide) rfl (.refl 1)
example : Inside sample number 1 0 := .step (w := 0) (by decide) rfl (.refl 0)
example : Walk sample 3 3 := .edge (by decide)

/-! ## The two checks, run on a finite graph -/

/-- A walk inside a component goes on along an edge that stays in it. -/
theorem inside_snoc {g : List (V × V)} {c : V → Nat} {u v w : V} (p : Inside g c u v)
    (h : (v, w) ∈ g) (same : c w = c v) : Inside g c u w := by
  induction p with
  | refl _ => exact .step h same (.refl w)
  | step h' same' _ ih => exact .step h' same' (ih h same)

/-- Every edge turned round. -/
def flip (g : List (V × V)) : List (V × V) := g.map fun e => (e.2, e.1)

theorem inside_flip {g : List (V × V)} {c : V → Nat} {u v : V} (p : Inside (flip g) c u v) :
    Inside g c v u := by
  induction p with
  | refl u => exact .refl u
  | @step u w v h same _ ih =>
    have h' : (w, u) ∈ g := by
      obtain ⟨⟨a, b⟩, he, e⟩ := List.mem_map.mp h
      simp only [Prod.mk.injEq] at e
      rw [← e.1, ← e.2]; exact he
    exact inside_snoc ih h' same.symm

/-- `k` rounds, each adding the ends of the edges that leave `s` and stay in their component. -/
def spread [DecidableEq V] (g : List (V × V)) (c : V → Nat) : Nat → List V → List V
  | 0, s => s
  | k + 1, s => spread g c k
      (s ++ (g.filter fun e => decide (e.1 ∈ s ∧ c e.2 = c e.1 ∧ e.2 ∉ s)).map (·.2))

theorem spread_sound [DecidableEq V] {g : List (V × V)} {c : V → Nat} {r : V} (k : Nat) (s : List V)
    (hs : ∀ x ∈ s, Inside g c r x) : ∀ x ∈ spread g c k s, Inside g c r x := by
  induction k generalizing s with
  | zero => exact hs
  | succ k ih =>
    refine ih _ fun x hx => ?_
    rcases List.mem_append.mp hx with h | h
    · exact hs x h
    · obtain ⟨⟨a, b⟩, he, rfl⟩ := List.mem_map.mp h
      obtain ⟨hg, hd⟩ := List.mem_filter.mp he
      have ⟨ha, same, _⟩ := of_decide_eq_true hd
      exact inside_snoc (hs a ha) hg same

/-- The number of `v`: the place of the first component that lists it. -/
def numberOf (n : Nat) (components : List (List Nat)) (v : Fin n) : Nat :=
  components.findIdx (·.contains v.val)

/-- The root of a component: the first vertex it lists. -/
def rootOf (n : Nat) [NeZero n] (components : List (List Nat)) (k : Nat) : Fin n :=
  Fin.ofNat n ((components.getD k []).headD 0)

/-- The edges `[from, to]` between the vertices `0` to `n - 1`; a pair that names no such vertex is dropped. -/
def edgesOf (n : Nat) (pairs : List (List Nat)) : List (Fin n × Fin n) :=
  pairs.filterMap fun
    | [u, v] => if h : u < n ∧ v < n then some (⟨u, h.1⟩, ⟨v, h.2⟩) else none
    | _ => none

/-- Both checks: no edge into a greater number, and every vertex met from the root of its component
and, along the edges turned round, meeting it. -/
def checks (n : Nat) (g : List (Fin n × Fin n)) (c : Fin n → Nat) (root : Nat → Fin n) : Bool :=
  g.all (fun e => decide (c e.2 ≤ c e.1)) && decide (∀ v : Fin n,
    v ∈ spread g c n [root (c v)] ∧ v ∈ spread (flip g) c n [root (c v)])

theorem certified_of_checks {n : Nat} {g : List (Fin n × Fin n)} {c : Fin n → Nat}
    {root : Nat → Fin n} (h : checks n g c root = true) : Certified g c root := by
  simp only [checks, Bool.and_eq_true, List.all_eq_true, decide_eq_true_eq] at h
  have start (g : List (Fin n × Fin n)) (r : Fin n) : ∀ x ∈ [r], Inside g c r x := by
    intro x hx
    rw [List.mem_singleton.mp hx]; exact .refl r
  exact ⟨h.1, fun v => spread_sound n _ (start _ _) v (h.2 v).1,
    fun v => inside_flip (spread_sound n _ (start _ _) v (h.2 v).2)⟩

/-- A ring split in two, and two vertices with no way back merged, are both refused. -/
example : checks 2 (edgesOf 2 [[0, 1], [1, 0]]) (numberOf 2 [[1], [0]]) (rootOf 2 [[1], [0]]) = false := by
  decide
example : checks 2 (edgesOf 2 [[0, 1]]) (numberOf 2 [[0, 1]]) (rootOf 2 [[0, 1]]) = false := by decide

end Algoglyph.TarjanScc
