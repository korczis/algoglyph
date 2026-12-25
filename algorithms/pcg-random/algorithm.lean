/-!
# PCG random number generator, in Lean 4

`draw` models the generator `algorithm.rhai` runs (O'Neill, PCG32: a 64-bit linear congruential state,
its output permuted by a xorshift of the high bits and a rotation by the top five), over `BitVec 64`,
whose arithmetic wraps as the state does.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `back_step`, `step_back`: a step can be undone, so two states never lead to one.
- `iter_advance`: the jump by repeated squaring lands where that many single steps do, for any
  number of steps below 2^64.
- `iter_full`: 2^64 steps lead back to the state they started from, on every stream.
- `no_early_return`, `states_distinct`: no smaller number of steps does, on any stream with an odd
  increment, so each stream passes 2^64 different states before the first comes again.
- `threshold_lt`, `threshold_fair`: of the 2^32 words, those from the threshold on are a whole
  number of times the bound, and fewer than the bound are thrown away. (That each value below the
  bound then keeps equally many words follows from it and is not stated as a theorem.)
- `demo_words`: the model gives the first six words of the reference implementation's own demo
  (seed 42, stream 54).

Not proved:
- That `algorithm.rhai` computes these functions: it keeps the state in two halves of 32 bits; the
  package tests compare it with an independent oracle and the reference cases instead.
- That `draw` is long enough: it stops after 64 words for each number asked for, and the script goes
  on. On words that behave as random ones, even one number runs out less than once in 2^64 requests.
- Anything about how random the words look. That they pass statistical tests is an empirical
  finding of the paper, not a theorem.
- That every 32-bit word comes equally often over a whole period.
-/

namespace Algoglyph.PcgRandom

/-- The multiplier of the 64-bit state. -/
def mult : BitVec 64 := 6364136223846793005#64

/-- Its inverse modulo 2^64. -/
def multInv : BitVec 64 := 13877824140714322085#64

theorem inv_mult : mult * multInv = 1#64 := by decide +kernel

/-- One step of a state with multiplier `a` and increment `c`. The theorems hold for any `a`; the
generator's own multiplier is put in at the end, so no proof ever unfolds that number. -/
def step (a c s : BitVec 64) : BitVec 64 := s * a + c

/-- The step undone, by the inverse `b` of the multiplier. -/
def back (b c t : BitVec 64) : BitVec 64 := (t - c) * b

/-- `n` steps. -/
def iter (a c : BitVec 64) : Nat → BitVec 64 → BitVec 64
  | 0, s => s
  | n + 1, s => iter a c n (step a c s)

theorem iter_zero (a c s : BitVec 64) : iter a c 0 s = s := rfl

theorem iter_one (a c s : BitVec 64) : iter a c 1 s = step a c s := rfl

theorem iter_succ (a c : BitVec 64) (n : Nat) (s : BitVec 64) :
    iter a c (n + 1) s = iter a c n (step a c s) := rfl

theorem back_step (a b c s : BitVec 64) (h : a * b = 1#64) : back b c (step a c s) = s := by
  unfold back step
  grind

theorem step_back (a b c t : BitVec 64) (h : a * b = 1#64) : step a c (back b c t) = t := by
  unfold back step
  grind

theorem iter_add (a c : BitVec 64) (m n : Nat) (s : BitVec 64) :
    iter a c (m + n) s = iter a c n (iter a c m s) := by
  induction m generalizing s with
  | zero => rw [Nat.zero_add, iter_zero]
  | succ m ih => rw [Nat.succ_add, iter_succ, iter_succ, ih]

theorem iter_injective (a b c : BitVec 64) (hab : a * b = 1#64) (n : Nat) {s t : BitVec 64}
    (h : iter a c n s = iter a c n t) : s = t := by
  induction n generalizing s t with
  | zero => exact h
  | succ n ih =>
    have := ih h
    rw [← back_step a b c s hab, this, back_step a b c t hab]

/-! ## Jumping ahead -/

/-- The jump of the package: `(p, q)` is the affine map gathered so far, `(a, c)` the one that makes
the current power of two steps. `fuel` is how many binary digits of `n` it reads. -/
def advance : Nat → Nat → BitVec 64 → BitVec 64 → BitVec 64 → BitVec 64 → BitVec 64 × BitVec 64
  | 0, _, _, _, p, q => (p, q)
  | fuel + 1, n, a, c, p, q =>
    if n % 2 = 1 then advance fuel (n / 2) (a * a) ((a + 1#64) * c) (p * a) (q * a + c)
    else advance fuel (n / 2) (a * a) ((a + 1#64) * c) p q

theorem iter_double (a c : BitVec 64) (n : Nat) (s : BitVec 64) :
    iter a c (2 * n) s = iter (a * a) ((a + 1#64) * c) n s := by
  induction n generalizing s with
  | zero => rfl
  | succ n ih =>
    show iter a c (2 * n) ((s * a + c) * a + c) = iter _ _ n (s * (a * a) + (a + 1#64) * c)
    rw [ih]
    congr 1
    grind

theorem advance_iter (fuel n : Nat) (hn : n < 2 ^ fuel) (a c p q s : BitVec 64) :
    s * (advance fuel n a c p q).1 + (advance fuel n a c p q).2 = iter a c n (s * p + q) := by
  induction fuel generalizing n a c p q with
  | zero =>
    have h : n = 0 := by simpa using hn
    subst h; rfl
  | succ fuel ih =>
    have hlt : n / 2 < 2 ^ fuel := by rw [Nat.pow_succ] at hn; omega
    unfold advance
    split
    · next hodd =>
      rw [ih _ hlt, ← iter_double]
      have h2 : n = 2 * (n / 2) + 1 := by omega
      conv => rhs; rw [h2]
      show _ = iter a c (2 * (n / 2)) ((s * p + q) * a + c)
      congr 1
      grind
    · next heven =>
      rw [ih _ hlt, ← iter_double]
      congr 1
      omega

/-- The jump lands where the single steps do. -/
theorem iter_advance (a c : BitVec 64) (n : Nat) (hn : n < 2 ^ 64) (s : BitVec 64) :
    iter a c n s = s * (advance 64 n a c 1#64 0#64).1 + (advance 64 n a c 1#64 0#64).2 := by
  rw [advance_iter 64 n hn]
  congr 1
  grind

/-! ## The period -/

-- the numbers of steps below are literals such as 2^64: nothing may unfold them step by step
seal iter

/-- The multiplier and the factor of the increment that make 2^k steps. -/
def power (a : BitVec 64) : Nat → BitVec 64 × BitVec 64
  | 0 => (a, 1#64)
  | k + 1 => ((power a k).1 * (power a k).1, ((power a k).1 + 1#64) * (power a k).2)

theorem iter_power (a c : BitVec 64) (k : Nat) (s : BitVec 64) :
    iter a c (2 ^ k) s = s * (power a k).1 + c * (power a k).2 := by
  induction k generalizing s with
  | zero => rw [Nat.pow_zero, iter_one]; simp [power, step]
  | succ k ih =>
    rw [Nat.pow_succ, Nat.mul_two, iter_add, ih, ih]
    simp only [power]
    grind

theorem power_63 : power mult 63 = (1#64, 9223372036854775808#64) := by simp [power, mult]

theorem power_64 : power mult 64 = (1#64, 0#64) := by simp [power, mult]

/-- 2^64 steps come back, on every stream. -/
theorem iter_full (c s : BitVec 64) : iter mult c (2 ^ 64) s = s := by
  rw [iter_power, power_64]
  simp

/-- Half as many never do when the increment is odd. -/
theorem iter_half (c s : BitVec 64) (hc : c.toNat % 2 = 1) : iter mult c (2 ^ 63) s ≠ s := by
  rw [iter_power, power_63]
  intro h
  have h0 : c * 9223372036854775808#64 = 0#64 := by simpa using h
  have h1 : c.toNat * 9223372036854775808 % 18446744073709551616 = 0 := by
    have h2 := congrArg BitVec.toNat h0
    rwa [BitVec.toNat_mul] at h2
  omega

theorem iter_mul (a c s : BitVec 64) (n k : Nat) (h : iter a c n s = s) :
    iter a c (n * k) s = s := by
  induction k with
  | zero => rw [Nat.mul_zero, iter_zero]
  | succ k ih => rw [Nat.mul_succ, iter_add, ih, h]

theorem iter_mod (a c s : BitVec 64) (m n : Nat) (hm : iter a c m s = s) (hn : iter a c n s = s) :
    iter a c (m % n) s = s := by
  have h1 : iter a c (n * (m / n) + m % n) s = s := by rw [Nat.div_add_mod]; exact hm
  rw [iter_add, iter_mul a c s n _ hn] at h1
  exact h1

theorem iter_gcd (a c s : BitVec 64) (m n : Nat) (hm : iter a c m s = s) (hn : iter a c n s = s) :
    iter a c (Nat.gcd m n) s = s := by
  induction m, n using Nat.gcd.induction with
  | H0 n => rw [Nat.gcd_zero_left]; exact hn
  | H1 m n _ ih => rw [Nat.gcd_rec]; exact ih (iter_mod a c s n m hn hm) hm

/-- A divisor of 2^(k+1) other than itself divides 2^k. -/
theorem dvd_half (k d : Nat) (h : d ∣ 2 ^ (k + 1)) (hne : d ≠ 2 ^ (k + 1)) : d ∣ 2 ^ k := by
  induction k generalizing d with
  | zero =>
    have hle := Nat.le_of_dvd (by decide) h
    have hpos := Nat.pos_of_dvd_of_pos h (by decide)
    have : d = 1 := by omega
    exact ⟨1, by omega⟩
  | succ k ih =>
    by_cases hd : d % 2 = 0
    · obtain ⟨e, rfl⟩ : ∃ e, d = 2 * e := ⟨d / 2, by omega⟩
      have hs : 2 ^ (k + 1 + 1) = 2 * 2 ^ (k + 1) := by omega
      rw [hs] at h hne
      have he : e ∣ 2 ^ (k + 1) := Nat.dvd_of_mul_dvd_mul_left (by decide) h
      have := ih e he (fun x => hne (by rw [x]))
      rw [Nat.pow_succ, Nat.mul_comm (2 ^ k) 2]
      exact Nat.mul_dvd_mul_left 2 this
    · have hc : Nat.Coprime d 2 := by
        unfold Nat.Coprime
        have h2 := Nat.gcd_dvd_right d 2
        have h1 := Nat.gcd_dvd_left d 2
        have := Nat.le_of_dvd (by decide) h2
        have hpos := Nat.pos_of_dvd_of_pos h2 (by decide)
        rcases (by omega : Nat.gcd d 2 = 1 ∨ Nat.gcd d 2 = 2) with g | g
        · exact g
        · rw [g] at h1; omega
      rw [Nat.pow_succ, Nat.mul_comm] at h
      exact hc.dvd_of_dvd_mul_left h

/-- No smaller number of steps comes back on a stream with an odd increment. -/
theorem no_early_return (c s : BitVec 64) (hc : c.toNat % 2 = 1) (n : Nat) (h0 : 0 < n)
    (hn : n < 2 ^ 64) : iter mult c n s ≠ s := by
  intro h
  have hg := iter_gcd mult c s n (2 ^ 64) h (iter_full c s)
  have hle := Nat.le_of_dvd h0 (Nat.gcd_dvd_left n (2 ^ 64))
  have hd := dvd_half 63 _ (Nat.gcd_dvd_right n (2 ^ 64)) (by omega)
  obtain ⟨k, hk⟩ := hd
  apply iter_half c s hc
  rw [hk]
  exact iter_mul mult c s _ k hg

/-- The first 2^64 states of a stream are all different. -/
theorem states_distinct (c s : BitVec 64) (hc : c.toNat % 2 = 1) (i j : Nat) (hij : i < j)
    (hj : j < 2 ^ 64) : iter mult c i s ≠ iter mult c j s := by
  intro h
  have hs : iter mult c (j - i) s = s := by
    apply iter_injective mult multInv c inv_mult i
    rw [← iter_add, Nat.sub_add_cancel (by omega)]
    exact h.symm
  exact no_early_return c s hc (j - i) (by omega) (by omega) hs

/-! ## The word and the draw -/

/-- The output of a state: its high bits folded down, 32 of them taken, turned right by the top
five. -/
def word (s : BitVec 64) : BitVec 32 :=
  (((s >>> 18) ^^^ s) >>> 27).setWidth 32 |>.rotateRight (s >>> 59).toNat

/-- The increment of a stream. -/
def increment (stream : Nat) : BitVec 64 := BitVec.ofNat 64 (2 * stream + 1)

/-- Every stream's increment is odd. -/
theorem increment_odd (stream : Nat) : (increment stream).toNat % 2 = 1 := by
  simp only [increment, BitVec.toNat_ofNat]
  omega

/-- The state a seed starts from. -/
def start (seed stream : Nat) : BitVec 64 :=
  step mult (increment stream) (step mult (increment stream) 0#64 + BitVec.ofNat 64 seed)

/-- Words below this are thrown away. -/
def threshold (bound : Nat) : Nat := if bound = 0 then 0 else (2 ^ 32 - bound) % bound

/-- `count` numbers from a state, at most `fuel` words read; bound 0 keeps whole words. -/
def drawFrom (c : BitVec 64) (bound : Nat) : Nat → Nat → BitVec 64 → List Nat
  | 0, _, _ => []
  | _, 0, _ => []
  | fuel + 1, count + 1, s =>
    let w := (word s).toNat
    if w < threshold bound then drawFrom c bound fuel (count + 1) (step mult c s)
    else (if bound = 0 then w else w % bound) :: drawFrom c bound fuel count (step mult c s)

/-- The answer of the package. -/
def draw (seed stream skip bound count : Nat) : List Nat :=
  let c := increment stream
  let j := advance 64 skip mult c 1#64 0#64
  drawFrom c bound (64 * count) count (start seed stream * j.1 + j.2)

/-- The words kept are a whole number of times the bound. -/
theorem threshold_fair (bound : Nat) (h0 : 0 < bound) (h : bound ≤ 2 ^ 32) :
    bound ∣ 2 ^ 32 - threshold bound := by
  have hb : bound ≠ 0 := by omega
  simp only [threshold, hb, ite_false]
  have h1 := Nat.div_add_mod (2 ^ 32 - bound) bound
  refine ⟨(2 ^ 32 - bound) / bound + 1, ?_⟩
  rw [Nat.mul_add, Nat.mul_one]
  omega

/-- Fewer words than the bound are thrown away. -/
theorem threshold_lt (bound : Nat) (h0 : 0 < bound) : threshold bound < bound := by
  have hb : bound ≠ 0 := by omega
  simp only [threshold, hb, ite_false]
  exact Nat.mod_lt _ h0

/-- The first six words of the reference implementation's demo. -/
theorem demo_words : draw 42 54 0 0 6 =
    [0xa15c02b7, 0x7b47f409, 0xba1d3330, 0x83d2f293, 0xbfa4784b, 0xcbed606e] := by decide +kernel

end Algoglyph.PcgRandom
