/-!
# The arithmetic of a Mode S reader, in Lean 4

What the reader of `crates/algoglyph-kernels/src/dsp/squitter/` stands on, in Lean 4 core (no
Mathlib): the CRC-24 of a frame, on bits (`parity.rs`); Gillham's code of a height, on the 13-bit
field (`altitude.rs`); and the zones of compact position reporting, on integers (`cpr.rs`).

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `published_values`: the definitions here give the published values of "The 1090 Megahertz Riddle":
  a squitter's parity holds, a reply's address is 4CA7E8, and a pair lies in zones 8 of 60 and of 59.
- `crc_xor`: the CRC-24 of the xor of two messages of one length is the xor of theirs.
- `syndrome_xor`: so is the syndrome of a frame: what damage adds depends on the damage alone.
- `reply_address`: a reply whose parity field is its CRC mixed with an address leaves exactly that
  address as its syndrome.
- `reply_damaged`: damaged, it leaves the address mixed with the syndrome of the damage.
- `wrong_data_bit`, `wrong_parity_bit`: one wrong bit, wherever it stands in a frame of any length,
  leaves a syndrome that is not zero.
- `odd_damage`: any odd number of wrong bits does, in a frame of any length.
- `wrong_bits_differ`: the 112 places of one wrong bit in a long frame leave 112 different
  syndromes, so the place read from one is the only place.
- `gillham_decodes`: each of the 1280 heights from -1200 to 126,700 ft in steps of 100 has a code
  that decodes to it.
- `gillham_unique`: a 13-bit field with neither M nor Q set that decodes to a height is that
  height's code, and the height is one of the 1280.
- `gillham_neighbours`: the codes of two heights 100 ft apart differ in exactly one bit.
- `zones_recovered`: from the 17-bit parts of an even report (n zones a turn) and an odd one
  (n - 1), the decoder's rounding finds both zones, whenever the two places lie less than half of
  1 / (n (n - 1)) of a turn apart. With n = 60 this is latitude, with n the zones of a latitude
  longitude; the turn is 360 degrees in the air and 90 on the ground.
- `near_zones_are_the_only_ones`: two pairs of zones that both lay the two places that near are the
  same zones, which is what `fn check` of `algorithm.rhai` tests of a result's zones.
- `one_place_recovered`: two reports of one place, each rounded to 17 bits, always lie that near,
  for 2 to 60 zones: an aircraft that has not moved decodes to its zones wherever it is.

Not proved:
- That `algorithm.rhai` or the Rust reader computes these: the definitions follow both by hand, and
  no proof connects them. The script finds the zones in integers as `index` does, but reads a
  squitter's 12-bit height, the 13 bits here without M; Rust takes the CRC by a table of bytes and
  the zones in 64-bit floating point. Tests hold each to published frames, not to Lean.
- `longitude_zones`, the number of longitude zones at a latitude: a formula of cosines, which Lean
  core does not have. `zones_recovered` takes the number as given and the same for both reports.
- The position on the ground from one report beside a known place, the choice among the eight places
  a pair fits there, and that no aircraft moves too far within the 10 s a pair may be apart.
- Anything of two or more wrong bits beyond `odd_damage`, and that a wrong bit was the damage: a
  repair believes one wrong bit over many. Nothing here is about the signal or its noise.
-/

namespace Algoglyph.ModeS

/-! ## The CRC-24 -/

/-- The generator without its x^24. -/
def generator : BitVec 24 := 0xFFF409#24

/-- One bit of a message into the remainder. -/
def step (s : BitVec 24) (b : Bool) : BitVec 24 :=
  (s <<< 1) ^^^ (if s.msb ^^ b then generator else 0#24)

/-- The remainder after a message, first bit first. -/
def crc (s : BitVec 24) (bits : List Bool) : BitVec 24 := bits.foldl step s

/-- The parity a frame carries against the one its data gives. -/
def syndrome (data : List Bool) (parity : BitVec 24) : BitVec 24 := crc 0#24 data ^^^ parity

/-- Two messages of one length, bit by bit. -/
def mix (u v : List Bool) : List Bool := List.zipWith Bool.xor u v

theorem twice_is_none (g v : BitVec 24) : g ^^^ (g ^^^ v) = v := by
  rw [← BitVec.xor_assoc, BitVec.xor_self, BitVec.zero_xor]

theorem step_xor (s t : BitVec 24) (a b : Bool) :
    step (s ^^^ t) (a ^^ b) = step s a ^^^ step t b := by
  unfold step
  rw [BitVec.shiftLeft_xor_distrib, BitVec.msb_xor]
  generalize s <<< 1 = u
  generalize t <<< 1 = v
  have both : u ^^^ generator ^^^ (v ^^^ generator) = u ^^^ v := by
    rw [show u ^^^ generator ^^^ (v ^^^ generator) = generator ^^^ (generator ^^^ (u ^^^ v)) by ac_rfl,
      twice_is_none]
  cases s.msb <;> cases t.msb <;> cases a <;> cases b <;> simp [both] <;> ac_rfl

theorem crc_from_xor (u v : List Bool) (h : u.length = v.length) (s t : BitVec 24) :
    crc (s ^^^ t) (mix u v) = crc s u ^^^ crc t v := by
  induction u generalizing v s t with
  | nil => cases v with
    | nil => rfl
    | cons _ _ => simp at h
  | cons a u ih => cases v with
    | nil => simp at h
    | cons b v =>
      have := ih v (by simpa using h) (step s a) (step t b)
      rw [← step_xor] at this
      exact this

theorem crc_xor (u v : List Bool) (h : u.length = v.length) :
    crc 0#24 (mix u v) = crc 0#24 u ^^^ crc 0#24 v := by
  simpa using crc_from_xor u v h 0#24 0#24

theorem syndrome_xor (d e : List Bool) (h : d.length = e.length) (p q : BitVec 24) :
    syndrome (mix d e) (p ^^^ q) = syndrome d p ^^^ syndrome e q := by
  unfold syndrome
  rw [crc_xor d e h]
  ac_rfl

theorem reply_address (data : List Bool) (address : BitVec 24) :
    syndrome data (crc 0#24 data ^^^ address) = address := by
  unfold syndrome
  rw [← BitVec.xor_assoc, BitVec.xor_self, BitVec.zero_xor]

theorem reply_damaged (data e : List Bool) (h : data.length = e.length) (address q : BitVec 24) :
    syndrome (mix data e) (crc 0#24 data ^^^ address ^^^ q) = address ^^^ syndrome e q := by
  rw [syndrome_xor data e h, reply_address]

/-- Whether a remainder has an odd number of ones. -/
def odd (v : BitVec 24) : Bool :=
  (List.range 24).foldr (fun i p => v.getLsbD i ^^ p) false

/-- Whether a message has. -/
def oddBits (bits : List Bool) : Bool := bits.foldr Bool.xor false

theorem odd_xor (s t : BitVec 24) : odd (s ^^^ t) = (odd s ^^ odd t) := by
  unfold odd
  generalize List.range 24 = l
  induction l with
  | nil => rfl
  | cons i l ih =>
    rw [List.foldr_cons, List.foldr_cons, List.foldr_cons, ih, BitVec.getLsbD_xor]
    generalize List.foldr (fun i p => s.getLsbD i ^^ p) false l = u
    generalize List.foldr (fun i p => t.getLsbD i ^^ p) false l = v
    cases s.getLsbD i <;> cases t.getLsbD i <;> cases u <;> cases v <;> rfl

theorem odd_shift (s : BitVec 24) : (odd (s <<< 1) ^^ s.getLsbD 23) = odd s := by
  unfold odd
  simp only [List.range, List.range.loop, List.foldr, BitVec.getLsbD_shiftLeft]
  simp only [Nat.lt_irrefl, Nat.reduceLT, Nat.reduceSub, decide_true, decide_false, Bool.true_and,
    Bool.not_true, Bool.not_false, Bool.false_and, Bool.false_bne, Bool.bne_false]
  ac_rfl

theorem odd_step (s : BitVec 24) (b : Bool) : odd (step s b) = (odd s ^^ b) := by
  have m : s.msb = s.getLsbD 23 := by simp [BitVec.msb_eq_getLsbD_last]
  have g : odd (if s.msb ^^ b then generator else 0#24) = (s.msb ^^ b) := by
    cases (s.msb ^^ b) <;> decide
  unfold step
  rw [odd_xor, g, m, ← odd_shift s]
  ac_rfl

theorem odd_crc (bits : List Bool) (s : BitVec 24) : odd (crc s bits) = (odd s ^^ oddBits bits) := by
  induction bits generalizing s with
  | nil => simp [crc, oddBits]
  | cons b bits ih =>
    have := ih (step s b)
    rw [odd_step] at this
    simpa [crc, oddBits] using this

theorem odd_damage (e : List Bool) (q : BitVec 24) (h : (oddBits e ^^ odd q) = true) :
    syndrome e q ≠ 0#24 := by
  intro z
  have : odd (syndrome e q) = true := by
    unfold syndrome
    rw [odd_xor, odd_crc]
    simpa [show odd 0#24 = false by decide] using h
  rw [z] at this
  exact absurd this (by decide)

/-- `before` right bits, a wrong one, `after` right ones. -/
def wrongAt (before after : Nat) : List Bool :=
  List.replicate before false ++ true :: List.replicate after false

theorem oddBits_right (n : Nat) (l : List Bool) : oddBits (List.replicate n false ++ l) = oddBits l := by
  induction n with
  | zero => rfl
  | succ n ih => simpa [List.replicate_succ, oddBits] using ih

theorem wrong_data_bit (before after : Nat) : syndrome (wrongAt before after) 0#24 ≠ 0#24 := by
  apply odd_damage
  have r := oddBits_right after []
  rw [List.append_nil] at r
  rw [wrongAt, oddBits_right]
  show (Bool.xor true (oddBits (List.replicate after false)) ^^ odd 0#24) = true
  rw [r]
  decide

theorem wrong_parity_bit (n : Nat) (i : Fin 24) :
    syndrome (List.replicate n false) (BitVec.twoPow 24 i) ≠ 0#24 := by
  apply odd_damage
  have r := oddBits_right n []
  rw [List.append_nil] at r
  rw [r]
  revert i
  decide

/-- The syndromes of one wrong bit in a long frame: in its 88 bits of data, then in its parity. -/
def wrongBits : List Nat :=
  (List.range 88).map (fun i => (syndrome (wrongAt i (87 - i)) 0#24).toNat) ++
    (List.range 24).map (fun i => (syndrome (List.replicate 88 false) (BitVec.twoPow 24 i)).toNat)

theorem wrong_bits_differ : wrongBits.length = 112 ∧ wrongBits.Nodup := by decide +kernel

/-! ## Gillham's code -/

/-- The bits of `code` at these places, the first the highest. -/
def gather (code : Nat) (places : List Nat) : Nat :=
  places.foldl (fun v p => 2 * v + (code >>> p) % 2) 0

/-- The bits of `v`, the lowest to the last of these places. -/
def scatter (v : Nat) (places : List Nat) : Nat :=
  (places.foldr (fun p (r : Nat × Nat) => (r.1 / 2, r.2 + (r.1 % 2) <<< p)) (v, 0)).2

/-- D2 D4 A1 A2 A4 B1 B2 B4 in C1 A1 C2 A2 C4 A4 M B1 Q B2 D2 B4 D4: steps of 500 ft. -/
def fivesAt : List Nat := [2, 0, 11, 9, 7, 5, 3, 1]
/-- C1 C2 C4: steps of 100 ft within one. -/
def onesAt : List Nat := [12, 10, 8]

/-- A Gray code of eight bits or fewer as a number. -/
def plain (gray : Nat) : Nat := (List.range 8).foldl (fun v k => v ^^^ (gray >>> k)) 0

/-- The height a field gives, in feet, as `gillham` in altitude.rs reads it. -/
def height (code : Nat) : Option Int :=
  let fives := plain (gather code fivesAt)
  let ones := match plain (gather code onesAt) with
    | 1 => 1 | 2 => 2 | 3 => 3 | 4 => 4 | 7 => 5 | _ => 0
  if ones = 0 then none
  else
    let ones := if fives % 2 = 1 then 6 - ones else ones
    some (500 * (fives : Int) + 100 * (ones : Int) - 1300)

/-- The field of the height 100 k - 1200 ft. -/
def codeOf (k : Nat) : Nat :=
  let fives := k / 5
  let ones := if fives % 2 = 1 then 5 - k % 5 else k % 5 + 1
  let ones := if ones = 5 then 7 else ones
  scatter (fives ^^^ (fives / 2)) fivesAt + scatter (ones ^^^ (ones / 2)) onesAt

theorem gillham_decodes : ∀ k < 1280, height (codeOf k) = some (100 * (k : Int) - 1200) := by
  decide +kernel

/-- Whether a field that decodes to a height is that height's code. -/
def isItsCode (code : Nat) : Bool :=
  match height code with
  | none => true
  | some h =>
    let k := ((h + 1200) / 100).toNat
    decide (k < 1280) && codeOf k == code && (h == 100 * (k : Int) - 1200)

theorem fields_are_their_codes : ∀ a < 64, ∀ b < 128,
    (128 * a + b) &&& 0x50 = 0 → isItsCode (128 * a + b) = true := by
  decide +kernel

/-- Bit 6 is M, metres; bit 4 is Q, steps of 25 ft: with either the field is no Gillham code. -/
theorem gillham_unique (code : Nat) (field : code < 8192) (mq : code &&& 0x50 = 0) (h : Int)
    (reads : height code = some h) : ∃ k : Nat, k < 1280 ∧ h = 100 * (k : Int) - 1200 ∧ codeOf k = code := by
  have all := fields_are_their_codes (code / 128) (by omega) (code % 128) (by omega)
  rw [Nat.div_add_mod] at all
  have := all mq
  simp only [isItsCode, reads, Bool.and_eq_true, decide_eq_true_eq, beq_iff_eq] at this
  exact ⟨_, this.1.1, this.2, this.1.2⟩

theorem gillham_neighbours : ∀ k < 1279, ∃ p < 13, codeOf k ^^^ codeOf (k + 1) = 2 ^ p := by
  decide +kernel

/-! ## Compact position reporting

A place is a part of a turn. An even report divides the turn into `n` zones and an odd one into
`n - 1`; each sends its place within its zone as a number of 17 bits, `a` and `b`, and not the zones
`i` and `j`. -/

/-- The parts of a zone. -/
abbrev parts : Int := 131072

/-- The decoder's index: `floor (a / 2^17 * (n - 1) - b / 2^17 * n + 1 / 2)`. -/
def index (n a b : Int) : Int := ((n - 1) * a - n * b + parts / 2) / parts

theorem zones_recovered (n i j a b : Int)
    (near : -(parts / 2) ≤ (n - 1) * (parts * i + a) - n * (parts * j + b))
    (near' : (n - 1) * (parts * i + a) - n * (parts * j + b) < parts / 2) :
    index n a b % n = i % n ∧ index n a b % (n - 1) = j % (n - 1) := by
  have split : (n - 1) * (parts * i + a) - n * (parts * j + b)
      = parts * ((n - 1) * i - n * j) + ((n - 1) * a - n * b) := by grind
  have found : index n a b = n * j - (n - 1) * i := by
    unfold index
    generalize (n - 1) * a - n * b = e at *
    have : n * j - (n - 1) * i = -((n - 1) * i - n * j) := by omega
    rw [this]
    generalize (n - 1) * i - n * j = z at *
    simp only [parts] at *
    omega
  constructor
  · rw [found, show n * j - (n - 1) * i = i + n * (j - i) by grind, Int.add_mul_emod_self_left]
  · rw [found, show n * j - (n - 1) * i = j + (n - 1) * (j - i) by grind, Int.add_mul_emod_self_left]

theorem near_zones_are_the_only_ones (n i j i' j' a b : Int)
    (h1 : -(parts / 2) ≤ (n - 1) * (parts * i + a) - n * (parts * j + b))
    (h2 : (n - 1) * (parts * i + a) - n * (parts * j + b) < parts / 2)
    (h1' : -(parts / 2) ≤ (n - 1) * (parts * i' + a) - n * (parts * j' + b))
    (h2' : (n - 1) * (parts * i' + a) - n * (parts * j' + b) < parts / 2) :
    i % n = i' % n ∧ j % (n - 1) = j' % (n - 1) := by
  have p := zones_recovered n i j a b h1 h2
  have q := zones_recovered n i' j' a b h1' h2'
  exact ⟨p.1.symm.trans q.1, p.2.symm.trans q.2⟩

/-- `y` is `zones * 2^17 * x / d` rounded to the nearest: the place `x / d` of a turn as a report
gives it, its zone and all. -/
def reported (zones x d y : Int) : Prop :=
  2 * (zones * parts * x) - d < 2 * (d * y) ∧ 2 * (d * y) ≤ 2 * (zones * parts * x) + d

theorem one_place_recovered (n x d y z : Int) (hd : 0 < d) (h2 : 2 ≤ n) (h60 : n ≤ 60)
    (even : reported n x d y) (odd : reported (n - 1) x d z) :
    index n (y % parts) (z % parts) % n = (y / parts) % n ∧
      index n (y % parts) (z % parts) % (n - 1) = (z / parts) % (n - 1) := by
  have near : -60 ≤ (n - 1) * y - n * z ∧ (n - 1) * y - n * z ≤ 60 := by
    obtain ⟨e1, e2⟩ := even
    obtain ⟨o1, o2⟩ := odd
    have a1 := Int.mul_le_mul_of_nonneg_left (Int.le_of_lt e1) (show 0 ≤ n - 1 by omega)
    have a2 := Int.mul_le_mul_of_nonneg_left e2 (show 0 ≤ n - 1 by omega)
    have b1 := Int.mul_le_mul_of_nonneg_left (Int.le_of_lt o1) (show 0 ≤ n by omega)
    have b2 := Int.mul_le_mul_of_nonneg_left o2 (show 0 ≤ n by omega)
    have wide : n * d ≤ 60 * d := Int.mul_le_mul_of_nonneg_right h60 (Int.le_of_lt hd)
    have lo : d * (-60) ≤ d * ((n - 1) * y - n * z) := by grind
    have hi : d * ((n - 1) * y - n * z) ≤ d * 60 := by grind
    exact ⟨Int.le_of_mul_le_mul_left lo hd, Int.le_of_mul_le_mul_left hi hd⟩
  have hy := Int.mul_ediv_add_emod y parts
  have hz := Int.mul_ediv_add_emod z parts
  apply zones_recovered
  · rw [hy, hz]; simp only [parts]; omega
  · rw [hy, hz]; simp only [parts]; omega

/-! ## The published values -/

/-- The `n` bits of a number, the first the highest. -/
def bits (n v : Nat) : List Bool := (List.range n).map (fun i => v.testBit (n - 1 - i))

theorem published_values :
    syndrome (bits 88 0x8D4840D6202CC371C32CE0) 0x576098#24 = 0#24 ∧
      syndrome (bits 32 0x20001718) 0x06A983#24 = 0x4CA7E8#24 ∧
      index 60 93000 74158 % 60 = 8 ∧ index 60 93000 74158 % 59 = 8 := by decide +kernel

end Algoglyph.ModeS
