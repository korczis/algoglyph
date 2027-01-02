/-!
# The arithmetic of a Mode S reader, in Lean 4

What the reader of `crates/algoglyph-kernels/src/dsp/squitter/` stands on, in Lean 4 core (no
Mathlib): the CRC-24 of a frame, on bits (`parity.rs`); Gillham's code of a height, on the 13-bit
field (`altitude.rs`); and the zones of compact position reporting, on integers (`cpr.rs`).

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `published_values`: the definitions here give the published values of "The 1090 Megahertz Riddle":
  a squitter's parity holds, a reply's address is 4CA7E8, and a pair lies in zones 8 of 60 and of 59.
- `published_pair_decodes`: from the 112 bits of each frame of that pair, both parities hold, both
  name one aircraft at 38,000 ft, one report is even and one odd, and their zones pass `near`.
- `crc_xor`: the CRC-24 of the xor of two messages of one length is the xor of theirs.
- `syndrome_xor`: so is the syndrome of a frame: what damage adds to it depends on the damage alone, and what a
  damaged frame leaves does where the frame sent left zero.
- `reply_address`: a reply whose parity field is its CRC mixed with an address leaves exactly that
  address as its syndrome.
- `reply_accepted_iff`: a reply is taken exactly when its format is one of the six and its length that
  format's, its bits are sure, nothing in it was mended, and its syndrome is an address that is believed;
  `reply_is_read`: undamaged, that is the address it was sent from.
- `believed_was_named`, `accepted_reply_has_recent_valid_frame`: whatever frames came, an address is
  believed, and a reply taken for it, only when at most 60 s before a frame of format 11, 17 or 18 of the
  right length named it in its own 24 bits, its parity whole with nothing mended, addressed to no
  interrogator and with control field 0 in format 18. Replies, repaired frames, answers to one
  interrogator and stations on the ground that tell of an aircraft never count as one.
- `received_believed_iff_recent_proof`: after the last such frame the address is believed for 60 s and no
  longer, as long as the frames taken meanwhile are of fewer other addresses than the table has rows (512).
- `interrogated_accepted_iff`: an answer to one interrogator is taken exactly for an address that has a row,
  though nobody may have proved it for a minute; it proves nothing itself.
- `admitted_airborne_report_iff`: exactly which frames bring a position from the air, and which one. These are
  the Rust reader's: format 18 and the heights from satellites (types 20 to 22) are among them. The script
  and the plate take less, only format 17 with types 9 to 18.
- `paired_reports_are_fresh`: a pair is made only of an even and an odd report of one address, at most
  10 s apart, and one of the two is the report that just came. `received_pair_is_latest`: it is made, under
  the same bound on the others, exactly when the last report of the other kind is that young.
- `dropped_report_stale_iff`: of reports that take turns, a lost one leaves the next without a partner exactly
  when they come 4 s or more apart, in whole seconds: the README's four seconds.
- `reply_damaged`: a damaged reply leaves the address mixed with the syndrome of the damage.
- `wrong_data_bit`, `wrong_parity_bit`: one wrong bit, wherever it stands in a frame of any length,
  leaves a syndrome of its own, the error's, that is not zero. In a reply it is mixed with the address.
- `odd_damage`: any odd number of wrong bits does, in a frame of any length.
- `wrong_bits_differ`: the 112 places of one wrong bit in a long frame leave 112 different
  syndromes, so the place read from one is the only place.
- `repair_restores`: for a whole long frame with any one bit wrong, the search of `locate`, as parity.rs does it,
  finds that bit, counted from the first sent, and turning it back gives the frame that was sent.
- `even_damage_is_not_located`: after any even number of wrong bits that search finds none.
- `single_lookup_eq_locate`: the plate's table of syndromes finds the same bit as that search, or none, for
  every syndrome.
- `two_bit_damage_rejected`: a whole long frame with any two bits wrong is neither whole nor mended: its
  syndrome is not zero, and that search finds no bit to turn.
  `two_bit_damage_refused_if_still_squitter`: so it is refused when its format still reads 17 or 18.
  When the damage makes it read as a reply, a long one (16, 20, 21) or a short one (0, 5), whose parity
  the receiver then takes from the first 56 bits, only the rule for replies stands in its way.
- `gillham_decodes`: each of the 1280 heights from -1200 to 126,700 ft in steps of 100 has a code
  that decodes to it.
- `gillham_fields`: each of these codes fits its 13 bits with neither M nor Q set.
- `gillham_unique`: a 13-bit field with neither M nor Q set that decodes to a height is that
  height's code, and the height is one of the 1280.
- `gillham_neighbours`: the codes of two heights 100 ft apart differ in exactly one bit.
- `zones_recovered`: from the 17-bit parts of an even report (n zones a turn) and an odd one
  (n - 1), the decoder's rounding finds both zones, whenever the two places lie less than half of
  1 / (n (n - 1)) of a turn apart. With n = 60 this is latitude, with n the zones of a latitude
  longitude; the turn is 360 degrees in the air and 90 on the ground.
- `near_zones_are_the_only_ones`: two pairs of zones that both lay the two places that near are the
  same zones, whole turns aside.
- `near_iff_decoded_zones`: round the turn, as `fn near` of `algorithm.rhai` asks it, zones in range
  pass exactly when they are the ones the decoder finds, for every n from 2. With one zone a turn
  there is nothing to find, and the script does not ask.
- `one_place_recovered`: two reports of one place, each rounded to 17 bits, always lie that near,
  for 2 to 60 zones: an aircraft that has not moved decodes to its zones, where both reports have the
  same number of zones.
- `moving_reports_recovered`: so do two reports of two places, as long as these lie at most
  (2^16 - n) / (n (n - 1) 2^17) of a turn apart; the n is what the two roundings can add.
- `fix_within_half_a_step`, `moving_fix`: with its zone found, a report decodes to what was sent, whole
  turns aside, to half a step of 17 bits in a zone, even or odd; `half_a_step_of_latitude`: that is
  under 2.59 m of latitude on the plate's Earth, a ball of radius 6,371,008.8 m.
- `axis_within`: so in micrometres, the shorter way round a circle of so many: a decoded coordinate is off by
  no more than half a step of the report that came last.
- `decoded_track_mean_below_five`: for any track, at least one fix long, each fix of which satisfies `Fix.Good`
  (its places are rounded to 17 bits and lie within that bound, which is assumed of each and proved of none; no
  frame and no parity is in it):
  the places the decoder's own index gives lie on the mean less than 5 m from those sent (each at most
  3.77 m), where half a step of longitude is at most 2.731 m. That is the README's figure, a hypothesis here.

Not proved:
- That `algorithm.rhai` or the Rust reader computes these: the definitions follow both by hand, and
  no proof connects them. The script finds the zones in integers as `index` does, but reads a
  squitter's 12-bit height, the 13 bits here without M; Rust finds them in integers too, and takes the CRC by
  a table of bytes. Both make degrees of the whole numbers in 64-bit floating point. Tests hold each to
  published frames, not to Lean.
- `longitude_zones`, the number of longitude zones at a latitude: a formula of cosines, which Lean
  core does not have. The theorems take the number as given and the same for both reports. Where two
  reports of one place round to latitudes on two sides of a change of that number, the reader gives no
  position, and that is not here.
- That half a step of longitude is at most 2.731 m on the plate's track, which depends on that cosine;
  that the flat sum of squares is the distance on the Earth; the sign of an angle, that half a turn is -180
  degrees and the last quarter of a latitude the south: a place is here a part of a turn counted from 0.
- The position on the ground from one report beside a known place, the choice among the eight places
  a pair fits there, and that no aircraft moves too far within the 10 s a pair may be apart.
- When a receiver repairs a frame: here it comes with its bit turned already, and a word that it was. It is
  taken when its format is 17 or 18, its length that format's and its parity whole, and proves nothing. That
  the turned bit was among the doubtful ones, and that the frame's bits are sure or its address was heard
  whole, is asked by Rust and not here. That a position found lies on the Earth. The plate follows
  one aircraft: it has no table, keeps the last report of each kind, and pairs two only of one address.
- That a reply comes from the aircraft whose address it gives: a damaged one can give that of another
  that is believed (`reply_damaged`), and an address can be sent by anybody.
- Reports from the ground, the coarse ones of a ground station (format 18, control field 3), whose
  bits lie otherwise, and what a frame says besides, are not here.
- The table of aircraft is a list here, the last heard first, and a new address drops the last row; Rust
  keeps the time each was heard and drops the oldest, so the two may drop another one of two heard at
  the same moment. Times are whole microseconds here; Rust keeps seconds as binary fractions and rounds them to
  microseconds where it compares them with a limit. When the
  bits of a reply are sure is a question of the signal: here it is a yes or no that is given.
- That one wrong bit was the damage: three or more, an odd number, can leave the syndrome of one, and
  the repair then makes up a frame. Rust and the plate repair only a bit that was also doubtful on the air.
- Which of a height's codes a frame carries: Gillham's, steps of 25 ft (computed for the published
  pair only), or metres. Nothing here is about the signal or its noise.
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

/-- `damaged_bit` of parity.rs: from the last bit of a long frame to its first, each bit's syndrome being
the one after it times x; the bit whose syndrome this is. -/
def locate (s : BitVec 24) : Option Nat :=
  let rec go (left : BitVec 24) : Nat → Option Nat
    | 0 => none
    | bit + 1 => if left = s then some bit else go (step left false) bit
  go 1#24 112

/-- One wrong bit of a long frame, counted from its first: in the 88 bits of data, or in the parity. -/
def wrongData (bit : Nat) : List Bool :=
  if bit < 88 then wrongAt bit (87 - bit) else List.replicate 88 false

def wrongParity (bit : Nat) : BitVec 24 := if bit < 88 then 0#24 else BitVec.twoPow 24 (111 - bit)

theorem located : ∀ bit < 112, locate (syndrome (wrongData bit) (wrongParity bit)) = some bit ∧
    (wrongData bit).length = 88 := by decide +kernel

/-- The syndrome that bit alone leaves. -/
def oneWrong (bit : Nat) : BitVec 24 := syndrome (wrongData bit) (wrongParity bit)

/-- `SINGLE` of _adsb.ts asked for a syndrome: a map filled bit by bit from the first, so the last that was put
under a syndrome is the one that is found. -/
def lookup (s : BitVec 24) : Option Nat := (List.range 112).reverse.find? (fun bit => oneWrong bit == s)

theorem one_wrong_steps : oneWrong 111 = 1#24 ∧ ∀ bit < 111, step (oneWrong (bit + 1)) false = oneWrong bit := by
  decide +kernel

theorem searched (s : BitVec 24) : ∀ bits ≤ 112, ∀ left : BitVec 24, (0 < bits → left = oneWrong (bits - 1)) →
    locate.go s left bits = (List.range bits).reverse.find? (fun bit => oneWrong bit == s) := by
  intro bits
  induction bits with
  | zero => intro _ left _; rfl
  | succ n ih =>
    intro most left start
    have start := start (by omega)
    rw [Nat.add_sub_cancel] at start
    unfold locate.go
    rw [List.range_succ, List.reverse_append, List.reverse_singleton, List.singleton_append, start]
    by_cases h : oneWrong n = s
    · rw [ite_eq_left h, List.find?_cons_of_pos (p := fun bit => oneWrong bit == s) (by simpa using h)]
    · rw [ite_eq_right h, List.find?_cons_of_neg (p := fun bit => oneWrong bit == s) (by simpa using h)]
      apply ih (by omega)
      intro some_left
      have := one_wrong_steps.2 (n - 1) (by omega)
      rwa [show n - 1 + 1 = n by omega] at this

/-- The plate's table and the search of Rust find the same bit, or none, for every syndrome there is. -/
theorem single_lookup_eq_locate (s : BitVec 24) : lookup s = locate s :=
  (searched s 112 (Nat.le_refl _) 1#24 (fun _ => one_wrong_steps.1.symm)).symm

theorem mix_twice (d e : List Bool) (h : d.length = e.length) : mix (mix d e) e = d := by
  induction d generalizing e with
  | nil => cases e <;> rfl
  | cons a d ih => cases e with
    | nil => simp at h
    | cons b e =>
      have := ih e (by simpa using h)
      simp only [mix, List.zipWith_cons_cons] at this ⊢
      rw [this]
      cases a <;> cases b <;> rfl

/-- Any whole long frame with any one bit wrong: the bit located is that one, and turning it gives the frame back. -/
theorem repair_restores (d : List Bool) (p : BitVec 24) (bit : Nat) (long : d.length = 88)
    (whole : syndrome d p = 0#24) (inside : bit < 112) :
    locate (syndrome (mix d (wrongData bit)) (p ^^^ wrongParity bit)) = some bit ∧
      mix (mix d (wrongData bit)) (wrongData bit) = d ∧ p ^^^ wrongParity bit ^^^ wrongParity bit = p := by
  obtain ⟨found, length⟩ := located bit inside
  have l : d.length = (wrongData bit).length := by rw [long, length]
  refine ⟨?_, mix_twice d _ l, ?_⟩
  · rw [syndrome_xor d _ l, whole, BitVec.zero_xor, found]
  · rw [BitVec.xor_assoc, BitVec.xor_self, BitVec.xor_zero]

theorem located_go_odd (s : BitVec 24) (bits bit : Nat) (left : BitVec 24) (o : odd left = true)
    (h : locate.go s left bits = some bit) : odd s = true := by
  induction bits generalizing left with
  | zero => simp [locate.go] at h
  | succ n ih =>
    unfold locate.go at h
    split at h
    · next e => rw [← e]; exact o
    · exact ih (step left false) (by rw [odd_step, o]; rfl) h

/-- An even number of wrong bits is never taken for one: a repair of two makes nothing up. -/
theorem even_damage_is_not_located (e : List Bool) (q : BitVec 24) (h : (oddBits e ^^ odd q) = false) :
    locate (syndrome e q) = none := by
  cases l : locate (syndrome e q) with
  | none => rfl
  | some bit =>
    have o := located_go_odd _ _ _ _ (by decide) l
    unfold syndrome at o
    rw [odd_xor, odd_crc, show odd 0#24 = false by decide, Bool.false_xor, h] at o
    exact absurd o (by decide)

/-- Two different wrong bits of a whole long frame: it is not whole any more, and no bit is found to turn. -/
theorem two_bit_damage_rejected (d : List Bool) (p : BitVec 24) (i j : Nat) (long : d.length = 88)
    (whole : syndrome d p = 0#24) (hi : i < 112) (hj : j < 112) (differ : i ≠ j) :
    syndrome (mix (mix d (wrongData i)) (wrongData j)) (p ^^^ wrongParity i ^^^ wrongParity j) ≠ 0#24 ∧
      locate (syndrome (mix (mix d (wrongData i)) (wrongData j)) (p ^^^ wrongParity i ^^^ wrongParity j)) = none := by
  obtain ⟨li, ni⟩ := located i hi
  obtain ⟨lj, nj⟩ := located j hj
  have l1 : d.length = (wrongData i).length := by rw [long, ni]
  have l2 : (mix d (wrongData i)).length = (wrongData j).length := by simp [mix, long, ni, nj]
  have both : syndrome (mix (mix d (wrongData i)) (wrongData j)) (p ^^^ wrongParity i ^^^ wrongParity j)
      = syndrome (wrongData i) (wrongParity i) ^^^ syndrome (wrongData j) (wrongParity j) := by
    rw [syndrome_xor _ _ l2, syndrome_xor _ _ l1, whole, BitVec.zero_xor]
  have oi : odd (syndrome (wrongData i) (wrongParity i)) = true := located_go_odd _ _ _ _ (by decide) li
  have oj : odd (syndrome (wrongData j) (wrongParity j)) = true := located_go_odd _ _ _ _ (by decide) lj
  rw [both]
  constructor
  · intro z
    have same := twice_is_none (syndrome (wrongData i) (wrongParity i)) (syndrome (wrongData j) (wrongParity j))
    rw [z, BitVec.xor_zero] at same
    rw [same] at li
    exact differ (Option.some.inj (li.symm.trans lj))
  · cases l : locate (syndrome (wrongData i) (wrongParity i) ^^^ syndrome (wrongData j) (wrongParity j)) with
    | none => rfl
    | some bit =>
      have o := located_go_odd _ _ _ _ (by decide) l
      rw [odd_xor, oi, oj] at o
      exact absurd o (by decide)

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

theorem gillham_fields : ∀ k < 1280, codeOf k < 8192 ∧ codeOf k &&& 0x50 = 0 := by decide +kernel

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

/-- Two reports of two places `x / d` and `x' / d` of a turn, each rounded to 17 bits: where the places
lie at most `(parts / 2 - n) / (n (n - 1) parts)` of a turn apart, the decoder finds both zones. The
`n` taken off is what the two roundings can add. -/
theorem moving_reports_recovered (n x x' d y z : Int) (hd : 0 < d) (h2 : 2 ≤ n)
    (even : reported n x d y) (odd : reported (n - 1) x' d z)
    (ahead : n * (n - 1) * parts * (x - x') ≤ d * (parts / 2 - n))
    (behind : -(d * (parts / 2 - n)) ≤ n * (n - 1) * parts * (x - x')) :
    index n (y % parts) (z % parts) % n = (y / parts) % n ∧
      index n (y % parts) (z % parts) % (n - 1) = (z / parts) % (n - 1) := by
  have near : -(parts / 2) < (n - 1) * y - n * z ∧ (n - 1) * y - n * z < parts / 2 := by
    obtain ⟨e1, e2⟩ := even
    obtain ⟨o1, o2⟩ := odd
    have a1 := Int.mul_le_mul_of_nonneg_left (Int.le_of_lt e1) (show 0 ≤ n - 1 by omega)
    have a2 := Int.mul_le_mul_of_nonneg_left e2 (show 0 ≤ n - 1 by omega)
    have b1 := Int.mul_le_mul_of_nonneg_left (Int.le_of_lt o1) (show 0 ≤ n by omega)
    have b2 := Int.mul_le_mul_of_nonneg_left o2 (show 0 ≤ n by omega)
    have lo : d * (-(2 * (parts / 2)) + 1) ≤ d * (2 * ((n - 1) * y - n * z)) := by grind
    have hi : d * (2 * ((n - 1) * y - n * z)) ≤ d * (2 * (parts / 2) - 1) := by grind
    have lo := Int.le_of_mul_le_mul_left lo hd
    have hi := Int.le_of_mul_le_mul_left hi hd
    constructor <;> omega
  have hy := Int.mul_ediv_add_emod y parts
  have hz := Int.mul_ediv_add_emod z parts
  apply zones_recovered
  · rw [hy, hz]; exact Int.le_of_lt near.1
  · rw [hy, hz]; exact near.2

/-- The place the decoder gives, in parts of a zone from the start of the turn, for a report with `zones`
zones a turn whose zone it found. -/
def fix (zones found part : Int) : Int := parts * (found % zones) + part

/-- A decoded place is the place that was sent, some whole turns off, to half a step of its own report:
`y` is within half a step of `x / d` of a turn, and `fix` differs from `y` by turns alone. -/
theorem fix_within_half_a_step (zones x d y found : Int) (sent : reported zones x d y)
    (right : found % zones = (y / parts) % zones) :
    ∃ turns : Int, fix zones found (y % parts) = y - turns * (zones * parts) ∧
      2 * (d * (fix zones found (y % parts) + turns * (zones * parts))) ≤ 2 * (zones * parts * x) + d ∧
      2 * (zones * parts * x) - d < 2 * (d * (fix zones found (y % parts) + turns * (zones * parts))) := by
  have hy := Int.mul_ediv_add_emod y parts
  have hz := Int.mul_ediv_add_emod (y / parts) zones
  have same : fix zones found (y % parts) = y - (y / parts / zones) * (zones * parts) := by
    unfold fix
    rw [right]
    generalize y / parts / zones = k at *
    generalize (y / parts) % zones = m at *
    generalize y % parts = p at *
    generalize y / parts = q at *
    subst hz
    rw [← hy]
    grind
  refine ⟨y / parts / zones, same, ?_, ?_⟩
  · rw [same, Int.sub_add_cancel]; exact sent.2
  · rw [same, Int.sub_add_cancel]; exact sent.1

/-- Both together, for a flying aircraft: the newest report, whichever it is, is placed to half a step. -/
theorem moving_fix (n x x' d y z : Int) (hd : 0 < d) (h2 : 2 ≤ n)
    (even : reported n x d y) (odd : reported (n - 1) x' d z)
    (ahead : n * (n - 1) * parts * (x - x') ≤ d * (parts / 2 - n))
    (behind : -(d * (parts / 2 - n)) ≤ n * (n - 1) * parts * (x - x')) :
    (∃ turns : Int, fix n (index n (y % parts) (z % parts)) (y % parts) = y - turns * (n * parts)) ∧
      ∃ turns : Int, fix (n - 1) (index n (y % parts) (z % parts)) (z % parts) = z - turns * ((n - 1) * parts) := by
  have zones := moving_reports_recovered n x x' d y z hd h2 even odd ahead behind
  obtain ⟨t, e, _⟩ := fix_within_half_a_step n x d y _ even zones.1
  obtain ⟨u, o, _⟩ := fix_within_half_a_step (n - 1) x' d z _ odd zones.2
  exact ⟨⟨t, e⟩, ⟨u, o⟩⟩

/-- Half a step of latitude is under 2.59 m for 59 and for 60 zones, on the plate's Earth: a ball of radius 6,371,008.8 m, at
most 40,030,229 m around. -/
theorem half_a_step_of_latitude : ∀ zones ∈ [59, 60], 40030229 * 100 < 259 * (2 * zones * 131072) := by
  decide

/-- The mean of errors none of which passes a bound does not pass it, however many frames were lost. -/
theorem mean_within (errors : List Int) (most : Int) (h : ∀ e ∈ errors, e ≤ most) :
    errors.sum ≤ most * errors.length := by
  induction errors with
  | nil => simp
  | cons e es ih =>
    have first := h e (by simp)
    have rest := ih (fun x m => h x (by simp [m]))
    have longer : most * ((e :: es).length : Int) = most * es.length + most := by
      rw [List.length_cons, Int.natCast_add, Int.mul_add]; simp
    rw [longer, List.sum_cons]
    omega

/-- One coordinate of a decoded pair: an even report of the place `x / d` of a turn and an odd one of `x' / d`,
sent as `y` and `z`, and which of them came last. -/
structure Axis where
  n : Int
  x : Int
  x' : Int
  d : Int
  y : Int
  z : Int
  oddLast : Bool

/-- Both reports are rounded to 17 bits, and their places lie as near as `moving_reports_recovered` asks. -/
def Axis.Flies (a : Axis) : Prop :=
  0 < a.d ∧ 2 ≤ a.n ∧ reported a.n a.x a.d a.y ∧ reported (a.n - 1) a.x' a.d a.z ∧
    a.n * (a.n - 1) * parts * (a.x - a.x') ≤ a.d * (parts / 2 - a.n) ∧
    -(a.d * (parts / 2 - a.n)) ≤ a.n * (a.n - 1) * parts * (a.x - a.x')

/-- The steps in a turn of the report that came last, where it was sent from, and where the decoder puts it:
from the 17 bits of each report alone. -/
def Axis.steps (a : Axis) : Int := (if a.oddLast = true then a.n - 1 else a.n) * parts
def Axis.sent (a : Axis) : Int := if a.oddLast = true then a.x' else a.x
def Axis.placed (a : Axis) : Int :=
  if a.oddLast = true then fix (a.n - 1) (index a.n (a.y % parts) (a.z % parts)) (a.z % parts)
  else fix a.n (index a.n (a.y % parts) (a.z % parts)) (a.y % parts)

/-- The way between the place decoded and the place sent, the shorter way round, as a part of the turn: this many of
`d * steps`. -/
def Axis.gap (a : Axis) : Int :=
  let e := (a.d * a.placed - a.steps * a.sent) % (a.d * a.steps)
  if 2 * e ≤ a.d * a.steps then e else a.d * a.steps - e

/-- That way on a circle of `around` micrometres, rounded up to a whole one. -/
def Axis.error (a : Axis) (around : Int) : Int :=
  (around * a.gap + a.d * a.steps - 1) / (a.d * a.steps)

theorem steps_pos (a : Axis) (h2 : 2 ≤ a.n) : 0 < a.steps := by
  unfold Axis.steps
  split <;> simp only [parts] <;> omega

/-- The decoder's place lies within half a step of the place sent. -/
theorem gap_within (a : Axis) (k : a.Flies) : 0 ≤ a.gap ∧ 2 * a.gap ≤ a.d := by
  obtain ⟨hd, h2, even, odd, ahead, behind⟩ := k
  have zones := moving_reports_recovered a.n a.x a.x' a.d a.y a.z hd h2 even odd ahead behind
  have room := steps_pos a h2
  have right : ∃ turns : Int, 2 * (a.d * (a.placed + turns * a.steps)) ≤ 2 * (a.steps * a.sent) + a.d ∧
      2 * (a.steps * a.sent) - a.d < 2 * (a.d * (a.placed + turns * a.steps)) := by
    unfold Axis.placed Axis.steps Axis.sent
    cases a.oddLast with
    | true =>
      obtain ⟨u, _, up, low⟩ := fix_within_half_a_step (a.n - 1) a.x' a.d a.z _ odd zones.2
      exact ⟨u, up, low⟩
    | false =>
      obtain ⟨u, _, up, low⟩ := fix_within_half_a_step a.n a.x a.d a.y _ even zones.1
      exact ⟨u, up, low⟩
  obtain ⟨turns, up, low⟩ := right
  -- the same way with the turns in it, which the remainder takes out
  have wide : a.d * 1 ≤ a.d * a.steps := Int.mul_le_mul_of_nonneg_left (show (1 : Int) ≤ a.steps by omega) (Int.le_of_lt hd)
  have moved : a.d * (a.placed + turns * a.steps) - a.steps * a.sent
      = (a.d * a.placed - a.steps * a.sent) + a.d * a.steps * turns := by grind
  have same : (a.d * (a.placed + turns * a.steps) - a.steps * a.sent) % (a.d * a.steps)
      = (a.d * a.placed - a.steps * a.sent) % (a.d * a.steps) := by
    rw [moved, Int.add_mul_emod_self_left]
  unfold Axis.gap
  simp only
  rw [← same]
  generalize a.d * (a.placed + turns * a.steps) = p at *
  generalize a.steps * a.sent = q at *
  generalize a.d * a.steps = c at *
  by_cases neg : 0 ≤ p - q
  · rw [Int.emod_eq_of_lt neg (by omega)]
    split <;> omega
  · rw [← Int.add_emod_right, Int.emod_eq_of_lt (by omega) (by omega)]
    split <;> omega

/-- The error is no less than the way. -/
theorem error_covers (a : Axis) (h : 0 < a.d * a.steps) (around : Int) :
    around * a.gap ≤ a.error around * (a.d * a.steps) := by
  have := Int.lt_ediv_add_one_mul_self (around * a.gap + a.d * a.steps - 1) h
  unfold Axis.error
  rw [Int.add_mul, Int.one_mul] at this
  omega

/-- A coordinate that the decoder gives is off by no more than half a step of the report that came last. -/
theorem axis_within (a : Axis) (k : a.Flies) (around most : Int) (h0 : 0 ≤ around)
    (small : around ≤ 2 * most * a.steps) : 0 ≤ a.error around ∧ a.error around ≤ most := by
  obtain ⟨g0, g1⟩ := gap_within a k
  have hd := k.1
  have pos : 0 < a.d * a.steps := Int.mul_pos hd (steps_pos a k.2.1)
  have low : 0 ≤ around * a.gap := Int.mul_nonneg h0 g0
  have b := Int.mul_le_mul_of_nonneg_left g1 h0
  have c := Int.mul_le_mul_of_nonneg_right small (Int.le_of_lt hd)
  have high : 2 * (around * a.gap) ≤ 2 * (most * (a.d * a.steps)) := by grind
  unfold Axis.error
  constructor
  · exact Int.ediv_nonneg (by omega) (Int.le_of_lt pos)
  · refine Int.le_of_lt_add_one (Int.ediv_lt_of_lt_mul pos ?_)
    rw [Int.add_mul, Int.one_mul]
    omega

/-- The least whole number whose square is not below `v`, sought from 0. -/
def upRoot (v : Nat) : Nat :=
  let rec go : Nat → Nat → Nat
    | 0, k => k
    | more + 1, k => if v ≤ k * k then k else go more (k + 1)
  go v 0

theorem upRoot_go_le (v b : Nat) (h : v ≤ b * b) : ∀ more k : Nat, k ≤ b → upRoot.go v more k ≤ b := by
  intro more
  induction more with
  | zero => intro k i; exact i
  | succ more ih =>
    intro k i
    unfold upRoot.go
    split
    · exact i
    · next low =>
      have : k ≠ b := fun e => low (e ▸ h)
      exact ih (k + 1) (by omega)

theorem upRoot_go_covers (v : Nat) : ∀ more k : Nat, v ≤ (k + more) * (k + more) →
    v ≤ upRoot.go v more k * upRoot.go v more k := by
  intro more
  induction more with
  | zero => intro k h; exact h
  | succ more ih =>
    intro k h
    unfold upRoot.go
    split
    · next up => exact up
    · exact ih (k + 1) (by rw [show k + 1 + more = k + (more + 1) by omega]; exact h)

theorem upRoot_covers (v : Nat) : v ≤ upRoot v * upRoot v := by
  apply upRoot_go_covers
  rw [Nat.zero_add]
  exact Nat.le_mul_self v

/-- A decoded fix: the pairs of its latitude and of its longitude, and how long the circle of its latitude is, in
micrometres. -/
structure Fix where
  lat : Axis
  lon : Axis
  circle : Int

/-- How far the place decoded lies from the place sent, in micrometres, rounded up: north or south, east or west, and
in all, as on a flat square. -/
def Fix.north (f : Fix) : Int := f.lat.error 40030229000000
def Fix.east (f : Fix) : Int := f.lon.error f.circle
def Fix.off (f : Fix) : Int := upRoot (f.north * f.north + f.east * f.east).toNat

/-- What is asked of a fix: 60 zones of latitude, one report the last for both coordinates, places as near as a pair
needs, and half a step of longitude at most 2.731 m. -/
def Fix.Good (f : Fix) : Prop :=
  f.lat.n = 60 ∧ f.lat.oddLast = f.lon.oddLast ∧ f.lat.Flies ∧ f.lon.Flies ∧ 0 ≤ f.circle ∧
    f.circle ≤ 2 * 2731000 * f.lon.steps

theorem fix_within (f : Fix) (g : f.Good) : f.off ≤ 3770000 := by
  obtain ⟨n60, _, lat, lon, c0, c1⟩ := g
  have steps : (40030229000000 : Int) ≤ 2 * 2590000 * f.lat.steps := by
    unfold Axis.steps
    rw [n60]
    split <;> simp only [parts] <;> omega
  obtain ⟨n0, n1⟩ := axis_within f.lat lat 40030229000000 2590000 (by decide) steps
  obtain ⟨e0, e1⟩ := axis_within f.lon lon f.circle 2731000 c0 c1
  have a := Int.mul_le_mul n1 n1 n0 (show (0 : Int) ≤ 2590000 by decide)
  have b := Int.mul_le_mul e1 e1 e0 (show (0 : Int) ≤ 2731000 by decide)
  have room : (f.north * f.north + f.east * f.east).toNat ≤ 3770000 * 3770000 := by
    unfold Fix.north Fix.east
    omega
  have := upRoot_go_le _ 3770000 room (f.north * f.north + f.east * f.east).toNat 0 (by decide)
  unfold Fix.off upRoot
  omega

/-- The plate's claim, for the decoder's own fixes: their mean error stays below 5 m. -/
theorem decoded_track_mean_below_five (track : List Fix) (one : track ≠ []) (good : ∀ f ∈ track, f.Good) :
    (track.map Fix.off).sum < 5000000 * (track.length : Int) := by
  have all := mean_within (track.map Fix.off) 3770000 (by
    intro e i
    obtain ⟨f, j, same⟩ := List.mem_map.1 i
    rw [← same]
    exact fix_within f (good f j))
  rw [List.length_map] at all
  have some_fix := List.length_pos_iff.2 one
  omega

/-- `near` of algorithm.rhai: the zones are in range, and the two places lie near each other round the turn. -/
def near (n i j a b : Int) : Bool :=
  let turn := n * (n - 1) * 131072
  let apart := ((n - 1) * (131072 * i + a) - n * (131072 * j + b)) % turn
  decide (0 ≤ i) && decide (i < n) && decide (0 ≤ j) && decide (j < n - 1) &&
    (decide (apart < 65536) || decide (turn - 65536 ≤ apart))

theorem near_iff_decoded_zones (n i j a b : Int) (h2 : 2 ≤ n) :
    near n i j a b = true ↔ i = index n a b % n ∧ j = index n a b % (n - 1) := by
  have room : 131072 * 2 ≤ n * (n - 1) * 131072 := by
    have : 2 * 1 ≤ n * (n - 1) := Int.mul_le_mul h2 (by omega) (by omega) (by omega)
    omega
  simp only [near, Bool.and_eq_true, Bool.or_eq_true, decide_eq_true_eq]
  constructor
  · rintro ⟨⟨⟨⟨i0, i1⟩, j0⟩, j1⟩, close⟩
    -- the difference less the turns in it, and one more where it lies just under a turn
    have whole := Int.mul_ediv_add_emod ((n - 1) * (131072 * i + a) - n * (131072 * j + b)) (n * (n - 1) * 131072)
    have found : ∃ k : Int, -(parts / 2) ≤ (n - 1) * (parts * (i - n * k) + a) - n * (parts * j + b) ∧
        (n - 1) * (parts * (i - n * k) + a) - n * (parts * j + b) < parts / 2 := by
      have low := Int.emod_nonneg ((n - 1) * (131072 * i + a) - n * (131072 * j + b)) (show n * (n - 1) * 131072 ≠ 0 by omega)
      have high := Int.emod_lt_of_pos ((n - 1) * (131072 * i + a) - n * (131072 * j + b)) (show 0 < n * (n - 1) * 131072 by omega)
      have moved : ∀ k : Int, (n - 1) * (parts * (i - n * k) + a) - n * (parts * j + b)
          = (n - 1) * (131072 * i + a) - n * (131072 * j + b) - n * (n - 1) * 131072 * k := by
        intro k; simp only [parts]; grind
      generalize (n - 1) * (131072 * i + a) - n * (131072 * j + b) = e at *
      rcases close with c | c
      · refine ⟨e / (n * (n - 1) * 131072), ?_⟩
        rw [moved]
        simp only [parts]
        generalize n * (n - 1) * 131072 * (e / (n * (n - 1) * 131072)) = w at *
        omega
      · refine ⟨e / (n * (n - 1) * 131072) + 1, ?_⟩
        rw [moved, Int.mul_add, Int.mul_one]
        simp only [parts]
        generalize n * (n - 1) * 131072 * (e / (n * (n - 1) * 131072)) = w at *
        omega
    obtain ⟨k, l, u⟩ := found
    have z := zones_recovered n (i - n * k) j a b l u
    rw [Int.sub_mul_emod_self_left, Int.emod_eq_of_lt i0 i1, Int.emod_eq_of_lt j0 j1] at z
    exact ⟨z.1.symm, z.2.symm⟩
  · rintro ⟨hi, hj⟩
    have i0 := Int.emod_nonneg (index n a b) (show n ≠ 0 by omega)
    have i1 := Int.emod_lt_of_pos (index n a b) (show 0 < n by omega)
    have j0 := Int.emod_nonneg (index n a b) (show n - 1 ≠ 0 by omega)
    have j1 := Int.emod_lt_of_pos (index n a b) (show 0 < n - 1 by omega)
    refine ⟨⟨⟨⟨by omega, by omega⟩, by omega⟩, by omega⟩, ?_⟩
    have wi := Int.mul_ediv_add_emod (index n a b) n
    have wj := Int.mul_ediv_add_emod (index n a b) (n - 1)
    rw [← hi] at wi
    rw [← hj] at wj
    have e : (n - 1) * (131072 * i + a) - n * (131072 * j + b)
        = ((n - 1) * a - n * b - 131072 * index n a b)
          + n * (n - 1) * 131072 * (index n a b / (n - 1) - index n a b / n) := by grind
    have small : -65536 ≤ (n - 1) * a - n * b - 131072 * index n a b ∧
        (n - 1) * a - n * b - 131072 * index n a b < 65536 := by
      unfold index
      simp only [parts]
      generalize (n - 1) * a - n * b = v
      omega
    rw [e, Int.add_mul_emod_self_left]
    generalize (n - 1) * a - n * b - 131072 * index n a b = v at *
    generalize n * (n - 1) * 131072 = turn at *
    by_cases neg : 0 ≤ v
    · left; rw [Int.emod_eq_of_lt neg (by omega)]; exact small.2
    · right
      rw [← Int.add_emod_right, Int.emod_eq_of_lt (by omega) (by omega)]
      omega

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

/-- The `n` bits of a number from bit `from` of a frame of 112. -/
def field (frame start n : Nat) : Nat := (frame >>> (112 - start - n)) % 2 ^ n

/-- The height of a squitter's 12 bits with Q set, steps of 25 ft: what is left without Q. -/
def squitterHeight (code : Nat) : Int := 25 * ((code >>> 5) <<< 4 ||| code &&& 15 : Nat) - 1000

/-- The published pair, from its own 112 bits: the parities hold, both name one aircraft and 38,000 ft, the
first is even and the second odd, and they lie in latitude zones 8 and 8 and, of 36 in longitude, 0 and 0. The even
one newest, that is 52.257202 N and 3.919372 E, the odd one 52.265780 N and 3.938912 E, in millionths of a degree. -/
theorem published_pair_decodes :
    let even := 0x8D40621D58C382D690C8AC2863A7
    let odd := 0x8D40621D58C386435CC412692AD6
    syndrome (bits 88 (even >>> 24)) (BitVec.ofNat 24 even) = 0#24 ∧
      syndrome (bits 88 (odd >>> 24)) (BitVec.ofNat 24 odd) = 0#24 ∧
      field even 0 5 = 17 ∧ field odd 0 5 = 17 ∧ field even 32 5 = 11 ∧ field odd 32 5 = 11 ∧
      fix 60 8 (field even 54 17) * 360000000 / (60 * parts) = 52257202 ∧
      fix 59 8 (field odd 54 17) * 360000000 / (59 * parts) = 52265780 ∧
      fix 36 0 (field even 71 17) * 360000000 / (36 * parts) = 3919372 ∧
      fix 35 0 (field odd 71 17) * 360000000 / (35 * parts) = 3938912 ∧
      field even 8 24 = 0x40621D ∧ field odd 8 24 = 0x40621D ∧
      field even 53 1 = 0 ∧ field odd 53 1 = 1 ∧
      field even 47 1 = 1 ∧ field odd 47 1 = 1 ∧
      index 60 (field even 54 17) (field odd 54 17) % 60 = 8 ∧ index 60 (field even 54 17) (field odd 54 17) % 59 = 8 ∧
      index 36 (field even 71 17) (field odd 71 17) % 36 = 0 ∧ index 36 (field even 71 17) (field odd 71 17) % 35 = 0 ∧
      squitterHeight (field even 40 12) = 38000 ∧ squitterHeight (field odd 40 12) = 38000 ∧
      near 60 8 8 (field even 54 17) (field odd 54 17) = true ∧
      near 36 0 0 (field even 71 17) (field odd 71 17) = true := by decide +kernel

/-! ## The table of aircraft: whose answer is believed, and which reports are paired

An answer carries its address in the parity, which then shows no error. So it is believed only of an address
that proved itself within a minute, and does not count as such a proof: tracker.rs. -/

/-- A position report from the air: which of the two kinds it is, and its parts of a zone. -/
structure Report where
  odd : Bool
  lat : Int
  lon : Int

/-- What the table asks of a frame: whose, of which format, to which interrogator, its control field, whether a
bit was turned to make its parity hold, and the report in it. -/
structure Msg where
  icao : Nat
  format : Nat
  interrogator : Nat
  control : Nat
  repaired : Bool
  report : Option Report

/-- `take` and `proves_address`: a whole frame that says the sender's own address to nobody in particular. -/
def proves (m : Msg) : Bool :=
  !m.repaired && (m.interrogator == 0 && (m.format == 11 || (m.format == 17 || (m.format == 18 && m.control == 0))))

/-- What is kept of one aircraft: when it last proved itself, and its last even and odd report with their times. -/
structure Row where
  icao : Nat
  proven : Option Int
  even : Option (Report × Int)
  odd : Option (Report × Int)

/-- An aircraft of which nothing is known. -/
def fresh (a : Nat) : Row := ⟨a, none, none, none⟩

/-- The row of an address, or an empty one. -/
def row (s : List Row) (a : Nat) : Row := (s.find? (fun r => r.icao == a)).getD (fresh a)

/-- A row after a frame of its aircraft. -/
def told (r : Row) (m : Msg) (t : Int) : Row where
  icao := r.icao
  proven := if proves m = true then some t else r.proven
  even := match m.report with
    | some x => if x.odd = true then r.even else some (x, t)
    | none => r.even
  odd := match m.report with
    | some x => if x.odd = true then some (x, t) else r.odd
    | none => r.odd

/-- A frame into a table of at most `rows` rows, the last heard first: past them the last one is dropped. -/
def hear (rows : Nat) (s : List Row) (e : Msg × Int) : List Row :=
  (told (row s e.1.icao) e.1 e.2 :: s.filter (fun r => r.icao != e.1.icao)).take rows

/-- The table after all that was heard. -/
def after (rows : Nat) (h : List (Msg × Int)) : List Row := h.foldl (hear rows) []

/-- Each thing a row says was said by a frame of its aircraft, at the time the row gives. -/
def Told (h : List (Msg × Int)) (r : Row) : Prop :=
  (∀ t, r.proven = some t → ∃ m, (m, t) ∈ h ∧ m.icao = r.icao ∧ proves m = true) ∧
  (∀ x t, r.even = some (x, t) → ∃ m, (m, t) ∈ h ∧ m.icao = r.icao ∧ m.report = some x ∧ x.odd = false) ∧
  (∀ x t, r.odd = some (x, t) → ∃ m, (m, t) ∈ h ∧ m.icao = r.icao ∧ m.report = some x ∧ x.odd = true)

theorem row_mem (s : List Row) (a : Nat) : (row s a ∈ s ∧ (row s a).icao = a) ∨ row s a = fresh a := by
  unfold row
  cases f : s.find? (fun r => r.icao == a) with
  | none => exact Or.inr rfl
  | some r =>
    have same := List.find?_some f
    exact Or.inl ⟨List.mem_of_find?_eq_some f, by simpa using same⟩

theorem row_icao (s : List Row) (a : Nat) : (row s a).icao = a := by
  rcases row_mem s a with ⟨_, c⟩ | f
  · exact c
  · rw [f]; rfl

theorem told_fresh (h : List (Msg × Int)) (a : Nat) : Told h (fresh a) := by
  refine ⟨fun t w => ?_, fun x t w => ?_, fun x t w => ?_⟩ <;> simp [fresh] at w

theorem told_longer (h : List (Msg × Int)) (e : Msg × Int) (r : Row) (k : Told h r) : Told (h ++ [e]) r := by
  obtain ⟨p, q, o⟩ := k
  refine ⟨fun t w => ?_, fun x t w => ?_, fun x t w => ?_⟩
  · obtain ⟨m, i, rest⟩ := p t w
    exact ⟨m, List.mem_append_left _ i, rest⟩
  · obtain ⟨m, i, rest⟩ := q x t w
    exact ⟨m, List.mem_append_left _ i, rest⟩
  · obtain ⟨m, i, rest⟩ := o x t w
    exact ⟨m, List.mem_append_left _ i, rest⟩

theorem told_more (h : List (Msg × Int)) (m : Msg) (t : Int) (r : Row) (k : Told h r) (same : r.icao = m.icao) :
    Told (h ++ [(m, t)]) (told r m t) := by
  obtain ⟨p, q, o⟩ := told_longer h (m, t) r k
  have last : (m, t) ∈ h ++ [(m, t)] := by simp
  refine ⟨fun u w => ?_, fun x u w => ?_, fun x u w => ?_⟩
  · simp only [told] at w
    split at w
    · next y => cases w; exact ⟨m, last, same.symm, y⟩
    · exact p u w
  · simp only [told] at w
    split at w
    · next y z =>
      split at w
      · exact q x u w
      · next v => cases w; exact ⟨m, last, same.symm, z, by simpa using v⟩
    · exact q x u w
  · simp only [told] at w
    split at w
    · next y z =>
      split at w
      · next v => cases w; exact ⟨m, last, same.symm, z, v⟩
      · exact o x u w
    · exact o x u w

theorem hear_told (rows : Nat) (h : List (Msg × Int)) (m : Msg) (t : Int) (s : List Row)
    (k : ∀ r ∈ s, Told h r) : ∀ r ∈ hear rows s (m, t), Told (h ++ [(m, t)]) r := by
  intro r i
  rcases List.mem_cons.1 (List.mem_of_mem_take i) with e | j
  · rw [e]
    show Told (h ++ [(m, t)]) (told (row s m.icao) m t)
    rcases row_mem s m.icao with ⟨j, c⟩ | f
    · exact told_more h m t _ (k _ j) c
    · rw [f]; exact told_more h m t _ (told_fresh h _) rfl
  · exact told_longer h (m, t) r (k r (List.mem_filter.1 j).1)

theorem fold_told (rows : Nat) (later : List (Msg × Int)) : ∀ (h : List (Msg × Int)) (s : List Row),
    (∀ r ∈ s, Told h r) → ∀ r ∈ later.foldl (hear rows) s, Told (h ++ later) r := by
  induction later with
  | nil => intro h s k r i; rw [List.append_nil]; exact k r i
  | cons e later ih =>
    intro h s k r i
    have := ih (h ++ [e]) (hear rows s e) (hear_told rows h e.1 e.2 s k) r i
    rw [List.append_assoc] at this
    exact this

theorem row_told (rows : Nat) (h : List (Msg × Int)) (a : Nat) : Told h (row (after rows h) a) := by
  rcases row_mem (after rows h) a with ⟨i, _⟩ | f
  · have := fold_told rows h [] [] (fun _ i => absurd i List.not_mem_nil) _ i
    rw [List.nil_append] at this
    exact this
  · rw [f]; exact told_fresh h a

/-- KNOWN_S and PAIRING_S of tracker.rs, in microseconds. -/
abbrev minute : Int := 60000000
abbrev pairing : Nat := 10000000

/-- `Tracker::proven`. -/
def believed (s : List Row) (a : Nat) (now : Int) : Bool :=
  (row s a).proven.any (fun t => decide (now - t ≤ minute))

theorem believed_has_recent_proof (rows : Nat) (h : List (Msg × Int)) (a : Nat) (now : Int)
    (past : ∀ e ∈ h, e.2 ≤ now) (b : believed (after rows h) a now = true) :
    ∃ m t, (m, t) ∈ h ∧ m.icao = a ∧ proves m = true ∧ t ≤ now ∧ now - t ≤ minute := by
  have p := (row_told rows h a).1
  unfold believed at b
  cases f : (row (after rows h) a).proven with
  | none => rw [f] at b; simp at b
  | some t =>
    rw [f] at b
    obtain ⟨m, i, c, v⟩ := p t f
    exact ⟨m, t, i, c.trans (row_icao _ a), v, past _ i, by simpa using b⟩

/-! What the receiver hands to the table: `Message::read`, `Message::reply` and `read_frame`. -/

/-- A frame as received: its bits before the parity, the parity, whether a bit of it was turned to make the parity
hold, and whether its bits were sure (`Read::firm`). -/
structure Frame where
  data : List Bool
  parity : BitVec 24
  repaired : Bool
  sure : Bool

/-- The number that `n` bits from bit `start` of a message are. -/
def cut (data : List Bool) (start n : Nat) : Nat :=
  ((data.drop start).take n).foldl (fun v b => 2 * v + b.toNat) 0

/-- A reply's format, with the bits that format has before its parity. -/
def replies (format bits : Nat) : Bool :=
  ((format == 0 || (format == 4 || format == 5)) && bits == 32) ||
    ((format == 16 || (format == 20 || format == 21)) && bits == 88)

/-- The report of an airborne position: type codes 9 to 18 and 20 to 22. -/
def reportOf (data : List Bool) : Option Report :=
  let type := cut data 32 5
  if (9 ≤ type ∧ type ≤ 18) ∨ (20 ≤ type ∧ type ≤ 22) then
    some ⟨cut data 53 1 == 1, cut data 54 17, cut data 71 17⟩
  else none

/-- A squitter that is read: 112 bits, a whole parity, and in format 18 a control field that is not kept for others. -/
def Squitter (f : Frame) : Prop :=
  f.data.length = 88 ∧ syndrome f.data f.parity = 0#24 ∧
    ¬(cut f.data 0 5 = 18 ∧ (cut f.data 5 3 = 4 ∨ cut f.data 5 3 = 7))

instance (f : Frame) : Decidable (Squitter f) := by unfold Squitter; infer_instance

/-- Its report. The coarse one of a ground station, control field 3, lays its bits out otherwise and is not read. -/
def squitterReport (f : Frame) : Option Report :=
  if cut f.data 0 5 = 18 ∧ cut f.data 5 3 = 3 then none else reportOf f.data

/-- What a frame is taken for by a receiver with this table, if it is taken. Only a squitter is ever repaired. -/
def accepted (s : List Row) (f : Frame) (now : Int) : Option Msg :=
  if cut f.data 0 5 = 11 then
    if f.repaired = false ∧ f.data.length = 32 ∧ (syndrome f.data f.parity).toNat < 128 ∧
        ((syndrome f.data f.parity).toNat = 0 ∨ s.any (fun r => r.icao == cut f.data 8 24) = true) then
      some ⟨cut f.data 8 24, 11, (syndrome f.data f.parity).toNat, 0, false, none⟩
    else none
  else if cut f.data 0 5 = 17 ∨ cut f.data 0 5 = 18 then
    if Squitter f then
      some ⟨cut f.data 8 24, cut f.data 0 5, 0, cut f.data 5 3, f.repaired, squitterReport f⟩
    else none
  else if f.repaired = false ∧ replies (cut f.data 0 5) f.data.length = true ∧ f.sure = true ∧
      believed s (syndrome f.data f.parity).toNat now = true then
    some ⟨(syndrome f.data f.parity).toNat, cut f.data 0 5, 0, 0, false, none⟩
  else none

/-- A frame into the table: one that is not taken changes nothing. -/
def receive (rows : Nat) (s : List Row) (e : Frame × Int) : List Row :=
  match accepted s e.1 e.2 with
  | some m => hear rows s (m, e.2)
  | none => s

/-- The table after these frames. -/
def received (rows : Nat) (frames : List (Frame × Int)) : List Row := frames.foldl (receive rows) []

/-- A whole frame that names its own sender: the only kind that proves an address. -/
def NamesItself (f : Frame) (a : Nat) : Prop :=
  f.repaired = false ∧ cut f.data 8 24 = a ∧ syndrome f.data f.parity = 0#24 ∧
    ((cut f.data 0 5 = 11 ∧ f.data.length = 32) ∨ (cut f.data 0 5 = 17 ∧ f.data.length = 88) ∨
      (cut f.data 0 5 = 18 ∧ f.data.length = 88 ∧ cut f.data 5 3 = 0))

/-- No other frame yields a message that proves an address. -/
theorem only_such_frames_prove (s : List Row) (f : Frame) (now : Int) (m : Msg) (taken : accepted s f now = some m)
    (v : proves m = true) : NamesItself f m.icao := by
  unfold accepted at taken
  split at taken
  · next f11 =>
    split at taken
    · next c =>
      cases taken
      simp [proves] at v
      exact ⟨c.1, rfl, BitVec.eq_of_toNat_eq (by simpa using v), Or.inl ⟨f11, c.2.1⟩⟩
    · cases taken
  · next n11 =>
    split at taken
    · next f17 =>
      split at taken
      · next c =>
        cases taken
        rcases f17 with g | g
        · simp [proves, g] at v
          exact ⟨v, rfl, c.2.1, Or.inr (Or.inl ⟨g, c.1⟩)⟩
        · simp [proves, g] at v
          exact ⟨v.1, rfl, c.2.1, Or.inr (Or.inr ⟨g, c.1, v.2⟩)⟩
      · cases taken
    · next f17 =>
      split at taken
      · cases taken
        have g17 : cut f.data 0 5 ≠ 17 := fun g => f17 (Or.inl g)
        have g18 : cut f.data 0 5 ≠ 18 := fun g => f17 (Or.inr g)
        simp [proves, n11, g17, g18] at v
      · cases taken

/-- And each such frame does, into any table. -/
theorem such_frames_prove (s : List Row) (f : Frame) (now : Int) (a : Nat) (k : NamesItself f a) :
    ∃ m, accepted s f now = some m ∧ m.icao = a ∧ proves m = true := by
  obtain ⟨r, i, z, ⟨g, l⟩ | ⟨g, l⟩ | ⟨g, l, c⟩⟩ := k
  · refine ⟨⟨a, 11, 0, 0, false, none⟩, ?_, rfl, by simp [proves]⟩
    simp [accepted, g, l, r, z, i]
  · refine ⟨⟨a, 17, 0, cut f.data 5 3, false, squitterReport f⟩, ?_, rfl, by simp [proves]⟩
    simp [accepted, Squitter, g, l, r, z, i]
  · refine ⟨⟨a, 18, 0, 0, false, squitterReport f⟩, ?_, rfl, by simp [proves]⟩
    simp [accepted, Squitter, g, l, r, z, i, c]

/-- Whose a frame is: a reply's address is its syndrome, the others name it. -/
def whose (f : Frame) : Nat :=
  if cut f.data 0 5 = 11 ∨ cut f.data 0 5 = 17 ∨ cut f.data 0 5 = 18 then cut f.data 8 24
  else (syndrome f.data f.parity).toNat

/-- When a frame holds the report `x` from the air. -/
def Reports (f : Frame) (x : Report) : Prop :=
  (cut f.data 0 5 = 17 ∨ cut f.data 0 5 = 18) ∧ Squitter f ∧ squitterReport f = some x

/-- What is taken is taken for the one whose it is, and its report is the frame's. -/
theorem admitted_is (s : List Row) (f : Frame) (now : Int) (m : Msg) (taken : accepted s f now = some m) :
    m.icao = whose f ∧ ∀ x, m.report = some x ↔ Reports f x := by
  unfold accepted at taken
  split at taken
  · next f11 =>
    split at taken
    · cases taken; simp [whose, Reports, f11]
    · cases taken
  · next n11 =>
    split at taken
    · next long =>
      split at taken
      · next c =>
        cases taken
        exact ⟨by rcases long with g | g <;> simp [whose, g], fun x => ⟨fun r => ⟨long, c, r⟩, fun r => r.2.2⟩⟩
      · cases taken
    · next short =>
      split at taken
      · cases taken
        have n17 : cut f.data 0 5 ≠ 17 := fun g => short (Or.inl g)
        have n18 : cut f.data 0 5 ≠ 18 := fun g => short (Or.inr g)
        simp [whose, Reports, n11, n17, n18]
      · cases taken

/-- Exactly which frames bring a report from the air: a whole squitter of format 17, or of 18 but for the control
fields 3, 4 and 7, with a type code from 9 to 18 or from 20 to 22; and what the report is. -/
theorem admitted_airborne_report_iff (s : List Row) (f : Frame) (now : Int) (x : Report) :
    (∃ m, accepted s f now = some m ∧ m.report = some x) ↔
      f.data.length = 88 ∧ syndrome f.data f.parity = 0#24 ∧
        (cut f.data 0 5 = 17 ∨ (cut f.data 0 5 = 18 ∧ cut f.data 5 3 ≠ 3 ∧ cut f.data 5 3 ≠ 4 ∧ cut f.data 5 3 ≠ 7)) ∧
        ((9 ≤ cut f.data 32 5 ∧ cut f.data 32 5 ≤ 18) ∨ (20 ≤ cut f.data 32 5 ∧ cut f.data 32 5 ≤ 22)) ∧
        x = ⟨cut f.data 53 1 == 1, cut f.data 54 17, cut f.data 71 17⟩ := by
  have code : reportOf f.data = some x ↔
      ((9 ≤ cut f.data 32 5 ∧ cut f.data 32 5 ≤ 18) ∨ (20 ≤ cut f.data 32 5 ∧ cut f.data 32 5 ≤ 22)) ∧
        x = ⟨cut f.data 53 1 == 1, cut f.data 54 17, cut f.data 71 17⟩ := by
    unfold reportOf
    simp only
    split
    · next c => exact ⟨fun h => ⟨c, (Option.some.inj h).symm⟩, fun h => by rw [h.2]⟩
    · next c => exact ⟨fun h => (by cases h), fun h => absurd h.1 c⟩
  constructor
  · rintro ⟨m, taken, r⟩
    obtain ⟨long, ⟨l, z, k⟩, r⟩ := ((admitted_is s f now m taken).2 x).1 r
    unfold squitterReport at r
    split at r
    · cases r
    · next c =>
      obtain ⟨t, e⟩ := code.1 r
      refine ⟨l, z, ?_, t, e⟩
      rcases long with g | g
      · exact Or.inl g
      · exact Or.inr ⟨g, fun h => c ⟨g, h⟩, fun h => k ⟨g, Or.inl h⟩, fun h => k ⟨g, Or.inr h⟩⟩
  · rintro ⟨l, z, kind, t, e⟩
    have r := code.2 ⟨t, e⟩
    have long : cut f.data 0 5 = 17 ∨ cut f.data 0 5 = 18 := kind.imp id (fun k => k.1)
    have fits : Squitter f := ⟨l, z, by
      rintro ⟨g, h⟩
      rcases kind with k | ⟨_, _, k4, k7⟩
      · omega
      · exact h.elim k4 k7⟩
    have read : squitterReport f = some x := by
      unfold squitterReport
      rw [ite_eq_right ?_]
      · exact r
      · rintro ⟨g, h⟩
        rcases kind with k | ⟨_, k3, _, _⟩
        · omega
        · exact k3 h
    refine ⟨⟨cut f.data 8 24, cut f.data 0 5, 0, cut f.data 5 3, f.repaired, squitterReport f⟩, ?_, read⟩
    unfold accepted
    rw [ite_eq_right (by omega), ite_eq_left long, ite_eq_left fits]

/-- Two different wrong bits of a whole long frame that still calls itself a squitter: it is refused, whatever is known. -/
theorem two_bit_damage_refused_if_still_squitter (s : List Row) (d : List Bool) (p : BitVec 24) (i j : Nat)
    (now : Int) (repaired sure : Bool) (long : d.length = 88) (whole : syndrome d p = 0#24) (hi : i < 112)
    (hj : j < 112) (differ : i ≠ j) (still : cut (mix (mix d (wrongData i)) (wrongData j)) 0 5 = 17 ∨
      cut (mix (mix d (wrongData i)) (wrongData j)) 0 5 = 18) :
    accepted s ⟨mix (mix d (wrongData i)) (wrongData j), p ^^^ wrongParity i ^^^ wrongParity j, repaired, sure⟩ now = none := by
  have broken := (two_bit_damage_rejected d p i j long whole hi hj differ).1
  generalize mix (mix d (wrongData i)) (wrongData j) = data at *
  generalize p ^^^ wrongParity i ^^^ wrongParity j = parity at *
  unfold accepted
  simp only
  rw [ite_eq_right (by omega), ite_eq_left still, ite_eq_right (fun q => broken q.2.1)]

/-- The answer to one interrogator, its code left in the parity: it is taken exactly for an address that has a row,
one that is believed no longer among them, and it proves nothing. -/
theorem interrogated_accepted_iff (s : List Row) (f : Frame) (now : Int) (m : Msg) (f11 : cut f.data 0 5 = 11)
    (short : f.data.length = 32) (whole : f.repaired = false) (some_code : 0 < (syndrome f.data f.parity).toNat)
    (code : (syndrome f.data f.parity).toNat < 128) :
    accepted s f now = some m ↔ s.any (fun r => r.icao == cut f.data 8 24) = true ∧
      m = ⟨cut f.data 8 24, 11, (syndrome f.data f.parity).toNat, 0, false, none⟩ := by
  have other : (syndrome f.data f.parity).toNat ≠ 0 := by omega
  unfold accepted
  rw [ite_eq_left f11]
  constructor
  · intro taken
    split at taken
    · next c =>
      cases taken
      exact ⟨c.2.2.2.resolve_left other, rfl⟩
    · cases taken
  · rintro ⟨known, same⟩
    rw [ite_eq_left ⟨whole, short, code, Or.inr known⟩, same]

/-- Of these frames, those that are taken when they come one after another into this table. -/
def admitted (rows : Nat) : List Row → List (Frame × Int) → List (Frame × Int)
  | _, [] => []
  | s, x :: frames =>
    match accepted s x.1 x.2 with
    | none => admitted rows s frames
    | some m => x :: admitted rows (hear rows s (m, x.2)) frames

theorem admitted_came (rows : Nat) (frames : List (Frame × Int)) : ∀ s : List Row, ∀ e ∈ admitted rows s frames,
    e ∈ frames ∧ ∃ u m, accepted u e.1 e.2 = some m := by
  induction frames with
  | nil => intro s e i; exact absurd i List.not_mem_nil
  | cons x frames ih =>
    intro s e i
    unfold admitted at i
    split at i
    · have := ih s e i
      exact ⟨List.mem_cons_of_mem _ this.1, this.2⟩
    · next m a =>
      rcases List.mem_cons.1 i with same | i
      · rw [same]; exact ⟨List.mem_cons_self, s, m, a⟩
      · have := ih _ e i
        exact ⟨List.mem_cons_of_mem _ this.1, this.2⟩

/-- The table after frames is the table after messages, each of which one of the frames gave at its time. -/
theorem received_is_heard (rows : Nat) (frames : List (Frame × Int)) : ∀ s : List Row,
    ∃ more : List (Msg × Int), frames.foldl (receive rows) s = more.foldl (hear rows) s ∧
      ∀ e ∈ more, ∃ f u, (f, e.2) ∈ admitted rows s frames ∧ accepted u f e.2 = some e.1 := by
  induction frames with
  | nil => intro s; exact ⟨[], rfl, fun e i => absurd i List.not_mem_nil⟩
  | cons x frames ih =>
    intro s
    cases a : accepted s x.1 x.2 with
    | none =>
      obtain ⟨more, t, all⟩ := ih s
      refine ⟨more, ?_, fun e i => ?_⟩
      · have : receive rows s x = s := by unfold receive; rw [a]
        rw [List.foldl_cons, this]
        exact t
      · obtain ⟨f, u, j, k⟩ := all e i
        exact ⟨f, u, by unfold admitted; rw [a]; exact j, k⟩
    | some m =>
      have one : receive rows s x = hear rows s (m, x.2) := by unfold receive; rw [a]
      obtain ⟨more, t, all⟩ := ih (hear rows s (m, x.2))
      refine ⟨(m, x.2) :: more, ?_, fun e i => ?_⟩
      · rw [List.foldl_cons, one, t]
        rfl
      · rcases List.mem_cons.1 i with same | i
        · rw [same]
          exact ⟨x.1, s, by unfold admitted; rw [a]; exact List.mem_cons_self, a⟩
        · obtain ⟨f, u, j, k⟩ := all e i
          exact ⟨f, u, by unfold admitted; rw [a]; exact List.mem_cons_of_mem _ j, k⟩

/-- Exactly when a frame of another format than 11, 17 and 18 is taken, and for whose. -/
theorem reply_accepted_iff (s : List Row) (f : Frame) (now : Int) (m : Msg) (f11 : cut f.data 0 5 ≠ 11)
    (f17 : cut f.data 0 5 ≠ 17) (f18 : cut f.data 0 5 ≠ 18) :
    accepted s f now = some m ↔
      (f.repaired = false ∧ replies (cut f.data 0 5) f.data.length = true ∧ f.sure = true ∧
        believed s (syndrome f.data f.parity).toNat now = true) ∧
      m = ⟨(syndrome f.data f.parity).toNat, cut f.data 0 5, 0, 0, false, none⟩ := by
  unfold accepted
  rw [ite_eq_right f11, ite_eq_right (fun g => g.elim f17 f18)]
  constructor
  · intro taken
    split at taken
    · next c => cases taken; exact ⟨c, rfl⟩
    · cases taken
  · rintro ⟨c, same⟩
    rw [ite_eq_left c, same]

/-- Whoever is believed was named within the last minute by a whole frame of his own: whatever else came, and however
often, replies too, nobody comes to be believed without one. -/
theorem believed_was_named (rows : Nat) (frames : List (Frame × Int)) (a : Nat) (now : Int)
    (past : ∀ e ∈ frames, e.2 ≤ now) (b : believed (received rows frames) a now = true) :
    ∃ g t, (g, t) ∈ frames ∧ NamesItself g a ∧ t ≤ now ∧ now - t ≤ minute := by
  obtain ⟨h, t, all⟩ := received_is_heard rows frames []
  have t : received rows frames = after rows h := t
  rw [t] at b
  have before : ∀ e ∈ h, e.2 ≤ now := fun e i => by
    obtain ⟨g, _, j, _⟩ := all e i
    exact past _ (admitted_came rows frames [] _ j).1
  obtain ⟨u, w, i, c, v, l, r⟩ := believed_has_recent_proof rows h _ now before b
  obtain ⟨g, s, j, k⟩ := all _ i
  have names := only_such_frames_prove s g w u k v
  rw [c] at names
  exact ⟨g, w, (admitted_came rows frames [] _ j).1, names, l, r⟩

/-- So of a reply that is taken, whatever frames came before. -/
theorem accepted_reply_has_recent_valid_frame (rows : Nat) (frames : List (Frame × Int)) (f : Frame) (now : Int)
    (m : Msg) (past : ∀ e ∈ frames, e.2 ≤ now) (f11 : cut f.data 0 5 ≠ 11) (f17 : cut f.data 0 5 ≠ 17)
    (f18 : cut f.data 0 5 ≠ 18) (taken : accepted (received rows frames) f now = some m) :
    f.sure = true ∧ m.icao = (syndrome f.data f.parity).toNat ∧
      ∃ g t, (g, t) ∈ frames ∧ NamesItself g m.icao ∧ t ≤ now ∧ now - t ≤ minute := by
  obtain ⟨⟨_, _, sure, b⟩, same⟩ := (reply_accepted_iff _ f now m f11 f17 f18).1 taken
  have who : m.icao = (syndrome f.data f.parity).toNat := by rw [same]
  rw [← who] at b
  exact ⟨sure, who, believed_was_named rows frames _ now past b⟩

/-- An undamaged reply with sure bits is taken as that of the address it was sent from, when that one is believed. -/
theorem reply_is_read (s : List Row) (data : List Bool) (address : BitVec 24) (now : Int)
    (f11 : cut data 0 5 ≠ 11) (f17 : cut data 0 5 ≠ 17) (f18 : cut data 0 5 ≠ 18)
    (fits : replies (cut data 0 5) data.length = true) (known : believed s address.toNat now = true) :
    ∃ m, accepted s ⟨data, crc 0#24 data ^^^ address, false, true⟩ now = some m ∧ m.icao = address.toNat := by
  refine ⟨⟨address.toNat, cut data 0 5, 0, 0, false, none⟩, ?_, rfl⟩
  rw [reply_accepted_iff _ _ _ _ f11 f17 f18]
  show (_ ∧ _ ∧ _ ∧ believed s (syndrome data (crc 0#24 data ^^^ address)).toNat now = true) ∧
    _ = (⟨(syndrome data (crc 0#24 data ^^^ address)).toNat, _, _, _, _, _⟩ : Msg)
  rw [reply_address]
  exact ⟨⟨rfl, fits, rfl, known⟩, rfl⟩

/-- Different names out of a list are no more than the list has. -/
theorem fits (l : List Nat) : ∀ others : List Nat, l.Nodup → (∀ x ∈ l, x ∈ others) → l.length ≤ others.length := by
  induction l with
  | nil => intro others _ _; exact Nat.zero_le _
  | cons x l ih =>
    intro others d i
    rw [List.nodup_cons] at d
    have here : x ∈ others := i x List.mem_cons_self
    have rest := ih (others.erase x) d.2 (fun y j => by
      have ne : y ≠ x := fun e => d.1 (e ▸ j)
      exact (List.mem_erase_of_ne ne).2 (i y (List.mem_cons_of_mem _ j)))
    rw [List.length_erase_of_mem here] at rest
    have pos := List.length_pos_of_mem here
    rw [List.length_cons]
    omega

theorem take_keeps (front : List Row) (r : Row) (back : List Row) : ∀ n : Nat, front.length < n →
    ∃ rest, (front ++ r :: back).take n = front ++ r :: rest := by
  induction front with
  | nil =>
    intro n h
    cases n with
    | zero => exact absurd h (Nat.not_lt_zero _)
    | succ n => exact ⟨back.take n, rfl⟩
  | cons x front ih =>
    intro n h
    cases n with
    | zero => exact absurd h (Nat.not_lt_zero _)
    | succ n =>
      obtain ⟨rest, e⟩ := ih n (Nat.lt_of_succ_lt_succ h)
      refine ⟨rest, ?_⟩
      show x :: (front ++ r :: back).take n = x :: (front ++ r :: rest)
      rw [e]

/-- The row of `a` is there and has the property `P`, and before it stand only different ones of `others`. -/
def Kept (others : List Nat) (a : Nat) (P : Row → Prop) (s : List Row) : Prop :=
  ∃ front r back, s = front ++ r :: back ∧ r.icao = a ∧ P r ∧
    (front.map Row.icao).Nodup ∧ ∀ x ∈ front, x.icao ∈ others

theorem kept_row (others : List Nat) (a : Nat) (P : Row → Prop) (s : List Row) (alone : a ∉ others)
    (k : Kept others a P s) : P (row s a) := by
  obtain ⟨front, r, back, e, c, p, _, o⟩ := k
  have before : front.find? (fun r => r.icao == a) = none := by
    rw [List.find?_eq_none]
    intro x i same
    have same : x.icao = a := by simpa using same
    exact alone (same ▸ o x i)
  have found : row s a = r := by
    unfold row
    rw [e, List.find?_append, before]
    simp [c]
  rw [found]
  exact p

theorem kept_step (rows : Nat) (others : List Nat) (a : Nat) (P : Row → Prop) (s : List Row) (e : Msg × Int)
    (room : others.length < rows) (alone : a ∉ others) (k : Kept others a P s)
    (who : (e.1.icao = a ∧ ∀ r, P r → P (told r e.1 e.2)) ∨ e.1.icao ∈ others) : Kept others a P (hear rows s e) := by
  rcases who with ⟨c, w⟩ | b
  · have p := kept_row others a P s alone k
    cases rows with
    | zero => exact absurd room (Nat.not_lt_zero _)
    | succ n =>
      refine ⟨[], told (row s e.1.icao) e.1 e.2, (s.filter (fun r => r.icao != e.1.icao)).take n, rfl, ?_, ?_, ?_, ?_⟩
      · show (row s e.1.icao).icao = a
        rw [row_icao, c]
      · rw [c]; exact w _ p
      · simp
      · simp
  · obtain ⟨front, r, back, whole, ra, p, d, o⟩ := k
    have ne : a ≠ e.1.icao := fun h => alone (h ▸ b)
    have mine : (told (row s e.1.icao) e.1 e.2).icao = e.1.icao := row_icao s e.1.icao
    -- the rows before the one of the aircraft: the new one, and those before it that are not the same
    have names : ((told (row s e.1.icao) e.1 e.2 :: front.filter (fun r => r.icao != e.1.icao)).map Row.icao).Nodup := by
      rw [List.map_cons, List.nodup_cons, mine]
      refine ⟨?_, List.Nodup.sublist (List.Sublist.map _ List.filter_sublist) d⟩
      intro i
      obtain ⟨x, j, same⟩ := List.mem_map.1 i
      have other := (List.mem_filter.1 j).2
      simp [same] at other
    have known : ∀ x ∈ told (row s e.1.icao) e.1 e.2 :: front.filter (fun r => r.icao != e.1.icao),
        x.icao ∈ others := by
      intro x i
      rcases List.mem_cons.1 i with same | j
      · rw [same, mine]; exact b
      · exact o x (List.mem_filter.1 j).1
    have few := fits _ others names (fun n i => by
      obtain ⟨x, j, same⟩ := List.mem_map.1 i
      exact same ▸ known x j)
    rw [List.length_map] at few
    have shape : told (row s e.1.icao) e.1 e.2 :: s.filter (fun r => r.icao != e.1.icao)
        = (told (row s e.1.icao) e.1 e.2 :: front.filter (fun r => r.icao != e.1.icao))
          ++ r :: back.filter (fun r => r.icao != e.1.icao) := by
      have keeps : (r.icao != e.1.icao) = true := by rw [ra]; simpa using ne
      have cut : s.filter (fun r => r.icao != e.1.icao)
          = front.filter (fun r => r.icao != e.1.icao) ++ r :: back.filter (fun r => r.icao != e.1.icao) := by
        rw [whole, List.filter_append, List.filter_cons, ite_eq_left keeps]
      rw [cut]; rfl
    obtain ⟨rest, done⟩ := take_keeps _ r (back.filter (fun r => r.icao != e.1.icao)) rows (Nat.lt_of_le_of_lt few room)
    refine ⟨_, r, rest, ?_, ra, p, names, known⟩
    unfold hear
    rw [shape, done]

/-- What a row says lasts in the table: until the aircraft itself says otherwise, however often it is heard, as long
as fewer others are heard than there are rows. -/
theorem row_lasts (rows : Nat) (s : List Row) (m : Msg) (t : Int) (later : List (Msg × Int)) (others : List Nat)
    (P : Row → Prop) (first : ∀ r, P (told r m t)) (room : others.length < rows) (alone : m.icao ∉ others)
    (who : ∀ e ∈ later, (e.1.icao = m.icao ∧ ∀ r, P r → P (told r e.1 e.2)) ∨ e.1.icao ∈ others) :
    P (row (later.foldl (hear rows) (hear rows s (m, t))) m.icao) := by
  have start : Kept others m.icao P (hear rows s (m, t)) := by
    cases rows with
    | zero => exact absurd room (Nat.not_lt_zero _)
    | succ n =>
      refine ⟨[], told (row s m.icao) m t, (s.filter (fun r => r.icao != m.icao)).take n, rfl, row_icao s m.icao,
        first _, ?_, ?_⟩
      · simp
      · simp
  have all : ∀ (later : List (Msg × Int)) (s : List Row), Kept others m.icao P s →
      (∀ e ∈ later, (e.1.icao = m.icao ∧ ∀ r, P r → P (told r e.1 e.2)) ∨ e.1.icao ∈ others) →
      Kept others m.icao P (later.foldl (hear rows) s) := by
    intro later
    induction later with
    | nil => intro s k _; exact k
    | cons e later ih =>
      intro s k w
      exact ih _ (kept_step rows others _ P s e room alone k (w e List.mem_cons_self))
        (fun x i => w x (List.mem_cons_of_mem _ i))
  exact kept_row others _ P _ alone (all later _ start who)

/-- An address is believed for a minute after its last proof and no longer, however many of its replies came. -/
theorem believed_for_a_minute (rows : Nat) (s : List Row) (m : Msg) (t now : Int) (later : List (Msg × Int))
    (others : List Nat) (proof : proves m = true) (room : others.length < rows) (alone : m.icao ∉ others)
    (who : ∀ e ∈ later, (e.1.icao = m.icao ∧ proves e.1 = false) ∨ e.1.icao ∈ others) :
    (t ≤ now ∧ believed (later.foldl (hear rows) (hear rows s (m, t))) m.icao now = true) ↔
      (t ≤ now ∧ now - t ≤ minute) := by
  have last := row_lasts rows s m t later others (fun r => r.proven = some t)
    (fun r => by show (if proves m = true then some t else r.proven) = some t; rw [ite_eq_left proof]) room alone
    (fun e i => (who e i).imp (fun ⟨c, w⟩ => ⟨c, fun r p => by
      show (if proves e.1 = true then some e.2 else r.proven) = some t
      rw [w]; simpa using p⟩) id)
  have last : (row (later.foldl (hear rows) (hear rows s (m, t))) m.icao).proven = some t := last
  unfold believed
  rw [last]
  simp

/-- A frame that is taken, and what frames came after it, as messages into the table before it. -/
theorem received_after (rows : Nat) (before later : List (Frame × Int)) (g : Frame) (t : Int) (m : Msg)
    (taken : accepted (received rows before) g t = some m) :
    ∃ more : List (Msg × Int), received rows (before ++ (g, t) :: later)
        = more.foldl (hear rows) (hear rows (received rows before) (m, t)) ∧
      ∀ e ∈ more, ∃ f u, (f, e.2) ∈ admitted rows (received rows (before ++ [(g, t)])) later ∧
        accepted u f e.2 = some e.1 := by
  obtain ⟨more, same, all⟩ := received_is_heard rows later (hear rows (received rows before) (m, t))
  have one : receive rows (received rows before) (g, t) = hear rows (received rows before) (m, t) := by
    unfold receive
    rw [taken]
  have here : received rows (before ++ [(g, t)]) = hear rows (received rows before) (m, t) := by
    rw [← one]
    unfold received
    rw [List.foldl_append]
    rfl
  refine ⟨more, ?_, by rw [here]; exact all⟩
  rw [← same, ← one]
  unfold received
  rw [List.foldl_append, List.foldl_cons]

/-- Of the frames themselves: when `g` is the last whole frame in which the aircraft names itself, it is believed as
long as that was at most a minute ago, and no longer. Of the frames taken since, those of others are of fewer
addresses than the table has rows, and its own may be as many replies, repaired frames or answers to one radar as
you like; frames that are not taken count for nothing. -/
theorem received_believed_iff_recent_proof (rows : Nat) (before later : List (Frame × Int)) (g : Frame) (t now : Int)
    (a : Nat) (others : List Nat) (names : NamesItself g a) (room : others.length < rows) (alone : a ∉ others)
    (who : ∀ e ∈ admitted rows (received rows (before ++ [(g, t)])) later, (whose e.1 = a ∧ ¬NamesItself e.1 a) ∨ whose e.1 ∈ others) :
    (t ≤ now ∧ believed (received rows (before ++ (g, t) :: later)) a now = true) ↔ (t ≤ now ∧ now - t ≤ minute) := by
  obtain ⟨m, taken, i, v⟩ := such_frames_prove (received rows before) g t a names
  obtain ⟨more, same, all⟩ := received_after rows before later g t m taken
  rw [same, ← i]
  rw [← i] at alone
  refine believed_for_a_minute rows _ m t now more others v room alone (fun e j => ?_)
  obtain ⟨f, u, k, l⟩ := all e j
  have its := (admitted_is u f e.2 e.1 l).1
  rcases who _ k with ⟨c, no⟩ | c
  · refine Or.inl ⟨by rw [its, i]; exact c, ?_⟩
    cases p : proves e.1 with
    | false => rfl
    | true =>
      have := only_such_frames_prove u f e.2 e.1 l p
      rw [its, c] at this
      exact absurd this no
  · exact Or.inr (by rw [its]; exact c)

/-- `paired`: the last even and the last odd report, when they came near enough. -/
def paired (r : Row) : Option ((Report × Int) × (Report × Int)) :=
  match r.even, r.odd with
  | some e, some o => if (e.2 - o.2).natAbs ≤ pairing then some (e, o) else none
  | _, _ => none

theorem row_heard (rows : Nat) (s : List Row) (m : Msg) (t : Int) (room : 0 < rows) :
    row (hear rows s (m, t)) m.icao = told (row s m.icao) m t := by
  cases rows with
  | zero => exact absurd room (Nat.lt_irrefl _)
  | succ n =>
    have mine : ((told (row s m.icao) m t).icao == m.icao) = true := by
      rw [beq_iff_eq]; exact row_icao s m.icao
    show ((told (row s m.icao) m t :: (s.filter (fun r => r.icao != m.icao)).take n).find?
      (fun r => r.icao == m.icao)).getD (fresh m.icao) = _
    rw [List.find?_cons_of_pos (p := fun r : Row => r.icao == m.icao) mine]
    rfl

/-- When a report comes, the pair it gives is of one aircraft's own two reports, an even and an odd one, at most
ten seconds apart, and the one that just came is one of them. -/
theorem paired_reports_are_fresh (rows : Nat) (h : List (Msg × Int)) (m : Msg) (t : Int) (x : Report)
    (room : 0 < rows) (sent : m.report = some x) (e o : Report × Int)
    (pair : paired (row (after rows (h ++ [(m, t)])) m.icao) = some (e, o)) :
    (∃ u, (u, e.2) ∈ h ++ [(m, t)] ∧ u.icao = m.icao ∧ u.report = some e.1 ∧ e.1.odd = false) ∧
      (∃ v, (v, o.2) ∈ h ++ [(m, t)] ∧ v.icao = m.icao ∧ v.report = some o.1 ∧ o.1.odd = true) ∧
      (e.2 - o.2).natAbs ≤ pairing ∧ ((x, t) = e ∨ (x, t) = o) := by
  obtain ⟨_, evens, odds⟩ := row_told rows (h ++ [(m, t)]) m.icao
  rw [row_icao] at evens odds
  have now : row (after rows (h ++ [(m, t)])) m.icao = told (row (after rows h) m.icao) m t := by
    unfold after
    rw [List.foldl_append]
    exact row_heard rows _ m t room
  unfold paired at pair
  split at pair
  · next e' o' he ho =>
    split at pair
    · next close =>
      cases pair
      refine ⟨evens _ _ he, odds _ _ ho, close, ?_⟩
      rw [now] at he ho
      cases y : x.odd with
      | false => left; simpa [told, sent, y] using he
      | true => right; simpa [told, sent, y] using ho
    · cases pair
  · cases pair

/-- After a report the next one of the other kind is paired with it exactly when it comes within ten seconds: here
an even one after an odd, however much was heard between but no newer odd report of that aircraft. -/
theorem pairs_with_the_latest (rows : Nat) (s : List Row) (m n : Msg) (t u : Int) (x y : Report)
    (later : List (Msg × Int)) (others : List Nat) (sent : m.report = some x) (is_odd : x.odd = true)
    (same : n.icao = m.icao) (sent' : n.report = some y) (is_even : y.odd = false)
    (room : others.length < rows) (alone : m.icao ∉ others)
    (who : ∀ e ∈ later, (e.1.icao = m.icao ∧ ∀ z, e.1.report = some z → z.odd = false) ∨ e.1.icao ∈ others) :
    paired (row (hear rows (later.foldl (hear rows) (hear rows s (m, t))) (n, u)) n.icao)
      = if (u - t).natAbs ≤ pairing then some ((y, u), (x, t)) else none := by
  have last := row_lasts rows s m t later others (fun r => r.odd = some (x, t))
    (fun r => by simp [told, sent, is_odd]) room alone
    (fun e i => (who e i).imp (fun ⟨c, w⟩ => ⟨c, fun r p => by
      cases z : e.1.report with
      | none => simpa [told, z] using p
      | some v => simpa [told, z, w v z] using p⟩) id)
  have last : (row (later.foldl (hear rows) (hear rows s (m, t))) m.icao).odd = some (x, t) := last
  rw [row_heard rows _ n u (Nat.lt_of_le_of_lt (Nat.zero_le _) room), same]
  simp [paired, told, sent', is_even, last]

/-- And an odd one after an even. -/
theorem pairs_with_the_latest' (rows : Nat) (s : List Row) (m n : Msg) (t u : Int) (x y : Report)
    (later : List (Msg × Int)) (others : List Nat) (sent : m.report = some x) (is_even : x.odd = false)
    (same : n.icao = m.icao) (sent' : n.report = some y) (is_odd : y.odd = true)
    (room : others.length < rows) (alone : m.icao ∉ others)
    (who : ∀ e ∈ later, (e.1.icao = m.icao ∧ ∀ z, e.1.report = some z → z.odd = true) ∨ e.1.icao ∈ others) :
    paired (row (hear rows (later.foldl (hear rows) (hear rows s (m, t))) (n, u)) n.icao)
      = if (t - u).natAbs ≤ pairing then some ((x, t), (y, u)) else none := by
  have last := row_lasts rows s m t later others (fun r => r.even = some (x, t))
    (fun r => by simp [told, sent, is_even]) room alone
    (fun e i => (who e i).imp (fun ⟨c, w⟩ => ⟨c, fun r p => by
      cases z : e.1.report with
      | none => simpa [told, z] using p
      | some v => simpa [told, z, w v z] using p⟩) id)
  have last : (row (later.foldl (hear rows) (hear rows s (m, t))) m.icao).even = some (x, t) := last
  rw [row_heard rows _ n u (Nat.lt_of_le_of_lt (Nat.zero_le _) room), same]
  simp [paired, told, sent', is_odd, last]

/-- The same of the frames themselves, for both kinds: `g` brings a report, and since then no other of that kind was
taken of the aircraft, nor frames of as many others as the table has rows; then `f` brings one of the other kind. They are a pair exactly when at most ten seconds lie between. -/
theorem received_pair_is_latest (rows : Nat) (before later : List (Frame × Int)) (g f : Frame) (t u : Int)
    (x y : Report) (others : List Nat) (first : Reports g x) (then_ : Reports f y) (one : whose f = whose g)
    (kinds : y.odd = !x.odd) (room : others.length < rows) (alone : whose g ∉ others)
    (who : ∀ e ∈ admitted rows (received rows (before ++ [(g, t)])) later, (whose e.1 = whose g ∧ ∀ z, Reports e.1 z → z.odd = !x.odd) ∨ whose e.1 ∈ others) :
    paired (row (received rows ((before ++ (g, t) :: later) ++ [(f, u)])) (whose g))
      = if (u - t).natAbs ≤ pairing then some (if x.odd = true then ((y, u), (x, t)) else ((x, t), (y, u))) else none := by
  have take : ∀ (s : List Row) (h : Frame) (w : Int) (z : Report), Reports h z →
      ∃ m, accepted s h w = some m ∧ m.icao = whose h ∧ m.report = some z := by
    intro s h w z r
    obtain ⟨m, k⟩ : ∃ m, accepted s h w = some m := by
      unfold accepted
      rcases r.1 with c | c
      · rw [ite_eq_right (by omega), ite_eq_left (Or.inl c), ite_eq_left r.2.1]; exact ⟨_, rfl⟩
      · rw [ite_eq_right (by omega), ite_eq_left (Or.inr c), ite_eq_left r.2.1]; exact ⟨_, rfl⟩
    have its := admitted_is s h w m k
    exact ⟨m, k, its.1, (its.2 z).2 r⟩
  obtain ⟨m, k, i, r⟩ := take (received rows before) g t x first
  obtain ⟨more, same, all⟩ := received_after rows before later g t m k
  obtain ⟨n, k', i', r'⟩ := take (received rows (before ++ (g, t) :: later)) f u y then_
  have last : received rows ((before ++ (g, t) :: later) ++ [(f, u)])
      = hear rows (more.foldl (hear rows) (hear rows (received rows before) (m, t))) (n, u) := by
    rw [← same]
    have step : receive rows (received rows (before ++ (g, t) :: later)) (f, u)
        = hear rows (received rows (before ++ (g, t) :: later)) (n, u) := by
      unfold receive
      rw [k']
    rw [← step]
    show List.foldl _ _ _ = _
    rw [List.foldl_append]
    rfl
  have alone' : m.icao ∉ others := by rw [i]; exact alone
  have its : ∀ e ∈ more, (e.1.icao = m.icao ∧ ∀ z, e.1.report = some z → z.odd = !x.odd) ∨ e.1.icao ∈ others := by
    intro e j
    obtain ⟨h, s, l, q⟩ := all e j
    have q := admitted_is s h e.2 e.1 q
    rcases who _ l with ⟨c, w⟩ | c
    · exact Or.inl ⟨by rw [q.1, i]; exact c, fun z o => w z ((q.2 z).1 o)⟩
    · exact Or.inr (by rw [q.1]; exact c)
  have here : n.icao = m.icao := by rw [i', i]; exact one
  rw [last, show whose g = n.icao by rw [here, i]]
  cases o : x.odd with
  | true =>
    rw [o] at kinds its
    rw [pairs_with_the_latest rows _ m n t u x y more others r o here r' kinds room alone' its]
    simp
  | false =>
    rw [o] at kinds its
    rw [pairs_with_the_latest' rows _ m n t u x y more others r o here r' kinds room alone' its]
    rw [show (t - u).natAbs = (u - t).natAbs by omega]
    simp

/-- The plate's four seconds: its reports take turns, one every `gap` seconds, and one is lost. The next is of the
same kind as the last that came, the other kind is three gaps old, and there is no pair from a gap of 4 s on. -/
theorem dropped_report_stale_iff (rows : Nat) (before : List (Frame × Int)) (g o lost f : Frame) (t gap : Int)
    (x w y : Report) (first : Reports g x) (second : Reports o w) (fourth : Reports f y) (one : whose o = whose g)
    (same : whose f = whose g) (turns : w.odd = !x.odd) (again : y.odd = !x.odd) (space : 0 < rows) (on : 0 ≤ gap)
    (gone : ∀ s, accepted s lost (t + 2 * gap * 1000000) = none) :
    paired (row (received rows ((before ++ (g, t) :: [(o, t + gap * 1000000), (lost, t + 2 * gap * 1000000)]) ++
      [(f, t + 3 * gap * 1000000)])) (whose g)) = none ↔ 4 ≤ gap := by
  rw [received_pair_is_latest rows before _ g f t _ x y [] first fourth same again space List.not_mem_nil ?_]
  · have ten : pairing = 10000000 := rfl
    split
    · next near => exact ⟨fun h => (by cases h), fun h => (by omega)⟩
    · next far => exact ⟨fun _ => (by omega), fun _ => rfl⟩
  · intro e i
    obtain ⟨j, u, m, taken⟩ := admitted_came _ _ _ e i
    rcases List.mem_cons.1 j with k | j
    · rw [k]
      refine Or.inl ⟨one, fun z r => ?_⟩
      have : some z = some w := r.2.2.symm.trans second.2.2
      rw [Option.some.inj this]
      exact turns
    · have k := List.mem_singleton.1 j
      rw [k, gone u] at taken
      cases taken

end Algoglyph.ModeS
