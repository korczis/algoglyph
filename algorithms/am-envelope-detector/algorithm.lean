/-!
# AM envelope detection, in Lean 4

What `algorithm.rhai` computes, in exact arithmetic, in Lean 4 core (no Mathlib). A sample is a pair
`i`, `q`; its envelope is the length `e` with `e * e = i * i + q * q`; the carrier follows the
envelopes by one part in `N` of the difference.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `turned`: turning a sample by any angle, a pair `c`, `s` with `c² + s² = 1`, leaves the square of
  its envelope as it was, so neither the phase nor a tuning error reaches the sound.
- `left_over`: the envelopes less their carriers add up to `N - 1` times the way the carrier has
  come. A carrier that ends where it began has let no constant through.
- `carrier_scales` and `audio_scales`: a station `g` times as strong has a carrier `g` times as
  large and the same audio.
- `envelope_unique`: whole samples have at most one list of whole envelopes.
- The reference cases (`cases.lean`): the envelopes and the exact last carrier of each.

Not proved:
- Anything about rounding: `algorithm.rhai` computes in 64-bit floating point.
- That the envelope is the message. It is while the modulation is no deeper than the carrier; the
  plate shows what happens past that.
- That `algorithm.rhai` computes this model.
-/

namespace Algoglyph.AmEnvelopeDetector

/-- A sample turned by the angle whose cosine and sine are `c` and `s` keeps its length. -/
theorem turned (i q c s : Rat) (h : c * c + s * s = 1) :
    (i * c - q * s) * (i * c - q * s) + (i * s + q * c) * (i * s + q * c) = i * i + q * q := by
  grind

/-- The carrier after one more envelope `e`. -/
def follow (N c e : Rat) : Rat := c + (e - c) / N

/-- The carrier after the envelopes `es`, from `c`. -/
def carrier (N : Rat) : Rat → List Rat → Rat
  | c, [] => c
  | c, e :: es => carrier N (follow N c e) es

/-- What the envelopes leave above their carriers, added up. -/
def left (N : Rat) : Rat → List Rat → Rat
  | _, [] => 0
  | c, e :: es => (e - follow N c e) + left N (follow N c e) es

theorem left_over {N : Rat} (h : N ≠ 0) (es : List Rat) (c : Rat) :
    left N c es = (N - 1) * (carrier N c es - c) := by
  induction es generalizing c with
  | nil => simp only [left, carrier]; grind
  | cons e es ih =>
    simp only [left, carrier]
    rw [ih]
    generalize carrier N (follow N c e) es = d
    unfold follow
    grind

theorem follow_scales (N g c e : Rat) : follow N (g * c) (g * e) = g * follow N c e := by
  unfold follow; grind

theorem carrier_scales (N g : Rat) (es : List Rat) (c : Rat) :
    carrier N (g * c) (es.map (g * ·)) = g * carrier N c es := by
  induction es generalizing c with
  | nil => rfl
  | cons e es ih => simp only [List.map_cons, carrier]; rw [follow_scales, ih]

/-- The sound: what is above the carrier, in carriers. -/
def audio (e c : Rat) : Rat := (e - c) / c

theorem audio_scales {g c : Rat} (hg : g ≠ 0) (hc : c ≠ 0) (e : Rat) :
    audio (g * e) (g * c) = audio e c := by
  have h : g * c ≠ 0 := by grind
  unfold audio; grind

/-! ## The reference cases -/

/-- `es` are whole lengths of the samples `is`, `qs`, one for each. -/
def Envelope : List Int → List Int → List Nat → Prop
  | [], [], [] => True
  | i :: is, q :: qs, e :: es => ((e * e : Nat) : Int) = i * i + q * q ∧ Envelope is qs es
  | _, _, _ => False

instance decEnvelope : (is qs : List Int) → (es : List Nat) → Decidable (Envelope is qs es)
  | [], [], [] => .isTrue trivial
  | i :: is, q :: qs, e :: es =>
    have := decEnvelope is qs es
    inferInstanceAs (Decidable (((e * e : Nat) : Int) = i * i + q * q ∧ Envelope is qs es))
  | [], [], _ :: _ | [], _ :: _, _ | _ :: _, [], _ | _ :: _, _ :: _, [] => .isFalse (by simp [Envelope])

theorem envelope_unique : {is qs : List Int} → {es fs : List Nat} →
    Envelope is qs es → Envelope is qs fs → fs = es
  | [], [], [], [], _, _ => rfl
  | _ :: _, _ :: _, e :: _, f :: _, ⟨h, t⟩, ⟨h', t'⟩ => by
    have hs : f * f = e * e := by omega
    have : f = e := by
      rcases Nat.lt_trichotomy f e with l | l | l
      · have := Nat.mul_self_lt_mul_self l; omega
      · exact l
      · have := Nat.mul_self_lt_mul_self l; omega
    rw [this, envelope_unique t t']

/-- The last carrier of whole envelopes: it starts at the first one above zero. -/
def settled (N : Rat) : List Nat → Rat
  | [] => 0
  | 0 :: es => settled N es
  | e :: es => carrier N e ((e :: es).map (fun e : Nat => (e : Rat)))

/-- What a case states: the samples have these envelopes and no other whole ones, and the carrier
averaged over `N` samples ends at `num / den`. -/
def Answers (is qs : List Int) (N : Nat) (es : List Nat) (num den : Nat) : Prop :=
  (∀ fs, Envelope is qs fs ↔ fs = es) ∧ settled N es = (num : Rat) / den

theorem answers_of {is qs : List Int} {N : Nat} {es : List Nat} {num den : Nat}
    (h : Envelope is qs es ∧ settled N es = (num : Rat) / den) : Answers is qs N es num den :=
  ⟨fun _ => ⟨envelope_unique h.1, fun e => e ▸ h.1⟩, h.2⟩

example : Answers [3, 0] [4, 9] 2 [5, 9] 7 1 := answers_of (by decide +kernel)

end Algoglyph.AmEnvelopeDetector
