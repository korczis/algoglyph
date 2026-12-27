/-!
# The comb filter, in Lean 4

What `algorithm.rhai` rests on, over fractions, in Lean 4 core (no Mathlib). One line of delay; `back` of its end
is added to what is fed in, and `forward` of its end to what goes out.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `undo`: for every signal, both gains and every line, the comb with the gains exchanged and turned round gives
  the signal back, exactly, and its line ends as the first one's did. Both filters start with the same line.
- `run_length`: one value goes out for each that comes in.
- `run_obeys`: from an empty line the loop itself is the two combs in one, at every sample:
  `y[n] = x[n] + forward · x[n - delay] + back · y[n - delay]`, the last two counted from sample `delay` on.
  `read_back` is why: what the loop reads is what entered the line exactly one length of it before.
- `echo_sum`: so the output is the input and its echoes, `(forward + back) · back^(k - 1)` of the sample `k`
  delays ago, for every `k` that reaches back to a sample.
- The reference cases (`cases.lean`): every value, exactly.

Not proved:
- Where the teeth lie and how deep they are, that a `back` below one keeps the output bounded, anything about
  rounding, or that `algorithm.rhai` computes this model.
-/

namespace Algoglyph.CombFilter

/-- One sample: what is fed in and what goes out, from the end of the line. -/
def feed (back x last : Rat) : Rat := x + back * last
def out (forward back x last : Rat) : Rat := feed back x last + forward * last

/-- The filter over a signal; the line is kept with its end first. -/
def run (forward back : Rat) : List Rat → List Rat → List Rat × List Rat
  | line, [] => ([], line)
  | [], x :: xs => let r := run forward back [] xs; (x :: r.1, r.2)
  | last :: line, x :: xs =>
    let r := run forward back (line ++ [feed back x last]) xs
    (out forward back x last :: r.1, r.2)

theorem undo (f b : Rat) (xs line : List Rat) :
    run (-b) (-f) line (run f b line xs).1 = (xs, (run f b line xs).2) := by
  induction xs generalizing line with
  | nil => simp only [run]
  | cons x xs ih =>
    cases line with
    | nil => simp only [run, ih]
    | cons last line =>
      have fed : feed (-f) (out f b x last) last = feed b x last := by unfold out feed; grind
      have back : out (-b) (-f) (out f b x last) last = x := by unfold out feed; grind
      simp only [run, fed, back, ih]

theorem run_length (f b : Rat) (xs line : List Rat) : (run f b line xs).1.length = xs.length := by
  induction xs generalizing line with
  | nil => simp only [run, List.length_nil]
  | cons x xs ih => cases line <;> simp only [run, List.length_cons, ih]

/-- What is fed into the line, sample by sample, after the line's own first contents. -/
def fed (f b : Rat) : List Rat → List Rat → List Rat
  | line, [] => line
  | [], _ :: _ => []
  | last :: line, x :: xs => last :: fed f b (line ++ [feed b x last]) xs

theorem fed_front (f b : Rat) (xs : List Rat) (line : List Rat) (n : Nat) (h : n < line.length) :
    (fed f b line xs).getD n 0 = line.getD n 0 := by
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
theorem read_back (f b : Rat) (xs line : List Rat) (hd : 0 < line.length) (n : Nat) (h : n < xs.length) :
    (fed f b line xs).getD (n + line.length) 0 = feed b (xs.getD n 0) ((fed f b line xs).getD n 0) ∧
      (run f b line xs).1.getD n 0 = out f b (xs.getD n 0) ((fed f b line xs).getD n 0) := by
  induction xs generalizing line n with
  | nil => simp at h
  | cons x xs ih =>
    cases line with
    | nil => simp at hd
    | cons last line =>
      have len : (line ++ [feed b x last]).length = line.length + 1 := by simp
      cases n with
      | zero =>
        refine ⟨?_, rfl⟩
        simp only [Nat.zero_add, List.length_cons, fed, List.getD_cons_succ, List.getD_cons_zero]
        rw [fed_front f b xs _ _ (by rw [len]; omega)]
        simp [List.getD_eq_getElem?_getD]
      | succ n =>
        have := ih (line ++ [feed b x last]) (by rw [len]; omega) n (by simpa using h)
        rw [len] at this
        simp only [List.length_cons, fed, run, List.getD_cons_succ]
        rw [show n + 1 + (line.length + 1) = (n + (line.length + 1)) + 1 by omega, List.getD_cons_succ]
        exact this

/-- The recursion the filter is known by, of the loop itself: from an empty line of `d` places, at every sample. -/
theorem run_obeys (f b : Rat) (d : Nat) (hd : 0 < d) (xs : List Rat) (n : Nat) (h : n < xs.length) :
    (run f b (List.replicate d 0) xs).1.getD n 0 = xs.getD n 0 +
      if n < d then 0 else f * xs.getD (n - d) 0 + b * (run f b (List.replicate d 0) xs).1.getD (n - d) 0 := by
  have len : (List.replicate d (0 : Rat)).length = d := by simp
  have a := read_back f b xs (List.replicate d 0) (by rw [len]; exact hd) n h
  rw [a.2]
  by_cases c : n < d
  · rw [ite_eq_left c, fed_front f b xs _ n (by rw [len]; exact c)]
    simp only [List.getD_eq_getElem?_getD, List.getElem?_replicate, ite_eq_left c, Option.getD_some, out, feed]; grind
  · rw [ite_eq_right c]
    have b := read_back f b xs (List.replicate d 0) (by rw [len]; exact hd) (n - d) (by omega)
    rw [len, show n - d + d = n by omega] at b
    rw [b.2, b.1]; simp only [out, feed]; grind

/-! ## The echoes -/

/-- The `k` latest echoes that sample `n` hears, each weaker than the one after it by the factor `b`. -/
def echoes (b : Rat) (d : Nat) (xs : List Rat) (n k : Nat) : Rat :=
  ((List.range k).map fun j => b ^ j * xs.getD (n - (j + 1) * d) 0).sum

theorem sum_scaled (b : Rat) (vs : List Rat) : (vs.map (b * ·)).sum = b * vs.sum := by
  induction vs with
  | nil => simp
  | cons v vs ih => simp only [List.map_cons, List.sum_cons, ih]; grind

theorem echoes_step (b : Rat) (d : Nat) (xs : List Rat) (n k : Nat) :
    echoes b d xs n (k + 1) = xs.getD (n - d) 0 + b * echoes b d xs (n - d) k := by
  unfold echoes
  rw [List.range_succ_eq_map, List.map_cons, List.sum_cons, ← sum_scaled, List.map_map, List.map_map]
  congr 1
  · rw [Rat.pow_zero, Rat.one_mul, Nat.zero_add, Nat.one_mul]
  · congr 1
    refine List.map_congr_left fun j _ => ?_
    simp only [Function.comp, Nat.succ_eq_add_one, Rat.pow_succ]
    rw [show n - (j + 1 + 1) * d = n - d - (j + 1) * d by rw [Nat.succ_mul (j + 1)]; omega]
    grind

theorem echo_sum (f b : Rat) (d : Nat) (hd : 0 < d) (xs : List Rat) (n : Nat) (h : n < xs.length) :
    (run f b (List.replicate d 0) xs).1.getD n 0 = xs.getD n 0 + (f + b) * echoes b d xs n (n / d) := by
  induction n using Nat.strongRecOn with
  | ind n ih =>
    rw [run_obeys f b d hd xs n h]
    by_cases c : n < d
    · rw [ite_eq_left c, Nat.div_eq_of_lt c]; simp only [echoes, List.range_zero, List.map_nil, List.sum_nil]; grind
    · have q : n / d = (n - d) / d + 1 := by rw [Nat.div_eq_sub_div hd (by omega)]
      rw [ite_eq_right c, ih (n - d) (by omega) (by omega), q, echoes_step]; grind

/-! ## The reference cases -/

/-- A list of fractions, each with a denominator above zero. -/
def Fractions (nums dens : List Int) (vs : List Rat) : Prop :=
  nums.length = dens.length ∧ (∀ d ∈ dens, 0 < d) ∧ vs = List.zipWith (fun (n d : Int) => (n : Rat) / (d : Rat)) nums dens

instance (nums dens : List Int) (vs : List Rat) : Decidable (Fractions nums dens vs) :=
  inferInstanceAs (Decidable (_ ∧ _ ∧ _))

/-- A gain given as numerator and denominator. -/
def Gain (g : List Int) : Prop := g.length = 2 ∧ 0 < g.getD 1 0

instance (g : List Int) : Decidable (Gain g) := inferInstanceAs (Decidable (_ ∧ _))

/-- What a case states, the delay and both gains proper: a delay, both gains as fractions, whole samples, and every value as a fraction. -/
def Answers (delay : Nat) (forward back samples nums dens : List Int) : Prop :=
  0 < delay ∧ Gain forward ∧ Gain back ∧ Fractions nums dens
    (run (((forward.getD 0 0 : Int) : Rat) / ((forward.getD 1 1 : Int) : Rat))
    (((back.getD 0 0 : Int) : Rat) / ((back.getD 1 1 : Int) : Rat)) (List.replicate delay 0)
    (samples.map fun (v : Int) => (v : Rat))).1

example : Answers 1 [0, 1] [1, 2] [4, 0, 0] [4, 2, 1] [1, 1, 1] := by unfold Answers; decide +kernel

end Algoglyph.CombFilter
