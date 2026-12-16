/-!
# Sieve of Eratosthenes, in Lean 4

`primesUpTo n` keeps the numbers 2 to n in a list and repeats one step: the first number left, `p`,
is a prime; it is taken off, and every number left that `p` divides is struck out. What survives a
step is exactly the numbers that no number below the next survivor divides, the invariant `Inv`.
`IsPrime` is the definition by trial division, the one the package's `fn check` uses: at least 2,
and no divisor from 2 up to the number itself.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `head_prime`: under the invariant, the first number left is prime.
- `step_inv`: striking out the multiples of that number keeps the invariant, one number further on.
- `sieveAux_mem`: under the invariant, the numbers the sieve takes off are exactly the primes from
  the current start to n.
- `mem_primesUpTo`: `x ∈ primesUpTo n ↔ x ≤ n ∧ IsPrime x`: every number listed is prime by trial
  division, and no prime up to n is missed.
- `primesUpTo_sorted`: the primes come out in strictly ascending order, so none is listed twice and
  the length of the list is π(n).
- The reference cases of `cases.json`, stated in the derived `cases.lean`: for each n the list has
  the expected length, π(n).

Not proved:
- That `algorithm.rhai` computes `primesUpTo`: the script crosses out numbers in an array of flags,
  over 64-bit integers, and no proof connects it to this list definition. The tests and the
  independent oracle compare its primes with trial division instead.
- The crossings: the model strikes out every multiple left in the list, the script only the
  multiples from p² on, and stops once p² passes n. That those later starts miss no composite is
  what `mem_primesUpTo` says of the result, not of the script; the count Σ (⌊n/p⌋ − p + 1) of the
  crossings and the table `pi` are checked by the oracle, not proved.
-/

namespace Algoglyph.Sieve

/-- Prime by trial division: at least 2, and no divisor from 2 up to the number itself. -/
def IsPrime (x : Nat) : Prop := 2 ≤ x ∧ ∀ d, 2 ≤ d → d < x → ¬ d ∣ x

/-- With `fuel` steps left: take the first number off as a prime and strike out its multiples. -/
def sieveAux : Nat → List Nat → List Nat
  | 0, _ => []
  | _, [] => []
  | k + 1, p :: xs => p :: sieveAux k (xs.filter (fun x => x % p != 0))

/-- The primes up to `n`: the sieve over the list 2, 3, …, n. -/
def primesUpTo (n : Nat) : List Nat := sieveAux n (List.range' 2 (n - 1))

/-- The list left before a step: ascending, and exactly the numbers from `a` to `n` that no number
from 2 to a − 1 divides. -/
structure Inv (a n : Nat) (L : List Nat) : Prop where
  two_le : 2 ≤ a
  sorted : L.Pairwise (· < ·)
  mem : ∀ x, x ∈ L ↔ (a ≤ x ∧ x ≤ n ∧ ∀ d, 2 ≤ d → d < a → ¬ d ∣ x)

/-- A number from `a` up to the first one left was struck out: something below `a` divides it. -/
theorem below_head {a n p : Nat} {xs : List Nat} (h : Inv a n (p :: xs)) (y : Nat)
    (hay : a ≤ y) (hyp : y < p) (hyn : y ≤ n) : ∃ e, 2 ≤ e ∧ e < a ∧ e ∣ y := by
  apply Classical.byContradiction
  intro hne
  have hy : y ∈ p :: xs := (h.mem y).mpr ⟨hay, hyn, fun e h1 h2 hd => hne ⟨e, h1, h2, hd⟩⟩
  rcases List.mem_cons.mp hy with rfl | hy
  · omega
  · have := (List.pairwise_cons.mp h.sorted).1 y hy
    omega

theorem head_mem {a n p : Nat} {xs : List Nat} (h : Inv a n (p :: xs)) :
    a ≤ p ∧ p ≤ n ∧ ∀ d, 2 ≤ d → d < a → ¬ d ∣ p :=
  (h.mem p).mp (List.mem_cons.mpr (Or.inl rfl))

theorem head_prime {a n p : Nat} {xs : List Nat} (h : Inv a n (p :: xs)) : IsPrime p := by
  have hp := head_mem h
  have h2 := h.two_le
  refine ⟨by omega, fun d hd2 hdp hdvd => ?_⟩
  by_cases hda : d < a
  · exact hp.2.2 d hd2 hda hdvd
  · obtain ⟨e, he2, hea, hed⟩ := below_head h d (by omega) hdp (by omega)
    exact hp.2.2 e he2 hea (Nat.dvd_trans hed hdvd)

theorem step_inv {a n p : Nat} {xs : List Nat} (h : Inv a n (p :: xs)) :
    Inv (p + 1) n (xs.filter (fun x => x % p != 0)) := by
  have hp := head_mem h
  have h2 := h.two_le
  have hs := List.pairwise_cons.mp h.sorted
  refine ⟨by omega, hs.2.filter _, fun x => ?_⟩
  simp only [List.mem_filter, bne_iff_ne, ne_eq]
  constructor
  · intro ⟨hx, hxp⟩
    have hpx := hs.1 x hx
    have hxL := (h.mem x).mp (List.mem_cons.mpr (Or.inr hx))
    refine ⟨by omega, hxL.2.1, fun d hd2 hdp hdvd => ?_⟩
    by_cases hda : d < a
    · exact hxL.2.2 d hd2 hda hdvd
    · by_cases hdeq : d = p
      · subst hdeq
        exact hxp (Nat.mod_eq_zero_of_dvd hdvd)
      · obtain ⟨e, he2, hea, hed⟩ := below_head h d (by omega) (by omega) (by omega)
        exact hxL.2.2 e he2 hea (Nat.dvd_trans hed hdvd)
  · intro ⟨hpx, hxn, hnd⟩
    have hxL : x ∈ p :: xs := (h.mem x).mpr ⟨by omega, hxn, fun d hd2 hda => hnd d hd2 (by omega)⟩
    rcases List.mem_cons.mp hxL with rfl | hx
    · omega
    · exact ⟨hx, fun hz => hnd p (by omega) (by omega) (Nat.dvd_of_mod_eq_zero hz)⟩

/-- Nothing is left: no prime lies from `a` to `n`. -/
theorem no_prime_of_nil {a n : Nat} (h : Inv a n []) (x : Nat) :
    ¬ (a ≤ x ∧ x ≤ n ∧ IsPrime x) := by
  intro ⟨hax, hxn, hpx⟩
  have : x ∈ ([] : List Nat) := (h.mem x).mpr ⟨hax, hxn, fun d hd2 hda => hpx.2 d hd2 (by omega)⟩
  simp at this

theorem sieveAux_mem (n : Nat) (k : Nat) : ∀ a L, Inv a n L → L.length ≤ k →
    ∀ x, x ∈ sieveAux k L ↔ (a ≤ x ∧ x ≤ n ∧ IsPrime x) := by
  induction k with
  | zero =>
    intro a L h hl x
    have : L = [] := List.eq_nil_of_length_eq_zero (by omega)
    subst this
    simp only [sieveAux, List.not_mem_nil, false_iff]
    exact no_prime_of_nil h x
  | succ k ih =>
    intro a L h hl x
    match L, h, hl with
    | [], h, _ =>
      simp only [sieveAux, List.not_mem_nil, false_iff]
      exact no_prime_of_nil h x
    | p :: xs, h, hl =>
      have hp := head_mem h
      have hpr := head_prime h
      have hlen : (xs.filter (fun x => x % p != 0)).length ≤ k := by
        have := List.length_filter_le (fun x => x % p != 0) xs
        simp at hl
        omega
      simp only [sieveAux, List.mem_cons, ih (p + 1) _ (step_inv h) hlen x]
      constructor
      · rintro (rfl | ⟨hpx, hxn, hxp⟩)
        · exact ⟨hp.1, hp.2.1, hpr⟩
        · exact ⟨by omega, hxn, hxp⟩
      · intro ⟨hax, hxn, hxp⟩
        by_cases hxe : x = p
        · exact Or.inl hxe
        · by_cases hlt : x < p
          · obtain ⟨e, he2, hea, hed⟩ := below_head h x hax hlt hxn
            exact absurd hed (hxp.2 e he2 (by omega))
          · exact Or.inr ⟨by omega, hxn, hxp⟩

theorem sieveAux_sorted (n : Nat) (k : Nat) : ∀ a L, Inv a n L → L.length ≤ k →
    (sieveAux k L).Pairwise (· < ·) := by
  induction k with
  | zero => intro a L _ _; exact List.Pairwise.nil
  | succ k ih =>
    intro a L h hl
    match L, h, hl with
    | [], _, _ => exact List.Pairwise.nil
    | p :: xs, h, hl =>
      have hlen : (xs.filter (fun x => x % p != 0)).length ≤ k := by
        have := List.length_filter_le (fun x => x % p != 0) xs
        simp at hl
        omega
      simp only [sieveAux]
      refine List.pairwise_cons.mpr ⟨fun y hy => ?_, ih (p + 1) _ (step_inv h) hlen⟩
      have := (sieveAux_mem n k (p + 1) _ (step_inv h) hlen y).mp hy
      omega

/-- The list 2, 3, …, n satisfies the invariant from 2: nothing has been struck out yet. -/
theorem start_inv (n : Nat) : Inv 2 n (List.range' 2 (n - 1)) := by
  refine ⟨Nat.le_refl 2, ?_, fun x => ?_⟩
  · exact List.pairwise_lt_range'
  · rw [List.mem_range'_1]
    constructor
    · intro hx
      exact ⟨hx.1, by omega, fun d hd2 hd => absurd hd (by omega)⟩
    · intro hx
      omega

/-- Every number the sieve lists is prime by trial division, and no prime up to `n` is missed. -/
theorem mem_primesUpTo (n x : Nat) : x ∈ primesUpTo n ↔ x ≤ n ∧ IsPrime x := by
  rw [primesUpTo, sieveAux_mem n n 2 _ (start_inv n) (by simp) x]
  constructor
  · intro h; exact ⟨h.2.1, h.2.2⟩
  · intro h; exact ⟨h.2.1, h.1, h.2⟩

/-- The primes come out strictly ascending: none twice, so the length is π(n). -/
theorem primesUpTo_sorted (n : Nat) : (primesUpTo n).Pairwise (· < ·) :=
  sieveAux_sorted n n 2 _ (start_inv n) (by simp)

end Algoglyph.Sieve
