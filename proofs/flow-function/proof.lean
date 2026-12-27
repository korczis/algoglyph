/-!
# A redefined block leaves a valid graph

Models `connectable` in `src/flow/store.ts`: when a function block's contract changes, the
document's connections are taken one by one, in their order, and each is kept when the graph
built so far still accepts it (`canConnect`). `valid` stands for the validator (`check` in
`src/flow/graph.ts`) and is any predicate on a list of connections.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `connectable_valid`: the result is valid whenever the graph without connections is.
- `connectable_sublist`: the result holds no connection the document did not, in the same order
  and no more often.
- `connectable_id`: a document whose every beginning is valid loses nothing.
- `connectable_maximal`: where taking a connection away never makes a valid graph invalid, a
  connection of which no equal copy was kept is refused again after the ones that were kept.

Not proved:
- That `store.ts` and `graph.ts` compute these definitions: they are TypeScript, and no proof
  connects them; `test/flow-function.test.ts` checks them on random graphs of three block types
  without type inference, the third one on the graphs that were already filtered.
- That `canConnect` is `valid` of the longer list: it refuses a connection for the new messages it
  adds and a block connected to itself, which agrees while the graph so far has no message.
- That the kept set is the largest one: it is maximal, and depends on the document's order.
- That `check` is monotone, the hypothesis of the last theorem. A type error, a taken input and a
  cycle all survive an added connection; a block's own type inference (`infer`) could refuse a graph
  that one more connection makes valid, and nothing forbids or tests that. For such a block the last
  theorem says nothing.
-/

namespace Algoglyph.FlowFunction

variable {Edge : Type}

/-- One step: the connection is kept when the graph so far accepts it. -/
def step (valid : List Edge → Bool) (kept : List Edge) (e : Edge) : List Edge :=
  if valid (kept ++ [e]) then kept ++ [e] else kept

/-- Every connection of the document that the graph built so far accepts. -/
def connectable (valid : List Edge → Bool) (edges : List Edge) : List Edge :=
  edges.foldl (step valid) []

theorem foldl_valid (valid : List Edge → Bool) (edges kept : List Edge)
    (h : valid kept = true) : valid (edges.foldl (step valid) kept) = true := by
  induction edges generalizing kept with
  | nil => exact h
  | cons e rest ih =>
    apply ih
    unfold step
    split
    · assumption
    · exact h

theorem connectable_valid (valid : List Edge → Bool) (edges : List Edge)
    (h : valid [] = true) : valid (connectable valid edges) = true :=
  foldl_valid valid edges [] h

theorem foldl_sublist (valid : List Edge → Bool) (edges kept : List Edge) :
    List.Sublist (edges.foldl (step valid) kept) (kept ++ edges) := by
  induction edges generalizing kept with
  | nil => simp
  | cons e rest ih =>
    refine (ih (step valid kept e)).trans ?_
    unfold step
    split
    · simp
    · exact List.Sublist.append (List.Sublist.refl kept) (List.sublist_cons_self e rest)

theorem connectable_sublist (valid : List Edge → Bool) (edges : List Edge) :
    List.Sublist (connectable valid edges) edges := by
  simpa [connectable] using foldl_sublist valid edges []

theorem foldl_id (valid : List Edge → Bool) (edges kept : List Edge)
    (h : ∀ front, front <+: edges → valid (kept ++ front) = true) :
    edges.foldl (step valid) kept = kept ++ edges := by
  induction edges generalizing kept with
  | nil => simp
  | cons e rest ih =>
    have he : valid (kept ++ [e]) = true := h [e] ⟨rest, rfl⟩
    have hs : step valid kept e = kept ++ [e] := by simp [step, he]
    rw [List.foldl_cons, hs, ih (kept ++ [e])]
    · simp
    · intro front hf
      obtain ⟨back, hb⟩ := hf
      have := h (e :: front) ⟨back, by simp [hb]⟩
      simpa using this

theorem connectable_id (valid : List Edge → Bool) (edges : List Edge)
    (h : ∀ front, front <+: edges → valid front = true) : connectable valid edges = edges := by
  simpa [connectable] using foldl_id valid edges [] (by simpa using h)

theorem kept_sublist_foldl (valid : List Edge → Bool) (edges kept : List Edge) :
    List.Sublist kept (edges.foldl (step valid) kept) := by
  induction edges generalizing kept with
  | nil => simp
  | cons e rest ih =>
    refine List.Sublist.trans ?_ (ih (step valid kept e))
    unfold step
    split
    · exact List.sublist_append_left kept [e]
    · exact List.Sublist.refl kept

theorem foldl_maximal (valid : List Edge → Bool)
    (mono : ∀ small big : List Edge, List.Sublist small big → valid big = true → valid small = true)
    (edges kept : List Edge) (e : Edge) (he : e ∈ edges)
    (hout : e ∉ edges.foldl (step valid) kept) :
    valid (edges.foldl (step valid) kept ++ [e]) = false := by
  induction edges generalizing kept with
  | nil => cases he
  | cons x rest ih =>
    rw [List.foldl_cons] at hout ⊢
    rcases List.mem_cons.mp he with hx | hr
    · subst hx
      have grows := kept_sublist_foldl valid rest (step valid kept e)
      cases hv : valid (kept ++ [e]) with
      | true =>
        have : e ∈ step valid kept e := by simp [step, hv]
        exact absurd (grows.subset this) hout
      | false =>
        have hs : step valid kept e = kept := by simp [step, hv]
        rw [hs] at grows ⊢
        cases hb : valid (rest.foldl (step valid) kept ++ [e]) with
        | false => rfl
        | true =>
          have := mono _ _ (List.Sublist.append grows (List.Sublist.refl [e])) hb
          rw [hv] at this
          cases this
    · exact ih (step valid kept x) hr hout

theorem connectable_maximal (valid : List Edge → Bool)
    (mono : ∀ small big : List Edge, List.Sublist small big → valid big = true → valid small = true)
    (edges : List Edge) (e : Edge) (he : e ∈ edges) (hout : e ∉ connectable valid edges) :
    valid (connectable valid edges ++ [e]) = false :=
  foldl_maximal valid mono edges [] e he hout

end Algoglyph.FlowFunction
