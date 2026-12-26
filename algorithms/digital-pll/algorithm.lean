/-!
# The digital phase-locked loop, in Lean 4

The loop of `algorithm.rhai` once it is close enough that no error wraps, in exact fractions, in Lean 4
core (no Mathlib). Phases are in turns, a frequency in turns a sample. The input gains `w` turns every
sample; the oscillator holds a phase and a frequency, and is corrected by `kp` and `ki` times the error.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `error_recurs`: the error obeys `e'' = (2 - kp - ki) e' - (1 - kp) e`, whatever the frequency `w`.
- `locked_stays`: with no error and the input's own frequency, the loop stays there for ever.
- `rest_is_lock`: a loop with `ki` not zero whose state repeats has no error and the input's frequency:
  a constant frequency offset leaves no phase error behind.
- `frequency_is_sum`: the frequency is where it began plus `ki` times the errors added up.
- `deadbeat`: with `kp = 1` and `ki = 1` any error is gone after two samples.
- The reference cases (`cases.lean`): the exact last frequency and error of each.

Not proved:
- That the loop pulls in from far away, where errors wrap, or how long that takes.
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

/-! ## The reference cases -/

/-- What a case states: from an oscillator at rest, an input `num / den` turns a sample fast that starts
`start / den` turns ahead leaves this error and frequency after `n` samples. The gains are `p / g` and
`i / g`, the results over `scale`. -/
def Answers (p i g num start den : Int) (n : Nat) (error frequency scale : Int) : Prop :=
  run ((p : Rat) / g) ((i : Rat) / g) ((num : Rat) / den) n ⟨(start : Rat) / den, 0⟩ =
    ⟨(error : Rat) / scale, (frequency : Rat) / scale⟩

example : Answers 1 1 1 1 1 16 2 0 1 16 := by unfold Answers; decide +kernel

end Algoglyph.DigitalPll
