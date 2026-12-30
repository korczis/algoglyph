/-!
# Finding the blocks of the Radio Data System, in Lean 4

A model of the receiver in `algorithm.rhai`, over words of 26 bits, in Lean 4 core (no Mathlib): `remainder` is the
script's division in sixteen steps, `bursts` its list of errors, `start` its search, `read` its way from block to
block and `run` both together. A block is 16 bits of data and 10 check bits, the remainder of the data ten places up by
`x^10 + x^8 + x^7 + x^5 + x^4 + x^3 + 1`, to which one of five offset words is added.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `received`: whatever the data, a block comes in with the remainder of its errors added to its own offset word.
- `bursts_are`: the errors the script tries, for a repair of up to 5, are exactly those that lie within so many places.
- `bursts_seen`: no errors within 10 places have the remainder zero, so none goes unnoticed where the offset word is
  known. `bursts_apart`: no two within 5 places have the same remainder.
- `decode_known_offset`: so with a known offset word the data come out as they were sent exactly when nothing is wrong or
  all that is lies within the repair.
- `start_first` and `start_none`: the start is the first place from which two blocks show words that follow each other,
  and there is none exactly when no place is one. `offsets_apart`: the five words differ.
- `read_at`: from there every step stands 26 places after the one before and shows the remainder of what is there.
- `groups_come_through` and `groups_whole`: read from the first block of a group on, whole groups come out as sent, every
  block named and none lost, when what is wrong with each lies within the repair.
- `acquire_and_decode`: search and reading together. When no pair begins in the bits before the groups, and the first
  two blocks of the first group came in without errors, and what is wrong with any other lies within the repair, the
  run starts at that group and gives all blocks, all data and the station. Without the condition on the first two
  blocks it can fail: an example shows four blocks, each with one wrong bit, in which no start is found.
- `third_mistaken`: exactly one error within five places turns a third block of the kind C into C2 or back.
- The reference cases (`cases.lean`): the whole run, with places, syndromes, kinds, data, station, losses and name.

Not proved:
- That the first pair is the right start in noise, where a wrong one can look right.
- What comes out where more is wrong than the repair takes back: longer errors can leave zero (the generator itself, of
  11 places), or the remainder of a short burst, and then wrong data pass. Nor which of its two words a third block
  has when the second was lost: then its own remainder decides, and the error of `third_mistaken` misleads it.
- Anything about the name beyond the cases, or that `algorithm.rhai` or its check computes this model.
-/

namespace Algoglyph.RdsBlockSync

/-! ## The remainder, as the script divides -/

/-- A block of 26 bits, the first bit the highest. -/
abbrev Word := BitVec 26

/-- The generator `x^10 + x^8 + x^7 + x^5 + x^4 + x^3 + 1`. -/
def generator : Word := 0x5B9#26

/-- One of the sixteen steps of the division. -/
def divide (left : Word) (i : Nat) : Word :=
  if left.getLsbD (25 - i) then left ^^^ (generator <<< (15 - i)) else left

def remainder (word : Word) : Word := (List.range 16).foldl divide word

theorem divide_xor (a b : Word) (i : Nat) : divide (a ^^^ b) i = divide a i ^^^ divide b i := by
  unfold divide
  rw [BitVec.getLsbD_xor]
  generalize generator <<< (15 - i) = g
  cases a.getLsbD (25 - i) <;> cases b.getLsbD (25 - i) <;>
    simp only [Bool.xor_true, Bool.xor_false, Bool.not_true, Bool.not_false, Bool.false_eq_true, ite_true, ite_false] <;>
    (ext i hi; simp only [BitVec.getElem_xor]; cases a[i] <;> cases b[i] <;> cases g[i] <;> rfl)

theorem fold_xor (is : List Nat) (a b : Word) : is.foldl divide (a ^^^ b) = is.foldl divide a ^^^ is.foldl divide b := by
  induction is generalizing a b with
  | nil => rfl
  | cons i is ih => rw [List.foldl_cons, divide_xor, ih]; rfl

theorem remainder_xor (a b : Word) : remainder (a ^^^ b) = remainder a ^^^ remainder b := fold_xor _ a b

/-- What holds for nothing, for every single bit and with two words for their sum holds for every word. -/
theorem by_bits (P : Word → Prop) (none : P 0#26) (sum : ∀ a b, P a → P b → P (a ^^^ b))
    (one : ∀ n, n < 26 → P (1#26 <<< n)) (w : Word) : P w := by
  have go : ∀ n, n ≤ 26 → ∀ w : Word, (∀ i, n ≤ i → w.getLsbD i = false) → P w := by
    intro n
    induction n with
    | zero =>
      intro _ w h
      have : w = 0#26 := by ext i hi; rw [← BitVec.getLsbD_eq_getElem, h i (by omega)]; simp
      rw [this]; exact none
    | succ n ih =>
      intro hn w h
      by_cases b : w.getLsbD n = true
      · have e : w = (w ^^^ 1#26 <<< n) ^^^ 1#26 <<< n := by rw [BitVec.xor_assoc, BitVec.xor_self, BitVec.xor_zero]
        rw [e]
        refine sum _ _ (ih (by omega) _ fun i hi => ?_) (one n (by omega))
        rw [BitVec.getLsbD_xor, BitVec.getLsbD_shiftLeft, BitVec.getLsbD_one]
        by_cases s : i = n
        · subst s; simp [b]; omega
        · rw [h i (by omega)]; simp; omega
      · refine ih (by omega) w fun i hi => ?_
        by_cases s : i = n
        · subst s; simpa using b
        · exact h i (by omega)
  exact go 26 (Nat.le_refl _) w fun i hi => BitVec.getLsbD_of_ge w i hi

/-- Only the ten check bits. -/
def Small (w : Word) : Prop := ∀ i, 10 ≤ i → w.getLsbD i = false

theorem small_xor (a b : Word) (ha : Small a) (hb : Small b) : Small (a ^^^ b) := by
  intro i hi; rw [BitVec.getLsbD_xor, ha i hi, hb i hi]; rfl

theorem small_of (w : Word) (h : ∀ i, i < 26 → 10 ≤ i → w.getLsbD i = false) : Small w := by
  intro i hi
  by_cases s : i < 26
  · exact h i s hi
  · exact BitVec.getLsbD_of_ge w i (by omega)

theorem remainder_small (w : Word) : Small (remainder w) := by
  refine by_bits (fun w => Small (remainder w)) (small_of _ (by decide +kernel)) (fun a b ha hb => ?_) ?_ w
  · show Small (remainder (a ^^^ b))
    rw [remainder_xor]; exact small_xor _ _ ha hb
  · intro n hn
    refine small_of _ ?_
    revert n; decide +kernel

/-- What has only check bits is its own remainder. -/
theorem remainder_own (w : Word) (h : Small w) : remainder w = w := by
  have go : ∀ is : List Nat, (∀ i ∈ is, i < 16) → is.foldl divide w = w := by
    intro is
    induction is with
    | nil => intro _; rfl
    | cons i is ih =>
      intro l
      have : divide w i = w := by
        unfold divide; rw [h (25 - i) (by have := l i (by simp); omega)]; rfl
      rw [List.foldl_cons, this]; exact ih fun j hj => l j (by simp [hj])
  exact go _ fun i hi => List.mem_range.1 hi

/-! ## A block as the station builds it -/

/-- The sixteen bits of data. -/
def data (w : Word) : BitVec 16 := (w >>> 10).setWidth 16

theorem data_bit (w : Word) (i : Nat) (h : i < 16) : (data w).getLsbD i = w.getLsbD (10 + i) := by
  simp only [data, BitVec.getLsbD_setWidth, BitVec.getLsbD_ushiftRight, h, decide_true, Bool.true_and]

theorem data_xor (a b : Word) : data (a ^^^ b) = data a ^^^ data b := by
  ext i hi
  simp only [← BitVec.getLsbD_eq_getElem, data_bit _ _ hi, BitVec.getLsbD_xor]

theorem data_none (w : Word) : data w = 0#16 ↔ Small w := by
  constructor
  · intro h
    refine small_of w fun i hi l => ?_
    have := data_bit w (i - 10) (by omega)
    rw [h, show 10 + (i - 10) = i by omega] at this
    rw [← this]; simp
  · intro h
    ext i hi
    rw [← BitVec.getLsbD_eq_getElem, data_bit _ _ hi, h (10 + i) (by omega)]; simp

/-- The data before ten empty places. -/
def placed (d : BitVec 16) : Word := d.setWidth 26 <<< 10

theorem data_placed (d : BitVec 16) : data (placed d) = d := by
  ext i hi
  rw [← BitVec.getLsbD_eq_getElem, data_bit _ _ hi, placed, BitVec.getLsbD_shiftLeft, BitVec.getLsbD_setWidth,
    show 10 + i - 10 = i by omega, BitVec.getLsbD_eq_getElem hi]
  simp [show 10 + i < 26 by omega, show i < 26 by omega]

/-- What the station sends: the data, and their remainder with the offset word added. -/
def block (d : BitVec 16) (offset : Word) : Word := placed d ^^^ (remainder (placed d) ^^^ offset)

/-- Whatever the data, a block comes in with the remainder of its errors added to its own offset word. -/
theorem received (d : BitVec 16) (offset errors : Word) (h : Small offset) :
    remainder (block d offset ^^^ errors) = offset ^^^ remainder errors := by
  rw [remainder_xor, block, remainder_xor, remainder_own _ (small_xor _ _ (remainder_small _) h), ← BitVec.xor_assoc,
    BitVec.xor_self, BitVec.zero_xor]

theorem data_received (d : BitVec 16) (offset errors : Word) (h : Small offset) :
    data (block d offset ^^^ errors) = d ^^^ data errors := by
  rw [data_xor, block, data_xor, data_placed, (data_none _).2 (small_xor _ _ (remainder_small _) h), BitVec.xor_zero]

/-! ## Bursts of errors -/

/-- A burst of `len` bits: the first and the last are wrong, `mid` says which between them. -/
def burst (len mid : Nat) : Word := if len = 1 then 1#26 else BitVec.ofNat 26 (2 ^ (len - 1) ||| 2 * mid ||| 1)

/-- Every burst the script tries, in its order. -/
def bursts (repair : Nat) : List Word :=
  (List.range repair).flatMap fun l => (List.range (2 ^ (l + 1 - 2))).flatMap fun mid =>
    (List.range (27 - (l + 1))).map fun after => burst (l + 1) mid <<< after

/-- All that is wrong lies within `r` places. -/
def Within (r : Nat) (e : Word) : Prop := ∃ a, ∀ i, e.getLsbD i = true → a ≤ i ∧ i < a + r

/-- A word within `r` places is one of `r` bits, moved up. -/
theorem within_is (r : Nat) (hr : r ≤ 26) (e : Word) (h : Within r e) :
    ∃ a, a < 27 - r ∧ ∃ x, x < 2 ^ r ∧ e = BitVec.ofNat 26 x <<< a := by
  obtain ⟨a, h⟩ := h
  obtain ⟨b, hb, h⟩ : ∃ b, b < 27 - r ∧ ∀ i, e.getLsbD i = true → b ≤ i ∧ i < b + r := by
    by_cases s : a < 27 - r
    · exact ⟨a, s, h⟩
    · refine ⟨26 - r, by omega, fun i hi => ?_⟩
      have := h i hi
      have : i < 26 := BitVec.lt_of_getLsbD hi
      omega
  refine ⟨b, hb, (e >>> b).toNat, ?_, ?_⟩
  · refine Nat.lt_pow_two_of_testBit _ fun i hi => ?_
    have : (e >>> b).getLsbD i = false := by
      rw [BitVec.getLsbD_ushiftRight]
      by_cases t : e.getLsbD (b + i) = true
      · have := h _ t; omega
      · simpa using t
    exact this
  · ext i hi
    rw [← BitVec.getLsbD_eq_getElem, ← BitVec.getLsbD_eq_getElem, BitVec.ofNat_toNat, BitVec.setWidth_eq,
      BitVec.getLsbD_shiftLeft, BitVec.getLsbD_ushiftRight]
    by_cases t : i < b
    · have : e.getLsbD i = false := by
        by_cases u : e.getLsbD i = true
        · have := h _ u; omega
        · simpa using u
      simp [this, t]
    · rw [show b + (i - b) = i by omega]; simp [t, hi]

/-- What one more place up makes of a remainder. -/
def up (r : Word) : Word := (r <<< 1) ^^^ (if r.getLsbD 9 then generator else 0#26)

theorem up_xor (a b : Word) : up (a ^^^ b) = up a ^^^ up b := by
  unfold up
  rw [BitVec.shiftLeft_xor_distrib, BitVec.getLsbD_xor]
  generalize generator = g
  generalize a <<< 1 = p
  generalize b <<< 1 = q
  cases a.getLsbD 9 <;> cases b.getLsbD 9 <;>
    simp only [Bool.xor_true, Bool.xor_false, Bool.not_true, Bool.not_false, Bool.false_eq_true, ite_true, ite_false,
      BitVec.xor_zero] <;>
    (ext i hi; simp only [BitVec.getElem_xor]; cases p[i] <;> cases q[i] <;> cases g[i] <;> rfl)

theorem remainder_up (w : Word) :
    remainder (w <<< 1) = up (remainder w) ^^^ (if w.getLsbD 25 then up (remainder (1#26 <<< 25)) else 0#26) := by
  refine by_bits (fun w => remainder (w <<< 1)
    = up (remainder w) ^^^ (if w.getLsbD 25 then up (remainder (1#26 <<< 25)) else 0#26)) (by decide +kernel) ?_ (by decide +kernel) w
  intro a b ha hb
  show remainder ((a ^^^ b) <<< 1) = _
  rw [BitVec.shiftLeft_xor_distrib, remainder_xor, ha, hb, remainder_xor, up_xor, BitVec.getLsbD_xor]
  generalize up (remainder (1#26 <<< 25)) = c
  generalize up (remainder a) = p
  generalize up (remainder b) = q
  cases a.getLsbD 25 <;> cases b.getLsbD 25 <;>
    simp only [Bool.xor_true, Bool.xor_false, Bool.not_true, Bool.not_false, Bool.false_eq_true, ite_true, ite_false,
      BitVec.xor_zero] <;>
    (ext i hi; simp only [BitVec.getElem_xor]; cases p[i] <;> cases q[i] <;> cases c[i] <;> rfl)

/-- No remainder but nothing becomes nothing one place up. -/
theorem up_none (r : Word) (h : Small r) (z : up r = 0#26) : r = 0#26 := by
  have bit (i : Nat) : (up r).getLsbD i = false := by rw [z]; simp
  have nine : r.getLsbD 9 = false := by
    by_cases n : r.getLsbD 9 = true
    · have := bit 0
      unfold up at this
      rw [ite_eq_left n, BitVec.getLsbD_xor, BitVec.getLsbD_shiftLeft] at this
      simp [generator] at this
    · simpa using n
  ext i hi
  rw [← BitVec.getLsbD_eq_getElem]
  by_cases t : 10 ≤ i
  · rw [h i t]; simp
  · have := bit (i + 1)
    unfold up at this
    rw [nine] at this
    simp only [Bool.false_eq_true, ite_false, BitVec.xor_zero, BitVec.getLsbD_shiftLeft, Nat.add_sub_cancel] at this
    have : r.getLsbD i = false := by simpa [show i + 1 < 26 by omega] using this
    rw [this]; simp

/-- No burst of up to ten bits has the remainder zero, so none goes unnoticed where the offset word is known. -/
theorem bursts_seen (e : Word) (h : Within 10 e) (some : e ≠ 0#26) : remainder e ≠ 0#26 := by
  obtain ⟨a, ha, x, hx, rfl⟩ := within_is 10 (by omega) e h
  have high (i : Nat) (hi : 10 ≤ i) : (BitVec.ofNat 26 x).getLsbD i = false := by
    rw [BitVec.getLsbD_ofNat, Nat.testBit_lt_two_pow (Nat.lt_of_lt_of_le hx (Nat.pow_le_pow_right (by omega) hi))]
    simp
  have go : ∀ a, a < 17 → remainder (BitVec.ofNat 26 x <<< a) = 0#26 → BitVec.ofNat 26 x = 0#26 := by
    intro a
    induction a with
    | zero => intro _ z; rwa [BitVec.shiftLeft_zero, remainder_own _ high] at z
    | succ a ih =>
      intro l z
      refine ih (by omega) (up_none _ (remainder_small _) ?_)
      rw [BitVec.shiftLeft_add, remainder_up, BitVec.getLsbD_shiftLeft, high (25 - a) (by omega)] at z
      simpa using z
  intro z
  apply some
  rw [go a (by omega) z]; simp

/-- The script tries exactly the errors that lie within `r` places. -/
theorem bursts_are (r : Nat) (hr : r ≤ 5) (e : Word) : e ∈ bursts r ↔ e ≠ 0#26 ∧ Within r e := by
  have shape : ∀ l, l < 5 → ∀ mid, mid < 2 ^ (l + 1 - 2) →
      (burst (l + 1) mid).getLsbD 0 = true ∧ ∀ i, i < 26 → (burst (l + 1) mid).getLsbD i = true → i < l + 1 := by decide +kernel
  simp only [bursts, List.mem_flatMap, List.mem_map, List.mem_range]
  constructor
  · rintro ⟨l, hl, mid, hm, after, ha, rfl⟩
    obtain ⟨low, high⟩ := shape l (by omega) mid hm
    constructor
    · intro z
      have : (burst (l + 1) mid <<< after).getLsbD after = false := by rw [z]; simp
      rw [BitVec.getLsbD_shiftLeft, Nat.sub_self, low] at this
      simp at this; omega
    · refine ⟨after, fun i hi => ?_⟩
      rw [BitVec.getLsbD_shiftLeft] at hi
      simp only [Bool.and_eq_true, Bool.not_eq_true', decide_eq_false_iff_not, decide_eq_true_eq] at hi
      have := high (i - after) (by omega) hi.2
      omega
  · rintro ⟨n, h⟩
    obtain ⟨a, ha, x, hx, rfl⟩ := within_is r (by omega) e h
    have all : ∀ r, r < 6 → ∀ x, x < 2 ^ r → x = 0 ∨ ∃ l, l < r ∧ ∃ mid, mid < 2 ^ (l + 1 - 2) ∧ ∃ k, k < 5 ∧
        l + 1 + k ≤ r ∧ BitVec.ofNat 26 x = burst (l + 1) mid <<< k := by decide +kernel
    rcases all r (by omega) x hx with z | ⟨l, hl, mid, hm, k, _, hk, z⟩
    · subst z; exact absurd (by simp) n
    · exact ⟨l, hl, mid, hm, k + a, by omega, by rw [z, BitVec.shiftLeft_add]⟩

/-- Whether all numbers differ, by a mark at every one seen. -/
def distinct : List Nat → Nat → Bool
  | [], _ => true
  | x :: xs, seen => !seen.testBit x && distinct xs (seen ||| 1 <<< x)

theorem distinct_right (xs : List Nat) (seen : Nat) (h : distinct xs seen = true) :
    xs.Nodup ∧ ∀ x ∈ xs, seen.testBit x = false := by
  induction xs generalizing seen with
  | nil => simp
  | cons x xs ih =>
    simp only [distinct, Bool.and_eq_true, Bool.not_eq_true'] at h
    obtain ⟨n, m⟩ := ih _ h.2
    refine ⟨List.nodup_cons.2 ⟨fun a => ?_, n⟩, fun y hy => ?_⟩
    · have := m x a
      simp [Nat.testBit_or, Nat.testBit_shiftLeft] at this
    · rcases List.mem_cons.1 hy with rfl | hy
      · exact h.1
      · have := m y hy
        rw [Nat.testBit_or, Bool.or_eq_false_iff] at this; exact this.1

/-- No two of them have the same remainder. -/
theorem bursts_apart : ((bursts 5).map fun e => (remainder e).toNat).Nodup :=
  (distinct_right _ 0 (by decide +kernel)).1

theorem same_burst (a b : Word) (ha : a ∈ bursts 5) (hb : b ∈ bursts 5) (h : remainder a = remainder b) : a = b := by
  have go : ∀ l : List Word, (l.map fun e => (remainder e).toNat).Nodup → a ∈ l → b ∈ l → a = b := by
    intro l
    induction l with
    | nil => intro _ m; simp at m
    | cons c l ih =>
      intro n ma mb
      rw [List.map_cons, List.nodup_cons, List.mem_map] at n
      rcases List.mem_cons.1 ma with rfl | ma' <;> rcases List.mem_cons.1 mb with rfl | mb'
      · rfl
      · exact absurd ⟨b, mb', by rw [h]⟩ n.1
      · exact absurd ⟨a, ma', by rw [h]⟩ n.1
      · exact ih n.2 ma' mb'
  exact go _ bursts_apart ha hb

/-! ## The receiver -/

/-- The data of a block whose offset word is known: as they came when nothing is wrong, with one burst taken back where
one explains the remainder, and nothing otherwise. -/
def decode (repair : Nat) (offset w : Word) : Option (BitVec 16) :=
  let wrong := remainder w ^^^ offset
  if wrong = 0#26 then some (data w)
  else ((bursts repair).find? fun b => remainder b == wrong).map fun b => data (w ^^^ b)

theorem bursts_grow (r : Nat) (hr : r ≤ 5) (e : Word) (h : e ∈ bursts r) : e ∈ bursts 5 := by
  rw [bursts_are r hr] at h
  obtain ⟨n, a, w⟩ := h
  exact (bursts_are 5 (Nat.le_refl _) e).2 ⟨n, a, fun i hi => by have := w i hi; omega⟩

/-- The data come out as they were sent exactly when nothing is wrong or all that is lies within `repair` places. -/
theorem decode_known_offset (repair : Nat) (hr : repair ≤ 5) (d : BitVec 16) (offset e : Word) (h : Small offset) :
    decode repair offset (block d offset ^^^ e) = some d ↔ e = 0#26 ∨ Within repair e := by
  have wrong : remainder (block d offset ^^^ e) ^^^ offset = remainder e := by
    rw [received d offset e h, BitVec.xor_comm offset, BitVec.xor_assoc, BitVec.xor_self, BitVec.xor_zero]
  have same (x : BitVec 16) : d ^^^ x = d ↔ x = 0#16 := by
    constructor
    · intro s
      have : d ^^^ (d ^^^ x) = d ^^^ d := by rw [s]
      rwa [← BitVec.xor_assoc, BitVec.xor_self, BitVec.zero_xor] at this
    · rintro rfl; exact BitVec.xor_zero
  simp only [decode, wrong]
  by_cases z : remainder e = 0#26
  · rw [ite_eq_left z, data_received d offset e h, Option.some.injEq, same, data_none]
    constructor
    · intro s; exact Or.inl (by rw [← remainder_own e s, z])
    · rintro (rfl | w)
      · intro i _; simp
      · by_cases n : e = 0#26
        · subst n; intro i _; simp
        · exact absurd z (bursts_seen e (by obtain ⟨a, w⟩ := w; exact ⟨a, fun i hi => by have := w i hi; omega⟩) n)
  · rw [ite_eq_right z]
    have n : e ≠ 0#26 := by rintro rfl; exact z (by decide +kernel)
    constructor
    · intro s
      obtain ⟨b, hb, s⟩ := Option.map_eq_some_iff.1 s
      have m := List.mem_of_find?_eq_some hb
      have q : remainder b = remainder e := by simpa using List.find?_some hb
      rw [BitVec.xor_assoc, data_received d offset _ h, same, data_none] at s
      have o := remainder_own _ s
      rw [remainder_xor, q, BitVec.xor_self] at o
      have : e = b := by
        have : e ^^^ (e ^^^ b) = e := by rw [← o, BitVec.xor_zero]
        rwa [← BitVec.xor_assoc, BitVec.xor_self, BitVec.zero_xor, eq_comm] at this
      subst this
      exact Or.inr ((bursts_are repair hr e).1 m).2
    · rintro (rfl | w)
      · exact absurd rfl n
      · have m := (bursts_are repair hr e).2 ⟨n, w⟩
        cases f : (bursts repair).find? (fun b => remainder b == remainder e) with
        | none => exact absurd (List.find?_eq_none.1 f e m) (by simp)
        | some b =>
          have q : remainder b = remainder e := by simpa using List.find?_some f
          have := same_burst b e (bursts_grow _ hr _ (List.mem_of_find?_eq_some f)) (bursts_grow _ hr _ m) q
          subst this
          simp only [Option.map_some, BitVec.xor_assoc, BitVec.xor_self, BitVec.xor_zero]
          have := data_received d offset 0#26 h
          rw [BitVec.xor_zero] at this
          rw [this, (data_none 0#26).2 (by intro i _; simp), BitVec.xor_zero]

inductive Kind where
  | A | B | C | C2 | D
  deriving DecidableEq

/-- What is added to the check bits of each block. -/
def offset : Kind → Word
  | .A => 0x0FC#26 | .B => 0x198#26 | .C => 0x168#26 | .C2 => 0x350#26 | .D => 0x1B4#26

def follows : Kind → List Kind
  | .A => [.B] | .B => [.C, .C2] | .C => [.D] | .C2 => [.D] | .D => [.A]

def kinds : List Kind := [.A, .B, .C, .C2, .D]

theorem offset_small (k : Kind) : Small (offset k) := by
  refine small_of _ ?_
  cases k <;> decide +kernel

theorem offsets_apart (a b : Kind) (h : offset a = offset b) : a = b := by
  revert h; cases a <;> cases b <;> decide +kernel

/-- The 26 bits from place `i` on. -/
def window (s : List Bool) (i : Nat) : Word :=
  ((s.drop i).take 26).foldl (fun v b => (v <<< 1) ||| (if b then 1#26 else 0#26)) 0#26

/-- Two whole blocks from `i` on show two words that follow each other. -/
def Pair (s : List Bool) (i : Nat) : Prop :=
  i + 52 ≤ s.length ∧ ∃ a ∈ kinds, ∃ b ∈ follows a,
    remainder (window s i) = offset a ∧ remainder (window s (i + 26)) = offset b

instance (s : List Bool) (i : Nat) : Decidable (Pair s i) := inferInstanceAs (Decidable (_ ∧ _))

def start (s : List Bool) : Option Nat := (List.range (s.length - 51)).find? fun i => decide (Pair s i)

/-- The start is the first such place, and there is none exactly when no place is one. -/
theorem start_first (s : List Bool) (i : Nat) : start s = some i ↔ Pair s i ∧ ∀ j, j < i → ¬ Pair s j := by
  unfold start
  rw [List.find?_range_eq_some]
  simp only [decide_eq_true_eq, List.mem_range, Bool.not_eq_true', decide_eq_false_iff_not]
  constructor
  · rintro ⟨p, _, f⟩; exact ⟨p, f⟩
  · rintro ⟨p, f⟩; exact ⟨p, by have := p.1; omega, f⟩

theorem start_none (s : List Bool) : start s = none ↔ ∀ i, ¬ Pair s i := by
  unfold start
  rw [List.find?_eq_none]
  simp only [List.mem_range, decide_eq_true_eq]
  constructor
  · intro h i p; exact h i (by have := p.1; omega) p
  · intro h i _; exact h i

/-- Which of the two third blocks it is: the group's second block says so, and where that is lost the word itself. -/
def settle (k : Kind) (second : Option (BitVec 16)) (syndrome : Word) : Kind :=
  let other := match second with
    | some b => b.getLsbD 11
    | none => syndrome == offset .C2
  if k = .C ∧ other = true then .C2 else k

/-- What is kept of the second block's data while the group lasts. -/
def keep (k : Kind) (d second : Option (BitVec 16)) : Option (BitVec 16) :=
  match k with
  | .A => none | .B => d | .D => none | _ => second

structure Step where
  place : Nat
  kind : Kind
  syndrome : Word
  data : Option (BitVec 16)

/-- `n` blocks from `place` on; `second` is what the group's second block said, once it has come through. -/
def read (s : List Bool) (repair : Nat) : Nat → Nat → Kind → Option (BitVec 16) → List Step
  | 0, _, _, _ => []
  | n + 1, place, k, second =>
    let w := window s place
    let k := settle k second (remainder w)
    let d := decode repair (offset k) w
    ⟨place, k, remainder w, d⟩ :: read s repair n (place + 26) ((follows k).headD .A) (keep k d second)

/-- Every step stands 26 places after the one before, and shows the remainder of what is there. -/
theorem read_at (s : List Bool) (repair n place : Nat) (k : Kind) (second : Option (BitVec 16)) :
    (read s repair n place k second).map (fun t => (t.place, t.syndrome))
      = (List.range n).map fun i => (place + 26 * i, remainder (window s (place + 26 * i))) := by
  induction n generalizing place k second with
  | zero => rfl
  | succ n ih =>
    rw [read, List.map_cons, ih, List.range_succ_eq_map, List.map_cons, List.map_map]
    congr 1
    refine List.map_congr_left fun i _ => ?_
    simp only [Function.comp, Nat.succ_eq_add_one, show place + 26 + 26 * i = place + 26 * (i + 1) by omega]

/-- The four blocks of a group and what goes wrong with each. -/
structure Group where
  a : BitVec 16
  b : BitVec 16
  c : BitVec 16
  d : BitVec 16
  wrong : Fin 4 → Word

/-- The third block's offset word goes by a bit of the second. -/
def Group.third (g : Group) : Kind := if g.b.getLsbD 11 = true then .C2 else .C

/-- The words that come in for it. -/
def Group.words (g : Group) : List Word :=
  [block g.a (offset .A) ^^^ g.wrong 0, block g.b (offset .B) ^^^ g.wrong 1,
   block g.c (offset g.third) ^^^ g.wrong 2, block g.d (offset .D) ^^^ g.wrong 3]

/-- Whole groups come through: when from `place` on the stream holds them, each block with nothing wrong or with all
that is wrong within `repair` places, every block is named and its data come out as they were sent. -/
theorem groups_come_through (s : List Bool) (repair : Nat) (hr : repair ≤ 5) (gs : List Group) (place : Nat)
    (second : Option (BitVec 16))
    (heard : ∀ i (h : i < (gs.flatMap Group.words).length), window s (place + 26 * i) = (gs.flatMap Group.words)[i])
    (mild : ∀ g ∈ gs, ∀ j, g.wrong j = 0#26 ∨ Within repair (g.wrong j)) :
    (read s repair (4 * gs.length) place .A second).map (fun t => (t.kind, t.data))
      = gs.flatMap fun g => [(.A, some g.a), (.B, some g.b), (g.third, some g.c), (.D, some g.d)] := by
  induction gs generalizing place second with
  | nil => rfl
  | cons g gs ih =>
    have w0 := heard 0 (by simp [Group.words])
    have w1 := heard 1 (by simp [Group.words])
    have w2 := heard 2 (by simp [Group.words])
    have w3 := heard 3 (by simp [Group.words])
    simp only [List.flatMap_cons, Group.words, List.cons_append, List.getElem_cons_zero, List.getElem_cons_succ] at w0 w1 w2 w3
    have m := mild g (by simp)
    have good (d : BitVec 16) (k : Kind) (j : Fin 4) : decode repair (offset k) (block d (offset k) ^^^ g.wrong j) = some d :=
      (decode_known_offset repair hr d _ _ (offset_small k)).2 (m j)
    have rest := ih (place + 104) none
      (fun i h => by
        have := heard (i + 4) (by simp only [List.flatMap_cons, Group.words, List.length_append, List.length_cons, List.length_nil] at h ⊢; omega)
        rw [show place + 104 + 26 * i = place + 26 * (i + 4) by omega, this]
        simp only [List.flatMap_cons, Group.words, List.cons_append, List.nil_append, List.getElem_cons_succ])
      (fun g' h => mild g' (by simp [h]))
    have third (x : Word) : settle .C (some g.b) x = g.third := by
      unfold settle Group.third; simp
    have other (k : Kind) (h : k ≠ .C) (o : Option (BitVec 16)) (x : Word) : settle k o x = k := by
      unfold settle; rw [ite_eq_right (fun a : k = .C ∧ _ => h a.1)]
    have after : (follows g.third).headD .A = .D := by unfold Group.third; split <;> rfl
    have kept (d o : Option (BitVec 16)) : keep g.third d o = o := by unfold Group.third; split <;> rfl
    rw [List.length_cons, show 4 * (gs.length + 1) = 4 * gs.length + 1 + 1 + 1 + 1 by omega]
    rw [show place + 26 * 0 = place by omega] at w0
    rw [show place + 26 * 1 = place + 26 by omega] at w1
    rw [show place + 26 * 2 = place + 26 + 26 by omega] at w2
    rw [show place + 26 * 3 = place + 26 + 26 + 26 by omega] at w3
    have one (n p : Nat) (k k' : Kind) (o : Option (BitVec 16)) (d : BitVec 16) (j : Fin 4)
        (w : window s p = block d (offset k') ^^^ g.wrong j) (hk : ∀ x, settle k o x = k') :
        (read s repair (n + 1) p k o).map (fun t => (t.kind, t.data)) = (k', some d)
          :: (read s repair n (p + 26) ((follows k').headD .A) (keep k' (some d) o)).map (fun t => (t.kind, t.data)) := by
      rw [read, List.map_cons]
      simp only [hk, w, good]
    rw [one _ _ .A .A second g.a 0 w0 (other .A (by decide) _),
      show ((follows Kind.A).headD Kind.A) = Kind.B from rfl, one _ _ .B .B _ g.b 1 w1 (other .B (by decide) _),
      show ((follows Kind.B).headD Kind.A) = Kind.C from rfl, show keep Kind.B (some g.b) _ = some g.b from rfl,
      one _ _ .C g.third _ g.c 2 w2 third, after, kept, one _ _ .D .D _ g.d 3 w3 (other .D (by decide) _),
      show ((follows Kind.D).headD Kind.A) = Kind.A from rfl, show keep Kind.D (some g.d) (some g.b) = none from rfl,
      show place + 26 + 26 + 26 + 26 = place + 104 by omega, rest]
    rfl

/-- The code of the first block A that came through. -/
def station (steps : List Step) : Option (BitVec 16) := (steps.filter fun t => decide (t.kind = .A)).findSome? Step.data

/-- How many blocks were given up. -/
def lost (steps : List Step) : Nat := (steps.filter fun t => t.data.isNone).length

/-- So nothing of them is lost, and the station is the first block of the first group. -/
theorem groups_whole (s : List Bool) (repair : Nat) (hr : repair ≤ 5) (g : Group) (gs : List Group) (place : Nat)
    (heard : ∀ i (h : i < ((g :: gs).flatMap Group.words).length), window s (place + 26 * i) = ((g :: gs).flatMap Group.words)[i])
    (mild : ∀ h ∈ g :: gs, ∀ j, h.wrong j = 0#26 ∨ Within repair (h.wrong j)) :
    let steps := read s repair (4 * (g :: gs).length) place .A none
    lost steps = 0 ∧ station steps = some g.a := by
  intro steps
  have all := groups_come_through s repair hr (g :: gs) place none heard mild
  constructor
  · unfold lost
    rw [List.length_eq_zero_iff, List.filter_eq_nil_iff]
    intro t m
    have := List.mem_map_of_mem (f := fun t : Step => (t.kind, t.data)) m
    rw [all, List.mem_flatMap] at this
    obtain ⟨h, _, k⟩ := this
    simp only [List.mem_cons, List.not_mem_nil, or_false, Prod.mk.injEq] at k
    rcases k with k | k | k | k <;> simp [k.2]
  · revert all
    show steps.map _ = _ → _
    cases steps with
    | nil => intro h; simp at h
    | cons t ts =>
      intro h
      rw [List.flatMap_cons, List.map_cons, List.cons_append, List.cons.injEq, Prod.mk.injEq] at h
      simp [station, h.1.1, h.1.2]

/-! ## The whole run -/

/-- The kind of block whose offset word this is. -/
def named (x : Word) : Option Kind := kinds.find? fun k => x == offset k

/-- The search and the reading: every whole block from the first pair on, or nothing. -/
def run (s : List Bool) (repair : Nat) : Option Nat × List Step :=
  match start s with
  | none => (none, [])
  | some i => (some i, read s repair ((s.length - i) / 26) i ((named (remainder (window s i))).getD .A) none)

/-- The bits of a word in the order they are sent, the highest first. -/
def bitsOf (w : Word) : List Bool := (List.range 26).map fun i => w.getLsbD (25 - i)

def serialize (ws : List Word) : List Bool := ws.flatMap bitsOf

theorem bits_length (w : Word) : (bitsOf w).length = 26 := by simp [bitsOf]

theorem serialize_length (ws : List Word) : (serialize ws).length = 26 * ws.length := by
  induction ws with
  | nil => rfl
  | cons w ws ih =>
    have : serialize (w :: ws) = bitsOf w ++ serialize ws := rfl
    rw [this, List.length_append, ih, bits_length, List.length_cons]; omega

theorem packed (w : Word) :
    (bitsOf w).foldl (fun (v : Word) (b : Bool) => (v <<< 1) ||| (if b then 1#26 else 0#26)) 0#26 = w := by
  have go : ∀ n, n ≤ 26 → ((List.range n).map fun i => w.getLsbD (25 - i)).foldl
      (fun (v : Word) (b : Bool) => (v <<< 1) ||| (if b then 1#26 else 0#26)) 0#26 = w >>> (26 - n) := by
    intro n
    induction n with
    | zero => intro _; ext i hi; rw [← BitVec.getLsbD_eq_getElem, ← BitVec.getLsbD_eq_getElem, BitVec.getLsbD_ushiftRight]; simp
    | succ n ih =>
      intro l
      rw [List.range_succ, List.map_append, List.foldl_append, ih (by omega)]
      ext i hi
      simp only [List.map_cons, List.map_nil, List.foldl_cons, List.foldl_nil]
      rw [← BitVec.getLsbD_eq_getElem, ← BitVec.getLsbD_eq_getElem, BitVec.getLsbD_or, BitVec.getLsbD_shiftLeft,
        BitVec.getLsbD_ushiftRight, BitVec.getLsbD_ushiftRight]
      by_cases z : i = 0
      · subst z
        rw [show 26 - (n + 1) + 0 = 25 - n by omega]
        cases w.getLsbD (25 - n) <;> simp
      · have o : (if w.getLsbD (25 - n) = true then 1#26 else 0#26).getLsbD i = false := by
          split
          · rw [BitVec.getLsbD_one]; simp [z]
          · simp
        rw [o, show 26 - n + (i - 1) = 26 - (n + 1) + i by omega]
        simp [hi, show ¬ i < 1 by omega]
  have := go 26 (Nat.le_refl _)
  rw [Nat.sub_self, BitVec.ushiftRight_zero] at this
  exact this

/-- In a stream that holds whole blocks after some other bits, the window at a block shows it. -/
theorem window_at (ws : List Word) (before tail : List Bool) (i : Nat) (h : i < ws.length) :
    window (before ++ serialize ws ++ tail) (before.length + 26 * i) = ws[i] := by
  have cut : ∀ (ws : List Word) (i : Nat) (h : i < ws.length),
      ((serialize ws ++ tail).drop (26 * i)).take 26 = bitsOf ws[i] := by
    intro ws
    induction ws with
    | nil => intro i h; simp at h
    | cons w ws ih =>
      intro i h
      have e : serialize (w :: ws) ++ tail = bitsOf w ++ (serialize ws ++ tail) := by
        rw [← List.append_assoc]; rfl
      rw [e]
      cases i with
      | zero => rw [Nat.mul_zero, List.drop_zero, List.take_left' (bits_length w)]; rfl
      | succ i =>
        rw [show 26 * (i + 1) = (bitsOf w).length + 26 * i by rw [bits_length]; omega, List.drop_length_add_append]
        exact ih i (by simpa using h)
  unfold window
  rw [List.append_assoc, List.drop_length_add_append, cut ws i h, packed]

theorem clean_word (d : BitVec 16) (k : Kind) (e : Word) (z : e = 0#26) : remainder (block d (offset k) ^^^ e) = offset k := by
  rw [z, received d _ _ (offset_small k), show remainder 0#26 = 0#26 by decide +kernel, BitVec.xor_zero]

/-- A run over a stream that shows whole groups from `place` on and a pair nowhere before. -/
theorem run_from (s : List Bool) (repair : Nat) (g : Group) (gs : List Group) (place rest : Nat)
    (short : rest < 26) (size : s.length = place + 26 * (4 * (g :: gs).length) + rest)
    (first : g.wrong 0 = 0#26) (next : g.wrong 1 = 0#26) (quiet : ∀ j, j < place → ¬ Pair s j)
    (heard : ∀ i (h : i < ((g :: gs).flatMap Group.words).length), window s (place + 26 * i) = ((g :: gs).flatMap Group.words)[i]) :
    run s repair = (some place, read s repair (4 * (g :: gs).length) place .A none) := by
  have shown (i : Nat) (w : Word) (h : ((g :: gs).flatMap Group.words)[i]? = some w) : window s (place + 26 * i) = w := by
    obtain ⟨l, e⟩ := List.getElem?_eq_some_iff.1 h
    rw [heard i l, e]
  have r0 := congrArg remainder (shown 0 (block g.a (offset .A) ^^^ g.wrong 0) (by simp [Group.words]))
  have r1 := congrArg remainder (shown 1 (block g.b (offset .B) ^^^ g.wrong 1) (by simp [Group.words]))
  rw [clean_word _ _ _ first, Nat.mul_zero, Nat.add_zero] at r0
  rw [clean_word _ _ _ next, Nat.mul_one] at r1
  have long : 1 ≤ (g :: gs).length := by rw [List.length_cons]; omega
  have found : start s = some place := by
    rw [start_first]
    exact ⟨⟨by omega, .A, by decide, .B, by decide, r0, r1⟩, quiet⟩
  have blocks : (s.length - place) / 26 = 4 * (g :: gs).length := by rw [size]; omega
  have name : named (offset .A) = some .A := by decide +kernel
  unfold run
  rw [found]
  show (some place, read s repair ((s.length - place) / 26) place ((named (remainder (window s place))).getD .A) none) = _
  rw [blocks, r0, name, Option.getD_some]

/-- Search and reading together. The stream holds some bits in which no pair begins, then whole groups, then less than a
block. The first two blocks came in without errors, and what is wrong with any other lies within the repair. Then the
run starts at the first group, names every block and gives all data as they were sent, loses none, and takes the
station from the first block. -/
theorem acquire_and_decode (repair : Nat) (hr : repair ≤ 5) (g : Group) (gs : List Group) (before tail : List Bool)
    (short : tail.length < 26) (first : g.wrong 0 = 0#26) (next : g.wrong 1 = 0#26)
    (quiet : ∀ j, j < before.length → ¬ Pair (before ++ serialize ((g :: gs).flatMap Group.words) ++ tail) j)
    (mild : ∀ h ∈ g :: gs, ∀ j, h.wrong j = 0#26 ∨ Within repair (h.wrong j)) :
    let out := run (before ++ serialize ((g :: gs).flatMap Group.words) ++ tail) repair
    out.1 = some before.length ∧ lost out.2 = 0 ∧ station out.2 = some g.a ∧
      out.2.map (fun t => (t.kind, t.data))
        = (g :: gs).flatMap fun h => [(.A, some h.a), (.B, some h.b), (h.third, some h.c), (.D, some h.d)] := by
  have many : ∀ gs : List Group, (gs.flatMap Group.words).length = 4 * gs.length := by
    intro gs
    induction gs with
    | nil => rfl
    | cons g gs ih => rw [List.flatMap_cons, List.length_append, ih, List.length_cons]; simp only [Group.words, List.length_cons, List.length_nil]; omega
  have heard := fun i h => window_at ((g :: gs).flatMap Group.words) before tail i h
  have size : (before ++ serialize ((g :: gs).flatMap Group.words) ++ tail).length
      = before.length + 26 * (4 * (g :: gs).length) + tail.length := by
    rw [List.length_append, List.length_append, serialize_length, many]
  have a := groups_whole _ repair hr g gs before.length heard mild
  have e := run_from _ repair g gs before.length tail.length short size first next quiet heard
  intro out
  have o : out = _ := e
  rw [o]
  exact ⟨rfl, a.1, a.2, groups_come_through _ repair hr (g :: gs) before.length none heard mild⟩

-- without that condition on the first two blocks the groups can go unheard: here each has one wrong bit, which a repair
-- of one takes back, and yet there is no start
example : start (serialize [253#26, 409#26, 361#26, 437#26]) = none := by decide +kernel

/-- The one error within five places that turns a third block of the first kind into one of the second, or back: three wrong bits. -/
theorem third_mistaken (e : Word) (h : e ∈ bursts 5) :
    remainder (e ^^^ offset .C) = offset .C2 ↔ e = 0b11001#26 <<< 20 := by
  have one : remainder (0b11001#26 <<< 20) = offset .C ^^^ offset .C2 := by decide +kernel
  rw [remainder_xor, remainder_own _ (offset_small .C)]
  constructor
  · intro z
    refine same_burst _ _ h (by decide +kernel) ?_
    rw [one, ← z, BitVec.xor_comm (remainder e), ← BitVec.xor_assoc, BitVec.xor_self, BitVec.zero_xor]
  · rintro rfl
    rw [one, BitVec.xor_comm (offset .C), BitVec.xor_assoc, BitVec.xor_self, BitVec.xor_zero]

/-! ## The reference cases -/

/-- What the script makes of a code: a sign that can be read, or a question mark. -/
def letter (c : Nat) : Nat := if c < 32 ∨ 126 < c then 63 else c

/-- The name: a last block fills two of the eight places where the group's second came through and says it carries them. -/
def spell : List Step → Option (BitVec 16) → List Nat → List Nat
  | [], _, name => name
  | t :: ts, second, name => spell ts (keep t.kind t.data second) <|
    match t.kind, second, t.data with
    | .D, some b, some d =>
      if b.toNat / 4096 = 0 then
        (name.set (2 * (b.toNat % 4)) (letter (d.toNat / 256))).set (2 * (b.toNat % 4) + 1) (letter (d.toNat % 256))
      else name
    | _, _, _ => name

/-- Data as the script writes them: -1 where there are none. -/
def told (d : Option (BitVec 16)) : Int := match d with | some d => d.toNat | none => -1

def Kind.number : Kind → Nat
  | .A => 0 | .B => 1 | .C => 2 | .C2 => 3 | .D => 4

/-- What a case states is the whole run: the places of all blocks from the first pair on, their syndromes, the data as
they came in, the kind of each, the data after repair with -1 for a block that is lost, the station and the count of
the lost, and the codes of the eight letters of the name. -/
def Answers (bits : List Nat) (repair : Nat) (at_ syndromes words kinds : List Nat) (datas station_lost : List Int)
    (name : List Nat) : Prop :=
  let s := bits.map (· == 1)
  let steps := (run s repair).2
  (∀ b ∈ bits, b ≤ 1) ∧ repair ≤ 5 ∧ at_ = steps.map Step.place ∧ syndromes = steps.map (fun t => t.syndrome.toNat)
    ∧ words = at_.map (fun i => (data (window s i)).toNat) ∧ kinds = steps.map (fun t => t.kind.number)
    ∧ datas = steps.map (fun t => told t.data) ∧ station_lost = [told (station steps), (lost steps : Int)]
    ∧ name = spell steps none (List.replicate 8 95)

end Algoglyph.RdsBlockSync
