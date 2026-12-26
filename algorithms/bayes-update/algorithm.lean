/-!
# Bayesian updating on a grid, in Lean 4

A model of `algorithm.rhai` over exact rationals, in Lean 4 core (no Mathlib): a weight on each
rate of a grid, multiplied by the likelihood of an observation and divided by the total, one
observation at a time. A prior is `Usable` when the rates lie from 0 to 1, no weight is below 0,
and one rate strictly inside has a weight above 0.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `posterior_atOnce`: updating observation by observation gives, up to one factor above 0, the prior
  times the likelihood of all the observations at once.
- `posterior_mean`: so the posterior mean is the mean under that product.
- `order_free`: observations in another order leave the posterior mean as it is.
- `posterior_total`: after any observations the weights add up to 1.
- The reference cases (`cases.lean`): the grid's exact posterior mean is within the tolerance
  `cases.json` states of the mean it states, and the events are as many as it says.

Not proved:
- That `algorithm.rhai` computes this model: it works in 64-bit floating point, and no theorem bounds
  its rounding; the tests compare it with the closed form.
- That the grid's mean comes near the closed form (a + events) / (a + b + n) for every input: the
  integral behind the Beta distribution is not formalised, so the tolerance is checked on the
  reference cases only.
- Observations between 0 and 1, which the plate accepts from a reader's own data.
-/

namespace Algoglyph.BayesUpdate

/-- How likely one observation is at the rate `x`: `x` for an event, `1 - x` for none. -/
def likelihood (o : Nat) (x : Rat) : Rat := if o = 1 then x else 1 - x

/-- The total weight on a grid of rates. -/
def total (grid : List Rat) (w : Rat → Rat) : Rat := (grid.map w).sum

/-- The weights divided by their total. -/
def normalise (grid : List Rat) (w : Rat → Rat) : Rat → Rat := fun x => w x / total grid w

/-- One observation: every weight times its likelihood, then divided by the total. -/
def update (grid : List Rat) (w : Rat → Rat) (o : Nat) : Rat → Rat :=
  normalise grid fun x => w x * likelihood o x

/-- The posterior after the observations, one at a time, from a normalised prior. -/
def posterior (grid : List Rat) (prior : Rat → Rat) (os : List Nat) : Rat → Rat :=
  os.foldl (update grid) (normalise grid prior)

/-- Prior times the likelihood of all observations at once: `e` events and `m` others. -/
def atOnce (prior : Rat → Rat) (e m : Nat) (x : Rat) : Rat := prior x * (x ^ e * (1 - x) ^ m)

/-- The mean rate under weights that need not add up to 1. -/
def mean (grid : List Rat) (w : Rat → Rat) : Rat :=
  total grid (fun x => x * w x) / total grid w

def events (os : List Nat) : Nat := os.countP (· == 1)
def others (os : List Nat) : Nat := os.length - events os

/-- A grid of rates from 0 to 1 with a point strictly inside where the prior is above 0. -/
structure Usable (grid : List Rat) (prior : Rat → Rat) : Prop where
  range : ∀ x ∈ grid, 0 ≤ x ∧ x ≤ 1
  nonneg : ∀ x ∈ grid, 0 ≤ prior x
  inside : ∃ x ∈ grid, 0 < x ∧ x < 1 ∧ 0 < prior x

theorem total_scale (grid : List Rat) (w : Rat → Rat) (c : Rat) :
    total grid (fun x => c * w x) = c * total grid w := by
  unfold total
  induction grid with
  | nil => simp
  | cons x l ih => simp only [List.map_cons, List.sum_cons, ih]; grind

theorem total_nonneg {w : Rat → Rat} : ∀ {grid : List Rat}, (∀ x ∈ grid, 0 ≤ w x) → 0 ≤ total grid w
  | [], _ => by simp [total]
  | x :: l, h => by
    have ⟨hx, hl⟩ := List.forall_mem_cons.1 h
    have := total_nonneg hl
    simp only [total, List.map_cons, List.sum_cons] at this ⊢
    grind

theorem total_pos {w : Rat → Rat} : ∀ {grid : List Rat}, (∀ x ∈ grid, 0 ≤ w x) →
    (∃ x ∈ grid, 0 < w x) → 0 < total grid w
  | [], _, h => by simp at h
  | x :: l, h, ⟨y, hy, py⟩ => by
    have ⟨hx, hl⟩ := List.forall_mem_cons.1 h
    have low := total_nonneg hl
    rcases List.mem_cons.1 hy with rfl | hy
    · simp only [total, List.map_cons, List.sum_cons] at low ⊢; grind
    · have := total_pos hl ⟨y, hy, py⟩
      simp only [total, List.map_cons, List.sum_cons] at this ⊢; grind

theorem atOnce_pos {grid : List Rat} {prior : Rat → Rat} (u : Usable grid prior) (e m : Nat) :
    0 < total grid (atOnce prior e m) := by
  refine total_pos (fun x hx => ?_) ?_
  · have ⟨h0, h1⟩ := u.range x hx
    exact Rat.mul_nonneg (u.nonneg x hx) (Rat.mul_nonneg (Rat.pow_nonneg h0) (Rat.pow_nonneg (by grind)))
  · obtain ⟨x, hx, h0, h1, hp⟩ := u.inside
    exact ⟨x, hx, Rat.mul_pos hp (Rat.mul_pos (Rat.pow_pos h0) (Rat.pow_pos (by grind)))⟩

/-- Observation by observation or all at once: the posterior is the same up to one factor. -/
theorem posterior_atOnce {grid : List Rat} {prior : Rat → Rat} (u : Usable grid prior) (os : List Nat) :
    ∃ c : Rat, 0 < c ∧ posterior grid prior os =
      fun x => c * atOnce prior (events os) (others os) x := by
  suffices ∀ (os : List Nat) (w : Rat → Rat) (e m : Nat), (∃ c : Rat, 0 < c ∧ w = fun x => c * atOnce prior e m x) →
      ∃ c : Rat, 0 < c ∧ os.foldl (update grid) w =
        fun x => c * atOnce prior (e + events os) (m + others os) x by
    have start := this os (normalise grid prior) 0 0 ⟨(total grid prior)⁻¹, ?_, ?_⟩
    · simpa [posterior] using start
    · have := atOnce_pos u 0 0
      have e : atOnce prior 0 0 = prior := by funext x; simp [atOnce]
      rw [e] at this
      exact Rat.inv_pos.2 this
    · funext x; simp only [normalise, atOnce, Rat.div_def]; grind
  intro os
  induction os with
  | nil => intro w e m h; simpa [events, others] using h
  | cons o os ih =>
    intro w e m ⟨c, hc, hw⟩
    rw [List.foldl_cons]
    have le : events os ≤ os.length := List.countP_le_length
    by_cases ho : o = 1
    · have k := ih (update grid w o) (e + 1) m ⟨(total grid (atOnce prior (e + 1) m))⁻¹,
        Rat.inv_pos.2 (atOnce_pos u _ _), ?_⟩
      · have e1 : events (o :: os) = events os + 1 := by simp [events, ho]
        have e2 : others (o :: os) = others os := by unfold others; rw [e1, List.length_cons]; omega
        rw [e1, e2]
        simpa [Nat.add_assoc, Nat.add_comm 1] using k
      · have f : (fun x => w x * likelihood o x) = fun x => c * atOnce prior (e + 1) m x := by
          funext x; simp only [hw, likelihood, ho, ↓reduceIte, atOnce, Rat.pow_succ]; grind
        funext x
        have pos := atOnce_pos u (e + 1) m
        have fx := congrFun f x
        simp only [update, normalise, f, total_scale, fx]
        rw [Rat.div_def]; grind
    · have k := ih (update grid w o) e (m + 1) ⟨(total grid (atOnce prior e (m + 1)))⁻¹,
        Rat.inv_pos.2 (atOnce_pos u _ _), ?_⟩
      · have e1 : events (o :: os) = events os := by simp [events, ho]
        have e2 : others (o :: os) = others os + 1 := by unfold others; rw [e1, List.length_cons]; omega
        rw [e1, e2]
        simpa [Nat.add_assoc, Nat.add_comm 1] using k
      · have f : (fun x => w x * likelihood o x) = fun x => c * atOnce prior e (m + 1) x := by
          funext x; simp only [hw, likelihood, ho, ↓reduceIte, atOnce, Rat.pow_succ]; grind
        funext x
        have pos := atOnce_pos u e (m + 1)
        have fx := congrFun f x
        simp only [update, normalise, f, total_scale, fx]
        rw [Rat.div_def]; grind

theorem mean_scale (grid : List Rat) (w : Rat → Rat) {c : Rat} (hc : 0 < c) :
    mean grid (fun x => c * w x) = mean grid w := by
  have e : (fun x => x * (c * w x)) = fun x => c * (x * w x) := by funext x; grind
  unfold mean
  rw [e, total_scale, total_scale]
  by_cases h : total grid w = 0
  · simp [h, Rat.div_def]
  · rw [Rat.div_def, Rat.div_def]; grind

/-- The posterior mean, observation by observation, is the mean of prior times likelihood at once. -/
theorem posterior_mean {grid : List Rat} {prior : Rat → Rat} (u : Usable grid prior) (os : List Nat) :
    mean grid (posterior grid prior os) = mean grid (atOnce prior (events os) (others os)) := by
  obtain ⟨c, hc, h⟩ := posterior_atOnce u os
  rw [h, mean_scale grid _ hc]

/-- Only how many events there were counts, never their order. -/
theorem order_free {grid : List Rat} {prior : Rat → Rat} (u : Usable grid prior) {os os' : List Nat}
    (p : os.Perm os') : mean grid (posterior grid prior os) = mean grid (posterior grid prior os') := by
  rw [posterior_mean u, posterior_mean u]
  unfold others events
  rw [p.countP_eq, p.length_eq]

/-- After any observations the weights add up to 1. -/
theorem posterior_total {grid : List Rat} {prior : Rat → Rat} (u : Usable grid prior) (os : List Nat) :
    total grid (posterior grid prior os) = 1 := by
  have one : ∀ w, 0 < total grid w → total grid (normalise grid w) = 1 := by
    intro w h
    have e : normalise grid w = fun x => (total grid w)⁻¹ * w x := by
      funext x; simp only [normalise, Rat.div_def]; grind
    rw [e, total_scale]; grind
  rcases List.eq_nil_or_concat os with rfl | ⟨os, o, rfl⟩
  · have := atOnce_pos u 0 0
    have e : atOnce prior 0 0 = prior := by funext x; simp [atOnce]
    rw [e] at this
    exact one prior this
  · unfold posterior
    rw [List.concat_eq_append, List.foldl_append]
    refine one _ ?_
    obtain ⟨c, hc, h⟩ := posterior_atOnce u os
    unfold posterior at h
    rw [h]
    by_cases ho : o = 1
    · have f : (fun x => c * atOnce prior (events os) (others os) x * likelihood o x) =
          fun x => c * atOnce prior (events os + 1) (others os) x := by
        funext x; simp only [likelihood, ho, ↓reduceIte, atOnce, Rat.pow_succ]; grind
      rw [f, total_scale]; exact Rat.mul_pos hc (atOnce_pos u _ _)
    · have f : (fun x => c * atOnce prior (events os) (others os) x * likelihood o x) =
          fun x => c * atOnce prior (events os) (others os + 1) x := by
        funext x; simp only [likelihood, ho, ↓reduceIte, atOnce, Rat.pow_succ]; grind
      rw [f, total_scale]; exact Rat.mul_pos hc (atOnce_pos u _ _)

/-! ## The reference cases -/

/-- `cells` rates from 0 to 1, evenly spaced, as the package lays them out. -/
def rates (cells : Nat) : List Rat := (List.range cells).map fun (i : Nat) => (i : Rat) / ((cells - 1 : Nat) : Rat)

/-- The Beta(a, b) prior's weight at a rate, up to its constant. -/
def beta (a b : Nat) (x : Rat) : Rat := x ^ (a - 1) * (1 - x) ^ (b - 1)

/-- What an answer states: the count of events, and a mean within the tolerance of the grid's. -/
def Answers (a b cells : Nat) (os : List Nat) (count : Nat) (m tolerance : Rat) : Prop :=
  events os = count ∧
    mean (rates cells) (posterior (rates cells) (beta a b) os) - m ≤ tolerance ∧
    m - mean (rates cells) (posterior (rates cells) (beta a b) os) ≤ tolerance

def accepts (a b cells : Nat) (os : List Nat) (count : Nat) (m tolerance : Rat) : Bool :=
  let grid := rates cells
  let at' := mean grid (atOnce (beta a b) (events os) (others os))
  (grid.all fun x => decide (0 ≤ x ∧ x ≤ 1 ∧ 0 ≤ beta a b x)) &&
    (grid.any fun x => decide (0 < x ∧ x < 1 ∧ 0 < beta a b x)) &&
    decide (events os = count ∧ at' - m ≤ tolerance ∧ m - at' ≤ tolerance)

theorem accepts_sound {a b cells : Nat} {os : List Nat} {count : Nat} {m tolerance : Rat}
    (h : accepts a b cells os count m tolerance = true) : Answers a b cells os count m tolerance := by
  simp only [accepts, Bool.and_eq_true, List.all_eq_true, List.any_eq_true, decide_eq_true_eq] at h
  obtain ⟨⟨all, any⟩, e, low, high⟩ := h
  have u : Usable (rates cells) (beta a b) :=
    ⟨fun x hx => ⟨(all x hx).1, (all x hx).2.1⟩, fun x hx => (all x hx).2.2, any⟩
  unfold Answers
  rw [posterior_mean u]
  exact ⟨e, low, high⟩

end Algoglyph.BayesUpdate
