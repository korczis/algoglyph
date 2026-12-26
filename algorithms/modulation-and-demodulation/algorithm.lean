/-!
# The discrete core of modulation and demodulation, in Lean 4

A digital modem is numbers around an analogue middle: bits become labels, labels become steps, and
on the other side the same is undone. This file states the undoing over the natural numbers and
bit vectors, with Lean core only (no Mathlib).

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `ungray_gray`: over 32-bit words, folding the shifts 1, 2, 4, 8 and 16 undoes `n ^ (n >> 1)`, so
  a Gray label names one symbol.
- `gray_injective`: two symbols never share a Gray label.
- `decode_encode`: differential coding modulo M is undone by the difference of neighbours, for every
  M above 0 and every step below M.
- `decode_turned`: turning both neighbours by the same amount changes no step, so a constant phase
  the receiver does not know does no harm.
- `gray_neighbours` (with `gray_even` and `gray_odd`): the labels of two symbols in a row differ by a
  power of two, so in one bit, for every symbol.
- `tables_alternate`: an odd step modulo an even M lands on the other half of the phases, which is how
  π/4-DQPSK and π/8-D8PSK change between their two tables at every symbol.
- `slice_nearest`: rounding and clamping gives a level no farther than any other, for every integer
  input, outside the table too.
- `lattice_label`: the label of a square table names one row and one column; the same statement gives
  a ring and a place on it.
- `cross_count`: a cross of side 6 · 2 ^ k without its four corners has 2 ^ (2 k + 5) points.
- `offset_changes_one`: in OQPSK the two halves never change at the same tick.
- `pulse_read`: a pulse of v steps, or v steps late, is read as v while its error is below half a step.
- `despread_spread`: a bit times a code of ±1, summed against the code, is the length times the bit.
- `subcarrier_wiped`: a subcarrier of ±1 multiplied in twice is gone, which is how BOC is read.
- `chirp_step`: against the unshifted chirp, a chirp shifted by s steps by the same 2 s at every sample,
  so it becomes one tone.
- `phase_states`: a phase that moves in steps of h / q half turns stays among 2 q states.
- `prefix_circular`: with a channel no longer than the prefix and one sample, the samples kept are the
  circular convolution, over any commutative ring.
- `unpack_pack`: the bits of a group, most significant first, are read back from its number, for
  every length.
- `set_refused` and `set_sound`: a live receiver's setting that is refused changes nothing, and after
  any sequence of requests every setting still has a value it takes.
- `pack_lt`: a group of k bits is a number below 2 ^ k, so it indexes a table of 2 ^ k points.
- `level_of_gray`: the three folds of the reference script undo a Gray label of every table it takes.
- `read_nearest`: the level its receiver reads is no farther than any other, for every push.
- `read_back`: a push below half the distance between two levels changes no decision.
- `coordinate_odd`: every coordinate of a table is an odd number, so no point stands on an axis.

Not proved:
- That the shipped code computes this. `algorithm.rhai` is the square table in whole numbers, held to
  the reference cases and to an independent judge by running it; the signals are the Rust kernel's
  (`crates/algoglyph-kernels/src/dsp/modem`). The definitions here have the shape of its integer
  parts, and its own tests hold it to the same statements by running it.
- Anything over floating-point samples: filters, timing, carrier loops and error rates are measured,
  against theory where a formula exists, and never claimed as theorems.
-/

namespace Algoglyph.Modulation

/-- The Gray label of a symbol. -/
def gray (n : BitVec 32) : BitVec 32 := n ^^^ (n >>> 1)

/-- One doubling step of the inverse. -/
def fold (n : BitVec 32) (k : Nat) : BitVec 32 := n ^^^ (n >>> k)

/-- The symbol of a Gray label. -/
def ungray (g : BitVec 32) : BitVec 32 := fold (fold (fold (fold (fold g 1) 2) 4) 8) 16

theorem ungray_gray (n : BitVec 32) : ungray (gray n) = n := by
  apply BitVec.eq_of_getLsbD_eq
  intro i hi
  simp only [ungray, gray, fold, BitVec.getLsbD_xor, BitVec.getLsbD_ushiftRight]
  have past : ∀ j, 32 ≤ j → n.getLsbD j = false := fun j hj => BitVec.getLsbD_of_ge n j hj
  simp only [← Nat.add_assoc] at *
  simp only [Nat.reduceAdd] at *
  simp

theorem gray_injective (a b : BitVec 32) (h : gray a = gray b) : a = b := by
  rw [← ungray_gray a, ← ungray_gray b, h]

/-- What is sent for the step `d` after the symbol `last`. -/
def encode (M last d : Nat) : Nat := (last + d) % M

/-- The step between two received symbols. -/
def decode (M last s : Nat) : Nat := (s % M + M - last % M) % M

theorem decode_encode (M last d : Nat) (hM : 0 < M) (hd : d < M) :
    decode M last (encode M last d) = d := by
  have hl : last % M < M := Nat.mod_lt _ hM
  have hs : (last + d) % M = (last % M + d) % M := by simp
  unfold decode encode
  rw [Nat.mod_mod, hs]
  by_cases h : last % M + d < M
  · rw [Nat.mod_eq_of_lt h, show last % M + d + M - last % M = d + M by omega, Nat.add_mod_right,
      Nat.mod_eq_of_lt hd]
  · have : (last % M + d) % M = last % M + d - M := by
      rw [Nat.mod_eq_sub_mod (by omega), Nat.mod_eq_of_lt (by omega)]
    rw [this, show last % M + d - M + M - last % M = d by omega, Nat.mod_eq_of_lt hd]

theorem decode_turned (M last d turn : Nat) (hM : 0 < M) (hd : d < M) :
    decode M (last + turn) (encode M last d + turn) = d := by
  have h : (encode M last d + turn) % M = encode M (last + turn) d % M := by
    simp [encode, Nat.add_right_comm]
  have := decode_encode M (last + turn) d hM hd
  unfold decode at *
  rw [h]
  exact this

/-- The number of a group of bits, the first bit most significant. -/
def pack : List Bool → Nat
  | [] => 0
  | b :: bs => b.toNat * 2 ^ bs.length + pack bs

/-- The `k` bits of a number, the most significant first. -/
def unpack : Nat → Nat → List Bool
  | 0, _ => []
  | k + 1, n => decide (2 ^ k ≤ n) :: unpack k (n % 2 ^ k)

theorem pack_lt (bs : List Bool) : pack bs < 2 ^ bs.length := by
  induction bs with
  | nil => simp [pack]
  | cons b bs ih =>
    simp only [pack, List.length_cons, Nat.pow_succ]
    cases b <;> simp <;> omega

theorem unpack_pack (bs : List Bool) : unpack bs.length (pack bs) = bs := by
  induction bs with
  | nil => rfl
  | cons b bs ih =>
    have h := pack_lt bs
    simp only [List.length_cons, unpack, pack]
    cases b
    · have : ¬ 2 ^ bs.length ≤ pack bs := by omega
      simp [this, Nat.mod_eq_of_lt h, ih]
    · simp [Nat.mod_eq_of_lt h, ih]

/-- Gray labels over the natural numbers. -/
def grayNat (n : Nat) : Nat := n ^^^ (n / 2)

theorem gray_even (k : Nat) : grayNat (2 * k) ^^^ grayNat (2 * k + 1) = 1 := by
  unfold grayNat
  apply Nat.eq_of_testBit_eq
  intro i
  have a : 2 * k / 2 = k := by omega
  have b : (2 * k + 1) / 2 = k := by omega
  rw [a, b]
  cases i with
  | zero =>
    rcases Nat.mod_two_eq_zero_or_one k with h | h <;> simp [Nat.testBit_zero, Nat.add_mod, h]
  | succ i =>
    simp only [Nat.testBit_xor]
    simp only [Nat.testBit_succ, a, b]
    cases k.testBit i <;> cases (k / 2).testBit i <;> simp

theorem gray_odd (k : Nat) :
    grayNat (2 * k + 1) ^^^ grayNat (2 * k + 2) = 2 * (grayNat k ^^^ grayNat (k + 1)) := by
  unfold grayNat
  apply Nat.eq_of_testBit_eq
  intro i
  have a : (2 * k + 1) / 2 = k := by omega
  have b : (2 * k + 2) / 2 = k + 1 := by omega
  rw [a, b]
  cases i with
  | zero =>
    simp only [Nat.testBit_zero]
    rcases Nat.mod_two_eq_zero_or_one k with h | h <;>
      simp [Nat.add_mod, h]
  | succ i =>
    have c : ∀ m, 2 * m / 2 = m := fun m => by omega
    simp only [Nat.testBit_xor]
    simp only [Nat.testBit_succ, a, b, c, Nat.testBit_xor]

theorem gray_neighbours (n : Nat) : ∃ j, grayNat n ^^^ grayNat (n + 1) = 2 ^ j := by
  induction n using Nat.strongRecOn with
  | _ n ih =>
    rcases Nat.mod_two_eq_zero_or_one n with h | h
    · have e : n = 2 * (n / 2) := by omega
      exact ⟨0, by rw [e]; simpa using gray_even (n / 2)⟩
    · have e : n = 2 * (n / 2) + 1 := by omega
      obtain ⟨j, hj⟩ := ih (n / 2) (by omega)
      refine ⟨j + 1, ?_⟩
      have o := gray_odd (n / 2)
      rw [hj] at o
      rw [e]
      simpa [Nat.pow_succ, Nat.mul_comm] using o

theorem tables_alternate (M last step : Nat) (h : step % 2 = 1) (hM : M % 2 = 0) :
    encode M last step % 2 ≠ last % 2 := by
  unfold encode
  rw [Nat.mod_mod_of_dvd _ (Nat.dvd_of_mod_eq_zero hM)]
  omega

/-- The symbol of the level nearest to `y`, where symbol `k` of `m` has the level `2 k + 1 - m`. -/
def slice (m : Nat) (y : Int) : Int := max 0 (min (m - 1) ((y + m) / 2))

theorem slice_nearest (m : Nat) (y k : Int) (hm : 0 < m) (h0 : 0 ≤ k) (hk : k < m) :
    (y - (2 * slice m y + 1 - m)).natAbs ≤ (y - (2 * k + 1 - m)).natAbs := by
  unfold slice
  omega

theorem lattice_label (w i q i' q' : Nat) (hq : q < w) (hq' : q' < w)
    (h : i * w + q = i' * w + q') : i = i' ∧ q = q' := by
  have a := congrArg (· % w) h
  have b := congrArg (· / w) h
  have p : 0 < w := by omega
  simp only [Nat.mul_add_mod_self_right, Nat.mod_eq_of_lt hq, Nat.mod_eq_of_lt hq'] at a
  rw [Nat.mul_comm i, Nat.mul_comm i', Nat.mul_add_div p, Nat.mul_add_div p,
    Nat.div_eq_of_lt hq, Nat.div_eq_of_lt hq'] at b
  exact ⟨by simpa using b, a⟩

theorem cross_count (k : Nat) : (6 * 2 ^ k) ^ 2 - 4 * (2 ^ k) ^ 2 = 2 ^ (2 * k + 5) := by
  have e : 2 ^ (2 * k + 5) = 32 * (2 ^ k * 2 ^ k) := by
    rw [Nat.pow_add, Nat.two_mul, Nat.pow_add, Nat.mul_comm]
  have s : (6 * 2 ^ k) ^ 2 = 36 * (2 ^ k * 2 ^ k) := by
    rw [Nat.pow_two, Nat.mul_mul_mul_comm]
  rw [e, s, Nat.pow_two]
  omega

/-- The I and Q symbols of OQPSK at a half-symbol tick: I changes at even ticks, Q at odd. -/
def offsetPair (i q : Nat → Bool) (tick : Nat) : Bool × Bool := (i (tick / 2), q ((tick + 1) / 2))

theorem offset_changes_one (i q : Nat → Bool) (t : Nat) :
    (offsetPair i q (t + 1)).1 = (offsetPair i q t).1 ∨
      (offsetPair i q (t + 1)).2 = (offsetPair i q t).2 := by
  unfold offsetPair
  rcases Nat.mod_two_eq_zero_or_one t with h | h
  · left; rw [show (t + 1) / 2 = t / 2 by omega]
  · right; rw [show (t + 1 + 1) / 2 = (t + 1) / 2 by omega]

theorem pulse_read (step v jitter : Nat) (hj : 2 * jitter < step) :
    (v * step + jitter + step / 2) / step = v ∧
      (0 < v → (v * step - jitter + step / 2) / step = v) := by
  have p : 0 < step := by omega
  constructor
  · rw [Nat.add_assoc, Nat.mul_comm, Nat.mul_add_div p, Nat.div_eq_of_lt (by omega)]
    rfl
  · intro hv
    obtain ⟨u, rfl⟩ : ∃ u, v = u + 1 := ⟨v - 1, by omega⟩
    rw [Nat.succ_mul, show u * step + step - jitter + step / 2 = step * u + (step - jitter + step / 2)
      by rw [Nat.mul_comm]; omega, Nat.mul_add_div p]
    have : (step - jitter + step / 2) / step = 1 := by
      apply Nat.div_eq_of_lt_le <;> omega
    rw [this]

/-- The sum over a code of received chip times code chip. -/
def despread (code sent : List Int) : Int := (List.zipWith (· * ·) code sent).sum

theorem despread_spread (code : List Int) (b : Int) (h : ∀ c ∈ code, c * c = 1) :
    despread code (code.map (· * b)) = code.length * b := by
  induction code with
  | nil => simp [despread]
  | cons c cs ih =>
    have hc := h c (by simp)
    have := ih (fun x hx => h x (by simp [hx]))
    simp only [despread, List.map_cons, List.zipWith_cons_cons, List.sum_cons, List.length_cons] at *
    rw [this, ← Int.mul_assoc, hc, Int.natCast_succ, Int.add_mul, Int.one_mul, Int.add_comm]

theorem subcarrier_wiped (code sub : Int) (h : sub * sub = 1) : code * sub * sub = code := by
  rw [Int.mul_assoc, h, Int.mul_one]

theorem chirp_step (N s n : Nat) :
    ((n + 1) * (n + 1 + 2 * s) - (n + 1) * (n + 1)) % (2 * N) =
      ((n * (n + 2 * s) - n * n) + 2 * s) % (2 * N) := by
  have e : ∀ m, m * (m + 2 * s) - m * m = m * (2 * s) := fun m => by
    rw [Nat.mul_add]; omega
  rw [e, e, Nat.succ_mul]

theorem phase_states (q h last a : Nat) (hq : 0 < q) : encode (2 * q) last (h * a) < 2 * q :=
  Nat.mod_lt _ (by omega)

/-- A block of `N` samples with its last `L` in front. -/
def prefixed {α : Type} (N L : Nat) (x : Nat → α) (i : Nat) : α := x ((i + (N - L)) % N)

theorem prefix_circular {α : Type} [Lean.Grind.CommRing α] (N L k : Nat) (x h : Nat → α)
    (hL : L ≤ N) :
    ((List.range (L + 1)).map fun j => h j * prefixed N L x (L + k - j)).foldr (· + ·) 0 =
      ((List.range (L + 1)).map fun j => h j * x ((k + N - j) % N)).foldr (· + ·) 0 := by
  congr 1
  apply List.map_congr_left
  intro j hj
  have : j < L + 1 := List.mem_range.mp hj
  unfold prefixed
  rw [show L + k - j + (N - L) = k + N - j by omega]

/-- A setting told to a live receiver (`Stream::set`): taken if it may be, else all stays. -/
def set (takes : Nat → Int → Bool) (now : Nat → Int) (request : Nat × Int) : Nat → Int :=
  if takes request.1 request.2 then fun i => if i = request.1 then request.2 else now i else now

theorem set_refused (takes : Nat → Int → Bool) (now : Nat → Int) (r : Nat × Int)
    (h : takes r.1 r.2 = false) : set takes now r = now := by
  simp [set, h]

theorem set_sound (takes : Nat → Int → Bool) (requests : List (Nat × Int)) :
    ∀ now : Nat → Int, (∀ i, takes i (now i) = true) →
      ∀ i, takes i (requests.foldl (set takes) now i) = true := by
  induction requests with
  | nil => intro now h i; exact h i
  | cons r rest ih =>
    intro now h
    refine ih (set takes now r) fun i => ?_
    unfold set
    split
    · next ok =>
      by_cases e : i = r.1
      · simp only [e, ite_true]; exact ok
      · simp only [e, ite_false]; exact h i
    · exact h i

/-! ## The square table of the reference script, and its cases -/

/-- The three folds of `algorithm.rhai`: enough for labels of up to 8 bits. -/
def levelOf (g : Nat) : Nat :=
  let a := g ^^^ (g >>> 1)
  let b := a ^^^ (a >>> 2)
  b ^^^ (b >>> 4)

theorem level_of_gray : ∀ n < 256, levelOf (grayNat n) = n := by decide +kernel

/-- The coordinate of level `l` of `m`; neighbours are 2 apart. -/
def coordinate (m l : Nat) : Int := 2 * (l : Int) + 1 - m

theorem coordinate_odd (k l : Nat) : coordinate (2 * k) l % 2 = 1 := by
  unfold coordinate
  omega

/-- The level read for a value in hundredths. -/
def readLevel (m : Nat) (y : Int) : Nat := (max 0 (min ((m : Int) - 1) ((y + 100 * m) / 200)) : Int).toNat

theorem read_nearest (m l : Nat) (y : Int) (hl : l < m) :
    (y - 100 * coordinate m (readLevel m y)).natAbs ≤ (y - 100 * coordinate m l).natAbs := by
  unfold coordinate readLevel
  omega

theorem read_back (m l : Nat) (push : Int) (hl : l < m) (lo : -100 < push) (hi : push < 100) :
    readLevel m (100 * coordinate m l + push) = l := by
  unfold coordinate readLevel
  omega

/-- The levels a message names, `k` bits each: across, up, across, up. -/
def levelsOf (k : Nat) : Nat → List Nat → List Nat
  | 0, _ => []
  | fuel + 1, bits =>
    if bits.isEmpty then []
    else levelOf ((bits.take k).foldl (fun n b => 2 * n + b) 0) :: levelsOf k fuel (bits.drop k)

/-- What is read for them, the pushes taking turns. -/
def readAll (m : Nat) (push next : Int) : List Nat → List Nat
  | [] => []
  | l :: rest => readLevel m (100 * coordinate m l + push) :: readAll m next push rest

/-- The `k` bits of the Gray label of a level, the most significant first. -/
def bitsOf (k l : Nat) : List Nat := (List.range k).map fun j => grayNat l / 2 ^ (k - 1 - j) % 2

/-- What a case states: the size of the table, the mean energy of its points, the bits read wrong,
and the last point sent. -/
def Answers (k : Nat) (bits : List Nat) (pushI pushQ : Int) (levels energy wrong : Nat)
    (lastI lastQ : Int) : Prop :=
  let sent := levelsOf k bits.length bits
  let received := (readAll (2 ^ k) pushI pushQ sent).flatMap (bitsOf k)
  levels = 2 ^ k ∧
    (energy * levels : Int) = 2 * ((List.range levels).map fun l => coordinate levels l ^ 2).sum ∧
    received.length = bits.length ∧
    wrong = ((bits.zip received).filter fun p => p.1 != p.2).length ∧
    (sent.drop (sent.length - 2)).map (coordinate levels) = [lastI, lastQ]

instance (k : Nat) (bits : List Nat) (pushI pushQ : Int) (levels energy wrong : Nat)
    (lastI lastQ : Int) : Decidable (Answers k bits pushI pushQ levels energy wrong lastI lastQ) := by
  unfold Answers
  infer_instance

example : Answers 1 [0, 1] 0 0 2 2 0 (-1) 1 := by decide +kernel

end Algoglyph.Modulation
