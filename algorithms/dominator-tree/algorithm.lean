/-!
# Dominance in a flowgraph, in Lean 4

A graph is a list of directed edges `(u, v)`, self-loops and repeated edges allowed, and `r` is
its root. `Reach g ok u w` says that a walk along the edges leads from `u` to `w` through vertices
that all satisfy `ok`, both ends included. The oracle of this package decides dominance by taking
one vertex out: `d` dominates `w` when the root no longer reaches `w` once `d` is gone. This file
takes that test as the definition, `Dom`, and proves that it means what the word says: `d` lies on
every walk from the root to `w`. It then proves the facts the dominator tree rests on.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `reach_ends`: every vertex a walk starts or ends at satisfies `ok`.
- `reach_mono`: a walk through vertices of one kind is a walk through any wider kind.
- `walk_of_reach`, `reach_of_walk`: a walk given as a list of vertices and `Reach` say the same.
- `dom_iff_on_every_walk`: `d` dominates `w` exactly when `d` lies on every walk from the root to
  `w`; so the removal test the oracle runs decides dominance as its definition states it.
- `dom_self`, `root_dom`: every vertex dominates itself, and the root dominates every vertex.
- `reach_through`: a walk that cannot avoid `b` reaches `b` on the way, through the same vertices.
- `dom_trans`: if `a` dominates `b` and `b` dominates `c`, then `a` dominates `c`; the dominators
  of a vertex therefore lie above it, never beside it, along the immediate dominators.
- `dom_of_tree_ancestor`: when the parent `p w` of every non-root vertex is passed by each edge
  into `w`, from a vertex below `p w` in the tree, every ancestor of `w` dominates it. This is the
  half of the tree's check that a single pass over the edges decides.

Not proved:
- Anything about `algorithm.rhai`: neither Lengauer and Tarjan's semidominators, nor the forest
  with path compression, nor the last pass that corrects a provisional answer is modelled. The
  tests judge the script's answers by the removal test instead.
- That the strict dominators of a vertex the root reaches form a chain, so that exactly one of
  them is immediate; the oracle relies on it when it picks the strict dominator with the most
  strict dominators, and the tests compare that choice with every vertex taken out.
- That the JavaScript oracle or the Rust kernel computes `Dom`.
- What a vertex the root does not reach is dominated by: under this definition, every vertex,
  vacuously. The package, the oracle and the kernel report no dominator for it.
- Any bound on the time.
-/

namespace Algoglyph.DominatorTree

variable {V : Type}

/-- `Reach g ok u w`: a walk along edges of `g` from `u` to `w` whose every vertex satisfies `ok`. -/
inductive Reach (g : List (V × V)) (ok : V → Prop) : V → V → Prop
  | refl {w : V} (h : ok w) : Reach g ok w w
  | step {u v w : V} (hu : ok u) (he : (u, v) ∈ g) (p : Reach g ok v w) : Reach g ok u w

/-- `Walk g u w l`: the list `l` is a walk along edges of `g` from `u` to `w`. -/
inductive Walk (g : List (V × V)) : V → V → List V → Prop
  | nil (w : V) : Walk g w w [w]
  | cons {u v w : V} {l : List V} (he : (u, v) ∈ g) (p : Walk g v w l) : Walk g u w (u :: l)

/-- `d` dominates `w`: with `d` taken out, the root `r` reaches `w` no longer. -/
def Dom (g : List (V × V)) (r d w : V) : Prop := ¬ Reach g (fun x => x ≠ d) r w

theorem reach_ends {g : List (V × V)} {ok : V → Prop} {u w : V} (p : Reach g ok u w) :
    ok u ∧ ok w := by
  induction p with
  | refl h => exact ⟨h, h⟩
  | step hu _ _ ih => exact ⟨hu, ih.2⟩

theorem reach_mono {g : List (V × V)} {ok ok' : V → Prop} (h : ∀ x, ok x → ok' x) {u w : V}
    (p : Reach g ok u w) : Reach g ok' u w := by
  induction p with
  | refl hw => exact .refl (h _ hw)
  | step hu he _ ih => exact .step (h _ hu) he ih

theorem walk_of_reach {g : List (V × V)} {ok : V → Prop} {u w : V} (p : Reach g ok u w) :
    ∃ l, Walk g u w l ∧ ∀ x ∈ l, ok x := by
  induction p with
  | refl h => exact ⟨_, .nil _, by simp [h]⟩
  | step hu he _ ih =>
    obtain ⟨l, hl, hok⟩ := ih
    refine ⟨_, .cons he hl, ?_⟩
    intro x hx
    rcases List.mem_cons.mp hx with rfl | hx
    · exact hu
    · exact hok x hx

theorem reach_of_walk {g : List (V × V)} {ok : V → Prop} {u w : V} {l : List V}
    (p : Walk g u w l) (h : ∀ x ∈ l, ok x) : Reach g ok u w := by
  induction p with
  | nil w => exact .refl (h w (by simp))
  | cons he _ ih =>
    exact .step (h _ (by simp)) he (ih fun x hx => h x (List.mem_cons_of_mem _ hx))

theorem dom_iff_on_every_walk {g : List (V × V)} {r d w : V} :
    Dom g r d w ↔ ∀ l, Walk g r w l → d ∈ l := by
  constructor
  · intro hd l hl
    exact Classical.byContradiction fun hn => hd (reach_of_walk hl fun x hx e => hn (e ▸ hx))
  · intro h p
    obtain ⟨l, hl, hok⟩ := walk_of_reach p
    exact hok d (h l hl) rfl

theorem dom_self (g : List (V × V)) (r w : V) : Dom g r w w :=
  fun p => (reach_ends p).2 rfl

theorem root_dom (g : List (V × V)) (r w : V) : Dom g r r w :=
  fun p => (reach_ends p).1 rfl

theorem reach_through {g : List (V × V)} {ok : V → Prop} {b u w : V} (p : Reach g ok u w)
    (h : ¬ Reach g (fun x => ok x ∧ x ≠ b) u w) : Reach g ok u b := by
  induction p with
  | refl hw =>
    rename_i x
    by_cases e : x = b
    · exact e ▸ .refl hw
    · exact absurd (.refl ⟨hw, e⟩) h
  | step hu he q ih =>
    rename_i x y z
    by_cases e : x = b
    · exact e ▸ .refl hu
    · refine .step hu he (ih fun q' => h (.step ⟨hu, e⟩ he q'))

theorem dom_trans {g : List (V × V)} {r a b c : V} (hab : Dom g r a b) (hbc : Dom g r b c) :
    Dom g r a c := by
  intro p
  refine hab (reach_through p fun q => hbc ?_)
  exact reach_mono (fun _ h => h.2) q

/-- A vertex `a` lies above `w` in the tree of parents `p`, rooted at `r`: `w` itself, or above its parent. -/
inductive Above (p : V → V) (r : V) : V → V → Prop
  | self (w : V) : Above p r w w
  | up {a w : V} (hw : w ≠ r) (h : Above p r a (p w)) : Above p r a w

theorem above_trans {p : V → V} {r a b c : V} (h1 : Above p r a b) (h2 : Above p r b c) :
    Above p r a c := by
  induction h2 with
  | self => exact h1
  | up hw _ ih => exact .up hw ih

/-- A walk that avoids `a` and starts outside the vertices below `a` never enters them. -/
theorem stay_out {g : List (V × V)} {r a : V} {p : V → V}
    (hp : ∀ u w, (u, w) ∈ g → w ≠ r → Above p r (p w) u) {u x : V}
    (q : Reach g (fun x => x ≠ a) u x) (hu : ¬ Above p r a u) : ¬ Above p r a x := by
  induction q with
  | refl _ => exact hu
  | step _ he q' ih =>
    apply ih
    intro hav
    cases hav with
    | self => exact (reach_ends q').1 rfl
    | up hw hpa => exact hu (above_trans hpa (hp _ _ he hw))

theorem dom_of_tree_ancestor {g : List (V × V)} {r : V} {p : V → V}
    (hp : ∀ u w, (u, w) ∈ g → w ≠ r → Above p r (p w) u)
    {a w : V} (ha : Above p r a w) : Dom g r a w := by
  intro q
  by_cases hra : a = r
  · exact (reach_ends q).1 hra.symm
  · refine stay_out hp q (fun h => ?_) ha
    cases h with
    | self => exact hra rfl
    | up hw _ => exact hw rfl

end Algoglyph.DominatorTree
