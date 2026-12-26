/-!
# Spectral subtraction, in Lean 4

What `algorithm.rhai` rests on, over fractions, in Lean 4 core (no Mathlib). The gain rule is stated for every
frequency; the way there and back is written out for frames of four samples, the shortest the script takes.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `floor_le_gain` and `gain_le_one`: a frequency is never weakened below the floor and never made stronger.
- `never_louder`: so no frequency of a frame has more energy after than before.
- `subtracted`: where the floor is not reached, what is left of the magnitude is the magnitude less the noise
  taken `over` times.
- `nothing_taken`: with `over` at 0, windowing, both transforms and the adding of the halves that overlap give
  every signal back, exactly, in frames of four.
- The reference cases (`cases.lean`): the magnitudes stated are those of the frames, and every value, exactly.

Not proved:
- The same for longer frames, how much noise is taken away, that the voice survives, anything about rounding, or
  that `algorithm.rhai` computes this model.
-/

namespace Algoglyph.SpectralSubtraction

/-- What a frequency of magnitude `mag` is multiplied by. -/
def gain (over floor noise mag : Rat) : Rat :=
  if mag = 0 then 1 else if 1 - over * noise / mag < floor then floor else 1 - over * noise / mag

theorem floor_le_gain (over floor noise mag : Rat) (low : floor ≤ 1) : floor ≤ gain over floor noise mag := by
  unfold gain; grind

theorem inverse_nonneg {m : Rat} (h : 0 ≤ m) : 0 ≤ m⁻¹ := by
  rcases Rat.le_iff_lt_or_eq.mp h with h | h
  · exact Rat.le_of_lt (Rat.inv_pos.mpr h)
  · subst h; decide +kernel

theorem gain_le_one (over floor noise mag : Rat) (low : floor ≤ 1) (o : 0 ≤ over) (n : 0 ≤ noise)
    (m : 0 ≤ mag) : gain over floor noise mag ≤ 1 := by
  have taken : 0 ≤ over * noise / mag := by
    rw [Rat.div_def]
    exact Rat.mul_nonneg (Rat.mul_nonneg o n) (inverse_nonneg m)
  unfold gain; grind

theorem square_le_one (g : Rat) (low : 0 ≤ g) (high : g ≤ 1) : g * g ≤ 1 := by
  have := Rat.mul_nonneg low (show 0 ≤ 1 - g by grind)
  grind

theorem never_louder (over floor noise mag re im : Rat) (f : 0 ≤ floor) (low : floor ≤ 1) (o : 0 ≤ over)
    (n : 0 ≤ noise) (m : 0 ≤ mag) :
    let g := gain over floor noise mag
    (g * re) * (g * re) + (g * im) * (g * im) ≤ re * re + im * im := by
  intro g
  have below : g * g ≤ 1 := square_le_one g
    (Rat.le_trans f (floor_le_gain over floor noise mag low)) (gain_le_one over floor noise mag low o n m)
  have square (x : Rat) : 0 ≤ x * x := by
    rcases Rat.le_total (a := 0) (b := x) with h | h
    · exact Rat.mul_nonneg h h
    · have := Rat.mul_nonneg (show 0 ≤ -x by grind) (show 0 ≤ -x by grind)
      grind
  have energy : 0 ≤ re * re + im * im := by have := square re; have := square im; grind
  have := Rat.mul_nonneg (show 0 ≤ 1 - g * g by grind) energy
  grind

theorem subtracted (over floor noise mag : Rat) (some : 0 < mag) (above : floor * mag ≤ mag - over * noise) :
    gain over floor noise mag * mag = mag - over * noise := by
  have ne : mag ≠ 0 := by grind
  have back : over * noise / mag * mag = over * noise := Rat.div_mul_cancel ne
  unfold gain
  rw [ite_eq_right ne]
  split
  · have := Rat.mul_pos (show 0 < floor - (1 - over * noise / mag) by grind) some
    grind
  · grind

theorem gain_nothing (floor noise mag : Rat) (low : floor ≤ 1) : gain 0 floor noise mag = 1 := by
  have : (0 : Rat) * noise / mag = 0 := by rw [Rat.div_def]; grind
  unfold gain; grind

/-! ## Frames of four -/

/-- Two samples: half a frame. -/
abbrev Half := Rat × Rat

/-- The magnitudes of the frequencies 0, 1 and 2; that of 3 is that of 1. -/
structure Mags where
  zero : Rat
  one : Rat
  two : Rat

/-- A frame under the window 0, 1/2, 1, 1/2, its transform weakened frequency by frequency, and back. -/
def clean (over floor : Rat) (noise mag : Mags) (p q : Half) : Half × Half :=
  let b := p.2 / 2
  let c := q.1
  let d := q.2 / 2
  let x0 := gain over floor noise.zero mag.zero * (b + c + d)
  let re := gain over floor noise.one mag.one * (0 - c)
  let im := gain over floor noise.one mag.one * (d - b)
  let x2 := gain over floor noise.two mag.two * (0 - b + c - d)
  (((x0 + x2 + 2 * re) / 4, (x0 - x2 - 2 * im) / 4), ((x0 + x2 - 2 * re) / 4, (x0 - x2 + 2 * im) / 4))

def plus (a b : Half) : Half := (a.1 + b.1, a.2 + b.2)

/-- Frame after frame, each half a frame later: `p` is the half before, `tail` what the last frame left on it. -/
def run (over floor : Rat) (noise : Mags) : List Mags → Half → Half → List Half → List Half
  | mags, tail, p, [] => [plus tail (clean over floor noise (mags.headD ⟨0, 0, 0⟩) p (0, 0)).1]
  | mags, tail, p, q :: qs =>
    let f := clean over floor noise (mags.headD ⟨0, 0, 0⟩) p q
    plus tail f.1 :: run over floor noise mags.tail f.2 q qs

theorem clean_nothing (floor : Rat) (noise mag : Mags) (p q : Half) (low : floor ≤ 1) :
    clean 0 floor noise mag p q = ((0, p.2 / 2), (q.1, q.2 / 2)) := by
  simp only [clean, gain_nothing _ _ _ low, Prod.mk.injEq]
  refine ⟨⟨?_, ?_⟩, ⟨?_, ?_⟩⟩ <;> grind

theorem nothing_taken (floor : Rat) (noise : Mags) (mags : List Mags) (p : Half) (qs : List Half)
    (low : floor ≤ 1) : run 0 floor noise mags (p.1, p.2 / 2) p qs = p :: qs := by
  have half (p : Half) : plus (p.1, p.2 / 2) (0, p.2 / 2) = p := by
    apply Prod.ext <;> simp only [plus] <;> grind
  induction qs generalizing mags p with
  | nil => simp only [run, clean_nothing _ _ _ _ _ low, half]
  | cons q qs ih => simp only [run, clean_nothing _ _ _ _ _ low, half, ih]

/-! ## The reference cases -/

def size (x : Rat) : Rat := if x < 0 then -x else x

/-- The magnitudes of every frame. That of frequency 1 is a root, so it is stated and only tested here. -/
def magsOf : Half → List Half → List Rat → List Mags
  | p, [], r => [⟨size (p.2 / 2), r.headD 0, size (p.2 / 2)⟩]
  | p, q :: qs, r => ⟨size (p.2 / 2 + q.1 + q.2 / 2), r.headD 0, size (q.1 - p.2 / 2 - q.2 / 2)⟩ :: magsOf q qs r.tail

def rootsHold : Half → List Half → List Rat → Bool
  | p, [], r => r = [size (p.2 / 2)]
  | p, q :: qs, r => 0 ≤ r.headD 0 && r.headD 0 * r.headD 0 = q.1 * q.1 + (q.2 / 2 - p.2 / 2) * (q.2 / 2 - p.2 / 2)
      && rootsHold q qs r.tail

def mean (ms : List Mags) : Mags :=
  let sum := ms.foldl (fun s m => ⟨s.zero + m.zero, s.one + m.one, s.two + m.two⟩) (⟨0, 0, 0⟩ : Mags)
  ⟨sum.zero / ms.length, sum.one / ms.length, sum.two / ms.length⟩

def halves : List Rat → List Half
  | a :: b :: xs => (a, b) :: halves xs
  | [a] => [(a, 0)]
  | [] => []

def fraction (v : List Int) : Rat := ((v.getD 0 0 : Int) : Rat) / ((v.getD 1 1 : Int) : Rat)

/-- What a case states: how many samples are quiet, `over` and `floor` as fractions, the samples, the magnitude
    of frequency 1 in every frame, and every value as a fraction. -/
def Answers (quiet : Nat) (over floor samples roots nums dens : List Int) : Prop :=
  let xs := halves (samples.map fun (v : Int) => (v : Rat))
  let rs := roots.map fun (v : Int) => (v : Rat)
  let mags := magsOf (0, 0) xs rs
  let noise := mean ((mags.drop 1).take (quiet / 2 - 1))
  rootsHold (0, 0) xs rs = true ∧
    ((run (fraction over) (fraction floor) noise mags (0, 0) (0, 0) xs).drop 1).flatMap (fun h => [h.1, h.2])
      = List.zipWith (fun (n d : Int) => (n : Rat) / (d : Rat)) nums dens

example : Answers 4 [0, 1] [0, 1] [3, 8, 0, 8] [5, 0, 4] [3, 8, 0, 8] [1, 1, 1, 1] := by
  unfold Answers; decide +kernel

end Algoglyph.SpectralSubtraction
