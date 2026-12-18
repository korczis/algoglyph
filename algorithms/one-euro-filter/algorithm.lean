/-!
# The One Euro filter, in Lean 4

One channel of the filter over the rationals. `step` is the update `algorithm.rhai` and the Rust
kernel run for a sample `dt` after the last one: the speed `(x - y) / dt` goes through a low-pass
at `dCutoff`, the cutoff is `minCutoff + beta * |speed|`, and the output moves towards the sample
by the weight `dt / (dt + tau)`, with `tau = 1 / (c * cutoff)`. The constant `c` stands for 2π:
every theorem holds for every positive rational `c`, so none depends on its value. A missing
sample, or a clock that does not advance, is the event `hold`.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `weight_pos`, `weight_lt_one`: with a positive time step, a positive cutoff and a positive `c`,
  the weight lies strictly between 0 and 1.
- `weight_lt_weight`: a larger cutoff gives a strictly larger weight, and `rest_le_weight`: with
  `beta` not negative, speed never makes the weight smaller than it is at rest.
- `remaining_distance`: a step leaves `(1 - weight)` of the distance to the sample, so more
  weight follows more closely.
- `step_between`: the new output lies between the previous output and the sample.
- `step_const`: a sample equal to the output leaves it unchanged, and `run_const`: a constant
  signal stays constant over a whole run, held samples included.
- `run_in_range`: every output of a run lies between any two bounds that hold for the first sample
  and every sample accepted since, and `run_in_box`: two channels started inside a box and fed
  samples inside it never leave it. A prefix of a run is a run, so this holds at every moment for
  the samples seen so far.
- `check_holds`: what `fn check` asks of a filtered sample holds for the model: the output lies
  between the previous output and the sample, and it has covered at least the share of the
  distance that the weight at rest gives (exactly that share with `beta = 0`, `check_exact`).

Not proved:
- That `algorithm.rhai` or the Rust kernel computes `step`. They run in 64-bit binary floating
  point, where a step rounds; the tests and the independent oracle compare their results instead.
- Anything about the value of π: the model's `c` is any positive rational, and 2π is not one.
- How much jitter is removed or how late the output runs: the lag and jitter figures are claims
  measured by the plate and the tests.
- The refusals (parameters, times and lengths out of range) and the trace in `steps`.
-/

namespace Algoglyph.OneEuroFilter

/-- The parameters of the filter, and `c`, which stands for 2π. -/
structure Params where
  c : Rat
  minCutoff : Rat
  beta : Rat
  dCutoff : Rat

/-- The parameters the contract admits: cutoffs above 0 and `beta` not below 0. -/
structure Valid (p : Params) : Prop where
  c : 0 < p.c
  minCutoff : 0 < p.minCutoff
  beta : 0 ≤ p.beta
  dCutoff : 0 < p.dCutoff

/-- The time constant of a first-order low-pass with this cutoff. -/
def tau (c cutoff : Rat) : Rat := 1 / (c * cutoff)

/-- The weight a sample `dt` after the last one gets. -/
def weight (c cutoff dt : Rat) : Rat := dt / (dt + tau c cutoff)

/-- A low-pass step: `prev` moves towards `x` by the share `a` of the distance. -/
def blend (a prev x : Rat) : Rat := prev + a * (x - prev)

def absolute (v : Rat) : Rat := if v < 0 then -v else v

/-- The cutoff a speed opens. -/
def cutoffAt (p : Params) (speed : Rat) : Rat := p.minCutoff + p.beta * absolute speed

/-- A channel: the last output and the filtered speed. -/
structure State where
  y : Rat
  speed : Rat

/-- The filtered speed after a sample `x`, taken from the last output as the paper does. -/
def nextSpeed (p : Params) (dt : Rat) (s : State) (x : Rat) : Rat :=
  blend (weight p.c p.dCutoff dt) s.speed ((x - s.y) / dt)

/-- The weight the sample `x` itself gets. -/
def sampleWeight (p : Params) (dt : Rat) (s : State) (x : Rat) : Rat :=
  weight p.c (cutoffAt p (nextSpeed p dt s x)) dt

/-- One accepted sample. -/
def step (p : Params) (dt : Rat) (s : State) (x : Rat) : State :=
  { y := blend (sampleWeight p dt s x) s.y x, speed := nextSpeed p dt s x }

/-- What happens to a channel: a sample `dt` later, or nothing (missing, or the clock stood). -/
inductive Event where
  | sample (dt x : Rat)
  | hold

def next (p : Params) (s : State) : Event → State
  | .sample dt x => step p dt s x
  | .hold => s

/-- The first sample passes through; the events follow it. -/
def run (p : Params) (first : Rat) (events : List Event) : State :=
  events.foldl (next p) { y := first, speed := 0 }

/-! ## The weight -/

theorem div_pos {a b : Rat} (ha : 0 < a) (hb : 0 < b) : 0 < a / b := by
  rw [Rat.div_def]
  exact Rat.mul_pos ha (Rat.inv_pos.mpr hb)

theorem tau_pos {c f : Rat} (hc : 0 < c) (hf : 0 < f) : 0 < tau c f :=
  div_pos (by decide) (Rat.mul_pos hc hf)

theorem weight_pos {c f dt : Rat} (hc : 0 < c) (hf : 0 < f) (hdt : 0 < dt) :
    0 < weight c f dt := by
  have := tau_pos hc hf
  exact div_pos hdt (by grind)

theorem weight_lt_one {c f dt : Rat} (hc : 0 < c) (hf : 0 < f) (hdt : 0 < dt) :
    weight c f dt < 1 := by
  have := tau_pos hc hf
  unfold weight
  rw [Rat.div_lt_iff (by grind)]
  grind

/-- The weight without the division by the cutoff: `c f dt / (1 + c f dt)`. -/
theorem weight_eq {c f dt : Rat} (hc : 0 < c) (hf : 0 < f) (hdt : 0 < dt) :
    weight c f dt * (1 + c * f * dt) = c * f * dt := by
  have hcf : 0 < c * f := Rat.mul_pos hc hf
  have ht := tau_pos hc hf
  have h1 : tau c f * (c * f) = 1 := by unfold tau; grind
  have h2 : weight c f dt * (dt + tau c f) = dt := by unfold weight; grind
  grind

theorem weight_lt_weight {c f g dt : Rat} (hc : 0 < c) (hf : 0 < f) (hfg : f < g) (hdt : 0 < dt) :
    weight c f dt < weight c g dt := by
  have hg : 0 < g := by grind
  have ef := weight_eq hc hf hdt
  have eg := weight_eq hc hg hdt
  have hu : 0 < c * f * dt := Rat.mul_pos (Rat.mul_pos hc hf) hdt
  have hd : 0 < c * dt * (g - f) := Rat.mul_pos (Rat.mul_pos hc hdt) (by grind)
  have hlt := weight_lt_one hc hf hdt
  -- (w_g - w_f)(1 + c g dt) = (1 - w_f) c dt (g - f), and both factors on the right are positive
  have key : (weight c g dt - weight c f dt) * (1 + c * g * dt)
      = (1 - weight c f dt) * (c * dt * (g - f)) := by grind
  have hr : 0 < (1 - weight c f dt) * (c * dt * (g - f)) := Rat.mul_pos (by grind) hd
  have hp : 0 < 1 + c * g * dt := by
    have := Rat.mul_pos (Rat.mul_pos hc hg) hdt
    grind
  rw [← key] at hr
  have := (Rat.mul_pos_iff_of_pos_right hp).mp hr
  grind

/-! ## The cutoff and the speed -/

theorem absolute_nonneg (v : Rat) : 0 ≤ absolute v := by
  unfold absolute; split <;> grind

theorem minCutoff_le_cutoffAt {p : Params} (h : Valid p) (v : Rat) :
    p.minCutoff ≤ cutoffAt p v := by
  have := Rat.mul_nonneg h.beta (absolute_nonneg v)
  unfold cutoffAt
  grind

theorem cutoffAt_pos {p : Params} (h : Valid p) (v : Rat) : 0 < cutoffAt p v := by
  have := minCutoff_le_cutoffAt h v
  have := h.minCutoff
  grind

/-- Speed only opens the cutoff: the weight is never below the one at rest. -/
theorem rest_le_weight {p : Params} (h : Valid p) {dt : Rat} (hdt : 0 < dt) (v : Rat) :
    weight p.c p.minCutoff dt ≤ weight p.c (cutoffAt p v) dt := by
  rcases Rat.le_iff_lt_or_eq.mp (minCutoff_le_cutoffAt h v) with hlt | heq
  · exact Rat.le_of_lt (weight_lt_weight h.c h.minCutoff hlt hdt)
  · rw [← heq]; exact Rat.le_refl

/-! ## One step -/

theorem remaining_distance (a prev x : Rat) : x - blend a prev x = (1 - a) * (x - prev) := by
  unfold blend; grind

/-- A step of a weight in [0, 1] stays between the previous output and the sample. -/
theorem blend_between {a prev x : Rat} (h0 : 0 ≤ a) (h1 : a ≤ 1) :
    (prev ≤ x → prev ≤ blend a prev x ∧ blend a prev x ≤ x) ∧
    (x ≤ prev → x ≤ blend a prev x ∧ blend a prev x ≤ prev) := by
  have h1' : 0 ≤ 1 - a := by grind
  unfold blend
  constructor
  · intro h
    have hd : 0 ≤ x - prev := by grind
    have := Rat.mul_nonneg h0 hd
    have := Rat.mul_nonneg h1' hd
    grind
  · intro h
    have hd : 0 ≤ prev - x := by grind
    have := Rat.mul_nonneg h0 hd
    have := Rat.mul_nonneg h1' hd
    grind

theorem sampleWeight_bounds {p : Params} (h : Valid p) {dt : Rat} (hdt : 0 < dt) (s : State)
    (x : Rat) : 0 < sampleWeight p dt s x ∧ sampleWeight p dt s x < 1 :=
  ⟨weight_pos h.c (cutoffAt_pos h _) hdt, weight_lt_one h.c (cutoffAt_pos h _) hdt⟩

theorem step_between {p : Params} (h : Valid p) {dt : Rat} (hdt : 0 < dt) (s : State) (x : Rat) :
    (s.y ≤ x → s.y ≤ (step p dt s x).y ∧ (step p dt s x).y ≤ x) ∧
    (x ≤ s.y → x ≤ (step p dt s x).y ∧ (step p dt s x).y ≤ s.y) := by
  have ⟨h0, h1⟩ := sampleWeight_bounds h hdt s x
  exact blend_between (Rat.le_of_lt h0) (Rat.le_of_lt h1)

theorem step_const (p : Params) (dt : Rat) (s : State) : (step p dt s s.y).y = s.y := by
  simp only [step, blend]; grind

/-- What `fn check` asks of one filtered sample: between the two, and at least the share at rest. -/
theorem check_holds {p : Params} (h : Valid p) {dt : Rat} (hdt : 0 < dt) (s : State) (x : Rat) :
    weight p.c p.minCutoff dt * absolute (x - s.y) ≤ absolute ((step p dt s x).y - s.y) ∧
    absolute ((step p dt s x).y - s.y) ≤ absolute (x - s.y) := by
  have ⟨h0, h1⟩ := sampleWeight_bounds h hdt s x
  have hr := rest_le_weight h hdt (nextSpeed p dt s x)
  have hw : sampleWeight p dt s x = weight p.c (cutoffAt p (nextSpeed p dt s x)) dt := rfl
  rw [← hw] at hr
  have hy : (step p dt s x).y - s.y = sampleWeight p dt s x * (x - s.y) := by
    simp only [step, blend]; grind
  rw [hy]
  generalize sampleWeight p dt s x = a at *
  generalize weight p.c p.minCutoff dt = r at *
  generalize x - s.y = d at *
  have habs : absolute (a * d) = a * absolute d := by
    unfold absolute
    by_cases hd : d < 0
    · have := Rat.mul_pos h0 (show 0 < -d by grind)
      have hneg : a * d < 0 := by grind
      simp only [hd, hneg, ite_true]; grind
    · have hnn : ¬ a * d < 0 := by
        have := Rat.mul_nonneg (Rat.le_of_lt h0) (show 0 ≤ d by grind)
        grind
      simp only [hd, hnn, ite_false]
  rw [habs]
  have hn := absolute_nonneg d
  have := Rat.mul_nonneg (show 0 ≤ a - r by grind) hn
  have := Rat.mul_nonneg (show 0 ≤ 1 - a by grind) hn
  constructor <;> grind

/-- With `beta = 0` the share is exactly the one at rest: a plain first-order low-pass. -/
theorem check_exact {p : Params} (hb : p.beta = 0) (dt : Rat) (s : State) (x : Rat) :
    (step p dt s x).y - s.y = weight p.c p.minCutoff dt * (x - s.y) := by
  have : cutoffAt p (nextSpeed p dt s x) = p.minCutoff := by unfold cutoffAt; grind
  simp only [step, blend, sampleWeight, this]; grind

/-! ## A whole run -/

/-- An event a run may contain: a sample comes a positive time after the last one. -/
def Event.Advances : Event → Prop
  | .sample dt _ => 0 < dt
  | .hold => True

/-- An event whose sample, if it has one, lies in `[lo, hi]`. -/
def Event.Within (lo hi : Rat) : Event → Prop
  | .sample _ x => lo ≤ x ∧ x ≤ hi
  | .hold => True

theorem foldl_in_range {p : Params} (h : Valid p) {lo hi : Rat} (events : List Event) (s : State)
    (hs : lo ≤ s.y ∧ s.y ≤ hi) (ha : ∀ e ∈ events, e.Advances) (hw : ∀ e ∈ events, e.Within lo hi) :
    lo ≤ (events.foldl (next p) s).y ∧ (events.foldl (next p) s).y ≤ hi := by
  induction events generalizing s with
  | nil => exact hs
  | cons e es ih =>
    apply ih
    · cases e with
      | hold => exact hs
      | sample dt x =>
        have hdt : 0 < dt := ha _ List.mem_cons_self
        have hx : lo ≤ x ∧ x ≤ hi := hw _ List.mem_cons_self
        have ⟨up, down⟩ := step_between h hdt s x
        show lo ≤ (step p dt s x).y ∧ (step p dt s x).y ≤ hi
        rcases Rat.le_total (a := s.y) (b := x) with hle | hle
        · have := up hle; grind
        · have := down hle; grind
    · exact fun e' he => ha e' (List.mem_cons_of_mem _ he)
    · exact fun e' he => hw e' (List.mem_cons_of_mem _ he)

/-- The output of a run stays within any bounds of the samples it has seen. -/
theorem run_in_range {p : Params} (h : Valid p) {lo hi first : Rat} {events : List Event}
    (hf : lo ≤ first ∧ first ≤ hi) (ha : ∀ e ∈ events, e.Advances)
    (hw : ∀ e ∈ events, e.Within lo hi) :
    lo ≤ (run p first events).y ∧ (run p first events).y ≤ hi :=
  foldl_in_range h events _ hf ha hw

/-- Two channels, each in its own range: a smoothed position stays in the box of the measured. -/
theorem run_in_box {p : Params} (h : Valid p) {west east south north x₀ y₀ : Rat}
    {xs ys : List Event} (hx₀ : west ≤ x₀ ∧ x₀ ≤ east) (hy₀ : south ≤ y₀ ∧ y₀ ≤ north)
    (hxa : ∀ e ∈ xs, e.Advances) (hya : ∀ e ∈ ys, e.Advances)
    (hx : ∀ e ∈ xs, e.Within west east) (hy : ∀ e ∈ ys, e.Within south north) :
    (west ≤ (run p x₀ xs).y ∧ (run p x₀ xs).y ≤ east) ∧
    (south ≤ (run p y₀ ys).y ∧ (run p y₀ ys).y ≤ north) :=
  ⟨run_in_range h hx₀ hxa hx, run_in_range h hy₀ hya hy⟩

/-- An event whose sample, if it has one, is `v`. -/
def Event.Constant (v : Rat) : Event → Prop
  | .sample _ x => x = v
  | .hold => True

theorem run_const (p : Params) (v : Rat) (events : List Event)
    (hc : ∀ e ∈ events, e.Constant v) : (run p v events).y = v := by
  suffices ∀ s : State, s.y = v → (events.foldl (next p) s).y = v from this _ rfl
  induction events with
  | nil => exact fun _ hs => hs
  | cons e es ih =>
    intro s hs
    apply ih (fun e' he => hc e' (List.mem_cons_of_mem _ he))
    cases e with
    | hold => exact hs
    | sample dt x =>
      have hx : x = v := hc _ List.mem_cons_self
      show (step p dt s x).y = v
      rw [hx, ← hs]
      exact step_const p dt s

end Algoglyph.OneEuroFilter
