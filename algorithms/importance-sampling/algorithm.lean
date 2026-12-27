/-!
# Importance sampling, in Lean 4

A model of `algorithm.rhai` over fractions, in Lean 4 core (no Mathlib): `pick` walks along the running sums as the
script does, `step` adds up what a draw gives, and `run` ends in the figures of the script, the error squared because
its root is no fraction. `Good` is what the script asks of its input: lists of one length, no weight below 0, not
all 0, and a weight in the proposal wherever the target has one.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `pick_exactly`: a number from 0 to 1 leads to an entry exactly on one span, as long as the entry's chance in the
  proposal. An entry without a weight there is never drawn.
- `run_figures`: the entries, values and weights of the steps, the estimate and the normalised one are those of the
  entries picked, and the effective number is at most the number of draws.
- `estimate_unbiased`: over any number of draws, each with the chances of `pick_exactly` whatever the others gave, the
  estimate is on average the average of the values over the target, whatever the proposal.
- `estimate_error`: its squared error is on average that of a single draw over the number of draws.
- `constant_is_sought`: where every draw adds the same, that is the truth.
- `perfect_proposal`: a proposal that does so and that the script accepts exists exactly when the values the target can
  give are all 0, all above 0 or all below 0.
- The reference cases (`cases.lean`): the entries drawn, the estimate, the normalised one and the effective
  number, exactly.

Not proved:
- That a number drawn evenly falls in a span with a chance of its length, or anything about the source of the numbers.
- That the normalised estimate comes near the truth, that `error` is right on average, or how likely a large error is.
- The running estimate of every step, anything about rounding, or that `algorithm.rhai` computes this model.
-/

namespace Algoglyph.ImportanceSampling

/-! ## The run, step by step as the script makes it -/

/-- The last entry with a weight in the proposal. -/
def lastOf : List Rat → Nat → Nat → Nat
  | [], _, last => last
  | q :: qs, i, last => lastOf qs (i + 1) (if 0 < q then i else last)

/-- The loop that seeks the entry: `passed` is the running sum up to it. -/
def seek (proposal : List Rat) (last : Nat) (spot : Rat) : Nat → Nat → Rat → Nat
  | 0, entry, _ => entry
  | n + 1, entry, passed =>
    if entry < last ∧ passed ≤ spot then
      seek proposal last spot n (entry + 1) (passed + proposal.getD (entry + 1) 0)
    else entry

def pick (proposal : List Rat) (u : Rat) : Nat :=
  let last := lastOf proposal 0 0
  seek proposal last (u * proposal.sum) last 0 (proposal.getD 0 0)

/-- The weight of an entry: its chance in the target over its chance in the proposal. -/
def weightOf (target proposal : List Rat) (i : Nat) : Rat :=
  (target.getD i 0 / target.sum) / (proposal.getD i 0 / proposal.sum)

/-- What the script adds up over the draws. -/
structure Sums where
  draws : Nat
  sum : Rat
  weights : Rat
  squares : Rat
  steps : List (Nat × Rat × Rat × Rat)

def step (values target proposal : List Rat) (z : Sums) (u : Rat) : Sums :=
  let entry := pick proposal u
  let weight := weightOf target proposal entry
  let sum := z.sum + weight * values.getD entry 0
  { draws := z.draws + 1
    sum := sum
    weights := z.weights + weight
    squares := z.squares + weight * weight
    steps := z.steps ++ [(entry, values.getD entry 0, weight, sum / ((z.draws : Rat) + 1))] }

/-- What the script gives. The error is given squared, as the script draws the root of it at the end. -/
structure Result where
  estimate : Rat
  normalised : Rat
  effective : Rat
  errorSquared : Rat
  steps : List (Nat × Rat × Rat × Rat)

def run (values target proposal uniforms : List Rat) : Result :=
  let z := uniforms.foldl (step values target proposal) ⟨0, 0, 0, 0, []⟩
  let estimate := z.sum / z.draws
  let spread := z.steps.foldl (fun s t => s + (t.2.2.1 * t.2.1 - estimate) * (t.2.2.1 * t.2.1 - estimate)) 0
  { estimate := estimate
    normalised := if 0 < z.weights then z.sum / z.weights else 0
    effective := if 0 < z.squares then z.weights * z.weights / z.squares else 0
    errorSquared := if 1 < z.draws then spread / ((z.draws : Rat) - 1) / z.draws else 0
    steps := z.steps }

/-! ## Which numbers lead to an entry -/

theorem sum_nonneg (l : List Rat) (h : ∀ w ∈ l, 0 ≤ w) : 0 ≤ l.sum := by
  induction l with
  | nil => simp
  | cons w ws ih =>
    have := ih fun x m => h x (List.mem_cons_of_mem _ m)
    have := h w (by simp)
    rw [List.sum_cons]; grind

/-- What a list weighs before entry `i`. -/
def before (l : List Rat) (i : Nat) : Rat := (l.take i).sum

theorem before_succ (l : List Rat) (i : Nat) : before l (i + 1) = before l i + l.getD i 0 := by
  unfold before
  induction l generalizing i with
  | nil => simp; grind
  | cons w ws ih =>
    cases i with
    | zero => rw [List.take_succ_cons, List.sum_cons, List.take_zero, List.take_zero, List.sum_nil, List.getD_cons_zero]; grind
    | succ i => rw [List.take_succ_cons, List.sum_cons, ih, List.take_succ_cons, List.sum_cons, List.getD_cons_succ]; grind

theorem getD_nonneg (l : List Rat) (nonneg : ∀ w ∈ l, 0 ≤ w) (i : Nat) : 0 ≤ l.getD i 0 := by
  rw [List.getD_eq_getElem?_getD]
  cases h : l[i]? with
  | none => simp
  | some w => exact nonneg w (List.mem_of_getElem? h)

theorem before_mono (l : List Rat) (nonneg : ∀ w ∈ l, 0 ≤ w) (i j : Nat) (h : i ≤ j) : before l i ≤ before l j := by
  induction j with
  | zero => have : i = 0 := by omega
            subst this; exact Rat.le_refl
  | succ j ih =>
    by_cases e : i = j + 1
    · subst e; exact Rat.le_refl
    · have := ih (by omega); have := getD_nonneg l nonneg j; rw [before_succ]; grind

/-- After the last entry with a weight nothing is left to pass. -/
theorem last_whole (l : List Rat) (nonneg : ∀ w ∈ l, 0 ≤ w) (some : 0 < l.sum) :
    lastOf l 0 0 < l.length ∧ before l (lastOf l 0 0 + 1) = l.sum := by
  have key : ∀ (l : List Rat) (i last : Nat), (∀ w ∈ l, 0 ≤ w) →
      (lastOf l i last = last ∧ l.sum = 0) ∨
        ∃ k, k < l.length ∧ lastOf l i last = i + k ∧ before l (k + 1) = l.sum := by
    intro l
    induction l with
    | nil => intro i last _; exact Or.inl ⟨rfl, rfl⟩
    | cons w ws ih =>
      intro i last nn
      have rest := fun x m => nn x (List.mem_cons_of_mem _ m)
      have w0 := nn w (by simp)
      have b : ∀ k, before (w :: ws) (k + 1) = w + before ws k := by
        intro k; simp only [before, List.take_succ_cons, List.sum_cons]
      rcases ih (i + 1) (if 0 < w then i else last) rest with ⟨p, q⟩ | ⟨k, p, q, r⟩
      · by_cases c : 0 < w
        · refine Or.inr ⟨0, by simp, by rw [lastOf, p, ite_eq_left c]; rfl, ?_⟩
          rw [b, List.sum_cons, q]; simp [before]
        · refine Or.inl ⟨by rw [lastOf, p, ite_eq_right c], by rw [List.sum_cons, q]; grind⟩
      · exact Or.inr ⟨k + 1, by simpa using p, by simp only [lastOf, q]; omega, by rw [b, r, List.sum_cons]⟩
  rcases key l 0 0 nonneg with ⟨_, q⟩ | ⟨k, p, q, r⟩
  · grind
  · rw [q, Nat.zero_add]; exact ⟨p, r⟩

theorem seek_stops (l : List Rat) (last : Nat) (spot : Rat) (high : spot < before l (last + 1)) (n entry : Nat)
    (low : before l entry ≤ spot) (enough : last ≤ entry + n) (within : entry ≤ last) :
    let i := seek l last spot n entry (before l (entry + 1))
    i ≤ last ∧ before l i ≤ spot ∧ spot < before l (i + 1) := by
  induction n generalizing entry with
  | zero =>
    have : entry = last := by omega
    subst this; exact ⟨Nat.le_refl _, low, high⟩
  | succ n ih =>
    simp only [seek]
    split
    · next h => rw [← before_succ]; exact ih (entry + 1) h.2 (by omega) (by omega)
    · next h =>
      refine ⟨within, low, ?_⟩
      by_cases e : entry < last
      · exact Rat.not_le.mp fun g => h ⟨e, g⟩
      · have : entry = last := by omega
        subst this; exact high

/-- A number from 0 to 1 leads to an entry exactly on one span, which begins where the entries before it end and is as
long as its chance in the proposal. An entry without a weight there is never drawn. -/
theorem pick_exactly (proposal : List Rat) (nonneg : ∀ w ∈ proposal, 0 ≤ w) (some : 0 < proposal.sum) (u : Rat)
    (u0 : 0 ≤ u) (u1 : u < 1) (i : Nat) :
    pick proposal u = i ↔ before proposal i ≤ u * proposal.sum ∧
      u * proposal.sum < before proposal i + proposal.getD i 0 := by
  obtain ⟨_, whole⟩ := last_whole proposal nonneg some
  have high : u * proposal.sum < before proposal (lastOf proposal 0 0 + 1) := by
    rw [whole]; have := Rat.mul_lt_mul_of_pos_right u1 some; grind
  have low : before proposal 0 ≤ u * proposal.sum := by
    have := Rat.mul_nonneg u0 (Rat.le_of_lt some); simpa [before] using this
  have s := seek_stops proposal _ _ high (lastOf proposal 0 0) 0 low (by omega) (by omega)
  have first : before proposal (0 + 1) = proposal.getD 0 0 := by
    rw [before_succ, before, List.take_zero, List.sum_nil]; grind
  rw [first] at s
  rw [← before_succ]
  change _ ≤ _ ∧ before proposal (pick proposal u) ≤ _ ∧ _ < before proposal (pick proposal u + 1) at s
  constructor
  · intro h; subst h; exact s.2
  · intro ⟨p, q⟩
    rcases Nat.lt_trichotomy (pick proposal u) i with h | h | h
    · have := before_mono proposal nonneg _ _ (show pick proposal u + 1 ≤ i by omega); grind
    · exact h
    · have := before_mono proposal nonneg _ _ (show i + 1 ≤ pick proposal u by omega); grind

/-! ## What the estimate comes to on average -/

def total (f : Nat → Rat) : Nat → Rat
  | 0 => 0
  | n + 1 => total f n + f n

theorem total_congr (f g : Nat → Rat) (n : Nat) (h : ∀ i, i < n → f i = g i) : total f n = total g n := by
  induction n with
  | zero => rfl
  | succ n ih => rw [total, total, ih fun i k => h i (by omega), h n (by omega)]

theorem total_add (f g : Nat → Rat) (n : Nat) : total (fun i => f i + g i) n = total f n + total g n := by
  induction n with
  | zero => simp only [total]; grind
  | succ n ih => simp only [total, ih]; grind

theorem total_scaled (f : Nat → Rat) (c : Rat) (n : Nat) : total (fun i => f i * c) n = total f n * c := by
  induction n with
  | zero => simp [total]
  | succ n ih => simp only [total, ih]; grind

theorem total_before (l : List Rat) (n : Nat) : total (fun i => l.getD i 0) n = before l n := by
  induction n with
  | zero => simp [total, before]
  | succ n ih => rw [total, ih, before_succ]

theorem total_all (l : List Rat) : total (fun i => l.getD i 0) l.length = l.sum := by
  rw [total_before, before, List.take_length]

/-- What the script asks of its input. -/
structure Good (values target proposal : List Rat) : Prop where
  long : target.length = values.length ∧ proposal.length = values.length
  target0 : ∀ w ∈ target, 0 ≤ w
  proposal0 : ∀ w ∈ proposal, 0 ≤ w
  asked : 0 < target.sum
  whole : 0 < proposal.sum
  drawn : ∀ i, 0 < target.getD i 0 → 0 < proposal.getD i 0

/-- The chance of an entry in the proposal: the length of its span in `pick_exactly`, over the whole. -/
def chance (proposal : List Rat) (i : Nat) : Rat := proposal.getD i 0 / proposal.sum

/-- What one draw of entry `i` adds, and what is sought: the average of the values over the target. -/
def term (values target proposal : List Rat) (i : Nat) : Rat := weightOf target proposal i * values.getD i 0
def sought (values target : List Rat) : Rat := total (fun i => target.getD i 0 / target.sum * values.getD i 0) values.length

theorem chances_one (proposal : List Rat) (whole : 0 < proposal.sum) : total (chance proposal) proposal.length = 1 := by
  have e : ∀ i, chance proposal i = proposal.getD i 0 * (1 / proposal.sum) := by intro i; unfold chance; grind
  rw [total_congr _ _ _ fun i _ => e i, total_scaled, total_all]; grind

theorem term_average {values target proposal : List Rat} (g : Good values target proposal) :
    total (fun i => chance proposal i * term values target proposal i) values.length = sought values target := by
  refine total_congr _ _ _ fun i _ => ?_
  have q0 := getD_nonneg _ g.proposal0 i
  have t0 := getD_nonneg _ g.target0 i
  have d := g.drawn i
  have w := g.whole
  by_cases z : proposal.getD i 0 = 0
  · have : target.getD i 0 = 0 := by grind
    simp only [chance, z, this]; grind
  · have c0 : chance proposal i ≠ 0 := by unfold chance; grind
    show chance proposal i * (target.getD i 0 / target.sum / chance proposal i * values.getD i 0) = _
    generalize chance proposal i = c at *
    generalize target.getD i 0 / target.sum = b
    generalize values.getD i 0 = v
    clear d w
    grind

/-- The average of `f` over `n` draws, one after another, when each gives entry `i` below `m` with chance `c i`
whatever the others gave. -/
def expect (c : Nat → Rat) (m : Nat) : Nat → (List Nat → Rat) → Rat
  | 0, f => f []
  | n + 1, f => total (fun i => c i * expect c m n fun js => f (i :: js)) m

theorem expect_congr (c : Nat → Rat) (m n : Nat) (f g : List Nat → Rat) (h : ∀ js, js.length = n → f js = g js) :
    expect c m n f = expect c m n g := by
  induction n generalizing f g with
  | zero => exact h [] rfl
  | succ n ih =>
    refine total_congr _ _ _ fun i _ => ?_
    rw [ih _ _ fun js e => h (i :: js) (by simp [e])]

theorem expect_scaled (c : Nat → Rat) (m n : Nat) (f : List Nat → Rat) (k : Rat) :
    expect c m n (fun js => f js * k) = expect c m n f * k := by
  induction n generalizing f with
  | zero => rfl
  | succ n ih =>
    simp only [expect]
    rw [← total_scaled]
    refine total_congr _ _ _ fun i _ => ?_
    rw [ih fun js => f (i :: js)]; grind

theorem expect_sum (c x : Nat → Rat) (m n : Nat) (one : total c m = 1) (a : Rat) :
    expect c m n (fun js => a + (js.map x).sum) = a + n * total (fun i => c i * x i) m := by
  induction n generalizing a with
  | zero => simp only [expect, List.map_nil, List.sum_nil]; grind
  | succ n ih =>
    have e : ∀ i, c i * expect c m n (fun js => a + ((i :: js).map x).sum) =
        c i * (a + n * total (fun i => c i * x i) m) + c i * x i := by
      intro i
      have : (fun js : List Nat => a + ((i :: js).map x).sum) = fun js => (a + x i) + (js.map x).sum := by
        funext js; rw [List.map_cons, List.sum_cons]; grind
      rw [this, ih]; grind
    simp only [expect]
    rw [total_congr _ _ _ fun i _ => e i, total_add, total_scaled, one]
    push_cast; grind

theorem expect_square (c d : Nat → Rat) (m n : Nat) (one : total c m = 1) (level : total (fun i => c i * d i) m = 0)
    (a : Rat) : expect c m n (fun js => (a + (js.map d).sum) * (a + (js.map d).sum)) =
      a * a + n * total (fun i => c i * (d i * d i)) m := by
  induction n generalizing a with
  | zero => simp only [expect, List.map_nil, List.sum_nil]; grind
  | succ n ih =>
    have e : ∀ i, c i * expect c m n (fun js => (a + ((i :: js).map d).sum) * (a + ((i :: js).map d).sum)) =
        (c i * (a * a + n * total (fun i => c i * (d i * d i)) m) + c i * d i * (2 * a)) + c i * (d i * d i) := by
      intro i
      have : (fun js : List Nat => (a + ((i :: js).map d).sum) * (a + ((i :: js).map d).sum)) =
          fun js => ((a + d i) + (js.map d).sum) * ((a + d i) + (js.map d).sum) := by
        funext js; rw [List.map_cons, List.sum_cons]; grind
      rw [this, ih]; grind
    simp only [expect]
    rw [total_congr _ _ _ fun i _ => e i, total_add, total_add, total_scaled, total_scaled, one, level]
    push_cast; grind

/-- The estimate of the script from the entries drawn. -/
def estimateOf (values target proposal : List Rat) (n : Nat) (js : List Nat) : Rat :=
  (js.map (term values target proposal)).sum / n

/-- After any number of draws the estimate is right on average, whatever the proposal. -/
theorem estimate_unbiased {values target proposal : List Rat} (g : Good values target proposal) (n : Nat) (hn : 0 < n) :
    expect (chance proposal) values.length n (estimateOf values target proposal n) = sought values target := by
  have one := chances_one proposal g.whole
  rw [g.long.2] at one
  have n0 : (n : Rat) ≠ 0 := by have : (0 : Rat) < n := by exact_mod_cast hn
                                grind
  have e : estimateOf values target proposal n =
      fun js => (0 + (js.map (term values target proposal)).sum) * (1 / (n : Rat)) := by
    funext js; unfold estimateOf; grind
  rw [e, expect_scaled, expect_sum _ _ _ _ one, term_average g]; grind

/-- What one draw strays from the truth, squared and averaged. -/
def straying (values target proposal : List Rat) : Rat :=
  total (fun i => chance proposal i * ((term values target proposal i - sought values target) *
    (term values target proposal i - sought values target))) values.length

/-- The squared error of the estimate, on average, is that of one draw over the number of draws. -/
theorem estimate_error {values target proposal : List Rat} (g : Good values target proposal) (n : Nat) (hn : 0 < n) :
    expect (chance proposal) values.length n (fun js => (estimateOf values target proposal n js - sought values target) *
      (estimateOf values target proposal n js - sought values target)) = straying values target proposal / n := by
  have one := chances_one proposal g.whole
  rw [g.long.2] at one
  have n0 : (n : Rat) ≠ 0 := by have : (0 : Rat) < n := by exact_mod_cast hn
                                grind
  have level : total (fun i => chance proposal i * (term values target proposal i - sought values target)) values.length = 0 := by
    have e : ∀ i, chance proposal i * (term values target proposal i - sought values target) =
        chance proposal i * term values target proposal i + chance proposal i * (-sought values target) := by intro i; grind
    rw [total_congr _ _ _ fun i _ => e i, total_add, total_scaled, one, term_average g]; grind
  have shift : ∀ (js : List Nat) (x : Nat → Rat) (m : Rat), (js.map fun i => x i - m).sum = (js.map x).sum - js.length * m := by
    intro js x m
    induction js with
    | nil => simp only [List.map_nil, List.sum_nil, List.length_nil]; grind
    | cons j js ih => simp only [List.map_cons, List.sum_cons, List.length_cons, ih]; push_cast; grind
  rw [expect_congr _ _ _ _ (fun js => ((0 + (js.map fun i => term values target proposal i - sought values target).sum) *
    (0 + (js.map fun i => term values target proposal i - sought values target).sum)) * (1 / (n : Rat) * (1 / n)))]
  · rw [expect_scaled, expect_square _ _ _ _ one level]
    unfold straying
    generalize total _ _ = v
    grind
  · intro js e
    rw [shift, e]; unfold estimateOf
    generalize (js.map (term values target proposal)).sum = s
    grind

/-! ## The best proposal -/

/-- If every entry that can be drawn adds the same, that is the truth, and one draw is enough. -/
theorem constant_is_sought {values target proposal : List Rat} (g : Good values target proposal) (c : Rat)
    (same : ∀ i, i < values.length → 0 < proposal.getD i 0 → term values target proposal i = c) :
    sought values target = c := by
  have one := chances_one proposal g.whole
  rw [g.long.2] at one
  rw [← term_average g, total_congr _ (fun i => chance proposal i * c) _ fun i hi => ?_, total_scaled, one]
  · grind
  · by_cases p : 0 < proposal.getD i 0
    · rw [same i hi p]
    · have := getD_nonneg _ g.proposal0 i
      have z : proposal.getD i 0 = 0 := by grind
      simp only [chance, z]; grind

theorem some_weight (l : List Rat) (nonneg : ∀ w ∈ l, 0 ≤ w) : 0 < l.sum ↔ ∃ i, 0 < l.getD i 0 := by
  constructor
  · intro h
    apply Classical.byContradiction
    intro no
    have z : ∀ i, l.getD i 0 = 0 := by
      intro i; have := getD_nonneg l nonneg i
      have : ¬ 0 < l.getD i 0 := fun p => no ⟨i, p⟩
      grind
    have e : ∀ n, total (fun i => l.getD i 0) n = 0 := by
      intro n; induction n with
      | zero => rfl
      | succ n ih => rw [total, ih, z]; grind
    rw [← total_all, e] at h; grind
  · intro ⟨i, p⟩
    have a := before_mono l nonneg 0 i (by omega)
    have b := before_succ l i
    have c : before l (i + 1) ≤ before l (i + 1 + l.length) := before_mono l nonneg _ _ (by omega)
    have d : before l (i + 1 + l.length) = l.sum := by rw [before, List.take_of_length_le (by omega)]
    have e : before l 0 = 0 := by simp [before]
    grind

/-- A proposal under which every draw gives the truth, and which the script accepts, exists exactly when the values
that the target can give are all 0, all above 0 or all below 0. -/
theorem perfect_proposal (values target : List Rat) (long : target.length = values.length)
    (target0 : ∀ w ∈ target, 0 ≤ w) (asked : 0 < target.sum) :
    (∃ proposal, Good values target proposal ∧
      ∀ i, i < values.length → 0 < proposal.getD i 0 → term values target proposal i = sought values target) ↔
    (∀ i, 0 < target.getD i 0 → values.getD i 0 = 0) ∨ (∀ i, 0 < target.getD i 0 → 0 < values.getD i 0) ∨
      ∀ i, 0 < target.getD i 0 → values.getD i 0 < 0 := by
  constructor
  · intro ⟨proposal, g, same⟩
    -- the weight of an entry the target can give is above 0, so its value has the sign of the truth
    have each : ∀ i, 0 < target.getD i 0 → ∃ w, 0 < w ∧ w * values.getD i 0 = sought values target := by
      intro i p
      have q := g.drawn i p
      have hi : i < values.length := by
        apply Classical.byContradiction; intro no
        rw [List.getD_eq_getElem?_getD, List.getElem?_eq_none (by omega)] at p; simp at p
      refine ⟨_, ?_, same i hi q⟩
      unfold weightOf
      rw [Rat.lt_div_iff (by rw [Rat.lt_div_iff g.whole, Rat.zero_mul]; exact q), Rat.zero_mul,
        Rat.lt_div_iff asked, Rat.zero_mul]
      exact p
    rcases (show sought values target < 0 ∨ sought values target = 0 ∨ 0 < sought values target by grind) with s | s | s
    · refine Or.inr (Or.inr fun i p => ?_)
      obtain ⟨w, w0, e⟩ := each i p
      apply Rat.not_le.mp; intro n
      have := Rat.mul_nonneg (Rat.le_of_lt w0) n; grind
    · refine Or.inl fun i p => ?_
      obtain ⟨w, w0, e⟩ := each i p
      rw [s] at e
      rcases Rat.mul_eq_zero.mp e with z | z
      · grind
      · exact z
    · refine Or.inr (Or.inl fun i p => ?_)
      obtain ⟨w, w0, e⟩ := each i p
      apply Rat.not_le.mp; intro n
      have := Rat.mul_nonneg (Rat.le_of_lt w0) (show 0 ≤ -values.getD i 0 by grind); grind
  · -- in all three cases the proposal is the target times the size of the value, or the target itself
    have make : ∀ (size : Rat → Rat) (c : Rat), (∀ i, 0 < target.getD i 0 → 0 < size (values.getD i 0)) →
        (∀ i, 0 < target.getD i 0 → values.getD i 0 = c * size (values.getD i 0)) →
        ∃ proposal, Good values target proposal ∧
          ∀ i, i < values.length → 0 < proposal.getD i 0 → term values target proposal i = sought values target := by
      intro size c pos shape
      let proposal := List.zipWith (fun t v => t * size v) target values
      have at' : ∀ i, proposal.getD i 0 = target.getD i 0 * size (values.getD i 0) := by
        intro i
        simp only [proposal, List.getD_eq_getElem?_getD, List.getElem?_zipWith]
        by_cases h : i < values.length
        · rw [List.getElem?_eq_getElem h, List.getElem?_eq_getElem (by omega)]; rfl
        · rw [List.getElem?_eq_none (by omega), List.getElem?_eq_none (by omega)]; simp
      have drawn : ∀ i, 0 < target.getD i 0 → 0 < proposal.getD i 0 := by
        intro i p; rw [at']; exact Rat.mul_pos p (pos i p)
      have same0 : ∀ i, 0 ≤ proposal.getD i 0 := by
        intro i
        by_cases p : 0 < target.getD i 0
        · exact Rat.le_of_lt (drawn i p)
        · have := getD_nonneg target target0 i
          have z : target.getD i 0 = 0 := by grind
          rw [at', z]; grind
      have nonneg : ∀ w ∈ proposal, 0 ≤ w := by
        intro w m
        obtain ⟨i, h, e⟩ := List.getElem_of_mem m
        have := same0 i
        rw [List.getD_eq_getElem?_getD, List.getElem?_eq_getElem h] at this
        rw [← e]; exact this
      obtain ⟨i, p⟩ := (some_weight target target0).mp asked
      have whole := (some_weight proposal nonneg).mpr ⟨i, drawn i p⟩
      have g : Good values target proposal := ⟨⟨long, by simp [proposal, long]⟩, target0, nonneg, asked, whole, drawn⟩
      have const : ∀ i, i < values.length → 0 < proposal.getD i 0 →
          term values target proposal i = c * (proposal.sum / target.sum) := by
        intro i _ q
        have t0 : 0 < target.getD i 0 := by
          apply Rat.not_le.mp; intro n
          have := getD_nonneg target target0 i
          have z : target.getD i 0 = 0 := by grind
          rw [at', z] at q; grind
        have s := pos i t0
        have v := shape i t0
        unfold term weightOf
        rw [at']
        generalize size (values.getD i 0) = s' at *
        generalize values.getD i 0 = v' at *
        generalize target.getD i 0 = t' at *
        generalize proposal.sum = Q at *
        generalize target.sum = P at *
        subst v
        have ne : 0 < t' * s' / Q := by rw [Rat.lt_div_iff whole, Rat.zero_mul]; exact Rat.mul_pos t0 s
        clear at' drawn same0 nonneg shape pos g
        grind
      refine ⟨proposal, g, fun i hi q => ?_⟩
      rw [constant_is_sought g _ const]; exact const i hi q
    intro h
    rcases h with h | h | h
    · exact make (fun _ => 1) 0 (fun _ _ => by decide) (fun i p => by rw [h i p]; grind)
    · exact make (fun v => v) 1 h (fun i _ => by grind)
    · exact make (fun v => -v) (-1) (fun i p => by have := h i p; grind) (fun i _ => by grind)

/-! ## The figures of a run -/

theorem square_nonneg (a : Rat) : 0 ≤ a * a := by
  rcases Rat.le_total (a := 0) (b := a) with h | h
  · exact Rat.mul_nonneg h h
  · have := Rat.mul_nonneg (show 0 ≤ -a by grind) (show 0 ≤ -a by grind)
    grind

def squares (ws : List Rat) : Rat := (ws.map fun w => w * w).sum

/-- The squared distances of all weights from any one number `v`, summed, are not below zero. -/
theorem distances (v : Rat) (ws : List Rat) : 0 ≤ squares ws - 2 * v * ws.sum + ws.length * (v * v) := by
  unfold squares
  induction ws with
  | nil => simp only [List.map_nil, List.sum_nil, List.length_nil]; grind
  | cons w ws ih =>
    have := square_nonneg (w - v)
    simp only [List.map_cons, List.sum_cons, List.length_cons]
    push_cast; grind

theorem effective_at_most (ws : List Rat) : ws.sum * ws.sum ≤ ws.length * squares ws := by
  induction ws with
  | nil => simp only [squares, List.map_nil, List.sum_nil, List.length_nil]; grind
  | cons w ws ih =>
    have := distances w ws
    have e : squares (w :: ws) = w * w + squares ws := by simp only [squares, List.map_cons, List.sum_cons]
    rw [e]
    simp only [List.sum_cons, List.length_cons]
    push_cast; grind

theorem fold_sums (values target proposal us : List Rat) (z : Sums) :
    let y := us.foldl (step values target proposal) z
    let js := us.map (pick proposal)
    y.draws = z.draws + us.length ∧ y.sum = z.sum + (js.map (term values target proposal)).sum ∧
      y.weights = z.weights + (js.map (weightOf target proposal)).sum ∧
      y.squares = z.squares + squares (js.map (weightOf target proposal)) ∧
      y.steps.map (fun s => (s.1, s.2.1, s.2.2.1)) = z.steps.map (fun s => (s.1, s.2.1, s.2.2.1)) ++
        js.map fun i => (i, values.getD i 0, weightOf target proposal i) := by
  induction us generalizing z with
  | nil => simp [squares]; grind
  | cons u us ih =>
    obtain ⟨a, b, c, d, e⟩ := ih (step values target proposal z u)
    simp only [List.foldl_cons, List.map_cons, List.sum_cons, List.length_cons, squares] at *
    refine ⟨by rw [a]; simp only [step]; omega, by rw [b]; simp only [step, term]; grind,
      by rw [c]; simp only [step]; grind, by rw [d]; simp only [step]; grind, ?_⟩
    rw [e]; simp [step]

/-- The figures of the script are those of the entries its numbers lead to: the estimate is the mean the theorems
above speak of, the normalised one the same sum over the weights, and the effective number at most that of the draws. -/
theorem run_figures (values target proposal us : List Rat) :
    let js := us.map (pick proposal)
    let ws := js.map (weightOf target proposal)
    let answer := run values target proposal us
    answer.estimate = estimateOf values target proposal us.length js ∧
      answer.normalised = (if 0 < ws.sum then (js.map (term values target proposal)).sum / ws.sum else 0) ∧
      answer.steps.map (fun s => (s.1, s.2.1, s.2.2.1)) = js.map (fun i => (i, values.getD i 0, weightOf target proposal i)) ∧
      answer.effective ≤ us.length := by
  obtain ⟨a, b, c, d, e⟩ := fold_sums values target proposal us ⟨0, 0, 0, 0, []⟩
  have m := effective_at_most ((us.map (pick proposal)).map (weightOf target proposal))
  simp only [Nat.zero_add, Rat.zero_add, List.map_nil, List.nil_append] at a b c d e
  simp only [List.length_map] at m
  refine ⟨?_, ?_, e, ?_⟩
  · simp only [run, estimateOf, a, b]
  · simp only [run, b, c]
  · simp only [run, c, d]
    split
    · next p => rw [← Rat.not_lt, Rat.lt_div_iff p, Rat.not_lt]; exact m
    · exact_mod_cast Nat.zero_le _

/-! ## The reference cases -/

/-- What a case states: whole values and weights, the numbers drawn by in thousandths, the entries they give,
and the estimate, the normalised one and the effective number as fractions. -/
def Answers (values target proposal thousandths entries estimate normalised effective : List Int) : Prop :=
  let r (l : List Int) : List Rat := l.map fun (v : Int) => (v : Rat)
  let of (l : List Int) : Rat := (l.getD 0 0 : Int) / (l.getD 1 1 : Int)
  let whole (l : List Int) : Prop := l.length = 2 ∧ 0 < l.getD 1 0
  let answer := run (r values) (r target) (r proposal) (thousandths.map fun (u : Int) => (u : Rat) / 1000)
  (whole estimate ∧ whole normalised ∧ whole effective) ∧ (∀ u ∈ thousandths, 0 ≤ u ∧ u < 1000) ∧
  answer.steps.map (fun s => (s.1 : Int)) = entries ∧ answer.estimate = of estimate ∧
    answer.normalised = of normalised ∧ answer.effective = of effective

/-- The reference request of the script, the squared error among its figures. -/
example : let answer := run [0, 0, 0, 1] [50, 30, 18, 2] [1, 1, 1, 1] [1 / 10, 2 / 5, 3 / 5, 4 / 5, 9 / 10, 1 / 5, 7 / 10, 3 / 10]
    (answer.estimate, answer.effective, answer.errorSquared) = (1 / 50, 1250 / 233, 3 / 17500) := by decide +kernel

end Algoglyph.ImportanceSampling
