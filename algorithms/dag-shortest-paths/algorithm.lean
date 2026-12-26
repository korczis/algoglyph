/-!
# Shortest paths in a DAG: why one pass is enough, in Lean 4

The method in Lean 4 core (no Mathlib), over integer weights. An edge is `(from, to, weight)`, the
distances are a list of `(vertex, distance)` whose newest entry counts, and `round` relaxes a list of
edges once, from first to last. `Forward g` says that the edges stand in a topological order of their
tails: no edge leads to the tail of an edge before it, nor to its own.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `one_pass_eases`: after one pass over edges in such an order no edge offers a shorter way, whatever
  the signs of the weights and whatever the distances at the start.
- `one_pass_least`: so from the source alone one pass gives every vertex the least cost of any walk,
  and a vertex without a distance cannot be reached.
- `round_walk`: every distance is the cost of a walk from the source, in any order of the edges.

Not proved:
- That every graph without a cycle has such an order, or that Kahn's method finds it.
- That `algorithm.rhai` computes this model, and its counts: no proof connects the script to it. The
  script skips the vertices without a distance, whose edges `relaxEdge` leaves as they are.
-/

namespace Algoglyph.DagShortestPaths

/-- A directed edge: from, to, weight. -/
abbrev Edge := Nat × Nat × Int

/-- The distances known so far, the newest entry of a vertex first. -/
abbrev Known := List (Nat × Int)

/-- One edge relaxed. -/
def relaxEdge (d : Known) (e : Edge) : Known :=
  match d.lookup e.1 with
  | none => d
  | some a =>
    match d.lookup e.2.1 with
    | none => (e.2.1, a + e.2.2) :: d
    | some b => if a + e.2.2 < b then (e.2.1, a + e.2.2) :: d else d

/-- One round: every edge once, in the given order. -/
def round (g : List Edge) (d : Known) : Known := g.foldl relaxEdge d

/-- The start: the source at distance 0. -/
def start (s : Nat) : Known := [(s, 0)]

/-- A chain of k edges of `g` from `s` to a vertex, with the sum of their weights. -/
inductive Walk (g : List Edge) (s : Nat) : Nat → Nat → Int → Prop
  | nil : Walk g s 0 s 0
  | snoc {k : Nat} {c : Int} (e : Edge) (w : Walk g s k e.1 c) (he : e ∈ g) :
      Walk g s (k + 1) e.2.1 (c + e.2.2)

/-- `v` has a distance, and it is at most `c`. -/
def AtMost (d : Known) (v : Nat) (c : Int) : Prop := ∃ x, d.lookup v = some x ∧ x ≤ c

theorem lookup_cons (d : Known) (u v : Nat) (x : Int) :
    ((u, x) :: d).lookup v = if v = u then some x else d.lookup v := by
  by_cases h : v = u
  · simp [List.lookup, h]
  · have hb : (v == u) = false := by simp [h]
    simp [List.lookup, h, hb]

theorem relaxEdge_keeps {d : Known} {v : Nat} {c : Int} (e : Edge) (h : AtMost d v c) :
    AtMost (relaxEdge d e) v c := by
  obtain ⟨x, hx, hc⟩ := h
  unfold relaxEdge
  split
  · exact ⟨x, hx, hc⟩
  · split
    · rename_i hb
      refine ⟨x, ?_, hc⟩
      rw [lookup_cons]
      split
      · rename_i hv; rw [hv, hb] at hx; cases hx
      · exact hx
    · rename_i a _ b hb
      split
      · rename_i hlt
        unfold AtMost
        rw [lookup_cons]
        split
        · rename_i hv
          rw [hv, hb] at hx
          cases hx
          exact ⟨_, rfl, by omega⟩
        · exact ⟨x, hx, hc⟩
      · exact ⟨x, hx, hc⟩

theorem relaxEdge_head {d : Known} {c : Int} (e : Edge) (h : AtMost d e.1 c) :
    AtMost (relaxEdge d e) e.2.1 (c + e.2.2) := by
  obtain ⟨x, hx, hc⟩ := h
  unfold relaxEdge
  rw [hx]
  dsimp only
  split
  · exact ⟨x + e.2.2, by rw [lookup_cons]; simp, by omega⟩
  · rename_i b hb
    split
    · exact ⟨x + e.2.2, by rw [lookup_cons]; simp, by omega⟩
    · exact ⟨b, hb, by omega⟩

theorem round_keeps {g : List Edge} : ∀ {d : Known} {v : Nat} {c : Int}, AtMost d v c →
    AtMost (round g d) v c := by
  induction g with
  | nil => intro d v c h; exact h
  | cons e g ih => intro d v c h; exact ih (relaxEdge_keeps e h)

theorem round_head {g : List Edge} : ∀ {d : Known} {c : Int} {e : Edge}, e ∈ g → AtMost d e.1 c →
    AtMost (round g d) e.2.1 (c + e.2.2) := by
  induction g with
  | nil => intro d c e he; cases he
  | cons f g ih =>
    intro d c e he h
    cases he with
    | head => exact round_keeps (g := g) (relaxEdge_head _ h)
    | tail _ he => exact ih (d := relaxEdge d f) he (relaxEdge_keeps f h)

theorem start_source (s : Nat) : AtMost (start s) s 0 :=
  ⟨0, by simp [start], Int.le_refl 0⟩

/-- Every distance is the cost of a walk from the source. -/
def Sound (g : List Edge) (s : Nat) (d : Known) : Prop :=
  ∀ v x, d.lookup v = some x → ∃ k, Walk g s k v x

theorem relaxEdge_sound {g : List Edge} {s : Nat} {d : Known} {e : Edge} (he : e ∈ g)
    (h : Sound g s d) : Sound g s (relaxEdge d e) := by
  have new : ∀ a, d.lookup e.1 = some a → Sound g s ((e.2.1, a + e.2.2) :: d) := by
    intro a ha v x hx
    rw [lookup_cons] at hx
    split at hx
    · rename_i hv
      cases hx
      obtain ⟨k, w⟩ := h e.1 a ha
      exact ⟨k + 1, hv ▸ Walk.snoc e w he⟩
    · exact h v x hx
  unfold relaxEdge
  split
  · exact h
  · rename_i a ha
    split
    · exact new a ha
    · split
      · exact new a ha
      · exact h

theorem fold_sound {g : List Edge} {s : Nat} : ∀ (l : List Edge) {d : Known}, (∀ e ∈ l, e ∈ g) →
    Sound g s d → Sound g s (l.foldl relaxEdge d)
  | [], _, _, h => h
  | e :: l, _, hl, h =>
    fold_sound l (fun f hf => hl f (by simp [hf])) (relaxEdge_sound (hl e (by simp)) h)

/-- An edge that offers nothing: its head's distance is at most its tail's plus the weight. -/
def Eased (d : Known) (e : Edge) : Prop := ∀ a, d.lookup e.1 = some a → AtMost d e.2.1 (a + e.2.2)

theorem settled_below {g : List Edge} {s : Nat} {d : Known} (h : ∀ e ∈ g, Eased d e) (h0 : AtMost d s 0)
    {k v : Nat} {c : Int} (w : Walk g s k v c) : AtMost d v c := by
  induction w with
  | nil => exact h0
  | snoc e _ he ih =>
    obtain ⟨x, hx, hc⟩ := ih
    obtain ⟨y, hy, hle⟩ := h e he x hx
    exact ⟨y, hy, by omega⟩

theorem relaxEdge_other {d : Known} {v : Nat} (e : Edge) (h : v ≠ e.2.1) :
    (relaxEdge d e).lookup v = d.lookup v := by
  unfold relaxEdge
  split
  · rfl
  · split
    · rw [lookup_cons, ite_eq_right h]
    · split
      · rw [lookup_cons, ite_eq_right h]
      · rfl

theorem round_other {g : List Edge} {v : Nat} : ∀ {d : Known}, (∀ e ∈ g, v ≠ e.2.1) →
    (round g d).lookup v = d.lookup v := by
  induction g with
  | nil => intro d _; rfl
  | cons e g ih =>
    intro d h
    show (round g (relaxEdge d e)).lookup v = _
    rw [ih fun f hf => h f (by simp [hf]), relaxEdge_other e (h e (by simp))]

/-- The edges stand in a topological order of their tails. -/
def Forward (g : List Edge) : Prop :=
  g.Pairwise (fun e f => e.1 ≠ f.2.1) ∧ ∀ e ∈ g, e.1 ≠ e.2.1

instance (g : List Edge) : Decidable (Forward g) := by unfold Forward; infer_instance

theorem one_pass_eases {g : List Edge} : ∀ (d : Known), Forward g → ∀ e ∈ g, Eased (round g d) e := by
  induction g with
  | nil => intro _ _ e he; cases he
  | cons f g ih =>
    intro d h e he
    have later := (List.pairwise_cons.1 h.1).1
    have rest : Forward g := ⟨(List.pairwise_cons.1 h.1).2, fun x hx => h.2 x (by simp [hx])⟩
    cases he with
    | tail _ he => exact ih (relaxEdge d f) rest e he
    | head =>
      intro a ha
      have same : (round g (relaxEdge d f)).lookup f.1 = d.lookup f.1 := by
        rw [round_other later, relaxEdge_other f (h.2 f (by simp))]
      have ha : d.lookup f.1 = some a := same ▸ ha
      exact round_keeps (g := g) (relaxEdge_head f ⟨a, ha, Int.le_refl a⟩)

theorem round_walk (g : List Edge) (s : Nat) : Sound g s (round g (start s)) := by
  refine fold_sound g (fun _ h => h) ?_
  intro v x hx
  simp only [start, lookup_cons] at hx
  split at hx
  · rename_i hv; cases hx; exact ⟨0, hv ▸ Walk.nil⟩
  · simp at hx

/-- One pass in a topological order: a distance is the least cost of any walk, and no distance means
no walk. -/
theorem one_pass_least {g : List Edge} (h : Forward g) (s v : Nat) :
    match (round g (start s)).lookup v with
    | some x => (∃ k, Walk g s k v x) ∧ ∀ k c, Walk g s k v c → x ≤ c
    | none => ∀ k c, ¬ Walk g s k v c := by
  have below : ∀ {k c}, Walk g s k v c → AtMost (round g (start s)) v c :=
    fun w => settled_below (one_pass_eases (start s) h) (round_keeps (start_source s)) w
  split
  · rename_i x hx
    refine ⟨round_walk g s v x hx, fun k c w => ?_⟩
    obtain ⟨y, hy, hle⟩ := below w
    rw [hx] at hy
    cases hy
    exact hle
  · rename_i hx
    intro k c w
    obtain ⟨y, hy, _⟩ := below w
    rw [hx] at hy
    cases hy

/-- An answer on plain lists, the edges `[from, to, weight]`: taken by their tails in the given order
of the vertices, whether they stand forward, and `[vertex, distance]` for each vertex that has one. -/
def onLists (n s : Nat) (order : List Nat) (rows : List (List Int)) : List (List Int) × Bool :=
  let edges : List Edge := rows.filterMap fun
    | [u, v, w] => some (u.toNat, v.toNat, w)
    | _ => none
  let g := order.flatMap fun u => edges.filter (·.1 == u)
  let d := round g (start s)
  ((List.range n).filterMap fun v => (d.lookup v).map fun x => [(v : Int), x], decide (Forward g))

end Algoglyph.DagShortestPaths
