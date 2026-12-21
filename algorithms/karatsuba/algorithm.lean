/-!
# Polynomial multiplication by divide and conquer, in Lean 4

Polynomials as integer coefficient lists, lowest power first, in Lean 4 core (no Mathlib):
`eval x p` is p(x), `padd` adds coefficient lists of any lengths, `shift k p` multiplies by xᵏ.
`kara k p q` is Karatsuba's recursion for factors of at most 2ᵏ coefficients: split both at
h = 2ᵏ⁻¹, recurse on p₀q₀, p₁q₁ and (p₀ + p₁)(q₀ + q₁), and combine
r₀ + xʰ(r₁ − r₀ − r₂) + x²ʰ r₂; it returns the product and the number of single-coefficient
multiplications it made.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `kara_eval`: for every k, every integer x and all factors of at most 2ᵏ coefficients,
  `eval x (kara k p q).1 = eval x p * eval x q`: three half-size products give the product
  polynomial. Its induction step is the identity (p₀ + xʰp₁)(q₀ + xʰq₁) =
  p₀q₀ + xʰ((p₀ + p₁)(q₀ + q₁) − p₀q₀ − p₁q₁) + x²ʰp₁q₁, which `eval_split`, `eval_padd`,
  `eval_neg` and `eval_shift` carry from values to coefficient lists.
- `kara_count`: the recursion makes exactly 3ᵏ multiplications, the count `fn check` requires.
- `addCount_eq`: the addition count A(0) = 0, A(k + 1) = 3·A(k) + 6·2ᵏ⁺¹ − 5 (s operand sums and
  five per coefficient of the s − 1 long sub-products, s = 2ᵏ⁺¹) satisfies
  2·A(k) + 24·2ᵏ = 19·3ᵏ + 5, the closed form `fn check` requires.
- `reference_value`: the package's reference request, the plate's digits at its default seed,
  multiplies to 3,126,315,500,716,525 at x = 10 (42,265,295 × 73,967,753), by `decide`.

Not proved:
- That `algorithm.rhai` computes `kara`: the script pads both factors to 2ᵏ coefficients and
  combines the three products by index arithmetic in one array, in 64-bit integers; this model
  combines them by `padd` and `shift`, and no proof connects the two. The tests hold the script
  to the plate's kernel, to the schoolbook convolution and to BigInt.
- Equality of coefficient lists: `kara_eval` equates the values at every integer x, which pins
  the polynomial, but the lists' trailing zeros are not compared here; `fn check` compares the
  lists with the schoolbook convolution.
- The carrying of decimal digits and the bound on coefficients that keeps 64 bits from
  overflowing.
-/

namespace Algoglyph.Karatsuba

/-- p(x) for the coefficients `p`, lowest power first. -/
def eval (x : Int) : List Int → Int
  | [] => 0
  | a :: p => a + x * eval x p

/-- Coefficient-wise sum of two lists of any lengths. -/
def padd : List Int → List Int → List Int
  | [], q => q
  | a :: p, [] => a :: p
  | a :: p, b :: q => (a + b) :: padd p q

/-- Coefficient-wise negation. -/
def neg (p : List Int) : List Int := p.map (fun a => -a)

/-- p·xᵏ. -/
def shift (k : Nat) (p : List Int) : List Int := List.replicate k 0 ++ p

theorem eval_padd (x : Int) (p q : List Int) : eval x (padd p q) = eval x p + eval x q := by
  induction p generalizing q with
  | nil => simp [padd, eval]
  | cons a p ih =>
    cases q with
    | nil => simp [padd, eval]
    | cons b q => simp only [padd, eval, ih]; grind

theorem eval_neg (x : Int) (p : List Int) : eval x (neg p) = -eval x p := by
  induction p with
  | nil => simp [neg, eval]
  | cons a p ih => simp only [neg, List.map_cons, eval] at ih ⊢; rw [ih]; grind

theorem eval_shift (x : Int) (k : Nat) (p : List Int) : eval x (shift k p) = x ^ k * eval x p := by
  induction k with
  | zero => simp [shift]
  | succ k ih =>
    simp only [shift, List.replicate_succ, List.cons_append, eval] at ih ⊢
    rw [ih, Int.pow_succ]
    grind

theorem eval_split (x : Int) (h : Nat) (p : List Int) :
    eval x p = eval x (p.take h) + x ^ h * eval x (p.drop h) := by
  induction p generalizing h with
  | nil => simp [eval]
  | cons a p ih =>
    cases h with
    | zero => simp [eval]
    | succ h =>
      simp only [List.take_succ_cons, List.drop_succ_cons, eval]
      rw [ih h, Int.pow_succ]
      grind

theorem length_padd (p q : List Int) : (padd p q).length = max p.length q.length := by
  induction p generalizing q with
  | nil => simp [padd]
  | cons a p ih =>
    cases q with
    | nil => simp [padd]
    | cons b q => simp only [padd, List.length_cons, ih]; omega

/-- Karatsuba's recursion on factors of at most 2ᵏ coefficients: the product and the number of
single-coefficient multiplications. -/
def kara : Nat → List Int → List Int → List Int × Nat
  | 0, p, q => ([p.headD 0 * q.headD 0], 1)
  | k + 1, p, q =>
    let h := 2 ^ k
    let r0 := kara k (p.take h) (q.take h)
    let r2 := kara k (p.drop h) (q.drop h)
    let r1 := kara k (padd (p.take h) (p.drop h)) (padd (q.take h) (q.drop h))
    (padd r0.1 (padd (shift h (padd r1.1 (neg (padd r0.1 r2.1)))) (shift h (shift h r2.1))),
     r0.2 + r1.2 + r2.2)

theorem kara_count (k : Nat) (p q : List Int) : (kara k p q).2 = 3 ^ k := by
  induction k generalizing p q with
  | zero => rfl
  | succ k ih => simp only [kara, ih, Nat.pow_succ]; omega

theorem eval_short (x : Int) (p : List Int) (hp : p.length ≤ 1) : eval x p = p.headD 0 := by
  match p, hp with
  | [], _ => rfl
  | [a], _ => simp [eval]

theorem kara_eval (x : Int) (k : Nat) :
    ∀ p q : List Int, p.length ≤ 2 ^ k → q.length ≤ 2 ^ k →
      eval x (kara k p q).1 = eval x p * eval x q := by
  induction k with
  | zero =>
    intro p q hp hq
    simp only [kara, eval, eval_short x p hp, eval_short x q hq]
    grind
  | succ k ih =>
    intro p q hp hq
    have hpow : 2 ^ (k + 1) = 2 * 2 ^ k := by rw [Nat.pow_succ, Nat.mul_comm]
    have tp : (p.take (2 ^ k)).length ≤ 2 ^ k := by simp [List.length_take]; omega
    have tq : (q.take (2 ^ k)).length ≤ 2 ^ k := by simp [List.length_take]; omega
    have dp : (p.drop (2 ^ k)).length ≤ 2 ^ k := by simp [List.length_drop]; omega
    have dq : (q.drop (2 ^ k)).length ≤ 2 ^ k := by simp [List.length_drop]; omega
    have sp : (padd (p.take (2 ^ k)) (p.drop (2 ^ k))).length ≤ 2 ^ k := by
      rw [length_padd]; omega
    have sq : (padd (q.take (2 ^ k)) (q.drop (2 ^ k))).length ≤ 2 ^ k := by
      rw [length_padd]; omega
    simp only [kara, eval_padd, eval_shift, eval_neg]
    rw [ih _ _ tp tq, ih _ _ dp dq, ih _ _ sp sq, eval_padd, eval_padd,
      eval_split x (2 ^ k) p, eval_split x (2 ^ k) q]
    grind

theorem reference_value :
    eval 10 (kara 3 [5, 2, 9, 5, 6, 2, 2, 4] [3, 5, 7, 7, 6, 9, 3, 7]).1 = 3126315500716525 := by
  decide

/-- Additions of the recursion on 2ᵏ coefficients, as the plate's meter counts them. -/
def addCount : Nat → Nat
  | 0 => 0
  | k + 1 => 3 * addCount k + 6 * 2 ^ (k + 1) - 5

theorem addCount_eq (k : Nat) : 2 * addCount k + 24 * 2 ^ k = 19 * 3 ^ k + 5 := by
  induction k with
  | zero => rfl
  | succ k ih =>
    have h1 : 1 ≤ 2 ^ k := Nat.one_le_two_pow
    rw [addCount, Nat.pow_succ, Nat.pow_succ]
    omega

end Algoglyph.Karatsuba
