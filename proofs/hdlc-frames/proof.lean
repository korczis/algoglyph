/-!
# The bits of an HDLC frame, as packet radio and AIS send them

The model is `levels` and `Frames::process` of `crates/algoglyph-kernels/src/dsp/modem/hdlc.rs`: the zero
put in after five ones and taken out again, and the levels that say a zero by a change (NRZI).

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `whole`: whatever the bits, the receiver takes out exactly what the sender put in.
- `no_flag`: what is sent never has six ones in a row, so no flag, which has six, can lie inside a frame.
- `grows_little`: at most one bit in five is added.
- `levels_whole`: the levels give the bits back, and
- `either_tone`: they give the same bits with the two levels exchanged, so it need not be known which tone is
  which.

Not proved:
- That `hdlc.rs` computes these definitions: it is Rust, and no proof connects them; its tests hold frames of
  only ones, of flags and of every byte.
- What the check of 16 bits finds: it lets about one damaged frame in 65 536 through.
- That a frame is heard at all: the receiver's tests measure it.
-/
namespace HdlcFrames

/-- What is sent for `bits` after `k` ones in a row: a zero follows every fifth one. -/
def stuff : Nat → List Bool → List Bool
  | _, [] => []
  | _, false :: rest => false :: stuff 0 rest
  | k, true :: rest => if k = 4 then true :: false :: stuff 0 rest else true :: stuff (k + 1) rest

/-- What the receiver reads after `k` ones: it drops the zero after five, and a sixth one ends the frame. -/
def unstuff : Nat → List Bool → List Bool
  | _, [] => []
  | k, false :: rest => if k = 5 then unstuff 0 rest else false :: unstuff 0 rest
  | k, true :: rest => if k < 5 then true :: unstuff (k + 1) rest else []

/-- After `k` ones, no more than five in a row. -/
def short : Nat → List Bool → Bool
  | _, [] => true
  | _, false :: rest => short 0 rest
  | k, true :: rest => decide (k < 5) && short (k + 1) rest

/-- The receiver takes out exactly what the sender put in, -/
theorem whole : ∀ (bits : List Bool) (k : Nat), k < 5 → unstuff k (stuff k bits) = bits
  | [], _, _ => by simp [stuff, unstuff]
  | false :: rest, k, h => by
    have : k ≠ 5 := by omega
    simp [stuff, unstuff, this, whole rest 0 (by omega)]
  | true :: rest, k, h => by
    by_cases h4 : k = 4
    · subst h4; simp [stuff, unstuff, whole rest 0 (by omega)]
    · simp [stuff, unstuff, h4, h, whole rest (k + 1) (by omega)]

/-- and no flag can lie in what is sent. -/
theorem no_flag : ∀ (bits : List Bool) (k : Nat), k < 5 → short k (stuff k bits) = true
  | [], _, _ => by simp [stuff, short]
  | false :: rest, k, _ => by simp [stuff, short, no_flag rest 0 (by omega)]
  | true :: rest, k, h => by
    by_cases h4 : k = 4
    · subst h4; simp [stuff, short, no_flag rest 0 (by omega)]
    · simp [stuff, short, h4, h, no_flag rest (k + 1) (by omega)]

/-- One bit in five at most is added. -/
theorem grows_little : ∀ (bits : List Bool) (k : Nat), k < 5 →
    5 * (stuff k bits).length ≤ 6 * bits.length + k
  | [], _, _ => by simp [stuff]
  | false :: rest, k, _ => by
    have := grows_little rest 0 (by omega)
    simp only [stuff, List.length_cons]; omega
  | true :: rest, k, h => by
    by_cases h4 : k = 4
    · subst h4
      have := grows_little rest 0 (by omega)
      simp only [stuff, ite_true, List.length_cons]; omega
    · have := grows_little rest (k + 1) (by omega)
      simp only [stuff, h4, ite_false, List.length_cons]; omega

/-- The levels sent for `bits` when `level` stood before: a one keeps it, a zero changes it. -/
def key : Bool → List Bool → List Bool
  | _, [] => []
  | level, bit :: rest => (level == bit) :: key (level == bit) rest

/-- The bits read from levels: a one where nothing changed. -/
def read : Bool → List Bool → List Bool
  | _, [] => []
  | before, level :: rest => (level == before) :: read level rest

/-- The levels give the bits back, -/
theorem levels_whole : ∀ (bits : List Bool) (level : Bool), read level (key level bits) = bits
  | [], _ => rfl
  | bit :: rest, level => by
    simp only [key, read, levels_whole rest]
    cases level <;> cases bit <;> rfl

/-- and the same ones when the two levels are exchanged. -/
theorem either_tone : ∀ (bits : List Bool) (level : Bool),
    read (!level) ((key level bits).map (!·)) = bits
  | [], _ => rfl
  | bit :: rest, level => by
    simp only [key, read, List.map_cons, either_tone rest]
    cases level <;> cases bit <;> rfl

#guard stuff 0 [true, true, true, true, true, true] = [true, true, true, true, true, false, true]
#guard unstuff 0 [true, true, true, true, true, true, false] = [true, true, true, true, true]
#guard short 0 [false, true, true, true, true, true, true, false] = false
#guard key false [false, true, false] = [true, true, false]

end HdlcFrames
