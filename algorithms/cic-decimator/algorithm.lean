/-!
# Cascaded integrators and combs, in Lean 4

What `algorithm.rhai` computes, in whole numbers, in Lean 4 core (no Mathlib). `N` running sums, one value
kept in every `R`, and `N` differences over `M` kept values: a decimating filter without a multiplication.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `cic`: for every signal, the outputs are those of `N` moving sums of `R * M` samples, one after the
  other, kept once in `R`.
- `machine_agrees`: registers that wrap round at every addition differ from that answer by a multiple of
  their size, however often the running sums overflowed on the way.
- `register_suffices`: so where `(R * M) ^ N` times the largest sample fits a register, the machine's
  answer is the moving sums' exactly.
- `constant_gain`: a constant comes out `(R * M) ^ N` times as large, once the filter has filled.
- The reference cases (`cases.lean`): every output, stated of the moving sums.

Not proved:
- What the filter passes and stops, or that `algorithm.rhai` computes this model.
-/

namespace Algoglyph.CicDecimator

/-- `f` applied `N` times. -/
def iter {A : Type} (f : A → A) : Nat → A → A
  | 0, x => x
  | n + 1, x => iter f n (f x)

/-- The running sum. -/
def integrate (x : Nat → Int) : Nat → Int
  | 0 => x 0
  | n + 1 => integrate x n + x (n + 1)

/-- The signal `d` places earlier, silent before it began. -/
def late (d : Nat) (x : Nat → Int) (n : Nat) : Int := if n < d then 0 else x (n - d)

/-- The difference from `d` places earlier. -/
def comb (d : Nat) (x : Nat → Int) (n : Nat) : Int := x n - late d x n

/-- The sum of the last `d` values. -/
def recent : Nat → (Nat → Int) → Nat → Int
  | 0, _, _ => 0
  | d + 1, x, n => recent d x n + late d x n

/-- The last value of every block of `R`. -/
def keep (R : Nat) (x : Nat → Int) (m : Nat) : Int := x (m * R + (R - 1))

/-- A running sum's difference is a moving sum. -/
theorem comb_integrate (d : Nat) (x : Nat → Int) : comb d (integrate x) = recent d x := by
  funext n
  induction d with
  | zero => simp [comb, late, recent]
  | succ d ih =>
    rw [recent, ← ih]
    unfold comb late
    by_cases h : n < d
    · rw [ite_eq_left h, ite_eq_left (by omega), ite_eq_left h]; omega
    · by_cases e : n = d
      · subst e; rw [ite_eq_left (by omega), ite_eq_right h, ite_eq_right h, Nat.sub_self]; simp only [integrate]; omega
      · obtain ⟨k, rfl⟩ : ∃ k, n = d + 1 + k := ⟨n - d - 1, by omega⟩
        rw [ite_eq_right (by omega), ite_eq_right h, ite_eq_right h, show d + 1 + k - (d + 1) = k by omega,
          show d + 1 + k - d = k + 1 by omega]
        simp only [integrate]; omega

/-- It does not matter which goes first. -/
theorem comb_comm (d : Nat) (x : Nat → Int) : comb d (integrate x) = integrate (comb d x) := by
  funext n
  induction n with
  | zero =>
    simp only [comb, late, integrate]
    split
    · rfl
    · simp [integrate]
  | succ n ih =>
    rw [integrate, ← ih]
    unfold comb late
    by_cases h : n + 1 < d
    · rw [ite_eq_left h, ite_eq_left (by omega), ite_eq_left h]; simp only [integrate]; omega
    · by_cases e : n + 1 = d
      · subst e; rw [ite_eq_right h, ite_eq_left (by omega), ite_eq_right h, Nat.sub_self]; simp only [integrate]; omega
      · rw [ite_eq_right h, ite_eq_right (by omega), ite_eq_right h, show n + 1 - d = n - d + 1 by omega]
        simp only [integrate]; omega

theorem comb_iter (d N : Nat) (x : Nat → Int) :
    comb d (iter integrate N x) = iter integrate N (comb d x) := by
  induction N generalizing x with
  | zero => rfl
  | succ N ih => simp only [iter]; rw [ih, comb_comm]

theorem moving_sums (d N : Nat) (x : Nat → Int) :
    iter (comb d) N (iter integrate N x) = iter (recent d) N x := by
  induction N generalizing x with
  | zero => rfl
  | succ N ih => simp only [iter]; rw [comb_iter, ih, comb_integrate]

/-- A difference over `R * M` samples, kept once in `R`, is one over `M` kept values. -/
theorem keep_comb {R : Nat} (hR : 0 < R) (M : Nat) (x : Nat → Int) :
    keep R (comb (R * M) x) = comb M (keep R x) := by
  funext m
  unfold keep comb late
  by_cases h : m < M
  · have : (m + 1) * R ≤ M * R := Nat.mul_le_mul_right R h
    rw [Nat.add_mul, Nat.mul_comm M R] at this
    rw [ite_eq_left (by omega), ite_eq_left h]
  · have e : m * R = (m - M) * R + R * M := by
      rw [Nat.mul_comm R M, ← Nat.add_mul, Nat.sub_add_cancel (by omega)]
    rw [ite_eq_right (by omega), ite_eq_right h, show m * R + (R - 1) - R * M = (m - M) * R + (R - 1) by omega]

theorem keep_iter {R : Nat} (hR : 0 < R) (M N : Nat) (x : Nat → Int) :
    iter (comb M) N (keep R x) = keep R (iter (comb (R * M)) N x) := by
  induction N generalizing x with
  | zero => rfl
  | succ N ih => simp only [iter]; rw [← keep_comb hR, ih]

/-- The filter with registers of any size: sums, one value in `R`, differences. -/
def filter (R M N : Nat) (x : Nat → Int) : Nat → Int :=
  iter (comb M) N (keep R (iter integrate N x))

/-- `N` moving sums of `R * M` samples, one after the other, kept once in `R`. -/
def sums (R M N : Nat) (x : Nat → Int) : Nat → Int := keep R (iter (recent (R * M)) N x)

theorem cic {R : Nat} (hR : 0 < R) (M N : Nat) (x : Nat → Int) : filter R M N x = sums R M N x := by
  unfold filter sums
  rw [keep_iter hR, moving_sums]

/-! ## Registers that wrap -/

/-- Equal but for a multiple of `w`, everywhere. -/
def Same (w : Nat) (x y : Nat → Int) : Prop := ∀ n, (w : Int) ∣ x n - y n

/-- The running sum in a register of `w` values, wrapped at every addition. -/
def integrateIn (w : Nat) (x : Nat → Int) : Nat → Int
  | 0 => (x 0).bmod w
  | n + 1 => (integrateIn w x n + x (n + 1)).bmod w

def combIn (w d : Nat) (x : Nat → Int) (n : Nat) : Int := (comb d x n).bmod w

/-- The filter as a machine runs it. -/
def machine (w R M N : Nat) (x : Nat → Int) : Nat → Int :=
  iter (combIn w M) N (keep R (iter (integrateIn w) N x))

theorem wrap_same (w : Nat) (a b : Int) (h : (w : Int) ∣ a - b) : (w : Int) ∣ a.bmod w - b := by
  have : (w : Int) ∣ a.bmod w - a := Int.dvd_bmod_sub_self
  have := Int.dvd_add this h
  rwa [show a.bmod w - a + (a - b) = a.bmod w - b by omega] at this

theorem integrate_same {w : Nat} {x y : Nat → Int} (h : Same w x y) :
    Same w (integrateIn w x) (integrate y) := by
  intro n
  induction n with
  | zero => exact wrap_same w _ _ (h 0)
  | succ n ih =>
    apply wrap_same
    have := Int.dvd_add ih (h (n + 1))
    rwa [show integrateIn w x n - integrate y n + (x (n + 1) - y (n + 1)) =
      integrateIn w x n + x (n + 1) - (integrate y n + y (n + 1)) by omega] at this

theorem comb_same {w : Nat} (d : Nat) {x y : Nat → Int} (h : Same w x y) :
    Same w (combIn w d x) (comb d y) := by
  intro n
  apply wrap_same
  have l : (w : Int) ∣ late d x n - late d y n := by
    unfold late
    split
    · simp
    · exact h _
  have := Int.dvd_sub (h n) l
  rwa [show x n - y n - (late d x n - late d y n) = comb d x n - comb d y n by unfold comb; omega] at this

theorem iter_same {w : Nat} {f g : (Nat → Int) → Nat → Int}
    (step : ∀ x y, Same w x y → Same w (f x) (g y)) (N : Nat) (x y : Nat → Int) (h : Same w x y) :
    Same w (iter f N x) (iter g N y) := by
  induction N generalizing x y with
  | zero => exact h
  | succ N ih => exact ih _ _ (step x y h)

theorem machine_agrees (w : Nat) {R : Nat} (hR : 0 < R) (M N : Nat) (x : Nat → Int) :
    Same w (machine w R M N x) (sums R M N x) := by
  rw [← cic hR]
  apply iter_same fun _ _ h => comb_same M h
  intro m
  exact iter_same (fun _ _ h => integrate_same h) N x x (fun n => by simp) _

/-! ## How large the answer grows -/

theorem recent_bound {B : Int} {x : Nat → Int} (h0 : 0 ≤ B) (h : ∀ n, -B ≤ x n ∧ x n ≤ B) (d n : Nat) :
    -(d * B) ≤ recent d x n ∧ recent d x n ≤ d * B := by
  induction d with
  | zero => simp [recent]
  | succ d ih =>
    have l : -B ≤ late d x n ∧ late d x n ≤ B := by
      unfold late
      split
      · omega
      · exact h _
    rw [recent, show ((d + 1 : Nat) : Int) * B = d * B + B by push_cast; rw [Int.add_mul, Int.one_mul]]
    omega

theorem sums_bound {B : Int} {x : Nat → Int} (h0 : 0 ≤ B) (h : ∀ n, -B ≤ x n ∧ x n ≤ B) (d N n : Nat) :
    -((d ^ N : Nat) * B) ≤ iter (recent d) N x n ∧ iter (recent d) N x n ≤ (d ^ N : Nat) * B := by
  induction N generalizing x B with
  | zero => simpa [iter] using h n
  | succ N ih =>
    have := ih (B := d * B) (Int.mul_nonneg (by omega) h0) (recent_bound h0 h d)
    rwa [← Int.mul_assoc, ← Int.natCast_mul, ← Nat.pow_succ] at this

/-- A register of `w` values holds the answer when it is larger than twice the largest one. -/
theorem register_suffices {w R : Nat} (hR : 0 < R) (M N : Nat) {B : Int} {x : Nat → Int} (h0 : 0 ≤ B)
    (h : ∀ n, -B ≤ x n ∧ x n ≤ B) (room : 2 * (((R * M) ^ N : Nat) * B) < w)
    (own : ∀ m, (machine w R M N x m).bmod w = machine w R M N x m) :
    machine w R M N x = sums R M N x := by
  funext m
  have b := sums_bound h0 h (R * M) N (m * R + (R - 1))
  have e : (sums R M N x m).bmod w = sums R M N x m := by
    apply Int.bmod_eq_of_le <;> (unfold sums keep; omega)
  rw [← own m, ← e]
  exact Int.bmod_eq_bmod_iff_bmod_sub_eq_zero.mpr
    (Int.bmod_eq_zero_of_dvd (machine_agrees w hR M N x m))

/-- After at least one stage the machine's answer is one a register holds. -/
theorem machine_own (w R M N : Nat) (x : Nat → Int) (m : Nat) :
    (machine w R M (N + 1) x m).bmod w = machine w R M (N + 1) x m := by
  have last (f : (Nat → Int) → Nat → Int) (N : Nat) (y : Nat → Int) : iter f (N + 1) y = f (iter f N y) := by
    induction N generalizing y with
    | zero => rfl
    | succ N ih => rw [iter, ih]; rfl
  unfold machine
  rw [last]
  simp only [combIn, Int.bmod_bmod]

theorem constant_gain (d N : Nat) (c : Int) (x : Nat → Int) (s : Nat) (h : ∀ n, s ≤ n → x n = c) :
    ∀ n, s + N * d ≤ n → iter (recent d) N x n = (d ^ N : Nat) * c := by
  induction N generalizing x s c with
  | zero => intro n hn; simpa [iter] using h n (by omega)
  | succ N ih =>
    intro n hn
    have one : ∀ k, s + d ≤ k → recent d x k = d * c := by
      intro k hk
      have part : ∀ e, e ≤ d → recent e x k = e * c := by
        intro e he
        induction e with
        | zero => simp [recent]
        | succ e ie =>
          rw [recent, ie (by omega), late, ite_eq_right (by omega), h _ (by omega)]
          push_cast
          rw [Int.add_mul, Int.one_mul]
      exact part d (Nat.le_refl d)
    have := ih (d * c) (recent d x) (s + d) one n (by rw [Nat.succ_mul] at hn; omega)
    rw [iter, this, ← Int.mul_assoc, ← Int.natCast_mul, ← Nat.pow_succ]

/-! ## The reference cases -/

/-- A list as a signal: nothing after it. -/
def signal (x : List Int) (n : Nat) : Int := x.getD n 0

/-- What a case states: these are the kept values of `N` moving sums of `R * M` samples. -/
def Answers (R M N : Nat) (x y : List Int) : Prop :=
  ∀ m, m < y.length → sums R M N (signal x) m = y.getD m 0

example : Answers 2 1 1 [1, 2, 3, 4] [3, 7] := by unfold Answers; decide +kernel

/-- A register of eight values overflows on the way and still answers right. -/
example : (integrateIn 8 (signal [3, 3, 3, 3]) 1, machine 8 2 1 1 (signal [1, 1, 1, 1, 1, 1, 1, 1]) 3) = (-2, 2) := by
  decide +kernel

end Algoglyph.CicDecimator
