/-!
# Bellman–Ford: what a round guarantees, in Lean 4

The method in Lean 4 core (no Mathlib), over integer weights. An edge is `(from, to, weight)`, the
distances are a list of `(vertex, distance)` whose newest entry counts, `relaxEdge` is one step of
the script's inner loop, `round` relaxes every edge in the given order, and `rounds g k` runs k
rounds. `Walk g s k v c` is a chain of k edges of the graph from s to v that costs c.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `rounds_reach`: after k rounds the distance of v is at most the cost of every walk of at most k
  edges from the source to v, whatever the signs of the weights.
- `rounds_walk`: every distance is at every moment the cost of a walk from the source.
- `settled_least`: once a round changes nothing, every distance is the least cost of any walk, and
  a vertex with no distance cannot be reached. This is why the rounds may stop early.
- `cycle_never_settles`: when the source reaches a closed walk of negative cost, no number of rounds
  settles; so a round that changes nothing proves that there is no such cycle.

Not proved:
- That without a negative cycle V − 1 rounds suffice, or that a V-th round which still lowers a
  distance has one to show: both need that a walk of V edges repeats a vertex.
- That walking the parents back finds that cycle, and the counts of the rounds.
- That `algorithm.rhai` computes this model: no proof connects the script to it. The script skips
  the rounds after the first that changes nothing, which `settled_stays` justifies for the model.
-/

namespace Algoglyph.BellmanFord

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

/-- The distances after k rounds from `d`. -/
def rounds (g : List Edge) : Nat → Known → Known
  | 0, d => d
  | k + 1, d => round g (rounds g k d)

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

theorem rounds_keep {g : List Edge} {d : Known} {v : Nat} {c : Int} (h : AtMost d v c) (k : Nat) :
    AtMost (rounds g k d) v c := by
  induction k with
  | zero => exact h
  | succ k ih => exact round_keeps ih

theorem start_source (s : Nat) : AtMost (start s) s 0 :=
  ⟨0, by simp [start], Int.le_refl 0⟩

/-- After `j` rounds a distance is at most the cost of every walk of `k ≤ j` edges. -/
theorem rounds_reach {g : List Edge} {s k v : Nat} {c : Int} (w : Walk g s k v c) :
    ∀ j, k ≤ j → AtMost (rounds g j (start s)) v c := by
  induction w with
  | nil => intro j _; exact rounds_keep (start_source s) j
  | snoc e _ he ih =>
    intro j hj
    cases j with
    | zero => omega
    | succ j => exact round_head he (ih j (by omega))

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

theorem rounds_walk (g : List Edge) (s k : Nat) : Sound g s (rounds g k (start s)) := by
  induction k with
  | zero =>
    intro v x hx
    simp only [rounds, start, lookup_cons] at hx
    split at hx
    · rename_i hv; cases hx; exact ⟨0, hv ▸ Walk.nil⟩
    · simp at hx
  | succ k ih => exact fold_sound g (fun _ h => h) ih

/-- A round that changes nothing. -/
def Settled (g : List Edge) (d : Known) : Prop := round g d = d

instance (g : List Edge) (d : Known) : Decidable (Settled g d) :=
  inferInstanceAs (Decidable (round g d = d))

theorem settled_stays {g : List Edge} {d : Known} (h : Settled g d) (k : Nat) :
    rounds g k d = d := by
  induction k with
  | zero => rfl
  | succ k ih => simp only [rounds, ih]; exact h

theorem settled_below {g : List Edge} {s : Nat} {d : Known} (h : Settled g d) (h0 : AtMost d s 0)
    {k v : Nat} {c : Int} (w : Walk g s k v c) : AtMost d v c := by
  induction w with
  | nil => exact h0
  | snoc e _ he ih =>
    have := round_head he ih
    rwa [show round g d = d from h] at this

/-- Once settled, a distance is the least cost of any walk, and no distance means no walk. -/
theorem settled_least {g : List Edge} {s n : Nat} (h : Settled g (rounds g n (start s))) (v : Nat) :
    match (rounds g n (start s)).lookup v with
    | some x => (∃ k, Walk g s k v x) ∧ ∀ k c, Walk g s k v c → x ≤ c
    | none => ∀ k c, ¬ Walk g s k v c := by
  have below : ∀ {k c}, Walk g s k v c → AtMost (rounds g n (start s)) v c :=
    fun w => settled_below h (rounds_keep (start_source s) n) w
  split
  · rename_i x hx
    refine ⟨rounds_walk g s n v x hx, fun k c w => ?_⟩
    obtain ⟨y, hy, hle⟩ := below w
    rw [hx] at hy
    cases hy
    exact hle
  · rename_i hx
    intro k c w
    obtain ⟨y, hy, _⟩ := below w
    rw [hx] at hy
    cases hy

theorem walk_append {g : List Edge} {s v k : Nat} {c : Int} (w : Walk g s k v c) {m u : Nat} {b : Int}
    (z : Walk g v m u b) : Walk g s (k + m) u (c + b) := by
  induction z with
  | nil => simpa using w
  | snoc e _ he ih =>
    have := Walk.snoc e ih he
    rwa [Int.add_assoc] at this

/-- A negative closed walk within reach keeps every round changing something. -/
theorem cycle_never_settles {g : List Edge} {s v k m : Nat} {c b : Int} (reach : Walk g s k v c)
    (cycle : Walk g v m v b) (negative : b < 0) (n : Nat) : ¬ Settled g (rounds g n (start s)) := by
  intro h
  have least := settled_least h v
  split at least
  · obtain ⟨⟨j, w⟩, all⟩ := least
    have := all _ _ (walk_append w cycle)
    omega
  · exact least _ _ reach

/-- The vertices with a distance after n rounds, in order, each with it, and whether one more round
would change nothing: the answer of a graph of n vertices. -/
def answer (n s : Nat) (g : List Edge) : List (Nat × Int) × Bool :=
  let d := rounds g n (start s)
  ((List.range n).filterMap fun v => (d.lookup v).map (v, ·), decide (Settled g d))

/-- The edges as cases.json writes them, `[from, to, weight]`; anything else is dropped. -/
def edgesOf (rows : List (List Int)) : List Edge :=
  rows.filterMap fun
    | [u, v, w] => some (u.toNat, v.toNat, w)
    | _ => none

/-- An answer on plain lists: `[vertex, distance]` for each vertex that has one, and whether the
rounds settled. -/
def onLists (n s : Nat) (rows : List (List Int)) : List (List Int) × Bool :=
  let (d, settled) := answer n s (edgesOf rows)
  (d.map fun p => [(p.1 : Int), p.2], settled)

end Algoglyph.BellmanFord
