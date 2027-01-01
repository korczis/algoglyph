/-!
# The digital phase-locked loop, in Lean 4

The loop of `algorithm.rhai` in exact fractions, in Lean 4 core (no Mathlib). Phases are in turns, a
frequency in turns a sample. A sample is the angle it stands at, or `none` when it has no length; the
error is the angle left when the oscillator's phase is taken off, brought between -1/2 and 1/2. There are
two models: `advance` is the script's loop with its wraps, and `step` the plain recursion without them, for a
tone that gains `w` turns every sample.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `bounded`: whatever the samples, the phase stays from -1/2 up to 1/2, every error above -1/2 and up to
  1/2, and the frequency is the start plus `ki` times the errors, so within `ki / 2` a sample of the start.
- `settled_counts`: `settled` is the length of the last unbroken run of errors within 1/100.
- `coasts`: samples of no length leave the frequency alone, and the phase runs on with it.
- `wrapped_agrees`: as long as the errors of the plain recursion stay within half a turn, the loop with its
  wraps sees the same errors and holds the same frequency on a tone.
- `converges`: with the gains the script accepts (`kp` and `ki` above 0, `kp` below 2, `2 kp + ki` below 4)
  the plain recursion brings the error to 0 and the frequency to the tone's, from any beginning;
  `error_decays` gives the rate, a fixed share of the squared error a sample.
- `locks_on`: so does the loop with its wraps, from any beginning whose first two errors `x`, `y` make
  `worth kp ki x y` less than a quarter of `margin kp ki`. `small_enough` gives a plain bound for that.
- `error_recurs`: the error obeys `e'' = (2 - kp - ki) e' - (1 - kp) e`, whatever the frequency `w`.
- `locked_stays`, `rest_is_lock`: the only state that repeats is no error at the tone's own frequency.
- `frequency_is_sum`: the frequency is where it began plus `ki` times the errors added up.
- `deadbeat`: with `kp = 1` and `ki = 1` any error is gone after two samples.
- The reference cases (`cases.lean`): the exact last error of each, and the frequency held at that sample,
  before its correction.

Not proved:
- That the loop pulls in from farther away, where the errors wrap, or how long that takes.
- That the script's sine, cosine and arctangent give the angle that `detect` takes as known:
  `detector_is_wrap` says which two properties of the detector are enough for that.
- Anything about noise, about rounding, or that `algorithm.rhai` computes this model.
-/

namespace Algoglyph.DigitalPll

/-- What the loop knows after a sample: the phase error seen there, and the oscillator's frequency. -/
structure State where
  error : Rat
  frequency : Rat
deriving DecidableEq

/-- One sample: the frequency takes `ki` of the error; the phase takes `kp` of it and the frequency,
while the input moves on by `w`. -/
def step (kp ki w : Rat) (s : State) : State :=
  let f := s.frequency + ki * s.error
  ⟨s.error + w - (f + kp * s.error), f⟩

def run (kp ki w : Rat) : Nat → State → State
  | 0, s => s
  | n + 1, s => run kp ki w n (step kp ki w s)

theorem error_recurs (kp ki w : Rat) (s : State) :
    (step kp ki w (step kp ki w s)).error =
      (2 - kp - ki) * (step kp ki w s).error - (1 - kp) * s.error := by
  simp only [step]; grind

theorem locked_stays (kp ki w : Rat) (n : Nat) : run kp ki w n ⟨0, w⟩ = ⟨0, w⟩ := by
  induction n with
  | zero => rfl
  | succ n ih =>
    have h : step kp ki w ⟨0, w⟩ = ⟨0, w⟩ := by simp only [step, State.mk.injEq]; grind
    rw [run, h, ih]

theorem rest_is_lock {kp ki w : Rat} (hk : ki ≠ 0) {s : State} (h : step kp ki w s = s) :
    s = ⟨0, w⟩ := by
  obtain ⟨e, f⟩ := s
  simp only [step, State.mk.injEq] at h ⊢
  obtain ⟨h₁, h₂⟩ := h
  have he : e = 0 := by grind
  subst he
  exact ⟨rfl, by grind⟩

/-- The errors of the first `n` samples added up. -/
def errors (kp ki w : Rat) : Nat → State → Rat
  | 0, _ => 0
  | n + 1, s => s.error + errors kp ki w n (step kp ki w s)

theorem frequency_is_sum (kp ki w : Rat) (n : Nat) (s : State) :
    (run kp ki w n s).frequency = s.frequency + ki * errors kp ki w n s := by
  induction n generalizing s with
  | zero => simp only [run, errors]; grind
  | succ n ih => simp only [run, errors]; rw [ih]; simp only [step]; grind

theorem deadbeat (w : Rat) (s : State) : run 1 1 w 2 s = ⟨0, w⟩ := by
  simp only [run, step, State.mk.injEq]; grind

/-! ## The plain recursion settles -/

/-- The gains the script accepts. -/
structure Stable (kp ki : Rat) : Prop where
  kp_pos : 0 < kp
  kp_lt : kp < 2
  ki_pos : 0 < ki
  both : 2 * kp + ki < 4

/-- How far the gains lie inside the edge of what is stable. -/
def margin (kp ki : Rat) : Rat := kp * (2 - kp) * (ki * (4 - 2 * kp - ki))

/-- What an error `y` and the next one `x` weigh together: a measure that every sample makes smaller. -/
def worth (kp ki x y : Rat) : Rat :=
  2 * (2 - kp) * (2 - kp) * x * x - 4 * (2 - kp - ki) * (1 - kp) * (2 - kp) * x * y +
    (2 * (2 - kp) * (2 - kp) * (1 - kp) * (1 - kp) + margin kp ki) * y * y

theorem worth_falls (kp ki x y : Rat) :
    worth kp ki ((2 - kp - ki) * x - (1 - kp) * y) x = worth kp ki x y - margin kp ki * (x * x + y * y) := by
  unfold worth margin; grind

theorem sq_nonneg (a : Rat) : 0 ≤ a * a := by
  rcases Rat.le_total (a := 0) (b := a) with h | h
  · exact Rat.mul_nonneg h h
  · have : a * a = (-a) * (-a) := by grind
    rw [this]; exact Rat.mul_nonneg (by grind) (by grind)

theorem margin_pos {kp ki : Rat} (h : Stable kp ki) : 0 < margin kp ki := by
  obtain ⟨h₁, h₂, h₃, h₄⟩ := h
  exact Rat.mul_pos (Rat.mul_pos h₁ (by grind)) (Rat.mul_pos h₃ (by grind))

theorem worth_above {kp ki : Rat} (h : Stable kp ki) (x y : Rat) :
    margin kp ki * (y * y) ≤ worth kp ki x y := by
  have e : worth kp ki x y - margin kp ki * (y * y) =
      2 * (((2 - kp) * x - (2 - kp - ki) * (1 - kp) * y) * ((2 - kp) * x - (2 - kp - ki) * (1 - kp) * y)) +
      2 * ((ki * (4 - 2 * kp - ki)) * (((1 - kp) * y) * ((1 - kp) * y))) := by
    unfold worth margin; grind
  have h₁ := sq_nonneg ((2 - kp) * x - (2 - kp - ki) * (1 - kp) * y)
  have h₂ := Rat.mul_nonneg (Rat.le_of_lt (Rat.mul_pos h.ki_pos (show 0 < 4 - 2 * kp - ki by grind [h.both])))
    (sq_nonneg ((1 - kp) * y))
  grind

theorem worth_below {kp ki : Rat} (h : Stable kp ki) (x y : Rat) :
    worth kp ki x y ≤ 16 * (x * x + y * y) := by
  obtain ⟨h₁, h₂, h₃, h₄⟩ := h
  have hP : 0 ≤ 4 - (2 - kp) * (2 - kp) := by
    have := Rat.mul_nonneg (show 0 ≤ kp by grind) (show 0 ≤ 4 - kp by grind); grind
  have hb : 0 ≤ 1 - (1 - kp) * (1 - kp) := by
    have := Rat.mul_nonneg (show 0 ≤ kp by grind) (show 0 ≤ 2 - kp by grind); grind
  have hK : 0 ≤ ki * (4 - 2 * kp - ki) := Rat.mul_nonneg (by grind) (by grind)
  have ha := sq_nonneg (2 - kp - ki)
  have t₁ := Rat.mul_nonneg hb ha
  have t₂ := Rat.mul_nonneg hb hK
  have cy : 0 ≤ 16 - (4 * ((2 - kp - ki) * (2 - kp - ki)) * ((1 - kp) * (1 - kp)) +
      2 * ((1 - kp) * (1 - kp)) * (ki * (4 - 2 * kp - ki)) + margin kp ki) := by
    unfold margin; grind
  have s := sq_nonneg ((2 - kp) * x + (2 - kp - ki) * (1 - kp) * y)
  have u := Rat.mul_nonneg hP (sq_nonneg x)
  have v := Rat.mul_nonneg cy (sq_nonneg y)
  have e : 16 * (x * x + y * y) - worth kp ki x y =
      2 * (((2 - kp) * x + (2 - kp - ki) * (1 - kp) * y) * ((2 - kp) * x + (2 - kp - ki) * (1 - kp) * y)) +
      4 * ((4 - (2 - kp) * (2 - kp)) * (x * x)) +
      (16 - (4 * ((2 - kp - ki) * (2 - kp - ki)) * ((1 - kp) * (1 - kp)) +
        2 * ((1 - kp) * (1 - kp)) * (ki * (4 - 2 * kp - ki)) + margin kp ki)) * (y * y) := by
    unfold worth margin; grind
  grind

theorem margin_le {kp ki : Rat} (h : Stable kp ki) : margin kp ki ≤ 16 := by
  have := worth_above h 0 1
  have := worth_below h 0 1
  grind

/-- The measure of a state: its error and the next one. -/
def worthOf (kp ki w : Rat) (s : State) : Rat := worth kp ki (step kp ki w s).error s.error

/-- The share of the measure that a sample leaves at most. -/
def share (kp ki : Rat) : Rat := 1 - margin kp ki / 16

theorem worthOf_step {kp ki : Rat} (h : Stable kp ki) (w : Rat) (s : State) :
    worthOf kp ki w (step kp ki w s) ≤ share kp ki * worthOf kp ki w s := by
  unfold worthOf share
  rw [error_recurs, worth_falls]
  generalize (step kp ki w s).error = x
  generalize s.error = y
  have b := worth_below h x y
  have := Rat.mul_le_mul_of_nonneg_left b (Rat.le_of_lt (margin_pos h))
  grind

theorem share_range {kp ki : Rat} (h : Stable kp ki) : 0 ≤ share kp ki ∧ share kp ki < 1 := by
  have := margin_le h
  have := margin_pos h
  unfold share; constructor <;> grind

theorem run_step (kp ki w : Rat) (n : Nat) (s : State) :
    run kp ki w (n + 1) s = step kp ki w (run kp ki w n s) := by
  induction n generalizing s with
  | zero => rfl
  | succ n ih => rw [run, ih, run]

theorem worthOf_run {kp ki : Rat} (h : Stable kp ki) (w : Rat) (n : Nat) (s : State) :
    worthOf kp ki w (run kp ki w n s) ≤ share kp ki ^ n * worthOf kp ki w s := by
  induction n with
  | zero => rw [run, Rat.pow_zero]; grind
  | succ n ih =>
    rw [run_step, Rat.pow_succ]
    have a := worthOf_step h w (run kp ki w n s)
    have b := Rat.mul_le_mul_of_nonneg_left ih (share_range h).1
    grind

/-- The squared error falls at least as fast as the powers of `share kp ki`, which is below 1. -/
theorem error_decays {kp ki : Rat} (h : Stable kp ki) (w : Rat) (n : Nat) (s : State) :
    margin kp ki * ((run kp ki w n s).error * (run kp ki w n s).error) ≤
      share kp ki ^ n * worthOf kp ki w s :=
  Rat.le_trans (worth_above h _ _) (worthOf_run h w n s)

/-- The powers of a share below 1 fall below every bound. -/
theorem powers_vanish {r : Rat} (h₀ : 0 ≤ r) (h₁ : r < 1) (c : Rat) (hc : 0 ≤ c) {d : Rat} (hd : 0 < d) :
    ∃ N : Nat, ∀ n, N ≤ n → r ^ n * c < d := by
  have bern : ∀ n : Nat, r ^ n * (1 + n * (1 - r)) ≤ 1 := by
    intro n
    induction n with
    | zero => rw [Rat.pow_zero]; grind
    | succ n ih =>
      rw [Rat.pow_succ, Rat.natCast_add]
      have p := Rat.pow_nonneg (n := n) h₀
      have q := Rat.mul_nonneg p (Rat.mul_nonneg (show 0 ≤ (n : Rat) + 1 by
        have := Rat.natCast_nonneg (a := n); grind) (sq_nonneg (1 - r)))
      grind
  have hs : 0 < d * (1 - r) := Rat.mul_pos hd (by grind)
  refine ⟨(c / (d * (1 - r))).ceil.toNat, fun n hn => ?_⟩
  have big : c ≤ n * (d * (1 - r)) := by
    have a : c / (d * (1 - r)) ≤ ((c / (d * (1 - r))).ceil : Rat) := Rat.le_ceil
    have b : (c / (d * (1 - r))).ceil ≤ (n : Int) := by omega
    have b' : ((c / (d * (1 - r))).ceil : Rat) ≤ ((n : Int) : Rat) := Rat.intCast_le_intCast.2 b
    rw [Rat.intCast_natCast] at b'
    have := Rat.mul_le_mul_of_nonneg_right (Rat.le_trans a b') (Rat.le_of_lt hs)
    rwa [Rat.div_mul_cancel (by grind)] at this
  have p := Rat.pow_nonneg (n := n) h₀
  have k := Rat.mul_le_mul_of_nonneg_right (bern n) hc
  have m := Rat.mul_le_mul_of_nonneg_left big p
  have nn := Rat.natCast_nonneg (a := n)
  have t : 0 < 1 + (n : Rat) * (1 - r) := by
    have := Rat.mul_nonneg nn (show 0 ≤ 1 - r by grind); grind
  apply (Rat.mul_lt_mul_right t).1
  grind

theorem below_of_sq {a b : Rat} (hb : 0 < b) (h : a * a < b * b) : -b < a ∧ a < b := by
  constructor
  · apply Rat.not_le.1; intro h'
    have := Rat.mul_nonneg (show 0 ≤ -b - a by grind) (show 0 ≤ b - a by grind); grind
  · apply Rat.not_le.1; intro h'
    have := Rat.mul_nonneg (show 0 ≤ a - b by grind) (show 0 ≤ a + b by grind); grind

theorem converges {kp ki : Rat} (h : Stable kp ki) (w : Rat) (s : State) {ε : Rat} (hε : 0 < ε) :
    ∃ N, ∀ n, N ≤ n →
      (-ε < (run kp ki w n s).error ∧ (run kp ki w n s).error < ε) ∧
      (-ε < (run kp ki w n s).frequency - w ∧ (run kp ki w n s).frequency - w < ε) := by
  have hm := margin_pos h
  have hq : 0 < ε / 4 := by grind
  have w0 : 0 ≤ worthOf kp ki w s :=
    Rat.le_trans (Rat.mul_nonneg (Rat.le_of_lt hm) (sq_nonneg _)) (worth_above h _ _)
  obtain ⟨N, hN⟩ := powers_vanish (share_range h).1 (share_range h).2 _ w0
    (Rat.mul_pos hm (Rat.mul_pos hq hq))
  have small : ∀ n, N ≤ n → -(ε / 4) < (run kp ki w n s).error ∧ (run kp ki w n s).error < ε / 4 := by
    intro n hn
    apply below_of_sq hq
    apply (Rat.mul_lt_mul_left hm).1
    have a := error_decays h w n s
    have b := hN n hn
    grind
  refine ⟨N, fun n hn => ?_⟩
  obtain ⟨a₁, a₂⟩ := small n hn
  obtain ⟨b₁, b₂⟩ := small (n + 1) (by omega)
  rw [run_step] at b₁ b₂
  generalize run kp ki w n s = t at a₁ a₂ b₁ b₂ ⊢
  simp only [step] at b₁ b₂
  obtain ⟨h₁, h₂, h₃, h₄⟩ := h
  have p := Rat.mul_nonneg (show 0 ≤ 3 - (1 - kp - ki) by grind) (show 0 ≤ ε / 4 + t.error by grind)
  have q := Rat.mul_nonneg (show 0 ≤ 3 + (1 - kp - ki) by grind) (show 0 ≤ ε / 4 - t.error by grind)
  have p' := Rat.mul_nonneg (show 0 ≤ 3 - (1 - kp - ki) by grind) (show 0 ≤ ε / 4 - t.error by grind)
  have q' := Rat.mul_nonneg (show 0 ≤ 3 + (1 - kp - ki) by grind) (show 0 ≤ ε / 4 + t.error by grind)
  refine ⟨⟨by grind, by grind⟩, by grind, by grind⟩

/-! ## The script's loop, with its wraps -/

/-- An angle brought above -1/2 and up to 1/2 by whole turns. -/
def wrap (x : Rat) : Rat := x + ((1 / 2 - x).floor : Rat)

theorem wrap_range (x : Rat) : -1 / 2 < wrap x ∧ wrap x ≤ 1 / 2 := by
  have a := Rat.floor_le (1 / 2 - x)
  have b := Rat.lt_floor_add_one (1 / 2 - x)
  rw [Rat.intCast_add, Rat.intCast_one] at b
  unfold wrap; constructor <;> grind

/-- There is only one such angle: anything in that range that differs by whole turns is it. -/
theorem wrap_unique {x y : Rat} {k : Int} (h : y = x + k) (h₁ : -1 / 2 < y) (h₂ : y ≤ 1 / 2) : wrap x = y := by
  obtain ⟨a, b⟩ := wrap_range x
  unfold wrap at a b ⊢
  generalize (1 / 2 - x).floor = m at a b ⊢
  have l : m - k < 1 := by
    apply Rat.intCast_lt_intCast.1; rw [Rat.intCast_sub, Rat.intCast_one]; grind
  have g : -1 < m - k := by
    apply Rat.intCast_lt_intCast.1; rw [Rat.intCast_sub]
    have : ((-1 : Int) : Rat) = -1 := rfl
    rw [this]; grind
  have : m = k := by omega
  rw [h, this]

/-- The error of a sample: `none` has no length and no angle. -/
def detect (phase : Rat) : Option Rat → Rat
  | none => 0
  | some angle => wrap (angle - phase)

/-- Any detector whose answer lies in that range and differs from the sample's angle less the phase by whole
turns gives this error. -/
theorem detector_is_wrap {Sample : Type} (detector : Rat → Sample → Rat) (angle : Sample → Rat)
    (range : ∀ p s, -1 / 2 < detector p s ∧ detector p s ≤ 1 / 2)
    (turns : ∀ p s, ∃ k : Int, detector p s = angle s - p + k) (p : Rat) (s : Sample) :
    detector p s = detect p (some (angle s)) := by
  obtain ⟨k, hk⟩ := turns p s
  exact (wrap_unique hk (range p s).1 (range p s).2).symm

/-- What the script's loop carries. -/
structure Loop where
  phase : Rat
  frequency : Rat
  settled : Nat

/-- An error within a hundredth of a turn. -/
def calm (e : Rat) : Bool := decide (-1 / 100 ≤ e ∧ e ≤ 1 / 100)

/-- The body of the loop, line by line. -/
def advance (kp ki : Rat) (s : Loop) (x : Option Rat) : Loop :=
  let error := detect s.phase x
  let frequency := s.frequency + ki * error
  let phase := s.phase + (frequency + kp * error)
  ⟨phase - ((phase + 1 / 2).floor : Rat), frequency, if calm error then s.settled + 1 else 0⟩

def loop (kp ki : Rat) (s : Loop) (xs : List (Option Rat)) : Loop := xs.foldl (advance kp ki) s

/-- The errors written into `steps`. -/
def seen (kp ki : Rat) : Loop → List (Option Rat) → List Rat
  | _, [] => []
  | s, x :: xs => detect s.phase x :: seen kp ki (advance kp ki s x) xs

theorem loop_append (kp ki : Rat) (s : Loop) (xs : List (Option Rat)) (x : Option Rat) :
    loop kp ki s (xs ++ [x]) = advance kp ki (loop kp ki s xs) x := by simp [loop]

theorem seen_append (kp ki : Rat) (s : Loop) (xs : List (Option Rat)) (x : Option Rat) :
    seen kp ki s (xs ++ [x]) = seen kp ki s xs ++ [detect (loop kp ki s xs).phase x] := by
  induction xs generalizing s with
  | nil => rfl
  | cons y xs ih => simp only [List.cons_append, seen, ih]; rfl

theorem detect_range (p : Rat) (x : Option Rat) : -1 / 2 < detect p x ∧ detect p x ≤ 1 / 2 := by
  cases x with
  | none => simp only [detect]; constructor <;> grind
  | some a => exact wrap_range _

def total : List Rat → Rat
  | [] => 0
  | e :: es => e + total es

theorem bounded {kp ki : Rat} (hk : 0 ≤ ki) (s : Loop) (hp : -1 / 2 ≤ s.phase ∧ s.phase < 1 / 2)
    (xs : List (Option Rat)) :
    let t := loop kp ki s xs
    (-1 / 2 ≤ t.phase ∧ t.phase < 1 / 2) ∧
      (∀ e ∈ seen kp ki s xs, -1 / 2 < e ∧ e ≤ 1 / 2) ∧
      t.frequency = s.frequency + ki * total (seen kp ki s xs) ∧
      -(ki / 2 * xs.length) ≤ t.frequency - s.frequency ∧ t.frequency - s.frequency ≤ ki / 2 * xs.length := by
  induction xs generalizing s with
  | nil =>
    simp only [loop, List.foldl_nil, seen, total, List.length_nil]
    refine ⟨hp, by simp, by grind, by grind, by grind⟩
  | cons x xs ih =>
    have r := detect_range s.phase x
    have np : -1 / 2 ≤ (advance kp ki s x).phase ∧ (advance kp ki s x).phase < 1 / 2 := by
      simp only [advance]
      generalize s.phase + (s.frequency + ki * detect s.phase x + kp * detect s.phase x) = p
      have a := Rat.floor_le (p + 1 / 2)
      have b := Rat.lt_floor_add_one (p + 1 / 2)
      rw [Rat.intCast_add, Rat.intCast_one] at b
      constructor <;> grind
    obtain ⟨h₁, h₂, h₃, h₄, h₅⟩ := ih (advance kp ki s x) np
    have f : (advance kp ki s x).frequency = s.frequency + ki * detect s.phase x := rfl
    have u := Rat.mul_nonneg hk (show 0 ≤ 1 / 2 - detect s.phase x by grind)
    have v := Rat.mul_nonneg hk (show 0 ≤ 1 / 2 + detect s.phase x by grind)
    rw [f] at h₃ h₄ h₅
    simp only [loop, List.foldl_cons, seen, total, List.length_cons, Rat.natCast_add]
    simp only [loop] at h₁ h₂ h₃ h₄ h₅
    refine ⟨h₁, ?_, by grind, by grind, by grind⟩
    intro e he
    rcases List.mem_cons.1 he with rfl | he
    · exact r
    · exact h₂ e he

theorem reversed {α : Type} {P : List α → Prop} (nil : P []) (snoc : ∀ l a, P l → P (l ++ [a])) (l : List α) :
    P l := by
  have : ∀ r : List α, P r.reverse := by
    intro r
    induction r with
    | nil => exact nil
    | cons a r ih => rw [List.reverse_cons]; exact snoc _ a ih
  simpa using this l.reverse

theorem settled_counts (kp ki : Rat) (s : Loop) (h : s.settled = 0) (xs : List (Option Rat)) :
    (loop kp ki s xs).settled = ((seen kp ki s xs).reverse.takeWhile calm).length := by
  induction xs using reversed with
  | nil => simpa [loop, seen] using h
  | snoc xs x ih =>
    rw [loop_append, seen_append, List.reverse_append, List.reverse_singleton, List.singleton_append,
      List.takeWhile_cons]
    simp only [advance, ih]
    split <;> simp

theorem coasts (kp ki : Rat) (s : Loop) (n : Nat) :
    (loop kp ki s (List.replicate n none)).frequency = s.frequency ∧
      ∃ k : Int, (loop kp ki s (List.replicate n none)).phase = s.phase + n * s.frequency + k := by
  induction n with
  | zero => exact ⟨rfl, 0, by simp only [loop, List.replicate_zero, List.foldl_nil, Rat.intCast_zero]; grind⟩
  | succ n ih =>
    obtain ⟨hf, k, hk⟩ := ih
    rw [List.replicate_succ', loop_append]
    simp only [advance, detect, hf, hk]
    refine ⟨by grind, k - (s.phase + n * s.frequency + k + (s.frequency + ki * 0 + kp * 0) + 1 / 2).floor, ?_⟩
    rw [Rat.intCast_sub, Rat.natCast_add]
    grind

/-- `n` samples of a tone that stands at the angle `a` and gains `w` turns a sample. -/
def tone (w : Rat) : Rat → Nat → List (Option Rat)
  | _, 0 => []
  | a, n + 1 => some a :: tone w (a + w) n

/-- The errors of the plain recursion. -/
def plain (kp ki w : Rat) : State → Nat → List Rat
  | _, 0 => []
  | s, n + 1 => s.error :: plain kp ki w (step kp ki w s) n

theorem wrapped_agrees (kp ki w : Rat) (n : Nat) (s : Loop) (t : State) (a : Rat)
    (he : ∃ k : Int, t.error = a - s.phase + k) (hf : s.frequency = t.frequency)
    (near : ∀ m, m < n → -1 / 2 < (run kp ki w m t).error ∧ (run kp ki w m t).error ≤ 1 / 2) :
    seen kp ki s (tone w a n) = plain kp ki w t n ∧
      (loop kp ki s (tone w a n)).frequency = (run kp ki w n t).frequency ∧
      ∃ k : Int, (run kp ki w n t).error = a + n * w - (loop kp ki s (tone w a n)).phase + k := by
  induction n generalizing s t a with
  | zero =>
    obtain ⟨k, hk⟩ := he
    exact ⟨rfl, hf, k, by simp only [run, tone, loop, List.foldl_nil]; grind⟩
  | succ n ih =>
    obtain ⟨k, hk⟩ := he
    have r : -1 / 2 < t.error ∧ t.error ≤ 1 / 2 := near 0 (by omega)
    have d : detect s.phase (some a) = t.error := wrap_unique hk r.1 r.2
    have hf' : (advance kp ki s (some a)).frequency = (step kp ki w t).frequency := by
      simp only [advance, step, d, hf]
    have he' : ∃ k' : Int, (step kp ki w t).error = (a + w) - (advance kp ki s (some a)).phase + k' := by
      simp only [advance, step, d, hf]
      refine ⟨k - (s.phase + (t.frequency + ki * t.error + kp * t.error) + 1 / 2).floor, ?_⟩
      rw [Rat.intCast_sub]; grind
    obtain ⟨h₁, h₂, k', h₃⟩ := ih (advance kp ki s (some a)) (step kp ki w t) (a + w) he' hf'
      (fun m hm => near (m + 1) (by omega))
    refine ⟨?_, h₂, k', ?_⟩
    · simp only [tone, seen, plain, d, h₁]
    · simp only [run, tone, loop, List.foldl_cons, Rat.natCast_add]
      simp only [loop] at h₃
      rw [h₃]; grind

/-- The state of the plain recursion that a loop at `s` starts from when a tone stands at the angle `a`. -/
def seenAs (s : Loop) (a : Rat) : State := ⟨wrap (a - s.phase), s.frequency⟩

theorem stays_near {kp ki : Rat} (h : Stable kp ki) (w : Rat) (t : State)
    (hw : worthOf kp ki w t < margin kp ki / 4) (n : Nat) :
    -1 / 2 < (run kp ki w n t).error ∧ (run kp ki w n t).error ≤ 1 / 2 := by
  have hm := margin_pos h
  have falls : worthOf kp ki w (run kp ki w n t) ≤ worthOf kp ki w t := by
    induction n with
    | zero => exact Rat.le_refl
    | succ n ih =>
      rw [run_step]
      have a := worthOf_step h w (run kp ki w n t)
      have p := Rat.le_trans (Rat.mul_nonneg (Rat.le_of_lt hm) (sq_nonneg _))
        (worth_above h (step kp ki w (run kp ki w n t)).error (run kp ki w n t).error)
      have b := Rat.mul_nonneg (show 0 ≤ 1 - share kp ki by grind [(share_range h).2]) p
      unfold worthOf at *
      grind
  have a := worth_above h (step kp ki w (run kp ki w n t)).error (run kp ki w n t).error
  have := below_of_sq (a := (run kp ki w n t).error) (b := 1 / 2) (by grind) (by
    apply (Rat.mul_lt_mul_left hm).1
    unfold worthOf at falls hw
    grind)
  constructor <;> grind

theorem locks_on {kp ki : Rat} (h : Stable kp ki) (w a : Rat) (s : Loop)
    (hw : worthOf kp ki w (seenAs s a) < margin kp ki / 4) {ε : Rat} (hε : 0 < ε) :
    ∃ N, ∀ n, N ≤ n →
      let t := loop kp ki s (tone w a n)
      (-ε < detect t.phase (some (a + n * w)) ∧ detect t.phase (some (a + n * w)) < ε) ∧
      (-ε < t.frequency - w ∧ t.frequency - w < ε) := by
  obtain ⟨N, hN⟩ := converges h w (seenAs s a) hε
  refine ⟨N, fun n hn => ?_⟩
  have near := stays_near h w (seenAs s a) hw
  obtain ⟨_, h₂, k, h₃⟩ := wrapped_agrees kp ki w n s (seenAs s a) a
    ⟨(1 / 2 - (a - s.phase)).floor, rfl⟩ rfl (fun m _ => near m)
  have d : detect (loop kp ki s (tone w a n)).phase (some (a + n * w)) = (run kp ki w n (seenAs s a)).error :=
    wrap_unique h₃ (near n).1 (near n).2
  simp only [d, h₂]
  exact hN n hn

/-- Two first errors whose squares add up to less than a 64th of the margin are near enough. -/
theorem small_enough {kp ki : Rat} (h : Stable kp ki) (w : Rat) (t : State)
    (hs : (step kp ki w t).error * (step kp ki w t).error + t.error * t.error < margin kp ki / 64) :
    worthOf kp ki w t < margin kp ki / 4 := by
  have := worth_below h (step kp ki w t).error t.error
  unfold worthOf; grind

/-! ## The reference cases -/

/-- What a case states: from an oscillator at rest, an input `num / den` turns a sample fast that starts
`start / den` turns ahead leaves this error and frequency after `n` samples. The gains are `p / g` and
`i / g`, the results over `scale`. -/
def Answers (p i g num start den : Int) (n : Nat) (error frequency scale : Int) : Prop :=
  run ((p : Rat) / g) ((i : Rat) / g) ((num : Rat) / den) n ⟨(start : Rat) / den, 0⟩ =
    ⟨(error : Rat) / scale, (frequency : Rat) / scale⟩

example : Answers 1 1 1 1 1 16 2 0 1 16 := by unfold Answers; decide +kernel

end Algoglyph.DigitalPll
