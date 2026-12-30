/-!
# A redefined block leaves a valid graph

Models `connectable` in `src/flow/store.ts`: when a function block's contract changes, a graph that is
still valid keeps every connection. Otherwise the document's connections start as left out and are
gone through in their order, and each one left out is taken in when the graph with it, in the
document's order, is valid; this is repeated until a pass takes none in. `valid` stands for the
function of that name there (every message of `check` in `src/flow/graph.ts` is one the graph has
without any connection) and is any predicate on a list of connections: nothing is assumed of it but,
where a theorem says so, that it holds of the empty list, which that function does by definition.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `connectable_valid`: the result is valid.
- `connectable_sublist`: the result holds no connection the document did not, in the same order
  and no more often.
- `connectable_id`: a valid document loses nothing.
- `connectable_idempotent`: a second time changes nothing.
- `connectable_maximal`: put any one place of the document that was left out back in its place, and
  the graph is not valid; a second copy of a kept connection is such a place too.

Not proved:
- That `store.ts` computes these definitions: it is TypeScript, and no proof connects them;
  `test/flow-function.test.ts` checks the same properties on random graphs, and on a graph whose
  block infers its types, where a connection is refused until a later one is in.
- Anything about `check` itself: which graphs it calls valid is not modelled.
- That the kept set is the largest one, or that no two connections left out could go back together:
  it is maximal by one connection, and depends on the document's order.
- What else a redefinition does: its parameters, its undo step and the names of what it removed.
-/

namespace Algoglyph.FlowFunction

variable {Edge : Type}

/-- The document's connections in their order, each with whether it is kept. -/
abbrev Marks (Edge : Type) := List (Edge × Bool)

/-- The connections that are kept, in the document's order. -/
def picked (m : Marks Edge) : List Edge := m.filterMap fun p => if p.2 then some p.1 else none

/-- One pass over the places in `todo`, those in `done` being behind it. -/
def pass (valid : List Edge → Bool) (done : Marks Edge) : Marks Edge → Marks Edge
  | [] => done
  | (e, true) :: todo => pass valid (done ++ [(e, true)]) todo
  | (e, false) :: todo =>
    if valid (picked (done ++ (e, true) :: todo)) then pass valid (done ++ [(e, true)]) todo
    else pass valid (done ++ [(e, false)]) todo

/-- Passes until one takes nothing in, at most `fuel` of them. -/
def settle (valid : List Edge → Bool) : Nat → Marks Edge → Marks Edge
  | 0, m => m
  | fuel + 1, m =>
    if (picked (pass valid [] m)).length = (picked m).length then m
    else settle valid fuel (pass valid [] m)

/-- Every place of the document, marked. -/
def marks (valid : List Edge → Bool) (edges : List Edge) : Marks Edge :=
  if valid edges then edges.map (·, true)
  else settle valid (edges.length + 1) (edges.map (·, false))

/-- What is kept of the document's connections. -/
def connectable (valid : List Edge → Bool) (edges : List Edge) : List Edge :=
  picked (marks valid edges)

/-- No place that is left out can go back alone. -/
def Full (valid : List Edge → Bool) (m : Marks Edge) : Prop :=
  ∀ before e after, m = before ++ (e, false) :: after →
    valid (picked (before ++ (e, true) :: after)) = false

theorem picked_all (edges : List Edge) : picked (edges.map (·, true)) = edges := by
  induction edges with
  | nil => rfl
  | cons e rest ih => simpa [picked] using ih

theorem picked_none (edges : List Edge) : picked (edges.map (·, false)) = [] := by
  simp [picked]

theorem picked_sublist (m : Marks Edge) : List.Sublist (picked m) (m.map (·.1)) := by
  induction m with
  | nil => simp [picked]
  | cons p rest ih =>
    obtain ⟨e, b⟩ := p
    cases b with
    | true => simpa [picked] using ih
    | false => simpa [picked] using ih.trans (List.sublist_cons_self e _)

theorem step_eq (done todo : Marks Edge) (p : Edge × Bool) :
    (done ++ [p]) ++ todo = done ++ p :: todo := by simp

theorem pass_places (valid : List Edge → Bool) (todo done : Marks Edge) :
    (pass valid done todo).map (·.1) = (done ++ todo).map (·.1) := by
  induction todo generalizing done with
  | nil => simp [pass]
  | cons p rest ih =>
    obtain ⟨e, b⟩ := p
    cases b with
    | true => simp [pass, ih]
    | false => unfold pass; split <;> simp [ih]

theorem pass_valid (valid : List Edge → Bool) (todo done : Marks Edge)
    (h : valid (picked (done ++ todo)) = true) : valid (picked (pass valid done todo)) = true := by
  induction todo generalizing done with
  | nil => simpa [pass] using h
  | cons p rest ih =>
    obtain ⟨e, b⟩ := p
    cases b with
    | true => unfold pass; apply ih; rw [step_eq]; exact h
    | false =>
      unfold pass
      split
      · apply ih; rw [step_eq]; assumption
      · apply ih; rw [step_eq]; exact h

theorem taking_in (done todo : Marks Edge) (e : Edge) :
    (picked (done ++ (e, true) :: todo)).length = (picked (done ++ (e, false) :: todo)).length + 1 := by
  simp [picked]; omega

theorem pass_grows (valid : List Edge → Bool) (todo done : Marks Edge) :
    (picked (done ++ todo)).length ≤ (picked (pass valid done todo)).length := by
  induction todo generalizing done with
  | nil => simp [pass]
  | cons p rest ih =>
    obtain ⟨e, b⟩ := p
    cases b with
    | true => unfold pass; have := ih (done ++ [(e, true)]); rwa [step_eq] at this
    | false =>
      unfold pass
      split
      · have := ih (done ++ [(e, true)]); rw [step_eq, taking_in] at this; omega
      · have := ih (done ++ [(e, false)]); rwa [step_eq] at this

/-- A pass that took nothing in tried every place left out, each beside all that is kept. -/
theorem pass_stops (valid : List Edge → Bool) (todo done : Marks Edge)
    (h : (picked (pass valid done todo)).length = (picked (done ++ todo)).length) :
    ∀ before e after, todo = before ++ (e, false) :: after →
      valid (picked (done ++ (before ++ (e, true) :: after))) = false := by
  induction todo generalizing done with
  | nil => intro before e after heq; simp at heq
  | cons p rest ih =>
    obtain ⟨x, b⟩ := p
    have next : ∀ done' : Marks Edge, done' = done ++ [(x, b)] →
        (picked (pass valid done' rest)).length = (picked (done' ++ rest)).length →
        ∀ before e after, rest = before ++ (e, false) :: after →
          valid (picked (done ++ ((x, b) :: before ++ (e, true) :: after))) = false := by
      intro done' hd hl before e after heq
      subst hd
      have := ih _ hl before e after heq
      simpa using this
    intro before e after heq
    cases b with
    | true =>
      unfold pass at h
      cases before with
      | nil => simp at heq
      | cons q before =>
        simp only [List.cons_append, List.cons.injEq] at heq
        obtain ⟨hq, hr⟩ := heq
        subst hq
        exact next _ rfl (by rw [step_eq]; exact h) before e after hr
    | false =>
      unfold pass at h
      split at h
      · have := pass_grows valid rest (done ++ [(x, true)])
        rw [step_eq, taking_in] at this
        omega
      · rename_i refused
        cases before with
        | nil =>
          simp only [List.nil_append, List.cons.injEq, Prod.mk.injEq, and_true] at heq
          obtain ⟨hx, hr⟩ := heq
          subst hx; subst hr
          simpa using refused
        | cons q before =>
          simp only [List.cons_append, List.cons.injEq] at heq
          obtain ⟨hq, hr⟩ := heq
          subst hq
          exact next _ rfl (by rw [step_eq]; exact h) before e after hr

theorem settle_places (valid : List Edge → Bool) (fuel : Nat) (m : Marks Edge) :
    (settle valid fuel m).map (·.1) = m.map (·.1) := by
  induction fuel generalizing m with
  | zero => rfl
  | succ n ih =>
    unfold settle
    split
    · rfl
    · rw [ih, pass_places]; simp

theorem settle_valid (valid : List Edge → Bool) (fuel : Nat) (m : Marks Edge)
    (h : valid (picked m) = true) : valid (picked (settle valid fuel m)) = true := by
  induction fuel generalizing m with
  | zero => exact h
  | succ n ih =>
    unfold settle
    split
    · exact h
    · exact ih _ (pass_valid valid m [] h)

/-- Each pass but the last takes a connection in, so there are never more passes than places and one. -/
theorem settle_full (valid : List Edge → Bool) (fuel : Nat) (m : Marks Edge)
    (h : m.length < fuel + (picked m).length) : Full valid (settle valid fuel m) := by
  induction fuel generalizing m with
  | zero =>
    have := (picked_sublist m).length_le
    simp at this h
    omega
  | succ n ih =>
    unfold settle
    split
    · rename_i same
      intro before e after heq
      simpa using pass_stops valid m [] same before e after heq
    · rename_i grew
      apply ih
      have places := congrArg List.length (pass_places valid m [])
      have more := pass_grows valid m []
      simp at places more
      omega

theorem connectable_valid (valid : List Edge → Bool) (edges : List Edge)
    (h : valid [] = true) : valid (connectable valid edges) = true := by
  unfold connectable marks
  split
  · rw [picked_all]; assumption
  · exact settle_valid valid _ _ (by rw [picked_none]; exact h)

theorem marks_places (valid : List Edge → Bool) (edges : List Edge) :
    (marks valid edges).map (·.1) = edges := by
  unfold marks
  split
  · simp [Function.comp_def]
  · rw [settle_places]; simp [Function.comp_def]

theorem connectable_sublist (valid : List Edge → Bool) (edges : List Edge) :
    List.Sublist (connectable valid edges) edges := by
  have := picked_sublist (marks valid edges)
  rwa [marks_places] at this

theorem connectable_id (valid : List Edge → Bool) (edges : List Edge)
    (h : valid edges = true) : connectable valid edges = edges := by
  simp [connectable, marks, h, picked_all]

theorem connectable_idempotent (valid : List Edge → Bool) (edges : List Edge)
    (h : valid [] = true) :
    connectable valid (connectable valid edges) = connectable valid edges :=
  connectable_id valid _ (connectable_valid valid edges h)

/-- The places of the document, of which the result keeps the marked ones, and none of the others can
go back: by place, so that a second copy of a kept connection counts as well. -/
theorem connectable_maximal (valid : List Edge → Bool) (edges : List Edge) :
    ∃ m : Marks Edge, m.map (·.1) = edges ∧ picked m = connectable valid edges ∧
      ∀ before e after, m = before ++ (e, false) :: after →
        valid (picked (before ++ (e, true) :: after)) = false := by
  refine ⟨marks valid edges, marks_places valid edges, rfl, ?_⟩
  unfold marks
  split
  · intro before e after heq
    have : (e, false) ∈ edges.map (·, true) := by rw [heq]; simp
    simp at this
  · exact settle_full valid _ _ (by simp [picked_none])

/-- The second connection is refused until the third is in: one pass is not enough. -/
def late (g : List Nat) : Bool := g != [1, 2] && g != [2] && g != [1, 2, 3, 4] && g != [1, 3, 4]

#guard connectable late [1, 2, 3, 4] = [1, 2, 3]
#guard picked (pass late [] ([1, 2, 3, 4].map (·, false))) = [1, 3]

end Algoglyph.FlowFunction
