/-!
# Filtering forwards and backwards, in Lean 4

What `algorithm.rhai` rests on, over fractions, in Lean 4 core (no Mathlib). A filter is a row of sections with
two numbers of memory each. The signal goes through it from its first sample to its last, and what comes out
goes through it once more from the last to the first, every section wired the other way round. What is proved
holds for every signal and every row of sections.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `turned`: from silence the way back is the way there turned over: what the forward pass of `u` has in common
  with `v` is what `u` has in common with the backward pass of `v`.
- `even_handed`: so the two passes together treat the past and the future alike: `u` against the filtered `v`
  is `v` against the filtered `u`. No sample is moved to a later or an earlier place.
- `energy_paid`: and a signal against its filtered self is the energy of the forward pass, which is
  never below zero (`never_against`): no part of the signal comes out upside down.
- `as_ever`: taking a value off the signal and adding the gain's share of it afterwards is the same as a section
  that has stood at that value for ever.
- `constant_whole`: with that start a constant comes out as itself times the squared gain, at both ends too.
- The reference cases (`cases.lean`): both passes of every sample, exactly.

Not proved:
- Which frequencies pass and how strongly, that nothing is left of an edge when the signal is no constant,
  anything about rounding, or that `algorithm.rhai` computes this model.
-/

namespace Algoglyph.ZeroPhaseFiltfilt

/-- One section: three factors for what comes in, two for what is remembered. -/
structure Section where
  b0 : Rat
  b1 : Rat
  b2 : Rat
  a1 : Rat
  a2 : Rat

def dot : List Rat → List Rat → Rat
  | u :: us, v :: vs => u * v + dot us vs
  | _, _ => 0

/-- Forwards: one line with two numbers, fed and read. -/
def there (c : Section) : Rat → Rat → List Rat → List Rat
  | _, _, [] => []
  | w1, w2, x :: xs =>
    let w := x - c.a1 * w1 - c.a2 * w2
    (c.b0 * w + c.b1 * w1 + c.b2 * w2) :: there c w w1 xs

/-- Backwards, the last sample first: the same section turned over. The two numbers are what it holds. -/
def back (c : Section) : List Rat → List Rat × Rat × Rat
  | [] => ([], 0, 0)
  | y :: ys =>
    let r := back c ys
    let z := c.b0 * y + r.2.1
    (z :: r.1, c.b1 * y - c.a1 * z + r.2.2, c.b2 * y - c.a2 * z)

theorem there_length (c : Section) (w1 w2 : Rat) (xs : List Rat) : (there c w1 w2 xs).length = xs.length := by
  induction xs generalizing w1 w2 with
  | nil => rfl
  | cons x xs ih => simp only [there, List.length_cons, ih]

theorem back_length (c : Section) (ys : List Rat) : (back c ys).1.length = ys.length := by
  induction ys with
  | nil => rfl
  | cons y ys ih => simp only [back, List.length_cons, ih]

theorem turned_section (c : Section) (u v : List Rat) (h : u.length = v.length) (w1 w2 : Rat) :
    dot (there c w1 w2 u) v = dot u (back c v).1 + w1 * (back c v).2.1 + w2 * (back c v).2.2 := by
  induction u generalizing v w1 w2 with
  | nil =>
    cases v with
    | nil => simp only [there, back, dot]; grind
    | cons v vs => simp only [List.length_nil, List.length_cons] at h; omega
  | cons x xs ih =>
    cases v with
    | nil => simp only [List.length_nil, List.length_cons] at h; omega
    | cons v vs =>
      have := ih vs (by simpa only [List.length_cons, Nat.add_right_cancel_iff] using h) (x - c.a1 * w1 - c.a2 * w2) w1
      simp only [there, back, dot, this]
      generalize dot xs (back c vs).1 = d
      generalize (back c vs).2.1 = r1
      generalize (back c vs).2.2 = r2
      grind

/-- All sections forwards, and all of them backwards, the last one first. -/
def forward : List Section → List Rat → List Rat
  | [], xs => xs
  | c :: cs, xs => forward cs (there c 0 0 xs)

def backward : List Section → List Rat → List Rat
  | [], ys => ys
  | c :: cs, ys => (back c (backward cs ys)).1

def both (cs : List Section) (xs : List Rat) : List Rat := backward cs (forward cs xs)

theorem forward_length (cs : List Section) (xs : List Rat) : (forward cs xs).length = xs.length := by
  induction cs generalizing xs with
  | nil => rfl
  | cons c cs ih => simp only [forward, ih, there_length]

theorem backward_length (cs : List Section) (ys : List Rat) : (backward cs ys).length = ys.length := by
  induction cs with
  | nil => rfl
  | cons c cs ih => simp only [backward, back_length, ih]

theorem turned (cs : List Section) (u v : List Rat) (h : u.length = v.length) :
    dot (forward cs u) v = dot u (backward cs v) := by
  induction cs generalizing u with
  | nil => rfl
  | cons c cs ih =>
    have one := turned_section c u (backward cs v) (by rw [backward_length, h]) 0 0
    simp only [forward, backward, ih (there c 0 0 u) (by rw [there_length, h]), one]
    grind

theorem dot_comm (u v : List Rat) : dot u v = dot v u := by
  induction u generalizing v with
  | nil => cases v <;> simp only [dot]
  | cons u us ih => cases v with
    | nil => simp only [dot]
    | cons v vs => simp only [dot, ih vs]; grind

theorem even_handed (cs : List Section) (u v : List Rat) (h : u.length = v.length) :
    dot u (both cs v) = dot v (both cs u) := by
  have a := turned cs u (forward cs v) (by rw [forward_length, h])
  have b := turned cs v (forward cs u) (by rw [forward_length, h])
  simp only [both, ← a, ← b]
  exact dot_comm _ _

theorem energy_paid (cs : List Section) (u : List Rat) :
    dot u (both cs u) = dot (forward cs u) (forward cs u) :=
  (turned cs u (forward cs u) (by rw [forward_length])).symm

theorem never_against (cs : List Section) (u : List Rat) : 0 ≤ dot u (both cs u) := by
  rw [energy_paid]
  generalize forward cs u = y
  induction y with
  | nil => simp only [dot]; grind
  | cons v vs ih =>
    have sq : 0 ≤ v * v := by
      by_cases h : 0 ≤ v
      · exact Rat.mul_nonneg h h
      · have := Rat.mul_nonneg (show 0 ≤ -v by grind) (show 0 ≤ -v by grind)
        grind
    simp only [dot]; grind

/-- What a constant is multiplied by. -/
def Section.gain (c : Section) : Rat := (c.b0 + c.b1 + c.b2) / (1 + c.a1 + c.a2)
def gain (cs : List Section) : Rat := cs.foldr (fun c g => c.gain * g) 1

/-- `s` is what the line holds when `x` has come in for ever. -/
theorem as_ever (c : Section) (x s : Rat) (hs : s * (1 + c.a1 + c.a2) = x) (nz : 1 + c.a1 + c.a2 ≠ 0)
    (xs : List Rat) (w1 w2 : Rat) :
    there c (w1 + s) (w2 + s) xs = (there c w1 w2 (xs.map (· - x))).map (· + c.gain * x) := by
  have g : c.gain * x = (c.b0 + c.b1 + c.b2) * s := by
    have e : c.gain * (1 + c.a1 + c.a2) = c.b0 + c.b1 + c.b2 := Rat.div_mul_cancel nz
    rw [← hs, ← e]; grind
  induction xs generalizing w1 w2 with
  | nil => rfl
  | cons v vs ih =>
    have w : v - c.a1 * (w1 + s) - c.a2 * (w2 + s) = (v - x - c.a1 * w1 - c.a2 * w2) + s := by grind
    simp only [there, List.map_cons, w, ih]
    congr 1
    rw [g]; grind

/-- Both passes with the first and the last value taken off before and given back after. -/
def settledForward (cs : List Section) (xs : List Rat) : List Rat :=
  (forward cs (xs.map (· - xs.headD 0))).map (· + gain cs * xs.headD 0)

def settledBackward (cs : List Section) (ys : List Rat) : List Rat :=
  (backward cs (ys.map (· - ys.getLastD 0))).map (· + gain cs * ys.getLastD 0)

theorem there_silent (c : Section) (n : Nat) : there c 0 0 (List.replicate n 0) = List.replicate n 0 := by
  induction n with
  | zero => rfl
  | succ n ih =>
    have w : (0 : Rat) - c.a1 * 0 - c.a2 * 0 = 0 := by grind
    have y : c.b0 * 0 + c.b1 * 0 + c.b2 * 0 = 0 := by grind
    simp only [List.replicate_succ, there, w, y, ih]

theorem back_silent (c : Section) (n : Nat) : back c (List.replicate n 0) = (List.replicate n 0, 0, 0) := by
  induction n with
  | zero => rfl
  | succ n ih =>
    have z : c.b0 * 0 + (0 : Rat) = 0 := by grind
    have p : c.b1 * 0 - c.a1 * 0 + (0 : Rat) = 0 := by grind
    have q : c.b2 * 0 - c.a2 * (0 : Rat) = 0 := by grind
    simp only [List.replicate_succ, back, ih, z, p, q]

theorem forward_silent (cs : List Section) (n : Nat) : forward cs (List.replicate n 0) = List.replicate n 0 := by
  induction cs with
  | nil => rfl
  | cons c cs ih => simp only [forward, there_silent, ih]

theorem backward_silent (cs : List Section) (n : Nat) : backward cs (List.replicate n 0) = List.replicate n 0 := by
  induction cs with
  | nil => rfl
  | cons c cs ih => simp only [backward, ih, back_silent]

theorem constant_whole (cs : List Section) (n : Nat) (x : Rat) :
    settledBackward cs (settledForward cs (List.replicate (n + 1) x))
      = List.replicate (n + 1) (gain cs * (gain cs * x)) := by
  have f : settledForward cs (List.replicate (n + 1) x) = List.replicate (n + 1) (gain cs * x) := by
    have h : (List.replicate (n + 1) x).headD 0 = x := rfl
    have z : x - x = 0 := by grind
    have o : 0 + gain cs * x = gain cs * x := by grind
    simp only [settledForward, h, List.map_replicate, z, forward_silent, o]
  have l : ∀ y : Rat, (List.replicate (n + 1) y).getLastD 0 = y := by
    intro y
    rw [List.getLastD_eq_getLast?, List.getLast?_replicate]; rfl
  have z : gain cs * x - gain cs * x = 0 := by grind
  have o : 0 + gain cs * (gain cs * x) = gain cs * (gain cs * x) := by grind
  rw [f]
  simp only [settledBackward, l, List.map_replicate, z, backward_silent, o]

/-! ## The reference cases -/

/-- Six whole numbers for each section: five factors and what they are all over. -/
def sections : List Int → List Section
  | b0 :: b1 :: b2 :: a1 :: a2 :: d :: rest => ⟨b0 / d, b1 / d, b2 / d, a1 / d, a2 / d⟩ :: sections rest
  | _ => []

/-- What a case states: the sections, 1 for a settled start or 0 for a silent one, whole samples, and as
fractions what the forward pass gives and then what both give. -/
def Answers (rows : List Int) (settled : Nat) (samples forwards forwardDens values valueDens : List Int) : Prop :=
  let cs := sections rows
  let xs := samples.map fun (v : Int) => (v : Rat)
  let ys := if settled = 1 then settledForward cs xs else forward cs xs
  let zs := if settled = 1 then settledBackward cs ys else backward cs ys
  ys = List.zipWith (fun (n d : Int) => (n : Rat) / (d : Rat)) forwards forwardDens
    ∧ zs = List.zipWith (fun (n d : Int) => (n : Rat) / (d : Rat)) values valueDens

example : Answers [1, 0, 0, -1, 0, 2] 0 [8, 0] [4, 2] [1, 1] [5, 1] [2, 1] := by unfold Answers; decide +kernel

end Algoglyph.ZeroPhaseFiltfilt
