/-!
# The state-variable filter, in Lean 4

What `algorithm.rhai` rests on, over fractions, in Lean 4 core (no Mathlib). Two integrators in a loop, each
summing by the rule of the trapezium; `pull` is how hard they are driven and `damping` how much of the middle
output is taken off.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `parts_make_the_input`: high, `damping` times band and low add up to the sample, always.
- `band_drives_low` and `high_drives_band`: each output is the trapezium sum of `pull` times the one before it.
- `only_solution`: these three relations have one solution, so they are the filter.
- `run_at`: over a whole signal, each sample with a pull of its own, the loop gives at every sample these three outputs
  for what the integrators hold after all the samples before it.
- `balance`: over one sample the energy in the two integrators changes by `4 · pull · (x · band - damping ·
  band²)`: what the input brings less what the damping takes, and nothing else.
- `silence_never_grows`: so in silence the energy never grows, for every `damping` not below zero, however the
  `pull` jumps from sample to sample.
- `growth_bounded`: and with an input it grows by at most `pull · x² / damping` in a sample.
- The reference cases (`cases.lean`): all three outputs of every sample, exactly.

Not proved:
- Which frequencies pass and how strongly, that `pull` is the tangent of the wanted frequency, anything about
  rounding, or that `algorithm.rhai` computes this model.
-/

namespace Algoglyph.StateVariableFilter

/-- What the two integrators hold. -/
structure Held where
  first : Rat
  second : Rat

/-- What goes out for one sample. -/
structure Parts where
  low : Rat
  band : Rat
  high : Rat

/-- The loop solved for one sample. -/
def parts (g k : Rat) (s : Held) (x : Rat) : Parts :=
  let high := (x - (g + k) * s.first - s.second) / (1 + g * (g + k))
  let band := s.first + g * high
  { low := s.second + g * band, band := band, high := high }

/-- What the integrators hold after it. -/
def after (g k : Rat) (s : Held) (x : Rat) : Held :=
  let p := parts g k s x
  { first := p.band + g * p.high, second := p.low + g * p.band }

/-- The energy in the integrators. -/
def energy (s : Held) : Rat := s.first * s.first + s.second * s.second

theorem square_nonneg (v : Rat) : 0 ≤ v * v := by
  by_cases h : 0 ≤ v
  · exact Rat.mul_nonneg h h
  · have := Rat.mul_nonneg (show 0 ≤ -v by grind) (show 0 ≤ -v by grind)
    grind

theorem divisor_positive (g k : Rat) (hg : 0 ≤ g) (hk : 0 ≤ k) : 0 < 1 + g * (g + k) := by
  have := Rat.mul_nonneg hg (show 0 ≤ g + k by grind)
  grind

theorem parts_make_the_input (g k : Rat) (s : Held) (x : Rat) (hg : 0 ≤ g) (hk : 0 ≤ k) :
    (parts g k s x).high + k * (parts g k s x).band + (parts g k s x).low = x := by
  have h := divisor_positive g k hg hk
  have q : (x - (g + k) * s.first - s.second) / (1 + g * (g + k)) * (1 + g * (g + k))
      = x - (g + k) * s.first - s.second := Rat.div_mul_cancel (by grind)
  simp only [parts]
  generalize (x - (g + k) * s.first - s.second) / (1 + g * (g + k)) = v at *
  grind

/-- `first` before and after lie `pull · high` to either side of band. -/
theorem high_drives_band (g k : Rat) (s : Held) (x : Rat) :
    (parts g k s x).band = s.first + g * (parts g k s x).high
      ∧ (after g k s x).first = (parts g k s x).band + g * (parts g k s x).high := ⟨rfl, rfl⟩

theorem band_drives_low (g k : Rat) (s : Held) (x : Rat) :
    (parts g k s x).low = s.second + g * (parts g k s x).band
      ∧ (after g k s x).second = (parts g k s x).low + g * (parts g k s x).band := ⟨rfl, rfl⟩

theorem only_solution (g k : Rat) (s : Held) (x : Rat) (hg : 0 ≤ g) (hk : 0 ≤ k) (p : Parts)
    (whole : p.high + k * p.band + p.low = x) (band : p.band = s.first + g * p.high)
    (low : p.low = s.second + g * p.band) : p = parts g k s x := by
  have d := divisor_positive g k hg hk
  have whole' := parts_make_the_input g k s x hg hk
  have band' := (high_drives_band g k s x).1
  have low' := (band_drives_low g k s x).1
  generalize parts g k s x = q at *
  obtain ⟨l, b, h⟩ := p
  obtain ⟨l', b', h'⟩ := q
  simp only at *
  have e : (h - h') * (1 + g * (g + k)) = 0 := by subst band low band' low'; grind
  have : h = h' := by
    rcases Rat.mul_eq_zero.1 e with z | z <;> grind
  subst this; subst band band' low low'; rfl

theorem balance (g k : Rat) (s : Held) (x : Rat) (hg : 0 ≤ g) (hk : 0 ≤ k) :
    energy (after g k s x) = energy s
      + 4 * g * (x * (parts g k s x).band - k * ((parts g k s x).band * (parts g k s x).band)) := by
  have sum := parts_make_the_input g k s x hg hk
  have a := high_drives_band g k s x
  have b := band_drives_low g k s x
  simp only [energy, a.2, b.2]
  generalize (parts g k s x).high = h at *
  generalize (parts g k s x).band = v at *
  generalize (parts g k s x).low = l at *
  obtain ⟨a1, _⟩ := a
  obtain ⟨b1, _⟩ := b
  have e1 : s.first = v - g * h := by grind
  have e2 : s.second = l - g * v := by grind
  rw [e1, e2, ← sum]; grind

/-- The integrators after a whole signal, each sample with a pull of its own. -/
def finish (k : Rat) : Held → List (Rat × Rat) → Held
  | s, [] => s
  | s, (g, x) :: rest => finish k (after g k s x) rest

theorem silence_never_grows (k : Rat) (hk : 0 ≤ k) (pulls : List Rat) (hp : ∀ g ∈ pulls, 0 ≤ g) (s : Held) :
    energy (finish k s (pulls.map fun g => (g, 0))) ≤ energy s := by
  induction pulls generalizing s with
  | nil => simp only [List.map_nil, finish]; grind
  | cons g pulls ih =>
    have hg := hp g (List.mem_cons_self ..)
    have rest := ih (fun q hq => hp q (List.mem_cons_of_mem _ hq)) (after g k s 0)
    have b := balance g k s 0 hg hk
    simp only [List.map_cons, finish]
    generalize (parts g k s 0).band = v at b
    have sq := square_nonneg v
    have := Rat.mul_nonneg hg (Rat.mul_nonneg hk sq)
    clear ih hp
    grind

theorem growth_bounded (g k : Rat) (s : Held) (x : Rat) (hg : 0 ≤ g) (hk : 0 < k) :
    energy (after g k s x) ≤ energy s + g * (x * x / k) := by
  have b := balance g k s x hg (by grind)
  generalize (parts g k s x).band = v at b
  have q : x * x / k * k = x * x := Rat.div_mul_cancel (by grind)
  generalize x * x / k = w at *
  -- (x - 2 k v)² ≥ 0, over k
  have sq := square_nonneg (x - 2 * k * v)
  have key : 0 ≤ w - 4 * (x * v - k * (v * v)) := by
    have e : (w - 4 * (x * v - k * (v * v))) * k = (x - 2 * k * v) * (x - 2 * k * v) := by grind
    exact Rat.not_lt.mp fun neg => by
      have := Rat.mul_pos (show 0 < -(w - 4 * (x * v - k * (v * v))) by grind) hk
      grind
  have := Rat.mul_nonneg hg key
  grind

/-! ## The loop -/

/-- Low, band and high of every sample, one after the other. -/
def run (k : Rat) : Held → List (Rat × Rat) → List Rat
  | _, [] => []
  | s, (g, x) :: rest =>
    let p := parts g k s x
    p.low :: p.band :: p.high :: run k (after g k s x) rest

theorem run_at (k : Rat) (s : Held) (xs : List (Rat × Rat)) (n : Nat) (h : n < xs.length) :
    let p := parts xs[n].1 k (finish k s (xs.take n)) xs[n].2
    ((run k s xs).drop (3 * n)).take 3 = [p.low, p.band, p.high] := by
  induction xs generalizing s n with
  | nil => simp at h
  | cons gx xs ih =>
    obtain ⟨g, x⟩ := gx
    cases n with
    | zero => simp [run, finish]
    | succ n =>
      have := ih (after g k s x) n (by simpa using h)
      rw [show 3 * (n + 1) = 3 * n + 3 by omega]
      simpa only [run, List.drop_succ_cons, List.getElem_cons_succ, List.take_succ_cons, finish] using this

/-! ## The reference cases -/

/-- Numerators and as many denominators, all above zero. -/
def Proper (nums dens : List Int) : Prop := nums.length = dens.length ∧ ∀ d ∈ dens, 0 < d

instance (nums dens : List Int) : Decidable (Proper nums dens) := inferInstanceAs (Decidable (_ ∧ _))

/-- `nums` over `dens`. -/
def fractions (nums dens : List Int) : List Rat := List.zipWith (fun (n d : Int) => (n : Rat) / (d : Rat)) nums dens

/-- What a case states: the damping as a fraction, a pull for each sample as fractions, neither below zero, whole samples, and low,
band and high of every sample in turn as fractions. -/
def Answers (damping pullNums pullDens samples nums dens : List Int) : Prop :=
  (damping.length = 2 ∧ 0 ≤ damping.getD 0 0 ∧ 0 < damping.getD 1 0) ∧
  (Proper pullNums pullDens ∧ (∀ g ∈ pullNums, 0 ≤ g) ∧ pullNums.length = samples.length ∧ Proper nums dens) ∧
  run (((damping.getD 0 0 : Int) : Rat) / ((damping.getD 1 1 : Int) : Rat)) ⟨0, 0⟩
    ((fractions pullNums pullDens).zip (samples.map fun (v : Int) => (v : Rat))) = fractions nums dens

example : Answers [1, 1] [1] [1] [3] [1, 1, 1] [1, 1, 1] := by unfold Answers; decide +kernel

end Algoglyph.StateVariableFilter
