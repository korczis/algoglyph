/-!
# Dijkstra or A*: both always answer, both paths are shortest, A* processes no more cells, in Lean 4

`algoglyph.pathfinding.compare` runs one loop twice: a queue ordered by `g + h`, first in first
out among equals, a cell pushed again when its `g` improves, a stale entry skipped, a stop when
the goal is processed or the queue is empty. Dijkstra is the loop with `h = 0`; A* takes the
Manhattan distance to the goal, or 0. This file models that loop, the parents it stores and the
path read off them. The loop counts its steps down from `fuel` and answers `outOfFuel` at 0;
`enough G` is 4 * (width * height + 1) + 2, and "enough fuel" below means at least that many. Where
the list names no graph or map, a statement holds on every grid of the model, with any walls, start
and goal.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `grid_total`: with enough fuel neither search, with either estimate, answers `outOfFuel`;
  `fuel_irrelevant`: with enough fuel the run is the one `enough G` gives.
- `found_iff`: with enough fuel a search answers "found, cost n" exactly when n is the length of a
  walk from start to goal and no walk is shorter. `noPath_iff`: with enough fuel it answers "no
  path" exactly when there is no walk from start to goal.
- `shortest_path_or_none`: with enough fuel one of two things holds. Either the search finds a cost
  n, and following the parents back from the goal, for any bound above n, gives one list of n + 1
  cells that begins at the start, ends at the goal, moves only between neighbours and is no longer
  than any other such list. Or it answers "no path" and there is no walk.
- `same_cost`: at any fuel, when Dijkstra and A* (Manhattan) both find a path, the costs are equal.
- `same_verdict`: with enough fuel Dijkstra and A* (Manhattan) give equal answers: both the same
  cost, or both "no path".
- `astar_processed_subset`: with enough fuel each cell A* (Manhattan) processes is processed by
  Dijkstra too. `astar_processed_le`: so A* processes at most as many cells as Dijkstra.
- `noPath_saves_nothing`: with enough fuel, when there is no walk to the goal, both process exactly
  the cells that a walk from the start reaches, and equally many.
- `zero_is_dijkstra`: at any fuel A* with the estimate 0 gives the same run as Dijkstra: the answer,
  the list of processed cells in its order, the parents and the number of pushes.
- `manhattan_consistent`: one move lowers the Manhattan distance to the goal by at most 1.
  `manhattan_never_over`: that distance is at most the length of any walk to the goal.
- `search_optimal`: on every graph of unit moves, under a consistent estimate (one move lowers it by
  at most 1), at any fuel, a cost found is the length of a walk, and no walk is shorter.
  `search_noPath`: there, "no path" means that there is no walk. `search_path`: there, when a cost
  is found, the parents give a shortest path, as above.
- `processed_once`: there, no cell is processed twice.
- `default_runs`: on the page's 21 x 13 grid with a wall at x = 10, start (2, 6), goal (18, 6) and
  fuel 300, with the passage in row 2, the page's default, both costs are 24; Dijkstra processes
  219 cells and pushes 227, A* (Manhattan) processes 125 and pushes 164.
- `centre_runs`, `edge_runs`, `closed_runs`: there, the answers and the same two counts with the
  passage in row 6, with it in row 12, and with no passage.
- `counts_more`: on every grid, counts read with an answer other than `outOfFuel` are the counts at
  every larger fuel.
- `runF_eq`: at any fuel `runF`, the form with lookup tables in which the kernel computes these
  counts, gives the same run as the model.

Not proved:
- Anything about `algorithm.rhai`: the package has none yet, and the engine is the Rust module
  `crates/algoglyph-kernels/src/pathfinding/mod.rs`. This is a model of its loop, not that code.
- The binary heap and the complexity O(V log V): the queue here is a sorted list, there a heap keyed
  by priority and push number. That the two pop in the same order is not proved.
- The engine's validation: sides from 1 to 64, walls inside the grid, a start and a goal inside it
  and free. The model takes any grid and any two cells, so here a walk may begin inside a wall.
- Bounded integers and flat indices: the engine counts in `u32`, marks an unknown cost by `u32::MAX`
  and an unknown parent by `usize::MAX`, and numbers a cell `y * width + x`. Here numbers are
  unbounded, unknown is `none`, and a cell is a pair.
- That the engine reads the same costs: it relaxes from the stored `g[i]` and counts the cost from
  the path, while the model takes both from the entry it pops.
- The `findings`, the `stale_skipped` count, the trace of queue events and the page's replay of it.
- The counts on the open field, on the pocket map and for other goal rows.
-/

namespace Algoglyph.PathfindingCompare
variable {V : Type} [DecidableEq V]

/-- `Walk nbrs s v n`: `n` unit moves lead from `s` to `v`. -/
inductive Walk (nbrs : V → List V) (s : V) : V → Nat → Prop
  | nil : Walk nbrs s s 0
  | snoc {u v : V} {n : Nat} (w : Walk nbrs s u n) (h : v ∈ nbrs u) : Walk nbrs s v (n + 1)

/-- One move lowers the estimate by at most its cost, 1. -/
def Consistent (nbrs : V → List V) (h : V → Nat) : Prop :=
  ∀ u v, v ∈ nbrs u → h u ≤ h v + 1

structure Entry (V : Type) where
  prio : Nat
  cell : V
  g : Nat

/-- Insert behind every entry of equal priority: first pushed, first popped. -/
def insert (e : Entry V) : List (Entry V) → List (Entry V)
  | [] => [e]
  | q :: r => if q.prio ≤ e.prio then q :: insert e r else e :: q :: r

structure Front (V : Type) where
  queue : List (Entry V)
  label : V → Option Nat
  parent : V → Option V
  pushed : Nat

/-- Is `n` better than what is known? -/
def better (n : Nat) : Option Nat → Bool
  | none => true
  | some old => decide (n < old)

/-- Offer the cost `n`, reached from `u`, to each neighbour that is not processed. -/
def relax (h : V → Nat) (u : V) (n : Nat) (done : List V) : List V → Front V → Front V
  | [], f => f
  | v :: r, f =>
    if v ∉ done ∧ better n (f.label v) = true then
      relax h u n done r ⟨insert ⟨n + h v, v, n⟩ f.queue,
        fun w => if w = v then some n else f.label w,
        fun w => if w = v then some u else f.parent w, f.pushed + 1⟩
    else relax h u n done r f

inductive Outcome
  | found (cost : Nat)
  | noPath
  | outOfFuel
deriving DecidableEq

/-- What a search leaves: its answer, the processed cells (the last one first), the parents. -/
structure Run (V : Type) where
  outcome : Outcome
  processed : List V
  parent : V → Option V
  pushed : Nat

/-- The part of a run the page shows as numbers. -/
structure Counts where
  outcome : Outcome
  processed : Nat
  pushed : Nat
deriving DecidableEq

def Run.counts : Run V → Counts
  | ⟨o, p, _, n⟩ => ⟨o, p.length, n⟩

def loop (nbrs : V → List V) (h : V → Nat) (t : V) : Nat → Front V → List V → Run V
  | 0, f, done => ⟨.outOfFuel, done, f.parent, f.pushed⟩
  | k + 1, f, done =>
    match f.queue with
    | [] => ⟨.noPath, done, f.parent, f.pushed⟩
    | e :: q =>
      if e.cell ∈ done then loop nbrs h t k ⟨q, f.label, f.parent, f.pushed⟩ done
      else if e.cell = t then ⟨.found e.g, e.cell :: done, f.parent, f.pushed⟩
      else loop nbrs h t k (relax h e.cell (e.g + 1) (e.cell :: done) (nbrs e.cell)
        ⟨q, f.label, f.parent, f.pushed⟩) (e.cell :: done)

def search (nbrs : V → List V) (h : V → Nat) (fuel : Nat) (s t : V) : Run V :=
  loop nbrs h t fuel
    ⟨[⟨h s, s, 0⟩], fun w => if w = s then some 0 else none, fun _ => none, 1⟩ []

/-- Follow the parents from `v` back to `s`, putting each cell in front of the later ones. -/
def climb (parent : V → Option V) (s : V) : Nat → V → List V → Option (List V)
  | 0, _, _ => none
  | k + 1, v, later =>
    if v = s then some (v :: later)
    else match parent v with
      | none => none
      | some u => climb parent s k u (v :: later)

/-- The path of a run, read off its parents in at most `k` steps. -/
def Run.path (r : Run V) (k : Nat) (s t : V) : Option (List V) := climb r.parent s k t []

/-- Each cell of the list is a neighbour of the one before it. -/
def Legal (nbrs : V → List V) : List V → Prop
  | [] => True
  | [_] => True
  | a :: b :: r => b ∈ nbrs a ∧ Legal nbrs (b :: r)

/-! ## The queue -/

omit [DecidableEq V] in
theorem mem_insert {e x : Entry V} : ∀ {q : List (Entry V)}, x ∈ insert e q ↔ x = e ∨ x ∈ q
  | [] => by simp [insert]
  | a :: r => by
    unfold insert
    split
    · simp only [List.mem_cons, mem_insert (q := r)]
      constructor
      · rintro (h | h | h) <;> simp [h]
      · rintro (h | h | h) <;> simp [h]
    · simp

def Sorted (q : List (Entry V)) : Prop := q.Pairwise fun a b => a.prio ≤ b.prio

omit [DecidableEq V] in
theorem sorted_insert {e : Entry V} : ∀ {q : List (Entry V)}, Sorted q → Sorted (insert e q)
  | [], _ => by simp [insert, Sorted]
  | a :: r, hs => by
    have ha := List.pairwise_cons.mp hs
    unfold insert
    split
    · rename_i hle
      refine List.pairwise_cons.mpr ⟨fun x hx => ?_, sorted_insert ha.2⟩
      rcases mem_insert.mp hx with rfl | hx
      · exact hle
      · exact ha.1 x hx
    · rename_i hlt
      refine List.pairwise_cons.mpr ⟨fun x hx => ?_, hs⟩
      rcases List.mem_cons.mp hx with rfl | hx
      · omega
      · have := ha.1 x hx; omega

/-! ## What holds before every pop -/

/-- The part of the invariant that also holds while neighbours are being relaxed. -/
structure Held (nbrs : V → List V) (h : V → Nat) (s : V) (f : Front V) (done : List V) :
    Prop where
  start : f.label s = some 0
  sorted : Sorted f.queue
  queued : ∀ v n, f.label v = some n → v ∉ done → ∃ e ∈ f.queue, e.cell = v ∧ e.g = n
  entry : ∀ e ∈ f.queue, e.prio = e.g + h e.cell ∧ Walk nbrs s e.cell e.g ∧
    ∃ n, f.label e.cell = some n ∧ n ≤ e.g
  settled : ∀ v ∈ done, ∃ n, f.label v = some n ∧ ∀ e ∈ f.queue, n + h v ≤ e.prio

/-- Every neighbour of a processed cell is labelled at most one move further. -/
def Closed (nbrs : V → List V) (f : Front V) (done : List V) : Prop :=
  ∀ u ∈ done, ∀ v ∈ nbrs u, ∃ a b, f.label u = some a ∧ f.label v = some b ∧ b ≤ a + 1

theorem relax_held {nbrs : V → List V} {h : V → Nat} {s u : V} {g : Nat} {done : List V}
    (hc : Consistent nbrs h) (wu : Walk nbrs s u g) :
    ∀ (r : List V) (f : Front V), (∀ v ∈ r, v ∈ nbrs u) → Held nbrs h s f done →
      (∀ v ∈ done, ∃ n, f.label v = some n ∧ n + h v ≤ g + h u) →
      Held nbrs h s (relax h u (g + 1) done r f) done ∧
      (∀ v ∈ done, (relax h u (g + 1) done r f).label v = f.label v) ∧
      (∀ v n, f.label v = some n →
        ∃ m, (relax h u (g + 1) done r f).label v = some m ∧ m ≤ n) ∧
      (∀ v ∈ r, ∃ m, (relax h u (g + 1) done r f).label v = some m ∧ m ≤ g + 1)
  | [], f, _, hf, _ => by
    refine ⟨hf, fun _ _ => rfl, fun v n hv => ⟨n, hv, Nat.le_refl n⟩, ?_⟩
    intro v hv; cases hv
  | v :: r, f, hr, hf, hb => by
    have hvn : v ∈ nbrs u := hr v List.mem_cons_self
    have hr' : ∀ w ∈ r, w ∈ nbrs u := fun w hw => hr w (List.mem_cons_of_mem _ hw)
    have hcv := hc u v hvn
    unfold relax
    split
    · rename_i hyes
      obtain ⟨hvd, hbet⟩ := hyes
      have hne : ∀ w ∈ done, w ≠ v := fun w hw he => hvd (he ▸ hw)
      have held : Held nbrs h s ⟨insert ⟨g + 1 + h v, v, g + 1⟩ f.queue,
          fun w => if w = v then some (g + 1) else f.label w,
          fun w => if w = v then some u else f.parent w, f.pushed + 1⟩ done := by
        refine ⟨?_, sorted_insert hf.sorted, ?_, ?_, ?_⟩
        · by_cases hsv : s = v
          · subst hsv
            rw [hf.start] at hbet
            simp [better] at hbet
          · simp [hsv, hf.start]
        · intro w n hw hwd
          by_cases hwv : w = v
          · subst hwv
            simp at hw
            exact ⟨_, mem_insert.mpr (Or.inl rfl), rfl, hw⟩
          · simp [hwv] at hw
            obtain ⟨e, he, h1, h2⟩ := hf.queued w n hw hwd
            exact ⟨e, mem_insert.mpr (Or.inr he), h1, h2⟩
        · intro e he
          rcases mem_insert.mp he with rfl | he
          · exact ⟨rfl, .snoc wu hvn, g + 1, by simp, Nat.le_refl _⟩
          · obtain ⟨h1, h2, n, h3, h4⟩ := hf.entry e he
            refine ⟨h1, h2, ?_⟩
            by_cases hev : e.cell = v
            · rw [hev] at h3
              rw [h3] at hbet
              have : g + 1 < n := by simpa [better] using hbet
              exact ⟨g + 1, by simp [hev], by omega⟩
            · exact ⟨n, by simp [hev, h3], h4⟩
        · intro w hw
          obtain ⟨n, h1, h2⟩ := hf.settled w hw
          obtain ⟨n', h1', h3⟩ := hb w hw
          have hnn : n' = n := by rw [h1] at h1'; exact (Option.some.inj h1').symm
          subst hnn
          refine ⟨n', by simp [hne w hw, h1], fun e he => ?_⟩
          rcases mem_insert.mp he with rfl | he
          · show n' + h w ≤ g + 1 + h v
            omega
          · exact h2 e he
      have hb' : ∀ w ∈ done, ∃ n, (if w = v then some (g + 1) else f.label w) = some n ∧
          n + h w ≤ g + h u := by
        intro w hw
        obtain ⟨n, h1, h2⟩ := hb w hw
        exact ⟨n, by simp [hne w hw, h1], h2⟩
      obtain ⟨i1, i2, i3, i4⟩ := relax_held hc wu r _ hr' held hb'
      refine ⟨i1, fun w hw => by rw [i2 w hw]; simp [hne w hw], ?_, ?_⟩
      · intro w n hw
        by_cases hwv : w = v
        · subst hwv
          obtain ⟨m, hm, hle⟩ := i3 w (g + 1) (by simp)
          rw [hw] at hbet
          have : g + 1 < n := by simpa [better] using hbet
          exact ⟨m, hm, by omega⟩
        · exact i3 w n (by simp [hwv, hw])
      · intro w hw
        rcases List.mem_cons.mp hw with rfl | hw
        · exact i3 w (g + 1) (by simp)
        · exact i4 w hw
    · rename_i hno
      obtain ⟨i1, i2, i3, i4⟩ := relax_held hc wu r f hr' hf hb
      refine ⟨i1, i2, i3, fun w hw => ?_⟩
      rcases List.mem_cons.mp hw with rfl | hw
      · by_cases hd : w ∈ done
        · obtain ⟨n, h1, h2⟩ := hb w hd
          exact ⟨n, by rw [i2 w hd, h1], by omega⟩
        · cases hl : f.label w with
          | none => exact absurd ⟨hd, by simp [hl, better]⟩ hno
          | some n =>
            have hn : ¬ g + 1 < n := fun hlt => hno ⟨hd, by simp [hl, better, hlt]⟩
            obtain ⟨m, hm, hle⟩ := i3 w n hl
            exact ⟨m, hm, by omega⟩
      · exact i4 w hw

/-- Every walk either ended inside the processed cells or left a queued entry at most its cost. -/
theorem frontier {nbrs : V → List V} {h : V → Nat} {s : V} {f : Front V} {done : List V}
    (hc : Consistent nbrs h) (hf : Held nbrs h s f done) (hcl : Closed nbrs f done)
    {v : V} {n : Nat} (w : Walk nbrs s v n) :
    (∃ e ∈ f.queue, e.prio ≤ n + h v) ∨ (v ∈ done ∧ ∃ a, f.label v = some a ∧ a ≤ n) := by
  have step : ∀ (v : V) (a n : Nat), f.label v = some a → a ≤ n →
      (∃ e ∈ f.queue, e.prio ≤ n + h v) ∨ (v ∈ done ∧ ∃ a, f.label v = some a ∧ a ≤ n) := by
    intro v a n hl ha
    by_cases hd : v ∈ done
    · exact Or.inr ⟨hd, a, hl, ha⟩
    · obtain ⟨e, he, h1, h2⟩ := hf.queued v a hl hd
      have hp := (hf.entry e he).1
      rw [h1, h2] at hp
      exact Or.inl ⟨e, he, by omega⟩
  induction w with
  | nil => exact step s 0 0 hf.start (Nat.le_refl 0)
  | @snoc u v n _ hv ih =>
    rcases ih with ⟨e, he, hle⟩ | ⟨hd, a, hl, ha⟩
    · have := hc u v hv
      exact Or.inl ⟨e, he, by omega⟩
    · obtain ⟨a', b, h1, h2, h3⟩ := hcl u hd v hv
      rw [hl] at h1
      cases h1
      exact step v b (n + 1) h2 (by omega)

/-! ## The parents -/

/-- The parents lead from `v` to `s` in `n` moves, each one a move of the graph. -/
inductive Traced (nbrs : V → List V) (parent : V → Option V) (s : V) : V → Nat → Prop
  | here : Traced nbrs parent s s 0
  | up {u v : V} {n : Nat} (hs : v ≠ s) (hp : parent v = some u) (hv : v ∈ nbrs u)
      (ht : Traced nbrs parent s u n) : Traced nbrs parent s v (n + 1)

/-- A labelled cell is the start, or its parent is processed and labelled one move less. -/
def Rooted (nbrs : V → List V) (s : V) (f : Front V) (done : List V) : Prop :=
  ∀ v n, f.label v = some n → (v = s ∧ n = 0) ∨ (v ≠ s ∧ ∃ u ∈ done, ∃ m,
    f.parent v = some u ∧ v ∈ nbrs u ∧ f.label u = some m ∧ n = m + 1)

omit [DecidableEq V] in
theorem rooted_traced {nbrs : V → List V} {s : V} {f : Front V} {done : List V}
    (hr : Rooted nbrs s f done) : ∀ (n : Nat) (v : V), f.label v = some n →
      Traced nbrs f.parent s v n
  | n, v, hl => by
    rcases hr v n hl with ⟨rfl, rfl⟩ | ⟨hs, u, _, m, hp, hv, hm, rfl⟩
    · exact .here
    · exact .up hs hp hv (rooted_traced hr m u hm)

omit [DecidableEq V] in
theorem traced_walk {nbrs : V → List V} {parent : V → Option V} {s v : V} {n : Nat}
    (ht : Traced nbrs parent s v n) : Walk nbrs s v n := by
  induction ht with
  | here => exact .nil
  | up _ _ hv _ ih => exact .snoc ih hv

theorem relax_rooted {nbrs : V → List V} {h : V → Nat} {s u : V} {g : Nat} {done : List V}
    (hu : u ∈ done) : ∀ (r : List V) (f : Front V), (∀ v ∈ r, v ∈ nbrs u) →
      f.label s = some 0 → f.label u = some g → Rooted nbrs s f done →
      Rooted nbrs s (relax h u (g + 1) done r f) done
  | [], _, _, _, _, hf => hf
  | v :: r, f, hr, hs, hl, hf => by
    have hr' : ∀ w ∈ r, w ∈ nbrs u := fun w hw => hr w (List.mem_cons_of_mem _ hw)
    unfold relax
    split
    · rename_i hyes
      obtain ⟨hvd, hbet⟩ := hyes
      have hne : ∀ w ∈ done, w ≠ v := fun w hw he => hvd (he ▸ hw)
      have hsv : v ≠ s := by
        intro he
        rw [he, hs] at hbet
        simp [better] at hbet
      refine relax_rooted hu r _ hr' (by simp [Ne.symm hsv, hs]) (by simp [hne u hu, hl]) ?_
      intro w n hw
      by_cases hwv : w = v
      · subst hwv
        simp at hw
        exact Or.inr ⟨hsv, u, hu, g, by simp, hr w List.mem_cons_self,
          by simp [hne u hu, hl], hw.symm⟩
      · simp only [hwv, ite_false] at hw
        rcases hf w n hw with h1 | ⟨h1, x, hx, m, h2, h3, h4, h5⟩
        · exact Or.inl h1
        · exact Or.inr ⟨h1, x, hx, m, by simp [hwv, h2], h3, by simp [hne x hx, h4], h5⟩
    · exact relax_rooted hu r f hr' hs hl hf

theorem climb_traced {nbrs : V → List V} {parent : V → Option V} {s v : V} {n : Nat}
    (ht : Traced nbrs parent s v n) : ∀ later : List V, Legal nbrs (v :: later) →
      ∃ p, (∀ k, n < k → climb parent s k v later = some p) ∧ Legal nbrs p ∧
        p.head? = some s ∧ p.getLast? = (v :: later).getLast? ∧
        p.length = n + 1 + later.length := by
  induction ht with
  | here =>
    intro later hl
    refine ⟨s :: later, fun k hk => ?_, hl, rfl, rfl, by simp; omega⟩
    obtain ⟨k, rfl⟩ : ∃ j, k = j + 1 := ⟨k - 1, by omega⟩
    simp [climb]
  | @up u v n hs hp hv _ ih =>
    intro later hl
    obtain ⟨p, h1, h2, h3, h4, h5⟩ := ih (v :: later) ⟨hv, hl⟩
    refine ⟨p, fun k hk => ?_, h2, h3, ?_, by simp at h5; omega⟩
    · obtain ⟨k, rfl⟩ : ∃ j, k = j + 1 := ⟨k - 1, by omega⟩
      simp only [climb, hs, ite_false, hp]
      exact h1 k (by omega)
    · rw [h4, List.getLast?_cons_cons]

omit [DecidableEq V] in
theorem legal_walk {nbrs : V → List V} {s v : V} : ∀ (r : List V) (u : V) (m : Nat),
    Walk nbrs s u m → Legal nbrs (u :: r) → (u :: r).getLast? = some v →
      Walk nbrs s v (m + r.length)
  | [], u, m, w, _, hv => by
    simp at hv
    subst hv
    exact w
  | a :: r, u, m, w, hl, hv => by
    rw [List.getLast?_cons_cons] at hv
    have := legal_walk r a (m + 1) (.snoc w hl.1) hl.2 hv
    rw [List.length_cons, show m + (r.length + 1) = m + 1 + r.length by omega]
    exact this

/-! ## What a finished search has shown -/

/-- When the goal is processed at cost `n`: which cells were processed before it. -/
structure Region (nbrs : V → List V) (h : V → Nat) (s t : V) (n : Nat) (done : List V) :
    Prop where
  goal : t ∈ done
  below : ∀ v ∈ done, ∃ m, Walk nbrs s v m ∧ m + h v ≤ n + h t
  above : ∀ v m, Walk nbrs s v m → m + h v < n + h t → v ∈ done

/-- What a run claims about every walk, about its processed cells and about its parents. -/
def Right (nbrs : V → List V) (h : V → Nat) (s t : V) (r : Run V) : Prop :=
  r.processed.Nodup ∧ match r.outcome with
  | .found n => (Walk nbrs s t n ∧ ∀ m, Walk nbrs s t m → n ≤ m) ∧
      Region nbrs h s t n r.processed ∧ Traced nbrs r.parent s t n
  | .noPath => (∀ m, ¬ Walk nbrs s t m) ∧ ∀ v, v ∈ r.processed ↔ ∃ m, Walk nbrs s v m
  | .outOfFuel => True

theorem loop_right {nbrs : V → List V} {h : V → Nat} {s t : V} (hc : Consistent nbrs h) :
    ∀ (k : Nat) (f : Front V) (done : List V), Held nbrs h s f done → Closed nbrs f done →
      Rooted nbrs s f done → done.Nodup → t ∉ done →
      Right nbrs h s t (loop nbrs h t k f done)
  | 0, _, _, _, _, _, hnd, _ => ⟨hnd, trivial⟩
  | k + 1, f, done, hf, hcl, hro, hnd, ht => by
    have reach : ∀ v ∈ done, ∃ n, f.label v = some n ∧ Walk nbrs s v n := fun v hv => by
      obtain ⟨n, h1, _⟩ := hf.settled v hv
      exact ⟨n, h1, traced_walk (rooted_traced hro n v h1)⟩
    unfold loop
    split
    · rename_i hq
      have all : ∀ v m, Walk nbrs s v m → v ∈ done := by
        intro v m w
        rcases frontier hc hf hcl w with ⟨e, he, _⟩ | ⟨hd, _⟩
        · rw [hq] at he; cases he
        · exact hd
      exact ⟨hnd, fun m w => ht (all t m w), fun v =>
        ⟨fun hv => let ⟨n, _, w⟩ := reach v hv; ⟨n, w⟩, fun ⟨m, w⟩ => all v m w⟩⟩
    · rename_i e q hq
      have heq : e ∈ f.queue := by rw [hq]; exact List.mem_cons_self
      have hsub : ∀ x ∈ q, x ∈ f.queue := fun x hx => by
        rw [hq]; exact List.mem_cons_of_mem _ hx
      have hs : Sorted (e :: q) := hq ▸ hf.sorted
      have hmin := (List.pairwise_cons.mp hs).1
      have hmin' : ∀ x ∈ f.queue, e.prio ≤ x.prio := fun x hx => by
        rw [hq] at hx
        rcases List.mem_cons.mp hx with rfl | hx
        · exact Nat.le_refl _
        · exact hmin x hx
      obtain ⟨hp, hw, n, hl, hn⟩ := hf.entry e heq
      split
      · rename_i hd
        refine loop_right hc k _ done ⟨hf.start, (List.pairwise_cons.mp hs).2, ?_,
          fun x hx => hf.entry x (hsub x hx), fun v hv => ?_⟩ hcl hro hnd ht
        · intro v n hv hvd
          obtain ⟨x, hx, h1, h2⟩ := hf.queued v n hv hvd
          rw [hq] at hx
          rcases List.mem_cons.mp hx with rfl | hx
          · exact absurd (h1 ▸ hd) hvd
          · exact ⟨x, hx, h1, h2⟩
        · obtain ⟨n, h1, h2⟩ := hf.settled v hv
          exact ⟨n, h1, fun x hx => h2 x (hsub x hx)⟩
      · rename_i hd
        have hnd' : (e.cell :: done).Nodup := List.nodup_cons.mpr ⟨hd, hnd⟩
        -- the popped entry is the newest of its cell: its `g` is the label
        have hng : n = e.g := by
          obtain ⟨x, hx, h1, h2⟩ := hf.queued e.cell n hl hd
          have hpx := (hf.entry x hx).1
          rw [h1, h2] at hpx
          have := hmin' x hx
          omega
        subst hng
        split
        · rename_i het
          subst het
          refine ⟨hnd', ⟨hw, fun m w => ?_⟩, ⟨List.mem_cons_self, fun v hv => ?_,
            fun v m w hm => ?_⟩, rooted_traced hro _ _ hl⟩
          · rcases frontier hc hf hcl w with ⟨x, hx, hle⟩ | ⟨hd', _⟩
            · have := hmin' x hx; omega
            · exact absurd hd' hd
          · rcases List.mem_cons.mp hv with rfl | hv
            · exact ⟨_, hw, Nat.le_refl _⟩
            · obtain ⟨m, h1, h2⟩ := hf.settled v hv
              have := h2 e heq
              exact ⟨m, traced_walk (rooted_traced hro m v h1), by omega⟩
          · rcases frontier hc hf hcl w with ⟨x, hx, hle⟩ | ⟨hd', _⟩
            · have := hmin' x hx; omega
            · exact List.mem_cons_of_mem _ hd'
        · rename_i het
          have held : Held nbrs h s ⟨q, f.label, f.parent, f.pushed⟩ (e.cell :: done) := by
            refine ⟨hf.start, (List.pairwise_cons.mp hs).2, ?_,
              fun x hx => hf.entry x (hsub x hx), ?_⟩
            · intro v n hv hvd
              have hv1 : v ≠ e.cell := fun he => hvd (he ▸ List.mem_cons_self)
              have hv2 : v ∉ done := fun hm => hvd (List.mem_cons_of_mem _ hm)
              obtain ⟨x, hx, h1, h2⟩ := hf.queued v n hv hv2
              rw [hq] at hx
              rcases List.mem_cons.mp hx with rfl | hx
              · exact absurd h1.symm hv1
              · exact ⟨x, hx, h1, h2⟩
            · intro v hv
              rcases List.mem_cons.mp hv with rfl | hv
              · exact ⟨e.g, hl, fun x hx => by have := hmin x hx; omega⟩
              · obtain ⟨n, h1, h2⟩ := hf.settled v hv
                exact ⟨n, h1, fun x hx => h2 x (hsub x hx)⟩
          have hb : ∀ v ∈ e.cell :: done, ∃ n, f.label v = some n ∧
              n + h v ≤ e.g + h e.cell := by
            intro v hv
            rcases List.mem_cons.mp hv with rfl | hv
            · exact ⟨e.g, hl, Nat.le_refl _⟩
            · obtain ⟨n, h1, h2⟩ := hf.settled v hv
              exact ⟨n, h1, by have := h2 e heq; omega⟩
          have hro' : Rooted nbrs s ⟨q, f.label, f.parent, f.pushed⟩ (e.cell :: done) := by
            intro v n hv
            rcases hro v n hv with h1 | ⟨h1, u, hu, h2⟩
            · exact Or.inl h1
            · exact Or.inr ⟨h1, u, List.mem_cons_of_mem _ hu, h2⟩
          obtain ⟨i1, i2, i3, i4⟩ := relax_held hc hw (nbrs e.cell)
            ⟨q, f.label, f.parent, f.pushed⟩ (fun _ hv => hv) held hb
          refine loop_right hc k _ _ i1 ?_ (relax_rooted List.mem_cons_self _ _
            (fun _ hv => hv) hf.start hl hro') hnd' ?_
          · intro u hu v hv
            rcases List.mem_cons.mp hu with rfl | hu'
            · obtain ⟨m, hm, hle⟩ := i4 v hv
              exact ⟨e.g, m, by rw [i2 _ hu]; exact hl, hm, hle⟩
            · obtain ⟨a, b, h1, h2, h3⟩ := hcl u hu' v hv
              obtain ⟨m, hm, hle⟩ := i3 v b h2
              exact ⟨a, m, by rw [i2 u hu]; exact h1, hm, by omega⟩
          · intro hm
            rcases List.mem_cons.mp hm with he | hm
            · exact het he.symm
            · exact ht hm

theorem search_right {nbrs : V → List V} {h : V → Nat} (hc : Consistent nbrs h)
    (fuel : Nat) (s t : V) : Right nbrs h s t (search nbrs h fuel s t) := by
  refine loop_right hc fuel _ [] ⟨by simp, by simp [Sorted], ?_, ?_, by simp⟩
    (fun u hu => by cases hu) ?_ List.nodup_nil (by simp)
  · intro v n hv _
    by_cases hvs : v = s
    · subst hvs
      simp at hv
      exact ⟨_, List.mem_singleton.mpr rfl, rfl, hv⟩
    · simp [hvs] at hv
  · intro e he
    cases List.mem_singleton.mp he
    exact ⟨by simp, .nil, 0, by simp, Nat.le_refl 0⟩
  · intro v n hv
    by_cases hvs : v = s
    · subst hvs
      simp at hv
      exact Or.inl ⟨rfl, hv.symm⟩
    · simp [hvs] at hv

/-- `n` is the length of a walk from `s` to `t`, and no walk is shorter. -/
def Shortest (nbrs : V → List V) (s t : V) (n : Nat) : Prop :=
  Walk nbrs s t n ∧ ∀ m, Walk nbrs s t m → n ≤ m

theorem search_found {nbrs : V → List V} {h : V → Nat} (hc : Consistent nbrs h)
    {fuel : Nat} {s t : V} {n : Nat} (hr : (search nbrs h fuel s t).outcome = .found n) :
    Shortest nbrs s t n ∧ Region nbrs h s t n (search nbrs h fuel s t).processed ∧
      Traced nbrs (search nbrs h fuel s t).parent s t n := by
  have := (search_right hc fuel s t).2
  rwa [hr] at this

theorem search_optimal {nbrs : V → List V} {h : V → Nat} (hc : Consistent nbrs h)
    {fuel : Nat} {s t : V} {n : Nat} (hr : (search nbrs h fuel s t).outcome = .found n) :
    Walk nbrs s t n ∧ ∀ m, Walk nbrs s t m → n ≤ m := (search_found hc hr).1

theorem search_reached {nbrs : V → List V} {h : V → Nat} (hc : Consistent nbrs h)
    {fuel : Nat} {s t : V} (hr : (search nbrs h fuel s t).outcome = .noPath) :
    (∀ m, ¬ Walk nbrs s t m) ∧
      ∀ v, v ∈ (search nbrs h fuel s t).processed ↔ ∃ m, Walk nbrs s v m := by
  have := (search_right hc fuel s t).2
  rwa [hr] at this

theorem search_noPath {nbrs : V → List V} {h : V → Nat} (hc : Consistent nbrs h)
    {fuel : Nat} {s t : V} (hr : (search nbrs h fuel s t).outcome = .noPath) :
    ∀ m, ¬ Walk nbrs s t m := (search_reached hc hr).1

theorem processed_once {nbrs : V → List V} {h : V → Nat} (hc : Consistent nbrs h)
    (fuel : Nat) (s t : V) : (search nbrs h fuel s t).processed.Nodup :=
  (search_right hc fuel s t).1

/-- `p` is a legal path from `s` to `t`, and no legal path has fewer cells. -/
def ShortestPath (nbrs : V → List V) (s t : V) (p : List V) : Prop :=
  (Legal nbrs p ∧ p.head? = some s ∧ p.getLast? = some t) ∧
    ∀ q, Legal nbrs q → q.head? = some s → q.getLast? = some t → p.length ≤ q.length

theorem search_path {nbrs : V → List V} {h : V → Nat} (hc : Consistent nbrs h)
    {fuel : Nat} {s t : V} {n : Nat} (hr : (search nbrs h fuel s t).outcome = .found n) :
    ∃ p, (∀ k, n < k → (search nbrs h fuel s t).path k s t = some p) ∧
      ShortestPath nbrs s t p ∧ p.length = n + 1 := by
  obtain ⟨⟨_, hmin⟩, _, htr⟩ := search_found hc hr
  obtain ⟨p, h1, h2, h3, h4, h5⟩ := climb_traced htr [] trivial
  refine ⟨p, h1, ⟨⟨h2, h3, h4⟩, fun q hq hs ht => ?_⟩, h5⟩
  match q, hs with
  | a :: r, hs =>
    cases hs
    have := hmin _ (legal_walk r s 0 .nil hq ht)
    simp at h5 ⊢
    omega

/-! ## The search ends -/

/-- How many cells of `all` are not processed. -/
def left (all done : List V) : Nat := (all.filter fun v => decide (v ∉ done)).length

theorem left_mono (c : V) (done : List V) : ∀ all : List V, left all (c :: done) ≤ left all done
  | [] => Nat.le_refl _
  | a :: r => by
    have ih := left_mono c done r
    unfold left at ih ⊢
    by_cases h1 : a ∈ done
    · rw [List.filter_cons_of_neg (by simp [h1]), List.filter_cons_of_neg (by simp [h1])]
      exact ih
    · rw [List.filter_cons_of_pos (l := r) (p := fun v => decide (v ∉ done)) (by simp [h1])]
      by_cases h2 : a = c
      · rw [List.filter_cons_of_neg (by simp [h2])]
        exact Nat.le_succ_of_le ih
      · rw [List.filter_cons_of_pos (by simp [h1, h2])]
        exact Nat.succ_le_succ ih

theorem left_drop {c : V} {done : List V} (hd : c ∉ done) :
    ∀ all : List V, c ∈ all → left all (c :: done) + 1 ≤ left all done
  | [], h => by cases h
  | a :: r, h => by
    by_cases hac : a = c
    · subst hac
      have := left_mono a done r
      unfold left at this ⊢
      rw [List.filter_cons_of_neg (by simp), List.filter_cons_of_pos (by simp [hd])]
      exact Nat.succ_le_succ this
    · have ih := left_drop hd r ((List.mem_cons.mp h).resolve_left (Ne.symm hac))
      unfold left at ih ⊢
      by_cases h1 : a ∈ done
      · rw [List.filter_cons_of_neg (by simp [h1]), List.filter_cons_of_neg (by simp [h1])]
        exact ih
      · rw [List.filter_cons_of_pos (by simp [h1, hac]), List.filter_cons_of_pos (by simp [h1])]
        exact Nat.succ_le_succ ih

omit [DecidableEq V] in
theorem length_insert (e : Entry V) : ∀ q : List (Entry V), (insert e q).length = q.length + 1
  | [] => rfl
  | a :: r => by
    unfold insert
    split
    · simp [length_insert e r]
    · rfl

theorem relax_queue {h : V → Nat} {u : V} {n : Nat} {done : List V} :
    ∀ (r : List V) (f : Front V),
      (relax h u n done r f).queue.length ≤ f.queue.length + r.length ∧
      ∀ e ∈ (relax h u n done r f).queue, e ∈ f.queue ∨ e.cell ∈ r
  | [], f => ⟨Nat.le_refl _, fun _ he => Or.inl he⟩
  | v :: r, f => by
    unfold relax
    split
    · obtain ⟨h1, h2⟩ := relax_queue (h := h) (u := u) (n := n) (done := done) r
        ⟨insert ⟨n + h v, v, n⟩ f.queue, fun w => if w = v then some n else f.label w,
          fun w => if w = v then some u else f.parent w, f.pushed + 1⟩
      refine ⟨?_, fun e he => ?_⟩
      · simp only [length_insert, List.length_cons] at h1 ⊢
        omega
      · rcases h2 e he with h3 | h3
        · rcases mem_insert.mp h3 with rfl | h3
          · exact Or.inr List.mem_cons_self
          · exact Or.inl h3
        · exact Or.inr (List.mem_cons_of_mem _ h3)
    · obtain ⟨h1, h2⟩ := relax_queue (h := h) (u := u) (n := n) (done := done) r f
      refine ⟨by simp only [List.length_cons]; omega, fun e he => ?_⟩
      exact (h2 e he).imp id (List.mem_cons_of_mem _)

/-- Each step takes one entry; a processed cell adds at most `b` and is never processed again. -/
theorem loop_total {nbrs : V → List V} {h : V → Nat} {t : V} {all : List V} {b : Nat}
    (hall : ∀ u, ∀ v ∈ nbrs u, v ∈ all) (hb : ∀ u, (nbrs u).length ≤ b) :
    ∀ (k : Nat) (f : Front V) (done : List V), (∀ e ∈ f.queue, e.cell ∈ all) →
      f.queue.length + b * left all done < k →
      (loop nbrs h t k f done).outcome ≠ .outOfFuel
  | 0, _, _, _, hk => absurd hk (Nat.not_lt_zero _)
  | k + 1, f, done, hf, hk => by
    unfold loop
    split
    · simp
    · rename_i e q hq
      rw [hq] at hf hk
      have hq' : ∀ x ∈ q, x.cell ∈ all := fun x hx => hf x (List.mem_cons_of_mem _ hx)
      rw [List.length_cons] at hk
      split
      · exact loop_total hall hb k _ done hq' (by show q.length + _ < k; omega)
      · rename_i hd
        split
        · simp
        · obtain ⟨h1, h2⟩ := relax_queue (h := h) (u := e.cell) (n := e.g + 1)
            (done := e.cell :: done) (nbrs e.cell) ⟨q, f.label, f.parent, f.pushed⟩
          refine loop_total hall hb k _ _ (fun x hx => ?_) ?_
          · exact (h2 x hx).elim (hq' x) (hall e.cell _)
          · have h3 := Nat.mul_le_mul_left b (left_drop hd all (hf e List.mem_cons_self))
            rw [Nat.mul_add, Nat.mul_one] at h3
            have h4 := hb e.cell
            simp only at h1
            omega

/-- More fuel changes nothing once the search has answered. -/
theorem loop_more {nbrs : V → List V} {h : V → Nat} {t : V} (j : Nat) :
    ∀ (k : Nat) (f : Front V) (done : List V), (loop nbrs h t k f done).outcome ≠ .outOfFuel →
      loop nbrs h t (k + j) f done = loop nbrs h t k f done
  | 0, _, _, ho => absurd rfl ho
  | k + 1, f, done, ho => by
    rw [show k + 1 + j = k + j + 1 by omega]
    unfold loop at ho ⊢
    split
    · rfl
    · rename_i e q hq
      simp only [hq] at ho
      split
      · rename_i hd
        rw [ite_eq_left hd] at ho
        exact loop_more j k _ _ ho
      · rename_i hd
        rw [ite_eq_right hd] at ho
        split
        · rfl
        · rename_i het
          rw [ite_eq_right het] at ho
          exact loop_more j k _ _ ho

/-! ## The grid -/

abbrev Cell := Nat × Nat

structure Grid where
  width : Nat
  height : Nat
  wall : Cell → Bool

def Grid.free (G : Grid) (c : Cell) : Bool :=
  decide (c.1 < G.width) && decide (c.2 < G.height) && !G.wall c

/-- Passable neighbours in the contract's order: north, east, south, west. -/
def Grid.nbrs (G : Grid) (c : Cell) : List Cell :=
  ((if c.2 = 0 then [] else [(c.1, c.2 - 1)]) ++ [(c.1 + 1, c.2), (c.1, c.2 + 1)] ++
    (if c.1 = 0 then [] else [(c.1 - 1, c.2)])).filter G.free

def manhattan (a b : Cell) : Nat := (a.1 - b.1) + (b.1 - a.1) + ((a.2 - b.2) + (b.2 - a.2))

theorem manhattan_consistent (G : Grid) (goal : Cell) :
    Consistent G.nbrs fun c => manhattan c goal := by
  intro ⟨x, y⟩ ⟨a, b⟩ h
  have h := (List.mem_filter.mp h).1
  show manhattan (x, y) goal ≤ manhattan (a, b) goal + 1
  unfold manhattan
  by_cases hy : y = 0 <;> by_cases hx : x = 0 <;> simp [hy, hx] at h ⊢ <;> omega

theorem zero_consistent (G : Grid) : Consistent G.nbrs fun _ => 0 :=
  fun _ _ _ => Nat.zero_le _

theorem manhattan_self (c : Cell) : manhattan c c = 0 := by simp [manhattan]

theorem manhattan_pos {a b : Cell} (h : a ≠ b) : 0 < manhattan a b := by
  obtain ⟨x, y⟩ := a
  obtain ⟨p, q⟩ := b
  have : ¬ (x = p ∧ y = q) := fun ⟨h1, h2⟩ => h (by rw [h1, h2])
  simp only [manhattan]
  omega

theorem manhattan_never_over (G : Grid) {c goal : Cell} {n : Nat}
    (w : Walk G.nbrs c goal n) : manhattan c goal ≤ n := by
  have all : ∀ v m, Walk G.nbrs c v m → manhattan c goal ≤ m + manhattan v goal := by
    intro v m w
    induction w with
    | nil => omega
    | @snoc u v m _ hv ih =>
      have : manhattan u goal ≤ manhattan v goal + 1 := manhattan_consistent G goal u v hv
      omega
  have := all goal n w
  rwa [manhattan_self] at this

inductive Algorithm | dijkstra | astar
inductive Heuristic | manhattan | zero

/-- The estimate as the engine picks it: Dijkstra has none, whatever heuristic is asked for. -/
def estimate (goal : Cell) : Algorithm → Heuristic → Cell → Nat
  | .astar, .manhattan => fun c => Algoglyph.PathfindingCompare.manhattan c goal
  | .astar, .zero => fun _ => 0
  | .dijkstra, _ => fun _ => 0

def run (G : Grid) (a : Algorithm) (e : Heuristic) (fuel : Nat) (s t : Cell) : Run Cell :=
  search G.nbrs (estimate t a e) fuel s t

def dijkstra (G : Grid) (fuel : Nat) (s t : Cell) : Run Cell := run G .dijkstra .zero fuel s t
def astar (G : Grid) (fuel : Nat) (s t : Cell) : Run Cell := run G .astar .manhattan fuel s t

theorem estimate_consistent (G : Grid) (goal : Cell) :
    ∀ (a : Algorithm) (e : Heuristic), Consistent G.nbrs (estimate goal a e)
  | .astar, .manhattan => manhattan_consistent G goal
  | .astar, .zero => zero_consistent G
  | .dijkstra, _ => zero_consistent G

/-! ## Every search ends -/

/-- Fuel for one start and `width * height` cells, four pushes each, and the last look. -/
def enough (G : Grid) : Nat := 4 * (G.width * G.height + 1) + 2

def Grid.cells (G : Grid) : List Cell :=
  (List.range G.width).flatMap fun x => (List.range G.height).map fun y => (x, y)

theorem length_cells (G : Grid) : G.cells.length = G.width * G.height := by
  simp [Grid.cells, List.length_flatMap, List.map_const', List.sum_replicate_nat]

theorem nbrs_cells (G : Grid) (u v : Cell) (h : v ∈ G.nbrs u) : v ∈ G.cells := by
  have hf := (List.mem_filter.mp h).2
  simp only [Grid.free, Bool.and_eq_true, decide_eq_true_eq] at hf
  exact List.mem_flatMap.mpr ⟨v.1, List.mem_range.mpr hf.1.1,
    List.mem_map.mpr ⟨v.2, List.mem_range.mpr hf.1.2, rfl⟩⟩

theorem nbrs_four (G : Grid) (u : Cell) : (G.nbrs u).length ≤ 4 := by
  refine Nat.le_trans (List.length_filter_le _ _) ?_
  by_cases hy : u.2 = 0 <;> by_cases hx : u.1 = 0 <;> simp [hy, hx]

theorem grid_total (G : Grid) (a : Algorithm) (e : Heuristic) {k : Nat} (hk : enough G ≤ k)
    (s t : Cell) : (run G a e k s t).outcome ≠ .outOfFuel := by
  refine loop_total (all := s :: G.cells) (b := 4)
    (fun u v hv => List.mem_cons_of_mem _ (nbrs_cells G u v hv)) (nbrs_four G) k _ [] ?_ ?_
  · intro x hx
    cases List.mem_singleton.mp hx
    exact List.mem_cons_self
  · have h1 : left (s :: G.cells) [] ≤ (s :: G.cells).length := List.length_filter_le _ _
    rw [List.length_cons, length_cells] at h1
    unfold enough at hk
    show 1 + 4 * left (s :: G.cells) [] < k
    omega

theorem fuel_irrelevant (G : Grid) (a : Algorithm) (e : Heuristic) {k : Nat}
    (hk : enough G ≤ k) (s t : Cell) : run G a e k s t = run G a e (enough G) s t := by
  obtain ⟨j, rfl⟩ : ∃ j, k = enough G + j := ⟨k - enough G, by omega⟩
  exact loop_more j _ _ _ (grid_total G a e (Nat.le_refl _) s t)

/-! ## The answers, without conditions -/

theorem found_iff (G : Grid) (a : Algorithm) (e : Heuristic) {k : Nat} (hk : enough G ≤ k)
    {s t : Cell} {n : Nat} :
    (run G a e k s t).outcome = .found n ↔ Shortest G.nbrs s t n := by
  have hc := estimate_consistent G t a e
  refine ⟨fun h => search_optimal hc h, fun ⟨w, hmin⟩ => ?_⟩
  cases ho : (run G a e k s t).outcome with
  | found m =>
    have h := search_optimal hc ho
    rw [Nat.le_antisymm (h.2 n w) (hmin m h.1)]
  | noPath => exact absurd w (search_noPath hc ho n)
  | outOfFuel => exact absurd ho (grid_total G a e hk s t)

theorem noPath_iff (G : Grid) (a : Algorithm) (e : Heuristic) {k : Nat} (hk : enough G ≤ k)
    {s t : Cell} : (run G a e k s t).outcome = .noPath ↔ ∀ n, ¬ Walk G.nbrs s t n := by
  have hc := estimate_consistent G t a e
  refine ⟨fun h => search_noPath hc h, fun hn => ?_⟩
  cases ho : (run G a e k s t).outcome with
  | found m => exact absurd (search_optimal hc ho).1 (hn m)
  | noPath => rfl
  | outOfFuel => exact absurd ho (grid_total G a e hk s t)

theorem shortest_path_or_none (G : Grid) (a : Algorithm) (e : Heuristic) {k : Nat}
    (hk : enough G ≤ k) (s t : Cell) :
    (∃ n p, (run G a e k s t).outcome = .found n ∧
      (∀ j, n < j → (run G a e k s t).path j s t = some p) ∧
      ShortestPath G.nbrs s t p ∧ p.length = n + 1) ∨
    ((run G a e k s t).outcome = .noPath ∧ ∀ n, ¬ Walk G.nbrs s t n) := by
  have hc := estimate_consistent G t a e
  cases ho : (run G a e k s t).outcome with
  | found n =>
    obtain ⟨p, h⟩ := search_path hc ho
    exact Or.inl ⟨n, p, rfl, h⟩
  | noPath => exact Or.inr ⟨rfl, search_noPath hc ho⟩
  | outOfFuel => exact absurd ho (grid_total G a e hk s t)

theorem same_cost (G : Grid) {k k' : Nat} {s t : Cell} {a b : Nat}
    (hd : (dijkstra G k s t).outcome = .found a) (ha : (astar G k' s t).outcome = .found b) :
    a = b := by
  have h1 := search_optimal (zero_consistent G) hd
  have h2 := search_optimal (manhattan_consistent G t) ha
  exact Nat.le_antisymm (h1.2 b h2.1) (h2.2 a h1.1)

theorem same_verdict (G : Grid) {k k' : Nat} (hk : enough G ≤ k) (hk' : enough G ≤ k')
    (s t : Cell) : (dijkstra G k s t).outcome = (astar G k' s t).outcome := by
  cases ho : (astar G k' s t).outcome with
  | found n => exact (found_iff G _ _ hk).mpr ((found_iff G _ _ hk').mp ho)
  | noPath => exact (noPath_iff G _ _ hk).mpr ((noPath_iff G _ _ hk').mp ho)
  | outOfFuel => exact absurd ho (grid_total G _ _ hk' s t)

/-! ## The processed cells, compared -/

theorem astar_processed_subset (G : Grid) {k k' : Nat} (hk : enough G ≤ k)
    (hk' : enough G ≤ k') (s t : Cell) :
    ∀ c ∈ (astar G k' s t).processed, c ∈ (dijkstra G k s t).processed := by
  intro c hc
  have hv := same_verdict G hk hk' s t
  cases ho : (astar G k' s t).outcome with
  | found n =>
    rw [ho] at hv
    have ra := (search_found (manhattan_consistent G t) ho).2.1
    have rd := (search_found (zero_consistent G) hv).2.1
    by_cases hct : c = t
    · rw [hct]
      exact rd.goal
    · obtain ⟨m, w, hm⟩ := ra.below c hc
      have := manhattan_pos hct
      simp only [manhattan_self] at hm
      exact rd.above c m w (by omega)
  | noPath =>
    rw [ho] at hv
    exact ((search_reached (zero_consistent G) hv).2 c).mpr
      (((search_reached (manhattan_consistent G t) ho).2 c).mp hc)
  | outOfFuel => exact absurd ho (grid_total G _ _ hk' s t)

theorem astar_processed_le (G : Grid) {k k' : Nat} (hk : enough G ≤ k) (hk' : enough G ≤ k')
    (s t : Cell) :
    (astar G k' s t).counts.processed ≤ (dijkstra G k s t).counts.processed :=
  (processed_once (manhattan_consistent G t) k' s t).length_le_of_subset
    (astar_processed_subset G hk hk' s t)

theorem noPath_saves_nothing (G : Grid) {k k' : Nat} (hk : enough G ≤ k) (hk' : enough G ≤ k')
    {s t : Cell} (hn : ∀ n, ¬ Walk G.nbrs s t n) :
    (∀ c, c ∈ (dijkstra G k s t).processed ↔ ∃ n, Walk G.nbrs s c n) ∧
    (∀ c, c ∈ (astar G k' s t).processed ↔ ∃ n, Walk G.nbrs s c n) ∧
    (astar G k' s t).counts.processed = (dijkstra G k s t).counts.processed := by
  have hd := (search_reached (zero_consistent G) ((noPath_iff G .dijkstra .zero hk).mpr hn)).2
  have ha := (search_reached (manhattan_consistent G t)
    ((noPath_iff G .astar .manhattan hk').mpr hn)).2
  refine ⟨hd, ha, Nat.le_antisymm (astar_processed_le G hk hk' s t) ?_⟩
  exact (processed_once (zero_consistent G) k s t).length_le_of_subset
    fun c hc => (ha c).mpr ((hd c).mp hc)

/-- The whole runs are equal: answer, processed cells in their order, parents, path, pushes. -/
theorem zero_is_dijkstra (G : Grid) (fuel : Nat) (s t : Cell) :
    run G .astar .zero fuel s t = dijkstra G fuel s t := rfl

/-- Counts read at some fuel are the counts at every larger one. -/
theorem counts_more {G : Grid} {a : Algorithm} {e : Heuristic} {k : Nat} {s t : Cell}
    {c : Counts} (h : (run G a e k s t).counts = c) (hc : c.outcome ≠ .outOfFuel) (j : Nat) :
    (run G a e (k + j) s t).counts = c := by
  subst h
  rw [show run G a e (k + j) s t = run G a e k s t from loop_more j _ _ _ hc]

/-! ## The same runs with tables, for the kernel

The kernel would walk the whole list of processed cells and the whole chain of labels at every
question. `loopF` keeps both in a tree of buckets and its numbers as numerals; `runF_eq` proves
that it gives the counts of `run`, so the counts below are counts of the model above. -/

/-- `force n k` is `k n`, with `n` a numeral by the time the kernel enters `k`. -/
def force {α : Type} (n : Nat) (k : Nat → α) : α := Nat.rec (k 0) (fun m _ => k (Nat.succ m)) n

theorem force_eq {α : Type} (n : Nat) (k : Nat → α) : force n k = k n := by cases n <;> rfl

inductive Table (α : Type)
  | leaf (a : α)
  | node (even odd : Table α)

namespace Table

variable {α : Type}

def full (a : α) : Nat → Table α
  | 0 => leaf a
  | d + 1 => node (full a d) (full a d)

def get : Table α → Nat → α
  | leaf a, _ => a
  | node l r, i => if i % 2 = 0 then l.get (i / 2) else r.get (i / 2)

def modify (g : α → α) : Table α → Nat → Table α
  | leaf a, _ => leaf (g a)
  | node l r, i => if i % 2 = 0 then node (l.modify g (i / 2)) r else node l (r.modify g (i / 2))

theorem get_full (a : α) : ∀ d i, (full a d).get i = a
  | 0, _ => rfl
  | d + 1, i => by simp [full, get, get_full a d]

theorem get_same (g : α → α) : ∀ (t : Table α) (i : Nat), (t.modify g i).get i = g (t.get i)
  | leaf _, _ => rfl
  | node l r, i => by
    by_cases h : i % 2 = 0 <;> simp [modify, get, h, get_same g l, get_same g r]

theorem get_other (g : α → α) : ∀ (t : Table α) (i j : Nat),
    (t.modify g i).get j = g (t.get j) ∨ (t.modify g i).get j = t.get j
  | leaf _, _, _ => Or.inl rfl
  | node l r, i, j => by
    by_cases h : i % 2 = 0 <;> by_cases h' : j % 2 = 0 <;>
      simp [modify, get, h, h', get_other g l, get_other g r]

end Table

/-- The bucket of a cell. Two cells may share one: a bucket is a function of the cell itself. -/
def bucket (c : Cell) : Nat := 32 * c.2 + c.1

def look {α : Type} (T : Table (Cell → α)) (c : Cell) : α := T.get (bucket c) c

def put {α : Type} (T : Table (Cell → α)) (c : Cell) (a : α) : Table (Cell → α) :=
  force (bucket c) fun i => T.modify (fun b w => if w = c then a else b w) i

theorem look_put {α : Type} (T : Table (Cell → α)) (c : Cell) (a : α) (w : Cell) :
    look (put T c a) w = if w = c then a else look T w := by
  unfold look put
  rw [force_eq]
  by_cases h : w = c
  · subst h
    rw [Table.get_same]
  · rcases Table.get_other (fun b w => if w = c then a else b w) T (bucket c) (bucket w) with
      h1 | h1 <;> rw [h1]
    simp [h]

structure Fast where
  queue : List (Entry Cell)
  label : Table (Cell → Option Nat)
  parent : Cell → Option Cell
  pushed : Nat

def Fast.front (f : Fast) : Front Cell := ⟨f.queue, look f.label, f.parent, f.pushed⟩

def relaxF (h : Cell → Nat) (u : Cell) (n : Nat) (seen : Table (Cell → Bool)) :
    List Cell → Fast → Fast
  | [], f => f
  | v :: r, f =>
    force v.1 fun x => force v.2 fun y =>
    if look seen (x, y) = false ∧ better n (look f.label (x, y)) = true then
      force (n + h (x, y)) fun p => force (f.pushed + 1) fun c =>
      relaxF h u n seen r ⟨insert ⟨p, (x, y), n⟩ f.queue, put f.label (x, y) (some n),
        fun w => if w = (x, y) then some u else f.parent w, c⟩
    else relaxF h u n seen r f

def loopF (nbrs : Cell → List Cell) (h : Cell → Nat) (t : Cell) :
    Nat → Fast → List Cell → Table (Cell → Bool) → Run Cell
  | 0, f, done, _ => ⟨.outOfFuel, done, f.parent, f.pushed⟩
  | k + 1, f, done, seen =>
    match f.queue with
    | [] => ⟨.noPath, done, f.parent, f.pushed⟩
    | e :: q =>
      if look seen e.cell = true then
        loopF nbrs h t k ⟨q, f.label, f.parent, f.pushed⟩ done seen
      else if e.cell = t then ⟨.found e.g, e.cell :: done, f.parent, f.pushed⟩
      else force (e.g + 1) fun n =>
        loopF nbrs h t k (relaxF h e.cell n (put seen e.cell true) (nbrs e.cell)
          ⟨q, f.label, f.parent, f.pushed⟩) (e.cell :: done) (put seen e.cell true)

theorem relaxF_eq {h : Cell → Nat} {u : Cell} {n : Nat} {done : List Cell}
    {seen : Table (Cell → Bool)} (hs : ∀ c, look seen c = decide (c ∈ done)) :
    ∀ (r : List Cell) (f : Fast),
      (relaxF h u n seen r f).front = relax h u n done r f.front
  | [], _ => rfl
  | v :: r, f => by
    unfold relaxF relax
    simp only [force_eq, hs, decide_eq_false_iff_not]
    have hl : f.front.label = look f.label := rfl
    rw [hl]
    split
    · rw [relaxF_eq hs r]
      congr 1
      simp only [Fast.front]
      congr 1
      funext w
      exact look_put _ _ _ w
    · exact relaxF_eq hs r f

theorem loopF_eq {nbrs : Cell → List Cell} {h : Cell → Nat} {t : Cell} :
    ∀ (k : Nat) (f : Fast) (done : List Cell) (seen : Table (Cell → Bool)),
      (∀ c, look seen c = decide (c ∈ done)) →
      loopF nbrs h t k f done seen = loop nbrs h t k f.front done
  | 0, _, _, _, _ => rfl
  | k + 1, f, done, seen, hs => by
    unfold loopF loop
    have hq' : f.front.queue = f.queue := rfl
    rw [hq']
    cases hq : f.queue with
    | nil => rfl
    | cons e q =>
      have hs' : ∀ c, look (put seen e.cell true) c = decide (c ∈ e.cell :: done) := by
        intro c
        rw [look_put, hs]
        by_cases hc : c = e.cell <;> simp [hc]
      simp only [force_eq, hs, decide_eq_true_eq]
      split
      · exact loopF_eq k _ _ _ hs
      · split
        · rfl
        · rw [loopF_eq k _ _ _ hs', relaxF_eq hs']
          rfl

def runF (G : Grid) (a : Algorithm) (e : Heuristic) (fuel : Nat) (s t : Cell) : Run Cell :=
  loopF G.nbrs (estimate t a e) t fuel ⟨[⟨estimate t a e s, s, 0⟩],
    put (.full (fun _ => none) 9) s (some 0), fun _ => none, 1⟩ [] (.full (fun _ => false) 9)

theorem runF_eq (G : Grid) (a : Algorithm) (e : Heuristic) (fuel : Nat) (s t : Cell) :
    runF G a e fuel s t = run G a e fuel s t := by
  unfold runF run search
  rw [loopF_eq _ _ [] _ (fun c => by simp [look, Table.get_full])]
  congr 1
  simp only [Fast.front]
  congr 1
  funext w
  rw [look_put]
  simp [look, Table.get_full]

/-! ## Four maps of the page, counted -/

/-- The page's wall at x = 10 with a passage in row `gap`. -/
def wallMap (gap : Nat) : Grid := ⟨21, 13, fun c => c.1 == 10 && c.2 != gap⟩
def centre : Grid := wallMap 6
def edge : Grid := wallMap 12
def closed : Grid := ⟨21, 13, fun c => c.1 == 10⟩

theorem default_runs : (dijkstra (wallMap 2) 300 (2, 6) (18, 6)).counts = ⟨.found 24, 219, 227⟩ ∧
    (astar (wallMap 2) 300 (2, 6) (18, 6)).counts = ⟨.found 24, 125, 164⟩ := by
  unfold dijkstra astar
  rw [← runF_eq, ← runF_eq]
  decide +kernel
theorem centre_runs : (dijkstra centre 300 (2, 6) (18, 6)).counts = ⟨.found 16, 187, 199⟩ ∧
    (astar centre 300 (2, 6) (18, 6)).counts = ⟨.found 16, 17, 48⟩ := by
  unfold dijkstra astar
  rw [← runF_eq, ← runF_eq]
  decide +kernel
theorem edge_runs : (dijkstra edge 300 (2, 6) (18, 6)).counts = ⟨.found 28, 223, 231⟩ ∧
    (astar edge 300 (2, 6) (18, 6)).counts = ⟨.found 28, 181, 198⟩ := by
  unfold dijkstra astar
  rw [← runF_eq, ← runF_eq]
  decide +kernel
theorem closed_runs : (dijkstra closed 300 (2, 6) (18, 6)).counts = ⟨.noPath, 130, 130⟩ ∧
    (astar closed 300 (2, 6) (18, 6)).counts = ⟨.noPath, 130, 130⟩ := by
  unfold dijkstra astar
  rw [← runF_eq, ← runF_eq]
  decide +kernel

end Algoglyph.PathfindingCompare
