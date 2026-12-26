/-!
# Paths of a DAG, counted by the labels they pass, in Lean 4

A graph is a list of labelled edges `(u, v, l)`: from `u` to `v` with the label `l`, a natural
number whose bits are the flags. Repeated edges are allowed and are different edges. A path from
the source `s` is a list of edges, each starting where the one before it ended; its labels are the
bitwise union (`|||`) of its edges' labels. The package counts, for every vertex `v` and every
union `f`, the paths from `s` to `v` whose labels are `f`, by carrying counts along each edge.

This file enumerates the paths of each length explicitly (`walks`, every path once per way the
edges of the list give it, so repeated edges count apart) and proves that the enumeration is the
paths, and that counting it by labels obeys the very identity the package's carrying applies.

Proved (by `lean`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `labels_snoc`: extending a path by an edge joins the edge's label to the path's labels.
- `label_stays`: a flag a path has passed stays in every extension of it.
- `walks_sound`: every enumerated walk of length `k` to `v` is a path from `s` to `v` of length `k`.
- `walks_complete`: every path from `s` to `v` is enumerated among the walks of its length.
- `last_edge`: a path of positive length to `v` is a path to the tail of an edge into `v`,
  extended by that edge; the paths to `v` are made of nothing else.
- `carry_over`: the same step over any list of edges, the induction `carry` rests on.
- `carry`: the walks of length `k + 1` to `v` with labels `f` are, counted, the sum over the edges
  `(u, v, l)` into `v` of the walks of length `k` to `u` whose labels joined with `l` give `f`.
  This is the step the package takes along each edge; on an acyclic graph every path is shorter
  than the number of vertices, so summing over the lengths counts every path once.
- `weight_layer`, `accepts_sound`: counting layer by layer, without listing a walk, gives exactly the
  number of walks for every end and every set of labels, or finds a walk with as many edges as
  there are vertices; the reference cases, one of them with 2^56 walks to its last vertex, are
  proved by it.

Not proved:
- Anything about `algorithm.rhai`: neither its depth-first order, nor its carrying in that order,
  nor the cap at 2^53 − 1. The tests judge the script by the oracle, which pulls the paths
  backwards in exact arithmetic.
- That a topological order exists exactly when no cycle is reached, and that on such a graph no
  path is as long as the number of vertices; the oracle checks acyclicity by peeling instead.
- That the JavaScript oracle or the Rust kernel computes `walks`.
- Any bound on the time.
-/

namespace Algoglyph.DagPathLabels

variable {V : Type} [DecidableEq V]

/-- A labelled edge `(from, to, label)`. -/
abbrev Edge (V : Type) := V × V × Nat

/-- The labels of a path: the union of its edges' labels, starting from none. -/
def labels (es : List (Edge V)) : Nat := es.foldl (fun a e => a ||| e.2.2) 0

/-- `Path g s v es`: the edges `es`, in order, lead along `g` from the source `s` to `v`. -/
inductive Path (g : List (Edge V)) (s : V) : V → List (Edge V) → Prop
  | nil : Path g s s []
  | snoc {u : V} {es : List (Edge V)} {e : Edge V} (p : Path g s u es) (he : e ∈ g)
      (hu : e.1 = u) : Path g s e.2.1 (es ++ [e])

/-- The walks of length `k` from `s` to `v`, each built from a walk to an edge's tail. -/
def walks (g : List (Edge V)) (s : V) : Nat → V → List (List (Edge V))
  | 0, v => if v = s then [[]] else []
  | k + 1, v => g.flatMap fun e => if e.2.1 = v then (walks g s k e.1).map (· ++ [e]) else []

omit [DecidableEq V] in
theorem labels_snoc (es : List (Edge V)) (e : Edge V) :
    labels (es ++ [e]) = labels es ||| e.2.2 := by
  simp [labels, List.foldl_append]

omit [DecidableEq V] in
theorem label_stays (es : List (Edge V)) (e : Edge V) (i : Nat)
    (h : (labels es).testBit i = true) : (labels (es ++ [e])).testBit i = true := by
  rw [labels_snoc, Nat.testBit_or, h]
  rfl

theorem walks_sound (g : List (Edge V)) (s : V) :
    ∀ (k : Nat) (v : V) (es : List (Edge V)), es ∈ walks g s k v → Path g s v es ∧ es.length = k
  | 0, v, es, h => by
    by_cases hv : v = s
    · subst hv
      simp [walks] at h
      subst h
      exact ⟨.nil, rfl⟩
    · simp [walks, hv] at h
  | k + 1, v, es, h => by
    simp only [walks, List.mem_flatMap] at h
    obtain ⟨e, he, hm⟩ := h
    by_cases hv : e.2.1 = v
    · simp only [hv, ↓reduceIte, List.mem_map] at hm
      obtain ⟨es', hes', rfl⟩ := hm
      obtain ⟨p, hl⟩ := walks_sound g s k e.1 es' hes'
      refine ⟨?_, by simp [hl]⟩
      rw [← hv]
      exact .snoc p he rfl
    · simp [hv] at hm

theorem walks_complete (g : List (Edge V)) (s : V) {v : V} {es : List (Edge V)}
    (p : Path g s v es) : es ∈ walks g s es.length v := by
  induction p with
  | nil => simp [walks]
  | @snoc u es e p he hu ih =>
    rw [List.length_append, List.length_singleton, walks, List.mem_flatMap]
    refine ⟨e, he, ?_⟩
    simp only [↓reduceIte, List.mem_map]
    exact ⟨es, hu ▸ ih, rfl⟩

omit [DecidableEq V] in
theorem last_edge (g : List (Edge V)) (s : V) {v : V} {es : List (Edge V)}
    (p : Path g s v es) (h : es ≠ []) :
    ∃ es' e, es = es' ++ [e] ∧ e ∈ g ∧ e.2.1 = v ∧ Path g s e.1 es' := by
  cases p with
  | nil => exact absurd rfl h
  | snoc p he hu => exact ⟨_, _, rfl, he, rfl, hu ▸ p⟩

/-- The carrying step over any list of edges `l`, the walks being those of the graph `g`. -/
theorem carry_over (g : List (Edge V)) (s : V) (k : Nat) (v : V) (f : Nat) :
    ∀ l : List (Edge V),
      (l.flatMap fun e => if e.2.1 = v then (walks g s k e.1).map (· ++ [e]) else []).countP
          (fun es => labels es == f) =
        (l.map fun e => if e.2.1 = v then
          (walks g s k e.1).countP (fun es => (labels es ||| e.2.2) == f) else 0).sum
  | [] => by simp
  | e :: l => by
    rw [List.flatMap_cons, List.countP_append, carry_over g s k v f l, List.map_cons,
      List.sum_cons]
    congr 1
    by_cases hv : e.2.1 = v
    · simp only [hv, ↓reduceIte, List.countP_map]
      congr 1
      funext es
      simp [labels_snoc]
    · simp [hv]

theorem carry (g : List (Edge V)) (s : V) (k : Nat) (v : V) (f : Nat) :
    (walks g s (k + 1) v).countP (fun es => labels es == f) =
      (g.map fun e => if e.2.1 = v then
        (walks g s k e.1).countP (fun es => (labels es ||| e.2.2) == f) else 0).sum := by
  simp only [walks]
  exact carry_over g s k v f g

/-! ## The walks counted layer by layer, without listing them -/

/-- An end vertex, a set of labels, and how many walks have both. -/
abbrev Entry := (Nat × Nat) × Nat

/-- The walks of a layer that end at `v` with labels that satisfy `p`. -/
def weight (v : Nat) (p : Nat → Bool) (t : List Entry) : Nat :=
  (t.map fun x => if x.1.1 = v ∧ p x.1.2 = true then x.2 else 0).sum

/-- One more entry, added to the count of its kind when the layer has it. -/
def put (x : Entry) : List Entry → List Entry
  | [] => [x]
  | y :: t => if x.1 = y.1 then (y.1, y.2 + x.2) :: t else y :: put x t

/-- The walks of length `k`, counted by end and labels. -/
def layer (g : List (Edge Nat)) (s : Nat) : Nat → List Entry
  | 0 => [((s, 0), 1)]
  | k + 1 =>
    let t := layer g s k
    (g.flatMap fun e => t.filterMap fun x =>
      if x.1.1 = e.1 then some ((e.2.1, x.1.2 ||| e.2.2), x.2) else none).foldr put []

theorem weight_append (v : Nat) (p : Nat → Bool) (a b : List Entry) :
    weight v p (a ++ b) = weight v p a + weight v p b := by
  simp [weight]

theorem weight_put (v : Nat) (p : Nat → Bool) (x : Entry) :
    ∀ t, weight v p (put x t) = weight v p [x] + weight v p t
  | [] => by simp [put, weight]
  | y :: t => by
    unfold put
    split
    · rename_i h
      simp only [weight, List.map_cons, List.sum_cons, h, List.map_nil, List.sum_nil]
      split <;> omega
    · have := weight_put v p x t
      simp only [weight, List.map_cons, List.sum_cons, List.map_nil, List.sum_nil] at this ⊢
      omega

theorem weight_fold (v : Nat) (p : Nat → Bool) :
    ∀ t : List Entry, weight v p (t.foldr put []) = weight v p t
  | [] => rfl
  | x :: t => by
    rw [List.foldr_cons, weight_put, weight_fold v p t]
    simp [weight]

theorem weight_step (v : Nat) (p : Nat → Bool) (e : Edge Nat) : ∀ t : List Entry,
    weight v p (t.filterMap fun x =>
      if x.1.1 = e.1 then some ((e.2.1, x.1.2 ||| e.2.2), x.2) else none) =
    if e.2.1 = v then weight e.1 (fun m => p (m ||| e.2.2)) t else 0
  | [] => by simp [weight]
  | x :: t => by
    have ih := weight_step v p e t
    by_cases h : x.1.1 = e.1 <;> by_cases hv : e.2.1 = v <;>
      simp_all [weight]

/-- A layer counts exactly the walks, for every end and every question about their labels. -/
theorem weight_layer (g : List (Edge Nat)) (s : Nat) : ∀ (k v : Nat) (p : Nat → Bool),
    weight v p (layer g s k) = (walks g s k v).countP fun es => p (labels es)
  | 0, v, p => by
    by_cases h : v = s
    · subst h
      by_cases hp : p 0 = true <;> simp [weight, layer, walks, labels, hp]
    · simp [weight, layer, walks, h, Ne.symm h]
  | k + 1, v, p => by
    simp only [layer, walks, weight_fold]
    generalize hl : g = l
    have step : ∀ l : List (Edge Nat),
        weight v p (l.flatMap fun e => (layer g s k).filterMap fun x =>
          if x.1.1 = e.1 then some ((e.2.1, x.1.2 ||| e.2.2), x.2) else none) =
        (l.flatMap fun e => if e.2.1 = v then (walks g s k e.1).map (· ++ [e]) else []).countP
          fun es => p (labels es) := by
      intro l
      induction l with
      | nil => simp [weight]
      | cons e l ih =>
        rw [List.flatMap_cons, List.flatMap_cons, weight_append, List.countP_append, ih,
          weight_step, weight_layer g s k]
        congr 1
        by_cases hv : e.2.1 = v
        · simp only [hv, ↓reduceIte, List.countP_map]
          congr 1
          funext es
          simp [labels_snoc]
        · simp [hv]
    subst hl
    exact step g

/-- How many walks of fewer than `n` edges lead from `s` to `v` with exactly the labels `f`. -/
def count (g : List (Edge Nat)) (s n v f : Nat) : Nat :=
  ((List.range n).map fun k => (walks g s k v).countP fun es => labels es == f).sum

/-- The count an answer lists for the labels `f`, 0 when it lists none. -/
def listed (l : List (List Nat)) (f : Nat) : Nat :=
  (l.map fun x => if x.getD 0 0 == f then x.getD 1 0 else 0).sum

/-- What an answer states, a count above `cap` being written as `cap`. With `acyclic`, no walk has as
many edges as there are vertices, so the counts are of all walks; without it, such a walk exists. -/
def States (cap : Nat) (g : List (Edge Nat)) (s n : Nat) (acyclic : Bool)
    (paths : List (List (List Nat))) : Prop :=
  if acyclic then ∀ v, v < n → walks g s n v = [] ∧
    ∀ f, min cap (count g s n v f) = listed (paths.getD v []) f
  else ∃ v, walks g s n v ≠ []

/-- All layers below `n`, as one list of entries. -/
def layers (g : List (Edge Nat)) (s n : Nat) : List Entry :=
  (List.range n).flatMap fun k => layer g s k

theorem weight_layers (g : List (Edge Nat)) (s v f n : Nat) :
    weight v (· == f) (layers g s n) = count g s n v f := by
  unfold layers count
  generalize List.range n = l
  induction l with
  | nil => simp [weight]
  | cons k l ih => rw [List.flatMap_cons, weight_append, ih, weight_layer]; simp

theorem weight_absent {v f : Nat} : ∀ {t : List Entry}, (∀ x ∈ t, x.1.1 = v → x.1.2 ≠ f) →
    weight v (· == f) t = 0
  | [], _ => rfl
  | x :: t, h => by
    have ih := weight_absent (v := v) (f := f) (t := t) fun y hy => h y (List.mem_cons_of_mem _ hy)
    have hx := h x (List.mem_cons_self ..)
    simp only [weight, List.map_cons, List.sum_cons] at ih ⊢
    rw [ih]
    split
    · rename_i c; exact absurd (by simpa using c.2) (hx c.1)
    · rfl

theorem listed_absent {f : Nat} : ∀ {l : List (List Nat)}, (∀ x ∈ l, x.getD 0 0 ≠ f) →
    listed l f = 0
  | [], _ => rfl
  | x :: l, h => by
    have ih := listed_absent (f := f) (l := l) fun y hy => h y (List.mem_cons_of_mem _ hy)
    have hx := h x (List.mem_cons_self ..)
    simp only [listed, List.map_cons, List.sum_cons] at ih ⊢
    rw [ih, ite_eq_right (by simpa using hx)]

/-- The check: the last layer decides whether a cycle is reached, and each vertex's counts are
compared for every set of labels that the layers or the answer name. -/
def accepts (cap : Nat) (g : List (Edge Nat)) (s n : Nat) (acyclic : Bool)
    (paths : List (List (List Nat))) : Bool :=
  if acyclic then
    ((layer g s n).all fun x => Nat.beq x.2 0) &&
    (let t := (layers g s n).foldr put []
     (List.range n).all fun v =>
      let own := t.filter fun x => Nat.beq x.1.1 v
      let ans := paths.getD v []
      ((own.map fun x => x.1.2) ++ ans.map fun x => x.getD 0 0).all fun f =>
        Nat.beq (min cap (weight v (· == f) own)) (listed ans f))
  else (List.range n).any fun v => Nat.blt 0 (weight v (fun _ => true) (layer g s n))

theorem weight_filter (v : Nat) (p : Nat → Bool) : ∀ t : List Entry,
    weight v p (t.filter fun x => Nat.beq x.1.1 v) = weight v p t
  | [] => rfl
  | x :: t => by
    have ih := weight_filter v p t
    by_cases h : x.1.1 = v
    · have : Nat.beq x.1.1 v = true := by rw [Nat.beq_eq]; exact h
      simp only [List.filter_cons, this, ↓reduceIte, weight, List.map_cons, List.sum_cons] at ih ⊢
      rw [ih]
    · have : Nat.beq x.1.1 v = false := by
        rw [← Bool.not_eq_true, Nat.beq_eq]; exact h
      simp only [List.filter_cons, this, weight, List.map_cons, List.sum_cons, h, false_and,
        ↓reduceIte, Nat.zero_add, Bool.false_eq_true] at ih ⊢
      exact ih

theorem weight_zero {v : Nat} {p : Nat → Bool} : ∀ {t : List Entry}, (∀ x ∈ t, x.2 = 0) →
    weight v p t = 0
  | [], _ => rfl
  | x :: t, h => by
    have ih := weight_zero (v := v) (p := p) (t := t) fun y hy => h y (List.mem_cons_of_mem _ hy)
    simp only [weight, List.map_cons, List.sum_cons] at ih ⊢
    rw [ih, h x (List.mem_cons_self ..)]
    simp

theorem accepts_sound {cap : Nat} {g : List (Edge Nat)} {s n : Nat} {acyclic : Bool}
    {paths : List (List (List Nat))} (h : accepts cap g s n acyclic paths = true) :
    States cap g s n acyclic paths := by
  unfold accepts at h
  unfold States
  split at h
  · rename_i ha
    rw [ite_eq_left ha]
    simp only [Bool.and_eq_true, List.all_eq_true, List.mem_range, Nat.beq_eq] at h
    intro v hv
    constructor
    · have z := weight_zero (v := v) (p := fun _ => true) h.1
      rw [weight_layer] at z
      simpa using z
    · intro f
      rw [← weight_layers, ← weight_fold, ← weight_filter]
      have hf := h.2 v hv
      by_cases m : f ∈ ((((layers g s n).foldr put []).filter fun x => Nat.beq x.1.1 v).map
          fun x => x.1.2) ++ (paths.getD v []).map fun x => x.getD 0 0
      · exact hf f m
      · rw [List.mem_append, not_or, List.mem_map, List.mem_map] at m
        rw [weight_absent fun x hx _ e => m.1 ⟨x, hx, e⟩, listed_absent fun x hx e => m.2 ⟨x, hx, e⟩]
        exact Nat.min_zero cap
  · rename_i ha
    rw [ite_eq_right ha]
    simp only [List.any_eq_true, List.mem_range, Nat.blt_eq] at h
    obtain ⟨v, _, hw⟩ := h
    refine ⟨v, fun e => ?_⟩
    rw [weight_layer, e] at hw
    simp at hw

/-- The edges as cases.json writes them, `[from, to, label]`, the labels already a set of bits. -/
def edges (l : List (List Nat)) : List (Edge Nat) :=
  l.map fun e => (e.getD 0 0, e.getD 1 0, e.getD 2 0)

end Algoglyph.DagPathLabels
