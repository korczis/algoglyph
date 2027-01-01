/-!
# Polyphase rational resampling, in Lean 4

What `algorithm.rhai` computes, over any commutative ring, in Lean 4 core (no Mathlib). To change a rate
by `L / M` one writes `L - 1` zeros after every sample, filters, and keeps every `M`-th value. The
polyphase form never writes the zeros: it takes every `L`-th coefficient, from the one the output's
place asks for.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `polyphase`: at every place `n` of the fast rate, and for every filter and signal, the sum over one
  phase of the filter is the whole convolution with the zero-stuffed signal.
- `resample_is_direct`: so every output of the polyphase resampler is that convolution at `m * M`.
- `constant_passes`: where the coefficients of a phase add up to one, a constant signal comes out as
  it went in.
- The reference cases (`cases.lean`): every output, stated of the zero-stuffed convolution.

Not proved:
- That a filter removes the images and what would fold: that is the filter's design, not the structure.
- Anything about rounding, or that `algorithm.rhai` computes this model.
-/

namespace Algoglyph.PolyphaseResampler

open Lean.Grind

variable {R : Type} [CommRing R]

/-- `f 0 + ... + f (n - 1)`. -/
def sum : Nat → (Nat → R) → R
  | 0, _ => 0
  | n + 1, f => sum n f + f n

theorem sum_congr {n : Nat} {f g : Nat → R} (h : ∀ k, k < n → f k = g k) : sum n f = sum n g := by
  induction n with
  | zero => rfl
  | succ n ih => rw [sum, sum, ih fun k hk => h k (by omega), h n (by omega)]

theorem sum_zero {n : Nat} {f : Nat → R} (h : ∀ k, k < n → f k = 0) : sum n f = 0 := by
  induction n with
  | zero => rfl
  | succ n ih => rw [sum, ih fun k hk => h k (by omega), h n (by omega)]; grind

/-- A sum with one term that is not zero is that term. -/
theorem sum_single {n p : Nat} {f : Nat → R} (hp : p < n) (h : ∀ k, k < n → k ≠ p → f k = 0) :
    sum n f = f p := by
  induction n with
  | zero => omega
  | succ n ih =>
    rw [sum]
    by_cases e : p = n
    · subst e; rw [sum_zero fun k hk => h k (by omega) (by omega)]; grind
    · rw [ih (by omega) fun k hk => h k (by omega), h n (by omega) (by omega)]; grind

theorem sum_add (a b : Nat) (f : Nat → R) : sum (a + b) f = sum a f + sum b fun k => f (a + k) := by
  induction b with
  | zero => simp only [Nat.add_zero, sum]; grind
  | succ b ih => rw [← Nat.add_assoc, sum, sum, ih]; grind

/-- A sum over `N` blocks of `L`, block by block. -/
theorem sum_blocks (N L : Nat) (f : Nat → R) :
    sum (N * L) f = sum N fun k => sum L fun r => f (k * L + r) := by
  induction N with
  | zero => rw [Nat.zero_mul]; rfl
  | succ N ih => rw [Nat.succ_mul, sum_add, ih, sum]

/-- The signal with `L - 1` zeros after every sample. -/
def stuffed (L : Nat) (x : Int → R) (i : Int) : R := if i % L = 0 then x (i / L) else 0

/-- The filter `h` of `N * L` coefficients over the stuffed signal, at place `n` of the fast rate. -/
def direct (L N : Nat) (h : Nat → R) (x : Int → R) (n : Nat) : R :=
  sum (N * L) fun j => h j * stuffed L x (n - j)

/-- One phase of the filter over the signal as it is. -/
def phase (L N : Nat) (h : Nat → R) (x : Int → R) (n : Nat) : R :=
  sum N fun k => h (k * L + n % L) * x ((n / L : Nat) - k)

theorem polyphase {L : Nat} (hL : 0 < L) (N : Nat) (h : Nat → R) (x : Int → R) (n : Nat) :
    direct L N h x n = phase L N h x n := by
  unfold direct phase
  rw [sum_blocks]
  apply sum_congr
  intro k _
  have hn : (n : Int) = L * (n / L : Nat) + (n % L : Nat) := by
    exact_mod_cast (Nat.div_add_mod n L).symm
  have place (r : Nat) : (n : Int) - (k * L + r : Nat) =
      ((n % L : Nat) : Int) - r + L * (((n / L : Nat) : Int) - k) := by
    rw [hn, Int.mul_sub]; push_cast
    rw [show (k : Int) * L = L * k from Int.mul_comm _ _]
    have : ((L * (n / L) + n % L : Nat) : Int) = n := by exact_mod_cast Nat.div_add_mod n L
    omega
  rw [sum_single (p := n % L) (Nat.mod_lt n hL)]
  · have e := place (n % L)
    rw [Int.sub_self, Int.zero_add] at e
    unfold stuffed
    rw [e, Int.mul_emod_right, ite_eq_left rfl, Int.mul_ediv_cancel_left _ (by omega)]
  · intro r hr hne
    have hm : n % L < L := Nat.mod_lt n hL
    have : ((n : Int) - (k * L + r : Nat)) % L ≠ 0 := by
      rw [place, Int.add_mul_emod_self_left]
      intro h0
      have := Int.dvd_of_emod_eq_zero h0
      obtain ⟨c, hc⟩ := this
      have : c = 0 := by
        rcases Int.lt_trichotomy c 0 with l | l | l
        · have : (L : Int) * c ≤ L * (-1) := Int.mul_le_mul_of_nonneg_left (by omega) (by omega)
          omega
        · exact l
        · have : (L : Int) * 1 ≤ L * c := Int.mul_le_mul_of_nonneg_left (by omega) (by omega)
          omega
      subst this
      omega
    unfold stuffed
    rw [ite_eq_right this]; grind

/-- Output `m` of the resampler: the phase the place `m * M` asks for. -/
def resample (L M N : Nat) (h : Nat → R) (x : Int → R) (m : Nat) : R := phase L N h x (m * M)

theorem resample_is_direct {L : Nat} (hL : 0 < L) (M N : Nat) (h : Nat → R) (x : Int → R) (m : Nat) :
    resample L M N h x m = direct L N h x (m * M) := (polyphase hL N h x (m * M)).symm

theorem constant_passes (L N : Nat) (h : Nat → R) (c : R) (n : Nat)
    (one : (sum N fun k => h (k * L + n % L)) = 1) : phase L N h (fun _ => c) n = c := by
  have scale (N : Nat) (f : Nat → R) : (sum N fun k => f k * c) = sum N f * c := by
    induction N with
    | zero => simp only [sum]; grind
    | succ N ih => simp only [sum]; rw [ih]; grind
  unfold phase
  rw [scale, one]; grind

/-! ## The reference cases -/

/-- A list as a filter: its coefficients, then zeros. -/
def coefficients (h : List Int) (k : Nat) : Int := h.getD k 0

/-- A list as a signal: nothing before it and nothing after it. -/
def signal (x : List Int) (i : Int) : Int := if i < 0 then 0 else x.getD i.toNat 0

/-- What a case states: these are the values at every `M`-th place of the zero-stuffed signal's
convolution with the whole filter. -/
def Answers (L M : Nat) (h x y : List Int) : Prop :=
  ∀ m, m < y.length →
    direct L (h.length / L + 1) (coefficients h) (signal x) (m * M) = y.getD m 0

theorem answers_of {L M : Nat} {h x y : List Int}
    (ok : 0 < L ∧ ∀ m, m < y.length →
      resample L M (h.length / L + 1) (coefficients h) (signal x) m = y.getD m 0) :
    Answers L M h x y :=
  fun m hm => by rw [← resample_is_direct ok.1]; exact ok.2 m hm

example : Answers 2 3 [1, 2, 1] [4, 6, 8] [4, 12] := answers_of (by decide +kernel)

end Algoglyph.PolyphaseResampler
