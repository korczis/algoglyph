/-!
# Critical path: a chain that decides the length, in Lean 4

Schedules in Lean 4 core (no Mathlib). `d` gives every task its duration, an edge `(a, b)` says that b
waits for a, and a schedule `s` gives every task its start. `Feasible` says that every wait is kept,
`chain` that each task of a list waits for the one before it, and `total` adds up the durations.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `chain_bounds_length`: in every feasible schedule that is over by time L a chain of waiting tasks takes
  at most L together.
- `certified_shortest`: so when a feasible schedule ends exactly when a chain says, no schedule is
  shorter. This is what `check` relies on.
- `no_slack_on_the_path`: and in every schedule of that length each task of the chain starts exactly when
  the tasks before it on the chain are over: none of them can slip.

Not proved:
- That such a chain always exists, or that the two passes find it and the slack of the other tasks.
- That `algorithm.rhai` computes this model: no proof connects the script to it.
-/

namespace Algoglyph.CriticalPath

/-- Every task starts only after each task it waits for is over. -/
def Feasible (d : Nat → Nat) (g : List (Nat × Nat)) (s : Nat → Nat) : Prop :=
  ∀ e ∈ g, s e.1 + d e.1 ≤ s e.2

/-- Each task of the list waits for the one before it. -/
def chain (g : List (Nat × Nat)) : List Nat → Bool
  | u :: v :: p => g.contains (u, v) && chain g (v :: p)
  | _ => true

/-- How long the tasks of a list take one after another. -/
def total (d : Nat → Nat) (p : List Nat) : Nat := (p.map d).sum

theorem total_cons (d : Nat → Nat) (u : Nat) (p : List Nat) : total d (u :: p) = d u + total d p := by
  simp [total]

theorem chain_cons {g : List (Nat × Nat)} {u v : Nat} {p : List Nat} (h : chain g (u :: v :: p) = true) :
    (u, v) ∈ g ∧ chain g (v :: p) = true := by
  simpa [chain] using h

/-- From the start of its first task a chain needs at least the sum of its durations. -/
theorem chain_fits {d s : Nat → Nat} {g : List (Nat × Nat)} (hs : Feasible d g s) {L : Nat} (p : List Nat) :
    ∀ u, chain g (u :: p) = true → (∀ v ∈ u :: p, s v + d v ≤ L) → s u + total d (u :: p) ≤ L := by
  induction p with
  | nil =>
    intro u _ hl
    have := hl u (by simp)
    simpa [total] using this
  | cons v p ih =>
    intro u hc hl
    obtain ⟨he, hc⟩ := chain_cons hc
    have step : s u + d u ≤ s v := hs (u, v) he
    have rest := ih v hc fun w hw => hl w (List.mem_cons_of_mem u hw)
    rw [total_cons]
    omega

/-- A chain of waiting tasks takes no longer than any schedule that keeps the waits. -/
theorem chain_bounds_length {d s : Nat → Nat} {g : List (Nat × Nat)} (hs : Feasible d g s) {L : Nat}
    {p : List Nat} (hc : chain g p = true) (hl : ∀ v ∈ p, s v + d v ≤ L) : total d p ≤ L := by
  cases p with
  | nil => simp [total]
  | cons u p =>
    have := chain_fits hs p u hc hl
    omega

/-- What the script's check reads: a schedule of length L that keeps every wait, and a chain that long. -/
def Certified (n : Nat) (d : Nat → Nat) (g : List (Nat × Nat)) (s : Nat → Nat) (p : List Nat) (L : Nat) : Prop :=
  Feasible d g s ∧ (∀ v ∈ List.range n, s v + d v ≤ L) ∧ (∀ v ∈ p, v < n) ∧ chain g p = true ∧ total d p = L

instance (n : Nat) (d : Nat → Nat) (g : List (Nat × Nat)) (s : Nat → Nat) (p : List Nat) (L : Nat) :
    Decidable (Certified n d g s p L) := by unfold Certified Feasible; infer_instance

/-- No schedule of the same tasks is over sooner. -/
theorem certified_shortest {n L M : Nat} {d s t : Nat → Nat} {g : List (Nat × Nat)} {p : List Nat}
    (h : Certified n d g s p L) (ht : Feasible d g t) (hm : ∀ v, v < n → t v + d v ≤ M) : L ≤ M := by
  obtain ⟨_, _, inside, hc, rfl⟩ := h
  exact chain_bounds_length ht hc fun v hv => hm v (inside v hv)

theorem chain_drop {g : List (Nat × Nat)} (a : List Nat) {b : List Nat} : chain g (a ++ b) = true → chain g b = true := by
  induction a with
  | nil => exact id
  | cons u a ih =>
    intro h
    cases hr : a ++ b with
    | nil =>
      have : b = [] := (List.append_eq_nil_iff.1 hr).2
      subst this; rfl
    | cons v r =>
      rw [List.cons_append, hr] at h
      exact ih (hr ▸ (chain_cons h).2)

/-- A task starts no sooner than the tasks before it on the chain need together. -/
theorem prefix_fits {d s : Nat → Nat} {g : List (Nat × Nat)} (hs : Feasible d g s) {v : Nat} {b : List Nat}
    (a : List Nat) : ∀ u, chain g (u :: a ++ v :: b) = true → s u + total d (u :: a) ≤ s v := by
  induction a with
  | nil =>
    intro u h
    have : s u + d u ≤ s v := hs (u, v) (chain_cons h).1
    simpa [total] using this
  | cons w a ih =>
    intro u h
    obtain ⟨he, hc⟩ := chain_cons h
    have step : s u + d u ≤ s w := hs (u, w) he
    have := ih w hc
    rw [total_cons]
    omega

/-- In every schedule as short as the chain, its tasks start back to back: none can slip. -/
theorem no_slack_on_the_path {n L : Nat} {d s t : Nat → Nat} {g : List (Nat × Nat)} {a b : List Nat} {v : Nat}
    (h : Certified n d g s (a ++ v :: b) L) (ht : Feasible d g t) (hl : ∀ w, w < n → t w + d w ≤ L) :
    t v = total d a := by
  obtain ⟨_, _, inside, hc, sum⟩ := h
  have after := chain_fits ht b v (chain_drop a hc) fun w hw => hl w (inside w (List.mem_append_right a hw))
  have split : total d (a ++ v :: b) = total d a + total d (v :: b) := by simp [total]
  cases a with
  | nil => simp [total] at *; omega
  | cons u a =>
    have := prefix_fits ht a u hc
    omega

/-- The certificate on plain lists: durations, waits `[before, after]`, starts, the chain and the length. -/
def onLists (durations : List Nat) (rows : List (List Nat)) (starts path : List Nat) (length : Nat) : Bool :=
  let g := rows.filterMap fun
    | [a, b] => some (a, b)
    | _ => none
  decide (Certified durations.length (durations.getD · 0) g (starts.getD · 0) path length)

end Algoglyph.CriticalPath
