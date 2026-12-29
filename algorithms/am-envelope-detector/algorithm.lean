/-!
# AM envelope detection, in Lean 4

What `algorithm.rhai` computes, in exact arithmetic, in Lean 4 core (no Mathlib). A sample is a pair
`i`, `q`; its envelope is the number `e`, not negative, with `e * e = i * i + q * q`. The root itself is
not a fraction in general, so the loop is modelled over the envelopes, whatever they are. `next` is one turn
of the script's loop: a carrier of zero is first set to the envelope, then it moves by one part in `N` of
the difference. `N` is at least 1 and no envelope is negative.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `receiver_balance`: from the first sample on, the envelopes less their carriers add up to `N - 1` times
  the way the carrier has come from the first envelope that is not zero.
- `carrier_between`: the carrier never leaves the range of the envelopes.
- `sound_range`: every audio value lies between -1 and `N - 1`.
- `receiver_scales`: a station `g` times as strong has carriers `g` times as large and, sample by sample,
  the same audio, silence included.
- `weighted_trace`: every carrier of the loop is one weighted sum of the envelopes so far, from the first that is
  not zero, and every sound is what its envelope has above that carrier, in carriers, or 0 where the carrier is 0.
- `live_forgets`: two carriers of the loop that are both above zero, or any two where `N` is 1, draw together by
  the factor `1 - 1/N` a sample over the same envelopes. A carrier of zero is set anew first, so it is left out.
- `turned`: turning a sample by any angle, a pair `c`, `s` with `c² + s² = 1`, leaves the square of
  its envelope as it was, so neither the phase nor a tuning error reaches the sound.
- `message_back`: a carrier of strength `v` at any angle has the envelope `v` while `v` is not negative, and
  `-v`, folded over, when it is. `message_heard`: where the carrier is the true one, the audio is then the message.
- `message_error`: with the carrier `k` the loop really has, the audio of a message `u` above -1 is off by exactly
  `(1 + u) * (A - k) / k`.
- `depth_of_message`: a message between -1 and 1 that reaches both, sent at a depth `m` from 0 to 1, gives `depth = m`
  on the envelopes, which are the absolute values.
- `settled_is_run`: the last carrier the cases state is the one this loop ends with.
- `envelope_unique`: whole samples have at most one list of whole envelopes.
- The reference cases (`cases.lean`): the envelopes and the exact last carrier of each.

Not proved:
- Anything about rounding: `algorithm.rhai` computes in 64-bit floating point.
- How far the carrier swings with the message: `message_error` says what a given distance costs, not how large it is.
- That arbitrary samples have envelopes this model can name: a root that is no fraction is outside it.
- That the whole trace stays the same under tuning: `turned` is about one sample.
- That `algorithm.rhai` computes this model.
-/

namespace Algoglyph.AmEnvelopeDetector

/-- A sample turned by the angle whose cosine and sine are `c` and `s` keeps its length. -/
theorem turned (i q c s : Rat) (h : c * c + s * s = 1) :
    (i * c - q * s) * (i * c - q * s) + (i * s + q * c) * (i * s + q * c) = i * i + q * q := by
  grind

/-- The carrier after one more envelope `e`. -/
def follow (N c e : Rat) : Rat := c + (e - c) / N

/-- The carrier after the envelopes `es`, from `c`. -/
def carrier (N : Rat) : Rat → List Rat → Rat
  | c, [] => c
  | c, e :: es => carrier N (follow N c e) es

/-- What the envelopes leave above their carriers, added up. -/
def left (N : Rat) : Rat → List Rat → Rat
  | _, [] => 0
  | c, e :: es => (e - follow N c e) + left N (follow N c e) es

theorem left_over {N : Rat} (h : N ≠ 0) (es : List Rat) (c : Rat) :
    left N c es = (N - 1) * (carrier N c es - c) := by
  induction es generalizing c with
  | nil => simp only [left, carrier]; grind
  | cons e es ih =>
    simp only [left, carrier]
    rw [ih]
    generalize carrier N (follow N c e) es = d
    unfold follow
    grind

theorem follow_scales (N g c e : Rat) : follow N (g * c) (g * e) = g * follow N c e := by
  unfold follow; grind

theorem carrier_scales (N g : Rat) (es : List Rat) (c : Rat) :
    carrier N (g * c) (es.map (g * ·)) = g * carrier N c es := by
  induction es generalizing c with
  | nil => rfl
  | cons e es ih => simp only [List.map_cons, carrier]; rw [follow_scales, ih]

/-- The sound: what is above the carrier, in carriers. -/
def audio (e c : Rat) : Rat := (e - c) / c

theorem audio_scales {g c : Rat} (hg : g ≠ 0) (hc : c ≠ 0) (e : Rat) :
    audio (g * e) (g * c) = audio e c := by
  have h : g * c ≠ 0 := by grind
  unfold audio; grind

/-! ## The script's loop -/

/-- A carrier of zero starts at the envelope. -/
def catchUp (c e : Rat) : Rat := if c = 0 then e else c

/-- One turn of the loop. -/
def next (N c e : Rat) : Rat := follow N (catchUp c e) e

/-- The carrier at the end of the loop. -/
def live (N : Rat) : Rat → List Rat → Rat
  | c, [] => c
  | c, e :: es => live N (next N c e) es

/-- What the envelopes leave above the loop's carriers, added up. -/
def over (N : Rat) : Rat → List Rat → Rat
  | _, [] => 0
  | c, e :: es => (e - next N c e) + over N (next N c e) es

/-- `audio` in a step, the carrier above zero or not. -/
def soundOf (e c : Rat) : Rat := if 0 < c then audio e c else 0

/-- The audio of every step. -/
def sounds (N : Rat) : Rat → List Rat → List Rat
  | _, [] => []
  | c, e :: es => soundOf e (next N c e) :: sounds N (next N c e) es

/-- The carrier of every step. -/
def carriers (N : Rat) : Rat → List Rat → List Rat
  | _, [] => []
  | c, e :: es => next N c e :: carriers N (next N c e) es

theorem part_facts {N : Rat} (h : 1 ≤ N) : 0 < N⁻¹ ∧ N⁻¹ ≤ 1 ∧ N⁻¹ * N = 1 := by
  have p : 0 < N⁻¹ := Rat.inv_pos.2 (by grind)
  have m : N⁻¹ * N = 1 := Rat.inv_mul_cancel N (by grind)
  refine ⟨p, ?_, m⟩
  have := Rat.mul_nonneg (Rat.le_of_lt p) (show 0 ≤ N - 1 by grind)
  grind

/-- One step is a mean of the carrier and the envelope. -/
theorem follow_mean (N c e : Rat) : follow N c e = (1 - N⁻¹) * c + N⁻¹ * e := by
  unfold follow; rw [Rat.div_def]; grind

/-- A carrier that needs no start: above zero, or followed at once. -/
def Alive (N c : Rat) : Prop := 0 < c ∨ N = 1

theorem next_alive {N c e : Rat} (hN : 1 ≤ N) (he : 0 ≤ e) (hc : Alive N c) :
    next N c e = follow N c e ∧ Alive N (follow N c e) := by
  obtain ⟨p, q, m⟩ := part_facts hN
  by_cases h1 : N = 1
  · subst h1
    refine ⟨?_, .inr rfl⟩
    have : (1 : Rat)⁻¹ = 1 := by grind
    rw [next, follow_mean, follow_mean, this]; grind
  · have hc : 0 < c := hc.resolve_right h1
    refine ⟨by rw [next, catchUp, ite_eq_right (by grind)], .inl ?_⟩
    have q' : N⁻¹ ≠ 1 := by intro h; rw [h] at m; grind
    rw [follow_mean]
    have a := Rat.mul_pos (show 0 < 1 - N⁻¹ by grind) hc
    have b := Rat.mul_nonneg (Rat.le_of_lt p) he
    grind

theorem alive_plain {N : Rat} (hN : 1 ≤ N) (es : List Rat) (he : ∀ e ∈ es, 0 ≤ e) (c : Rat) (hc : Alive N c) :
    live N c es = carrier N c es ∧ over N c es = left N c es := by
  induction es generalizing c with
  | nil => exact ⟨rfl, rfl⟩
  | cons e es ih =>
    obtain ⟨h₁, h₂⟩ := next_alive hN (he e List.mem_cons_self) hc
    obtain ⟨h₃, h₄⟩ := ih (fun e h => he e (List.mem_cons_of_mem _ h)) _ h₂
    simp only [live, over, carrier, left, h₁, h₃, h₄]
    exact ⟨trivial, trivial⟩

/-- The first envelope that is not zero, or zero. -/
def first : List Rat → Rat
  | [] => 0
  | e :: es => if e = 0 then first es else e

theorem next_first (N e : Rat) : next N 0 e = e := by
  rw [next, catchUp, ite_eq_left rfl, follow_mean]; grind

theorem receiver_balance {N : Rat} (hN : 1 ≤ N) (es : List Rat) (he : ∀ e ∈ es, 0 ≤ e) :
    over N 0 es = (N - 1) * (live N 0 es - first es) := by
  induction es with
  | nil => simp only [over, live, first]; grind
  | cons e es ih =>
    have he' : ∀ e ∈ es, 0 ≤ e := fun e h => he e (List.mem_cons_of_mem _ h)
    simp only [over, live, first, next_first]
    by_cases h : e = 0
    · subst h; rw [ite_eq_left rfl, ih he']; grind
    · have := he e List.mem_cons_self
      obtain ⟨h₁, h₂⟩ := alive_plain hN es he' e (.inl (by grind))
      rw [ite_eq_right h, h₁, h₂, left_over (by grind)]; grind

theorem between {N : Rat} (hN : 1 ≤ N) {lo hi c e : Rat} (hc : lo ≤ c ∧ c ≤ hi) (he : lo ≤ e ∧ e ≤ hi) :
    lo ≤ follow N c e ∧ follow N c e ≤ hi := by
  obtain ⟨p, q, _⟩ := part_facts hN
  have r : 0 ≤ 1 - N⁻¹ := by grind
  have a := Rat.mul_nonneg r (show 0 ≤ c - lo by grind)
  have b := Rat.mul_nonneg (Rat.le_of_lt p) (show 0 ≤ e - lo by grind)
  have a' := Rat.mul_nonneg r (show 0 ≤ hi - c by grind)
  have b' := Rat.mul_nonneg (Rat.le_of_lt p) (show 0 ≤ hi - e by grind)
  rw [follow_mean]; constructor <;> grind

theorem carrier_between {N : Rat} (hN : 1 ≤ N) {lo hi : Rat} (es : List Rat) (he : ∀ e ∈ es, lo ≤ e ∧ e ≤ hi)
    (c : Rat) (hc : c = 0 ∨ (lo ≤ c ∧ c ≤ hi)) : ∀ d ∈ carriers N c es, lo ≤ d ∧ d ≤ hi := by
  induction es generalizing c with
  | nil => simp [carriers]
  | cons e es ih =>
    have h := he e List.mem_cons_self
    have n : lo ≤ next N c e ∧ next N c e ≤ hi := by
      by_cases h0 : c = 0
      · subst h0; rw [next_first]; exact h
      · rw [next, catchUp, ite_eq_right h0]; exact between hN (hc.resolve_left h0) h
    intro d hd
    rcases List.mem_cons.1 hd with rfl | hd
    · exact n
    · exact ih (fun e h => he e (List.mem_cons_of_mem _ h)) _ (.inr n) d hd

theorem nonneg_of_mul {x c : Rat} (hc : 0 < c) (h : 0 ≤ x * c) : 0 ≤ x := by
  apply Rat.not_lt.1; intro hx
  have := Rat.mul_pos (show 0 < -x by grind) hc
  grind

theorem sound_range {N : Rat} (hN : 1 ≤ N) (es : List Rat) (he : ∀ e ∈ es, 0 ≤ e) (c : Rat) (hc : 0 ≤ c) :
    ∀ a ∈ sounds N c es, -1 ≤ a ∧ a ≤ N - 1 := by
  induction es generalizing c with
  | nil => simp [sounds]
  | cons e es ih =>
    have h := he e List.mem_cons_self
    obtain ⟨p, q, m⟩ := part_facts hN
    have hs : 0 ≤ catchUp c e := by unfold catchUp; split <;> assumption
    have a₁ := Rat.mul_nonneg (show 0 ≤ 1 - N⁻¹ by grind) hs
    have a₂ := Rat.mul_nonneg (Rat.le_of_lt p) h
    have n : 0 ≤ next N c e := by rw [next, follow_mean]; grind
    have k : N * next N c e = (N - 1) * catchUp c e + e := by rw [next, follow_mean]; grind
    intro a ha
    rcases List.mem_cons.1 ha with rfl | ha
    · unfold soundOf
      split
      · rename_i pos
        have back : audio e (next N c e) * next N c e = e - next N c e := Rat.div_mul_cancel (by grind)
        have t := Rat.mul_nonneg (show 0 ≤ N - 1 by grind) hs
        constructor
        · have := nonneg_of_mul (x := audio e (next N c e) + 1) pos (by grind); grind
        · have := nonneg_of_mul (x := N - 1 - audio e (next N c e)) pos (by grind); grind
      · constructor <;> grind
    · exact ih (fun e h => he e (List.mem_cons_of_mem _ h)) _ n a ha

theorem next_scales {g : Rat} (hg : 0 < g) (N c e : Rat) : next N (g * c) (g * e) = g * next N c e := by
  have : catchUp (g * c) (g * e) = g * catchUp c e := by
    unfold catchUp
    by_cases h : c = 0
    · subst h; rw [ite_eq_left (by grind), ite_eq_left rfl]
    · have : g * c ≠ 0 := by grind
      rw [ite_eq_right this, ite_eq_right h]
  rw [next, this, follow_scales, next]

theorem receiver_scales {g : Rat} (hg : 0 < g) (N : Rat) (es : List Rat) (c : Rat) :
    carriers N (g * c) (es.map (g * ·)) = (carriers N c es).map (g * ·) ∧
      sounds N (g * c) (es.map (g * ·)) = sounds N c es := by
  induction es generalizing c with
  | nil => exact ⟨rfl, rfl⟩
  | cons e es ih =>
    obtain ⟨h₁, h₂⟩ := ih (next N c e)
    simp only [List.map_cons, carriers, sounds, next_scales hg, h₁, h₂, true_and]
    congr 1
    unfold soundOf
    by_cases h : 0 < next N c e
    · rw [ite_eq_left (Rat.mul_pos hg h), ite_eq_left h, audio_scales (by grind) (by grind)]
    · have : ¬ 0 < g * next N c e := by rw [Rat.mul_pos_iff_of_pos_left hg]; exact h
      rw [ite_eq_right this, ite_eq_right h]

theorem forgets (N : Rat) (es : List Rat) (c d : Rat) :
    carrier N c es - carrier N d es = (1 - N⁻¹) ^ es.length * (c - d) := by
  induction es generalizing c d with
  | nil => simp only [carrier, List.length_nil, Rat.pow_zero]; grind
  | cons e es ih =>
    simp only [carrier, List.length_cons, Rat.pow_succ]
    rw [ih, follow_mean, follow_mean]; grind

/-- The same of the loop itself, whose carriers are above zero (or `N` is 1). -/
theorem live_forgets {N c d : Rat} (hN : 1 ≤ N) (hc : Alive N c) (hd : Alive N d) (es : List Rat)
    (he : ∀ e ∈ es, 0 ≤ e) : live N c es - live N d es = (1 - N⁻¹) ^ es.length * (c - d) := by
  rw [(alive_plain hN es he c hc).1, (alive_plain hN es he d hd).1, forgets]

/-! ## The whole trace -/

/-- The envelopes with their weights: each later one weighs more, by the factor `1 / r` a sample. -/
def weighted (r part : Rat) : List Rat → Rat
  | [] => 0
  | e :: es => r ^ es.length * (part * e) + weighted r part es

/-- The envelopes from the first one that is not zero. -/
def heard : List Rat → List Rat
  | [] => []
  | e :: es => if e = 0 then heard es else e :: es

/-- The carrier written down at once: no carrier before it is used. -/
def formula (N : Rat) (es : List Rat) : Rat :=
  (1 - N⁻¹) ^ (heard es).length * first es + weighted (1 - N⁻¹) N⁻¹ (heard es)

theorem carrier_weighted (N : Rat) (es : List Rat) (c : Rat) :
    carrier N c es = (1 - N⁻¹) ^ es.length * c + weighted (1 - N⁻¹) N⁻¹ es := by
  induction es generalizing c with
  | nil => simp only [carrier, List.length_nil, Rat.pow_zero, weighted]; grind
  | cons e es ih =>
    simp only [carrier, List.length_cons, Rat.pow_succ, weighted]
    rw [ih, follow_mean]; grind

theorem live_formula {N : Rat} (hN : 1 ≤ N) (es : List Rat) (he : ∀ e ∈ es, 0 ≤ e) :
    live N 0 es = formula N es := by
  induction es with
  | nil => simp only [live, formula, heard, first, weighted]; grind
  | cons e es ih =>
    have he' : ∀ e ∈ es, 0 ≤ e := fun e h => he e (List.mem_cons_of_mem _ h)
    by_cases h : e = 0
    · subst h
      have := ih he'
      simp only [live, next_first, formula, heard, first, ite_eq_left] at *
      exact this
    · have := he e List.mem_cons_self
      rw [live, next_first, (alive_plain hN es he' e (.inl (by grind))).1, carrier_weighted]
      simp only [formula, heard, first, ite_eq_right h, List.length_cons, Rat.pow_succ, weighted]
      grind

theorem carriers_live (N : Rat) (es : List Rat) (c : Rat) :
    carriers N c es = (List.range es.length).map fun n => live N c (es.take (n + 1)) := by
  induction es generalizing c with
  | nil => rfl
  | cons e es ih =>
    rw [List.length_cons, List.range_succ_eq_map, List.map_cons, List.map_map, carriers, ih]; rfl

theorem sounds_live (N : Rat) (es : List Rat) (c : Rat) :
    sounds N c es = (List.range es.length).map fun n => soundOf (es.getD n 0) (live N c (es.take (n + 1))) := by
  induction es generalizing c with
  | nil => rfl
  | cons e es ih =>
    rw [List.length_cons, List.range_succ_eq_map, List.map_cons, List.map_map, sounds, ih]; rfl

/-- Every carrier and every sound the loop gives, each by its own formula. -/
theorem weighted_trace {N : Rat} (hN : 1 ≤ N) (es : List Rat) (he : ∀ e ∈ es, 0 ≤ e) :
    carriers N 0 es = (List.range es.length).map (fun n => formula N (es.take (n + 1))) ∧
      sounds N 0 es = (List.range es.length).map (fun n =>
        if 0 < formula N (es.take (n + 1)) then
          (es.getD n 0 - formula N (es.take (n + 1))) / formula N (es.take (n + 1)) else 0) := by
  have h (n : Nat) : live N 0 (es.take (n + 1)) = formula N (es.take (n + 1)) :=
    live_formula hN _ fun e m => he e (List.mem_of_mem_take m)
  rw [carriers_live, sounds_live]
  constructor <;> refine List.map_congr_left fun n _ => ?_
  · exact h n
  · rw [h]; rfl

/-! ## The message -/

theorem root_unique {e f : Rat} (he : 0 ≤ e) (hf : 0 ≤ f) (h : e * e = f * f) : e = f := by
  have p : (e - f) * (e + f) = 0 := by grind
  rcases Rat.mul_eq_zero.1 p with h | h <;> grind

theorem message_back {v c s e : Rat} (unit : c * c + s * s = 1) (he : 0 ≤ e)
    (h : e * e = (v * c) * (v * c) + (v * s) * (v * s)) : (0 ≤ v → e = v) ∧ (v ≤ 0 → e = -v) :=
  ⟨fun hv => root_unique he hv (by grind), fun hv => root_unique he (by grind) (by grind)⟩

/-- A message `x` sent at depth `m` on a carrier of strength `A`, turned by any angle, while `1 + m x` is not
negative: with the carrier found, the audio is `m x`. -/
theorem message_heard {A m x c s e : Rat} (hA : 0 < A) (hx : 0 ≤ 1 + m * x) (unit : c * c + s * s = 1)
    (he : 0 ≤ e) (h : e * e = (A * (1 + m * x) * c) * (A * (1 + m * x) * c) +
      (A * (1 + m * x) * s) * (A * (1 + m * x) * s)) : soundOf e A = m * x := by
  rw [(message_back unit he h).1 (Rat.mul_nonneg (Rat.le_of_lt hA) hx), soundOf, ite_eq_left hA, audio]
  have : A * (1 + m * x) - A = m * x * A := by grind
  rw [this, Rat.div_def, Rat.mul_assoc, Rat.mul_inv_cancel A (by grind)]; grind

/-- What the sound of a message `u` is off by, with the carrier the loop has after the sample. -/
theorem message_error {N c A u : Rat} (hN : 1 ≤ N) (hc : 0 ≤ c) (hA : 0 < A) (hu : -1 < u) :
    soundOf (A * (1 + u)) (next N c (A * (1 + u))) - u =
      (1 + u) * (A - next N c (A * (1 + u))) / next N c (A * (1 + u)) := by
  have he : 0 < A * (1 + u) := Rat.mul_pos hA (by grind)
  have hk : 0 < next N c (A * (1 + u)) := by
    obtain ⟨p, q, _⟩ := part_facts hN
    have hs : 0 ≤ catchUp c (A * (1 + u)) := by unfold catchUp; split <;> grind
    have a := Rat.mul_nonneg (show 0 ≤ 1 - N⁻¹ by grind) hs
    have b := Rat.mul_pos p he
    rw [next, follow_mean]; grind
  generalize next N c (A * (1 + u)) = k at hk ⊢
  have m : k * k⁻¹ = 1 := Rat.mul_inv_cancel k (by grind)
  rw [soundOf, ite_eq_left hk, audio, Rat.div_def, Rat.div_def]; grind

def larger (a b : Rat) : Rat := if a ≤ b then b else a
def smaller (a b : Rat) : Rat := if a ≤ b then a else b

/-- `peak`, which starts at 0. -/
def peak (es : List Rat) : Rat := es.foldl larger 0

/-- `valley`: the script starts at infinity, so the first envelope replaces it. -/
def valley : List Rat → Rat
  | [] => 0
  | e :: es => es.foldl smaller e

def depth (es : List Rat) : Rat :=
  if 0 < peak es then (peak es - valley es) / (peak es + valley es) else 0

theorem largest {b : Rat} (es : List Rat) (s : Rat) (hs : s ≤ b) (h : ∀ e ∈ es, e ≤ b) (hb : b ∈ es ∨ s = b) :
    es.foldl larger s = b := by
  induction es generalizing s with
  | nil => exact hb.resolve_left (by simp)
  | cons e es ih =>
    have he := h e List.mem_cons_self
    refine ih _ (by unfold larger; split <;> assumption) (fun e h' => h e (List.mem_cons_of_mem _ h')) ?_
    rcases hb with hb | rfl
    · rcases List.mem_cons.1 hb with rfl | hb
      · right; unfold larger; rw [ite_eq_left hs]
      · exact .inl hb
    · right; unfold larger; split <;> grind

theorem smallest {b : Rat} (es : List Rat) (s : Rat) (hs : b ≤ s) (h : ∀ e ∈ es, b ≤ e) (hb : b ∈ es ∨ s = b) :
    es.foldl smaller s = b := by
  induction es generalizing s with
  | nil => exact hb.resolve_left (by simp)
  | cons e es ih =>
    have he := h e List.mem_cons_self
    refine ih _ (by unfold smaller; split <;> assumption) (fun e h' => h e (List.mem_cons_of_mem _ h')) ?_
    rcases hb with hb | rfl
    · rcases List.mem_cons.1 hb with rfl | hb
      · right; unfold smaller; split <;> grind
      · exact .inl hb
    · right; unfold smaller; rw [ite_eq_left he]

theorem depth_unfolded {A m : Rat} (hA : 0 < A) (h₀ : 0 ≤ m) (xs : List Rat)
    (hx : ∀ x ∈ xs, -1 ≤ x ∧ x ≤ 1) (top : 1 ∈ xs) (low : -1 ∈ xs) :
    depth (xs.map fun x => A * (1 + m * x)) = m := by
  have hAm := Rat.mul_nonneg (Rat.le_of_lt hA) h₀
  have up : ∀ e ∈ xs.map (fun x => A * (1 + m * x)), e ≤ A * (1 + m) := by
    intro e he
    obtain ⟨x, hx', rfl⟩ := List.mem_map.1 he
    have := Rat.mul_nonneg hAm (show 0 ≤ 1 - x by grind [hx x hx']); grind
  have down : ∀ e ∈ xs.map (fun x => A * (1 + m * x)), A * (1 - m) ≤ e := by
    intro e he
    obtain ⟨x, hx', rfl⟩ := List.mem_map.1 he
    have := Rat.mul_nonneg hAm (show 0 ≤ x + 1 by grind [hx x hx']); grind
  have t : A * (1 + m) ∈ xs.map (fun x => A * (1 + m * x)) := List.mem_map.2 ⟨1, top, by grind⟩
  have l : A * (1 - m) ∈ xs.map (fun x => A * (1 + m * x)) := List.mem_map.2 ⟨-1, low, by grind⟩
  have pp : peak (xs.map fun x => A * (1 + m * x)) = A * (1 + m) :=
    largest _ _ (by grind) up (.inl t)
  have vv : valley (xs.map fun x => A * (1 + m * x)) = A * (1 - m) := by
    revert down l
    generalize xs.map (fun x => A * (1 + m * x)) = es
    intro down l
    cases es with
    | nil => cases l
    | cons e es =>
      refine smallest es e (down e List.mem_cons_self) (fun e h => down e (List.mem_cons_of_mem _ h)) ?_
      rcases List.mem_cons.1 l with h | h
      · exact .inr h.symm
      · exact .inl h
  rw [depth, pp, vv, ite_eq_left (by grind)]
  have e₁ : A * (1 + m) - A * (1 - m) = m * (2 * A) := by grind
  have e₂ : A * (1 + m) + A * (1 - m) = 2 * A := by grind
  rw [e₁, e₂, Rat.div_def, Rat.mul_assoc, Rat.mul_inv_cancel _ (by grind)]; grind

/-- The length of a number on a line. -/
def size (v : Rat) : Rat := if 0 ≤ v then v else -v

/-- A message sent at a depth of at most 1: the envelopes are the sizes of `A * (1 + m * x)`, and none folds over. -/
theorem depth_of_message {A m : Rat} (hA : 0 < A) (hm : 0 ≤ m ∧ m ≤ 1) (xs : List Rat)
    (hx : ∀ x ∈ xs, -1 ≤ x ∧ x ≤ 1) (top : 1 ∈ xs) (low : -1 ∈ xs) :
    depth (xs.map fun x => size (A * (1 + m * x))) = m := by
  have same : xs.map (fun x => size (A * (1 + m * x))) = xs.map (fun x => A * (1 + m * x)) := by
    refine List.map_congr_left fun x h => ?_
    have := Rat.mul_nonneg hm.1 (show 0 ≤ x + 1 by grind [hx x h])
    exact ite_eq_left (Rat.mul_nonneg (Rat.le_of_lt hA) (by grind))
  rw [same]; exact depth_unfolded hA hm.1 xs hx top low

/-- Past a depth of 1 it folds: sent at 2, a message is read as 1/2. -/
example : depth ([1, 0, -1].map fun x : Rat => size (1 * (1 + 2 * x))) = 1 / 2 := by decide +kernel

/-! ## The reference cases -/

/-- `es` are whole lengths of the samples `is`, `qs`, one for each. -/
def Envelope : List Int → List Int → List Nat → Prop
  | [], [], [] => True
  | i :: is, q :: qs, e :: es => ((e * e : Nat) : Int) = i * i + q * q ∧ Envelope is qs es
  | _, _, _ => False

instance decEnvelope : (is qs : List Int) → (es : List Nat) → Decidable (Envelope is qs es)
  | [], [], [] => .isTrue trivial
  | i :: is, q :: qs, e :: es =>
    have := decEnvelope is qs es
    inferInstanceAs (Decidable (((e * e : Nat) : Int) = i * i + q * q ∧ Envelope is qs es))
  | [], [], _ :: _ | [], _ :: _, _ | _ :: _, [], _ | _ :: _, _ :: _, [] => .isFalse (by simp [Envelope])

theorem envelope_unique : {is qs : List Int} → {es fs : List Nat} →
    Envelope is qs es → Envelope is qs fs → fs = es
  | [], [], [], [], _, _ => rfl
  | _ :: _, _ :: _, e :: _, f :: _, ⟨h, t⟩, ⟨h', t'⟩ => by
    have hs : f * f = e * e := by omega
    have : f = e := by
      rcases Nat.lt_trichotomy f e with l | l | l
      · have := Nat.mul_self_lt_mul_self l; omega
      · exact l
      · have := Nat.mul_self_lt_mul_self l; omega
    rw [this, envelope_unique t t']

/-- The last carrier of whole envelopes: it starts at the first one above zero. -/
def settled (N : Rat) : List Nat → Rat
  | [] => 0
  | 0 :: es => settled N es
  | e :: es => carrier N e ((e :: es).map (fun e : Nat => (e : Rat)))

theorem settled_is_run {N : Rat} (hN : 1 ≤ N) (es : List Nat) :
    settled N es = live N 0 (es.map fun e : Nat => (e : Rat)) := by
  have pos : ∀ es : List Nat, ∀ e ∈ es.map (fun e : Nat => (e : Rat)), 0 ≤ e := by
    intro es e he
    obtain ⟨n, _, rfl⟩ := List.mem_map.1 he
    exact Rat.natCast_nonneg
  induction es with
  | nil => rfl
  | cons e es ih =>
    rw [List.map_cons, live, next_first]
    cases e with
    | zero => rw [settled]; exact ih
    | succ e =>
      have h : 0 < ((e + 1 : Nat) : Rat) := Rat.natCast_pos.2 (by omega)
      rw [settled, List.map_cons, carrier, (alive_plain hN _ (pos es) _ (.inl h)).1]
      · congr 1; rw [follow_mean]; grind
      · simp

/-- What a case states: `N` and `den` are above zero, the samples have these envelopes and no other whole ones, and
the carrier averaged over `N` samples, set to the first envelope above zero, ends at `num / den`. -/
def Answers (is qs : List Int) (N : Nat) (es : List Nat) (num den : Nat) : Prop :=
  (0 < N ∧ 0 < den) ∧ (∀ fs, Envelope is qs fs ↔ fs = es) ∧ settled N es = (num : Rat) / den

theorem answers_of {is qs : List Int} {N : Nat} {es : List Nat} {num den : Nat}
    (h : (0 < N ∧ 0 < den) ∧ Envelope is qs es ∧ settled N es = (num : Rat) / den) : Answers is qs N es num den :=
  ⟨h.1, fun _ => ⟨envelope_unique h.2.1, fun e => e ▸ h.2.1⟩, h.2.2⟩

example : Answers [3, 0] [4, 9] 2 [5, 9] 7 1 := answers_of (by decide +kernel)

end Algoglyph.AmEnvelopeDetector
