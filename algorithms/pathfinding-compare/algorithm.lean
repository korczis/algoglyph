/-!
# Dijkstra or A*: one best-first search, optimal under every consistent estimate, in Lean 4

`algoglyph.pathfinding.compare` runs one loop twice: a queue ordered by `g + h`, first in first
out among equals, a cell pushed again when its `g` improves, a stale entry skipped, a stop when
the goal is processed. Dijkstra is the loop with `h = 0`, A* the loop with the Manhattan distance.
This file models that loop over any finite-branching graph of unit moves and proves what the page
claims: both answers are shortest, so they cost the same, on every grid and with any walls.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `search_optimal`: under a consistent estimate, a cost the search returns is the length of a
  walk from the start to the goal, and no walk is shorter.
- `search_noPath`: under a consistent estimate, "no path" means that no walk of any length exists.
- `manhattan_consistent`: on every grid, with any walls, one move lowers the Manhattan distance
  to the goal by at most 1.
- `same_cost`: on every grid, when Dijkstra and A* both find a path, the two costs are equal.
- `same_verdict`: on every grid, one of them never finds a path where the other reports none.
- `centre_runs`, `edge_runs`, `closed_runs`: on the 21 x 13 grid with a wall at x = 10 the model
  gives the costs and the processed and pushed counts the engine reports (a gap at the centre,
  a gap at the bottom edge, no gap).

Not proved:
- Anything about `algorithm.rhai`: the package has none yet, and the engine is the Rust module
  `crates/algoglyph-kernels/src/pathfinding/mod.rs`. This is a model of its loop, not that code:
  the queue here is a sorted list, there a binary heap keyed by priority and push number.
- That A* never processes more cells than Dijkstra: only the three runs above are counted.
- That the fuel always suffices: the model answers `outOfFuel` when it does not, and no theorem
  above speaks about that answer. The three runs do not reach it.
- The path itself (its cells and their order), the `stale_skipped` count and the trace.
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
  pushed : Nat

/-- Is `n` better than what is known? -/
def better (n : Nat) : Option Nat → Bool
  | none => true
  | some old => decide (n < old)

/-- Offer the cost `n` to each neighbour that is not processed. -/
def relax (h : V → Nat) (n : Nat) (done : List V) : List V → Front V → Front V
  | [], f => f
  | v :: r, f =>
    if v ∉ done ∧ better n (f.label v) = true then
      relax h n done r ⟨insert ⟨n + h v, v, n⟩ f.queue,
        fun w => if w = v then some n else f.label w, f.pushed + 1⟩
    else relax h n done r f

inductive Outcome
  | found (cost : Nat)
  | noPath
  | outOfFuel
deriving DecidableEq

structure Run where
  outcome : Outcome
  processed : Nat
  pushed : Nat
deriving DecidableEq

def loop (nbrs : V → List V) (h : V → Nat) (t : V) : Nat → Front V → List V → Run
  | 0, f, done => ⟨.outOfFuel, done.length, f.pushed⟩
  | k + 1, f, done =>
    match f.queue with
    | [] => ⟨.noPath, done.length, f.pushed⟩
    | e :: q =>
      if e.cell ∈ done then loop nbrs h t k ⟨q, f.label, f.pushed⟩ done
      else if e.cell = t then ⟨.found e.g, done.length + 1, f.pushed⟩
      else loop nbrs h t k
        (relax h (e.g + 1) (e.cell :: done) (nbrs e.cell) ⟨q, f.label, f.pushed⟩) (e.cell :: done)

def search (nbrs : V → List V) (h : V → Nat) (fuel : Nat) (s t : V) : Run :=
  loop nbrs h t fuel ⟨[⟨h s, s, 0⟩], fun w => if w = s then some 0 else none, 1⟩ []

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
      Held nbrs h s (relax h (g + 1) done r f) done ∧
      (∀ v ∈ done, (relax h (g + 1) done r f).label v = f.label v) ∧
      (∀ v n, f.label v = some n →
        ∃ m, (relax h (g + 1) done r f).label v = some m ∧ m ≤ n) ∧
      (∀ v ∈ r, ∃ m, (relax h (g + 1) done r f).label v = some m ∧ m ≤ g + 1)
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
          fun w => if w = v then some (g + 1) else f.label w, f.pushed + 1⟩ done := by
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

/-- What an outcome claims about every walk. -/
def Right (nbrs : V → List V) (s t : V) : Outcome → Prop
  | .found n => Walk nbrs s t n ∧ ∀ m, Walk nbrs s t m → n ≤ m
  | .noPath => ∀ m, ¬ Walk nbrs s t m
  | .outOfFuel => True

theorem loop_right {nbrs : V → List V} {h : V → Nat} {s t : V} (hc : Consistent nbrs h) :
    ∀ (k : Nat) (f : Front V) (done : List V), Held nbrs h s f done → Closed nbrs f done →
      t ∉ done → Right nbrs s t (loop nbrs h t k f done).outcome
  | 0, _, _, _, _, _ => trivial
  | k + 1, f, done, hf, hcl, ht => by
    unfold loop
    split
    · rename_i hq
      intro m w
      rcases frontier hc hf hcl w with ⟨e, he, _⟩ | ⟨hd, _⟩
      · rw [hq] at he; cases he
      · exact ht hd
    · rename_i e q hq
      have heq : e ∈ f.queue := by rw [hq]; exact List.mem_cons_self
      have hsub : ∀ x ∈ q, x ∈ f.queue := fun x hx => by
        rw [hq]; exact List.mem_cons_of_mem _ hx
      have hs : Sorted (e :: q) := hq ▸ hf.sorted
      have hmin := (List.pairwise_cons.mp hs).1
      obtain ⟨hp, hw, n, hl, hn⟩ := hf.entry e heq
      split
      · rename_i hd
        refine loop_right hc k _ done ⟨hf.start, (List.pairwise_cons.mp hs).2, ?_,
          fun x hx => hf.entry x (hsub x hx), fun v hv => ?_⟩ hcl ht
        · intro v n hv hvd
          obtain ⟨x, hx, h1, h2⟩ := hf.queued v n hv hvd
          rw [hq] at hx
          rcases List.mem_cons.mp hx with rfl | hx
          · exact absurd (h1 ▸ hd) hvd
          · exact ⟨x, hx, h1, h2⟩
        · obtain ⟨n, h1, h2⟩ := hf.settled v hv
          exact ⟨n, h1, fun x hx => h2 x (hsub x hx)⟩
      · rename_i hd
        split
        · rename_i het
          subst het
          refine ⟨hw, fun m w => ?_⟩
          rcases frontier hc hf hcl w with ⟨x, hx, hle⟩ | ⟨hd', _⟩
          · rw [hq] at hx
            rcases List.mem_cons.mp hx with rfl | hx
            · omega
            · have := hmin x hx; omega
          · exact absurd hd' hd
        · rename_i het
          -- the popped entry is the newest of its cell: its `g` is the label
          have hng : n = e.g := by
            obtain ⟨x, hx, h1, h2⟩ := hf.queued e.cell n hl hd
            have hpx := (hf.entry x hx).1
            rw [h1, h2] at hpx
            rw [hq] at hx
            rcases List.mem_cons.mp hx with rfl | hx
            · exact h2.symm
            · have := hmin x hx; omega
          subst hng
          have held : Held nbrs h s ⟨q, f.label, f.pushed⟩ (e.cell :: done) := by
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
          obtain ⟨i1, i2, i3, i4⟩ :=
            relax_held hc hw (nbrs e.cell) ⟨q, f.label, f.pushed⟩ (fun _ hv => hv) held hb
          refine loop_right hc k _ _ i1 ?_ ?_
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
    (fuel : Nat) (s t : V) : Right nbrs s t (search nbrs h fuel s t).outcome := by
  refine loop_right hc fuel _ [] ⟨by simp, by simp [Sorted], ?_, ?_, by simp⟩
    (fun u hu => by cases hu) (by simp)
  · intro v n hv _
    by_cases hvs : v = s
    · subst hvs
      simp at hv
      exact ⟨_, List.mem_singleton.mpr rfl, rfl, hv⟩
    · simp [hvs] at hv
  · intro e he
    cases List.mem_singleton.mp he
    exact ⟨by simp, .nil, 0, by simp, Nat.le_refl 0⟩

theorem search_optimal {nbrs : V → List V} {h : V → Nat} (hc : Consistent nbrs h)
    {fuel : Nat} {s t : V} {n : Nat} (hr : (search nbrs h fuel s t).outcome = .found n) :
    Walk nbrs s t n ∧ ∀ m, Walk nbrs s t m → n ≤ m := by
  have := search_right hc fuel s t
  rwa [hr] at this

theorem search_noPath {nbrs : V → List V} {h : V → Nat} (hc : Consistent nbrs h)
    {fuel : Nat} {s t : V} (hr : (search nbrs h fuel s t).outcome = .noPath) :
    ∀ m, ¬ Walk nbrs s t m := by
  have := search_right hc fuel s t
  rwa [hr] at this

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

def dijkstra (G : Grid) (fuel : Nat) (s t : Cell) : Run := search G.nbrs (fun _ => 0) fuel s t
def astar (G : Grid) (fuel : Nat) (s t : Cell) : Run :=
  search G.nbrs (fun c => manhattan c t) fuel s t

theorem zero_consistent (G : Grid) : Consistent G.nbrs fun _ => 0 :=
  fun _ _ _ => Nat.zero_le _

theorem same_cost (G : Grid) {k k' : Nat} {s t : Cell} {a b : Nat}
    (hd : (dijkstra G k s t).outcome = .found a) (ha : (astar G k' s t).outcome = .found b) :
    a = b := by
  have h1 := search_optimal (zero_consistent G) hd
  have h2 := search_optimal (manhattan_consistent G t) ha
  exact Nat.le_antisymm (h1.2 b h2.1) (h2.2 a h1.1)

theorem same_verdict (G : Grid) {k k' : Nat} {s t : Cell} {n : Nat} :
    ¬ ((dijkstra G k s t).outcome = .found n ∧ (astar G k' s t).outcome = .noPath) ∧
    ¬ ((dijkstra G k s t).outcome = .noPath ∧ (astar G k' s t).outcome = .found n) :=
  ⟨fun ⟨hd, ha⟩ => search_noPath (manhattan_consistent G t) ha n
      (search_optimal (zero_consistent G) hd).1,
    fun ⟨hd, ha⟩ => search_noPath (zero_consistent G) hd n
      (search_optimal (manhattan_consistent G t) ha).1⟩

/-! ## Three runs, counted -/

def centre : Grid := ⟨21, 13, fun c => c.1 == 10 && c.2 != 6⟩
def edge : Grid := ⟨21, 13, fun c => c.1 == 10 && c.2 != 12⟩
def closed : Grid := ⟨21, 13, fun c => c.1 == 10⟩

theorem centre_runs : dijkstra centre 300 (2, 6) (18, 6) = ⟨.found 16, 187, 199⟩ ∧
    astar centre 300 (2, 6) (18, 6) = ⟨.found 16, 17, 48⟩ := by decide +kernel
theorem edge_runs : dijkstra edge 300 (2, 6) (18, 6) = ⟨.found 28, 223, 231⟩ ∧
    astar edge 300 (2, 6) (18, 6) = ⟨.found 28, 181, 198⟩ := by decide +kernel
theorem closed_runs : dijkstra closed 300 (2, 6) (18, 6) = ⟨.noPath, 130, 130⟩ ∧
    astar closed 300 (2, 6) (18, 6) = ⟨.noPath, 130, 130⟩ := by decide +kernel

end Algoglyph.PathfindingCompare
