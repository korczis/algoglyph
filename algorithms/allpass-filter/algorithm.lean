/-!
# The allpass filter, in Lean 4

What `algorithm.rhai` rests on, over fractions, in Lean 4 core (no Mathlib). One line of delay is fed with the
input and a part of its own end; what goes out is that end, less the same part of what was just fed in.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `lossless_step`: for one sample, the energy that came in less the energy that went out is `1 - gain²` times
  what the delay line gained.
- `lossless`: so for every signal, gain and delay the energy that went in is the energy that came out and
  `1 - gain²` times what the line still holds. Nothing is lost and nothing is made.
- `run_obeys`: from an empty line the loop itself follows the recursion it is known by, at every sample:
  `y[n] = -gain · x[n] + x[n - delay] + gain · y[n - delay]`, the last two counted from sample `delay` on.
  `read_back` is why: what the loop reads is what entered the line exactly one length of it before.
- `impulse`: a click comes out as `-gain` at once, then `(1 - gain²) · gain^(k - 1)` at `k` times the delay and
  nothing anywhere else.
- `flush`: after `k` lengths of silence every value in the line is `gain^k` times what it was.
- The reference cases (`cases.lean`): every value, exactly.

Not proved:
- That every single frequency passes unchanged, which is what losing nothing amounts to once the line has run
  empty. After a click it never does, for a gain other than 0; `flush` says how fast it falls.
- Anything about rounding, or that `algorithm.rhai`, which keeps the line in a ring, computes this model.
-/

namespace Algoglyph.AllpassFilter

/-- The energy of a list of values. -/
def energy : List Rat → Rat
  | [] => 0
  | v :: vs => v * v + energy vs

theorem energy_append (a b : List Rat) : energy (a ++ b) = energy a + energy b := by
  induction a with
  | nil => simp only [List.nil_append, energy]; grind
  | cons v a ih => simp only [List.cons_append, energy, ih]; grind

/-- One sample: the end of the line, what is fed in, what goes out. -/
def feed (g x last : Rat) : Rat := x + g * last
def out (g x last : Rat) : Rat := last - g * feed g x last

theorem lossless_step (g x last : Rat) :
    x * x - out g x last * out g x last = (1 - g * g) * (feed g x last * feed g x last - last * last) := by
  unfold out feed; grind

/-- The filter over a signal; the line is kept with its end first. -/
def run (g : Rat) : List Rat → List Rat → List Rat × List Rat
  | line, [] => ([], line)
  | [], x :: xs => let r := run g [] xs; (x :: r.1, r.2)
  | last :: line, x :: xs => let r := run g (line ++ [feed g x last]) xs; (out g x last :: r.1, r.2)

theorem lossless (g : Rat) (xs line : List Rat) :
    energy xs + (1 - g * g) * energy line = energy (run g line xs).1 + (1 - g * g) * energy (run g line xs).2 := by
  induction xs generalizing line with
  | nil => simp only [run, energy]
  | cons x xs ih =>
    cases line with
    | nil => have := ih []; simp only [run, energy] at *; grind
    | cons last line =>
      have h := ih (line ++ [feed g x last])
      have s := lossless_step g x last
      simp only [run, energy, energy_append] at *
      grind

/-- What is fed into the line, sample by sample, after the line's own first contents. -/
def fed (g : Rat) : List Rat → List Rat → List Rat
  | line, [] => line
  | [], _ :: _ => []
  | last :: line, x :: xs => last :: fed g (line ++ [feed g x last]) xs

theorem fed_front (g : Rat) (xs : List Rat) (line : List Rat) (n : Nat) (h : n < line.length) :
    (fed g line xs).getD n 0 = line.getD n 0 := by
  induction xs generalizing line n with
  | nil => rfl
  | cons x xs ih =>
    cases line with
    | nil => simp at h
    | cons last line =>
      cases n with
      | zero => rfl
      | succ n =>
        have h' : n < line.length := by simpa using h
        simp only [fed, List.getD_cons_succ]
        rw [ih _ _ (by simp; omega)]
        simp [List.getD_eq_getElem?_getD, List.getElem?_append_left h']

/-- What the loop reads at sample `n` is what entered the line one length of it before. -/
theorem read_back (g : Rat) (xs line : List Rat) (hd : 0 < line.length) (n : Nat) (h : n < xs.length) :
    (fed g line xs).getD (n + line.length) 0 = feed g (xs.getD n 0) ((fed g line xs).getD n 0) ∧
      (run g line xs).1.getD n 0 = out g (xs.getD n 0) ((fed g line xs).getD n 0) := by
  induction xs generalizing line n with
  | nil => simp at h
  | cons x xs ih =>
    cases line with
    | nil => simp at hd
    | cons last line =>
      have len : (line ++ [feed g x last]).length = line.length + 1 := by simp
      cases n with
      | zero =>
        refine ⟨?_, rfl⟩
        simp only [Nat.zero_add, List.length_cons, fed, List.getD_cons_succ, List.getD_cons_zero]
        rw [fed_front g xs _ _ (by rw [len]; omega)]
        simp [List.getD_eq_getElem?_getD]
      | succ n =>
        have := ih (line ++ [feed g x last]) (by rw [len]; omega) n (by simpa using h)
        rw [len] at this
        simp only [List.length_cons, fed, run, List.getD_cons_succ]
        rw [show n + 1 + (line.length + 1) = (n + (line.length + 1)) + 1 by omega, List.getD_cons_succ]
        exact this

/-- The recursion the filter is known by, of the loop itself: from an empty line of `d` places, at every sample. -/
theorem run_obeys (g : Rat) (d : Nat) (hd : 0 < d) (xs : List Rat) (n : Nat) (h : n < xs.length) :
    (run g (List.replicate d 0) xs).1.getD n 0 = -g * xs.getD n 0 +
      if n < d then 0 else xs.getD (n - d) 0 + g * (run g (List.replicate d 0) xs).1.getD (n - d) 0 := by
  have len : (List.replicate d (0 : Rat)).length = d := by simp
  have a := read_back g xs (List.replicate d 0) (by rw [len]; exact hd) n h
  rw [a.2]
  by_cases c : n < d
  · rw [ite_eq_left c, fed_front g xs _ n (by rw [len]; exact c)]
    simp only [List.getD_eq_getElem?_getD, List.getElem?_replicate, ite_eq_left c, Option.getD_some, out, feed]; grind
  · rw [ite_eq_right c]
    have b := read_back g xs (List.replicate d 0) (by rw [len]; exact hd) (n - d) (by omega)
    rw [len, show n - d + d = n by omega] at b
    rw [b.2, b.1]; simp only [out, feed]; grind

/-! ## A click, and silence -/

theorem click_at (m n : Nat) (h : n ≤ m) : ((1 : Rat) :: List.replicate m 0).getD n 0 = if n = 0 then 1 else 0 := by
  cases n with
  | zero => rfl
  | succ n => simp [List.getD_eq_getElem?_getD, List.getElem?_replicate]; grind

theorem impulse (g : Rat) (d : Nat) (hd : 0 < d) (m n : Nat) (h : n ≤ m) :
    (run g (List.replicate d 0) (1 :: List.replicate m 0)).1.getD n 0 =
      if n = 0 then -g else if d ∣ n then (1 - g * g) * g ^ (n / d - 1) else 0 := by
  induction n using Nat.strongRecOn with
  | ind n ih =>
    rw [run_obeys g d hd _ n (by simp; omega), click_at m n h]
    by_cases z : n = 0
    · subst z; rw [ite_eq_left rfl, ite_eq_left hd, ite_eq_left rfl]; grind
    rw [ite_eq_right z, ite_eq_right z]
    by_cases c : n < d
    · rw [ite_eq_left c, ite_eq_right (fun v => by have := Nat.le_of_dvd (by omega) v; omega)]; grind
    · have hnd : ¬ n < d := by omega
      rw [ite_eq_right hnd, click_at m _ (by omega)]
      by_cases e : n = d
      · subst e
        rw [Nat.sub_self, ite_eq_left rfl, ih 0 hd (by omega), ite_eq_left rfl, ite_eq_left (Nat.dvd_refl n), Nat.div_self hd]
        simp only [Nat.sub_self, Rat.pow_zero]; grind
      · have dv : d ∣ n - d ↔ d ∣ n := by
          constructor
          · intro h; have := Nat.dvd_add h (Nat.dvd_refl d); rwa [Nat.sub_add_cancel (by omega)] at this
          · intro h; exact Nat.dvd_sub h (Nat.dvd_refl d)
        rw [ite_eq_right (show ¬ n - d = 0 by omega), ih (n - d) (by omega) (by omega), ite_eq_right (show ¬ n - d = 0 by omega)]
        by_cases v : d ∣ n
        · obtain ⟨k, rfl⟩ := v
          obtain ⟨j, rfl⟩ : ∃ j, k = j + 2 := ⟨k - 2, by
            have : k ≠ 0 := by rintro rfl; omega
            have : k ≠ 1 := by rintro rfl; omega
            omega⟩
          have s : d * (j + 2) - d = d * (j + 1) := by rw [Nat.mul_succ, Nat.add_sub_cancel]
          rw [s, ite_eq_left (Nat.dvd_mul_right ..), ite_eq_left (Nat.dvd_mul_right ..), Nat.mul_div_cancel_left _ hd,
            Nat.mul_div_cancel_left _ hd, show j + 1 - 1 = j by omega, show j + 2 - 1 = j + 1 by omega, Rat.pow_succ]
          grind
        · rw [ite_eq_right (fun h => v (dv.1 h)), ite_eq_right v]; grind

theorem run_append (g : Rat) (xs ys line : List Rat) : (run g line (xs ++ ys)).2 = (run g (run g line xs).2 ys).2 := by
  induction xs generalizing line with
  | nil => rfl
  | cons x xs ih => cases line <;> simp [run, ih]

theorem silence_once (g : Rat) (a b : List Rat) :
    (run g (a ++ b) (List.replicate a.length 0)).2 = b ++ a.map (g * ·) := by
  induction a generalizing b with
  | nil => simp [run]
  | cons v a ih =>
    have f : feed g 0 v = g * v := by unfold feed; grind
    rw [List.length_cons, List.replicate_succ, List.cons_append, run, f, List.append_assoc]
    simp only [ih, List.append_assoc, List.map_cons, List.singleton_append]

theorem flush (g : Rat) (line : List Rat) (k : Nat) :
    (run g line (List.replicate (k * line.length) 0)).2 = line.map (g ^ k * ·) := by
  induction k with
  | zero => simp [run, Rat.pow_zero, Rat.one_mul]
  | succ k ih =>
    rw [Nat.succ_mul, ← List.replicate_append_replicate, run_append, ih]
    have := silence_once g (line.map (g ^ k * ·)) []
    rw [List.length_map, List.append_nil, List.nil_append, List.map_map] at this
    rw [this]
    refine List.map_congr_left fun v _ => ?_
    simp only [Function.comp, Rat.pow_succ]; grind

/-! ## The reference cases -/

/-- A list of fractions, each with a denominator above zero. -/
def Fractions (nums dens : List Int) (vs : List Rat) : Prop :=
  nums.length = dens.length ∧ (∀ d ∈ dens, 0 < d) ∧ vs = List.zipWith (fun (n d : Int) => (n : Rat) / (d : Rat)) nums dens

instance (nums dens : List Int) (vs : List Rat) : Decidable (Fractions nums dens vs) :=
  inferInstanceAs (Decidable (_ ∧ _ ∧ _))

/-- A gain given as numerator and denominator. -/
def Gain (g : List Int) : Prop := g.length = 2 ∧ 0 < g.getD 1 0

instance (g : List Int) : Decidable (Gain g) := inferInstanceAs (Decidable (_ ∧ _))

/-- What a case states: a delay and a gain, both proper, whole samples, and every value as a fraction. -/
def Answers (delay : Nat) (gain samples nums dens : List Int) : Prop :=
  0 < delay ∧ Gain gain ∧ Fractions nums dens
    (run (((gain.getD 0 0 : Int) : Rat) / ((gain.getD 1 1 : Int) : Rat)) (List.replicate delay 0)
      (samples.map fun (v : Int) => (v : Rat))).1

example : Answers 1 [1, 2] [4, 0, 0] [-2, 3, 3] [1, 1, 2] := by unfold Answers; decide +kernel

end Algoglyph.AllpassFilter
