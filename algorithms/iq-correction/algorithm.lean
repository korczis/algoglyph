/-!
# Taking a radio's mirror image out of its IQ, in Lean 4

A radio whose I and Q paths differ gives `y = a x + b x*` instead of `x`: a station and a weak,
conjugated copy of it at the opposite frequency. The Rust kernel
(`crates/algoglyph-kernels/src/dsp/iq.rs`) subtracts `w y*` and divides by `1 - |w|²`; it reads `w`
as `Σ Y(k) Y(-k) / Σ |Y(k)|²` from the pairs of opposite frequency bins that hold one station.
Here a complex number is a pair of rationals and every step is exact.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `correct_radio`: when `b = w a*`, the correction gives back `a x`, for every `x`: no image is
  left and the station has its own strength and phase, whatever it sends. `share_exists` gives that
  `w` for every radio whose `a` is not zero.
- `left_over`: with any other `w'` what is left of the image is `(w - w') a* x*`, before the
  scale, so an error of the estimate is the error of the result and nothing larger.
- `correct_zero`: `w = 0` leaves every sample as it is.
- `pair_of_clean`: a band without an image gives the estimate `0`, so a corrected band asks for no
  further correction.
- `pair`: where a station stands alone, the product of the two opposite bins is `w` times the
  stronger one's power, whatever the station's amplitude and phase in that frame, and
  `pairs_sum`: so it is for the sums over any list of frames; `estimate_exact`: their quotient is `w`.
- `mobius_mobius`: the map between `w` and `r = g e^(-jp)` (gain and phase of Q against I) is its
  own inverse, `quadrature_radio` says that such a radio has that `w`.
- `unbias`: a constant subtracted before the image leaves none of itself.

Not proved:
- That the Rust kernel computes these. This entry has no `algorithm.rhai`; the kernel is its one
  implementation, and it runs in 32-bit binary floating point, where each step rounds. Its tests
  compare the results.
- That a pair the kernel trusts holds one station. Two steady carriers that face each other pass
  its tests of contrast and coherence too; the measurements and the limits are in the README.
- Anything of noise: how near the estimate comes to `w` is measured, not proved.
-/

namespace Algoglyph.IqCorrection

/-- A complex number with rational parts. -/
@[ext] structure Z where
  re : Rat
  im : Rat

namespace Z

def add (u v : Z) : Z := ⟨u.re + v.re, u.im + v.im⟩
def sub (u v : Z) : Z := ⟨u.re - v.re, u.im - v.im⟩
def mul (u v : Z) : Z := ⟨u.re * v.re - u.im * v.im, u.re * v.im + u.im * v.re⟩
def conj (u : Z) : Z := ⟨u.re, -u.im⟩
/-- A complex number times a rational one. -/
def scale (c : Rat) (u : Z) : Z := ⟨c * u.re, c * u.im⟩
/-- The squared magnitude. -/
def power (u : Z) : Rat := u.re * u.re + u.im * u.im
def zero : Z := ⟨0, 0⟩
def one : Z := ⟨1, 0⟩

end Z

open Z

/-- What the radio gives for `x`. -/
def radio (a b x : Z) : Z := (a.mul x).add (b.mul x.conj)

/-- The correction before its scale: `y - w y*`. -/
def without (w y : Z) : Z := y.sub (w.mul y.conj)

/-- The correction as the kernel applies it. -/
def correct (w y : Z) : Z := (without w y).scale (1 / (1 - w.power))

/-- With the radio's own `w`, only the station is left, and `1 - |w|²` of it. -/
theorem without_radio (a w x : Z) :
    without w (radio a (w.mul a.conj) x) = (a.mul x).scale (1 - w.power) := by
  ext <;> simp only [without, radio, add, sub, mul, conj, scale, power] <;> grind

/-- The image is gone and the station whole, for every sample of every signal. -/
theorem correct_radio (a w x : Z) (h : w.power ≠ 1) :
    correct w (radio a (w.mul a.conj) x) = a.mul x := by
  have h' : 1 - w.power ≠ 0 := by grind
  have key : ∀ q : Rat, 1 / (1 - w.power) * ((1 - w.power) * q) = q := by
    intro q
    grind
  unfold correct
  rw [without_radio]
  ext <;> simp only [scale] <;> exact key _

/-- Every radio that passes its station at all has such a `w`. -/
theorem share_exists (a b : Z) (h : a.power ≠ 0) : ∃ w : Z, b = w.mul a.conj := by
  refine ⟨(b.mul a).scale (1 / a.power), ?_⟩
  have h' : a.re * a.re + a.im * a.im ≠ 0 := h
  ext <;> simp only [mul, conj, scale, power] <;> grind

/-- With another `w'` the image that stays is the error of `w'`, and the station keeps
`1 - w' w*` of itself. -/
theorem left_over (a w w' x : Z) :
    without w' (radio a (w.mul a.conj) x) =
      ((a.mul x).mul (one.sub (w'.mul w.conj))).add (((w.sub w').mul a.conj).mul x.conj) := by
  ext <;> simp only [without, radio, add, sub, mul, conj, one] <;> grind

theorem correct_zero (y : Z) : correct zero y = y := by
  ext <;> simp only [correct, without, sub, mul, conj, scale, power, zero] <;> grind

/-- The product of two opposite bins that hold one station: `X` at `k`, nothing at `-k`. -/
theorem pair (a w x : Z) :
    (a.mul x).mul ((w.mul a.conj).mul x.conj) = w.scale (a.mul x).power := by
  ext <;> simp only [mul, conj, scale, power] <;> grind

/-- A band without an image gives an estimate of nothing. -/
theorem pair_of_clean (a x : Z) : (a.mul x).mul zero = zero.scale (a.mul x).power := by
  ext <;> simp only [mul, scale, power, zero] <;> grind

/-- The sums the kernel keeps: of the products, and of the stronger bin's power. -/
def products (a w : Z) : List Z → Z
  | [] => zero
  | x :: xs => ((a.mul x).mul ((w.mul a.conj).mul x.conj)).add (products a w xs)

def powers (a : Z) : List Z → Rat
  | [] => 0
  | x :: xs => (a.mul x).power + powers a xs

theorem pairs_sum (a w : Z) (xs : List Z) : products a w xs = w.scale (powers a xs) := by
  induction xs with
  | nil => ext <;> simp only [products, powers, scale, zero] <;> grind
  | cons x xs ih =>
    simp only [products, powers, ih, pair]
    ext <;> simp only [add, scale] <;> grind

/-- So the quotient of the two sums is the radio's `w`, over any frames with a station in them. -/
theorem estimate_exact (a w : Z) (xs : List Z) (h : powers a xs ≠ 0) :
    (products a w xs).scale (1 / powers a xs) = w := by
  rw [pairs_sum]
  ext <;> simp only [scale] <;> grind

/-- `(1 - z) / (1 + z)`, by its parts. -/
def mobius (z : Z) : Z :=
  let d := (1 + z.re) * (1 + z.re) + z.im * z.im
  ⟨(1 - z.re * z.re - z.im * z.im) / d, -2 * z.im / d⟩

/-- `w (1 + r) = 1 - r`: what the map means. -/
theorem mobius_spec (r : Z) (h : (one.add r).power ≠ 0) :
    (mobius r).mul (one.add r) = one.sub r := by
  have h' : (1 + r.re) * (1 + r.re) + r.im * r.im ≠ 0 := by
    have : (0 : Rat) + r.im = r.im := by grind
    simpa only [power, add, one, this] using h
  ext <;> simp only [mobius, mul, add, sub, one] <;> grind

/-- The way back from `w` to gain and phase is the same map: if `w (1 + r) = 1 - r` then
`r (1 + w) = 1 - w`. -/
theorem mobius_mobius (r w : Z) (h : w.mul (one.add r) = one.sub r) :
    r.mul (one.add w) = one.sub w := by
  have hre := congrArg Z.re h
  have him := congrArg Z.im h
  ext <;> simp only [mul, add, sub, one] at * <;> grind

/-- Q against I by `r* = g e^(jp)`: I is `Re x`, Q is `Im (r* x)`; its `a` is `(1 + r*) / 2` and
its `b` is `(1 - r) / 2`, so `b = w a*` is `w (1 + r) = 1 - r`. -/
theorem quadrature_radio (r x : Z) :
    (⟨x.re, (r.conj.mul x).im⟩ : Z) =
      radio ((one.add r.conj).scale (1 / 2)) ((one.sub r).scale (1 / 2)) x := by
  ext <;> simp only [radio, add, sub, mul, conj, scale, one] <;> grind

/-- The constant goes first: nothing of `d` is left for the image's correction to mirror. -/
theorem unbias (w y d : Z) : correct w ((y.add d).sub d) = correct w y := by
  have : (y.add d).sub d = y := by ext <;> simp only [add, sub] <;> grind
  rw [this]

end Algoglyph.IqCorrection
