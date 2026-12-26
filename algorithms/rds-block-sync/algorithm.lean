/-!
# Finding the blocks of the Radio Data System, in Lean 4

What `algorithm.rhai` rests on, over single bits, in Lean 4 core (no Mathlib). A block is 16 bits of data
and 10 check bits, the remainder of the data by `x^10 + x^8 + x^7 + x^5 + x^4 + x^3 + 1`, to which one of
five offset words is added. The remainder of the whole block is its syndrome.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `syndrome_xor`: the syndrome of two words added bit by bit is the sum of their syndromes.
- `received`: whatever the data, a block comes in with the syndrome of its errors added to its own offset
  word. So one without errors shows its offset, and a wrong one shows only what is wrong with it.
- `offsets_apart`: the five offset words differ, so an errorless block says which of the group it is.
- `bursts_seen`: no burst of up to 10 bits has the syndrome zero, so none goes unnoticed.
- `short_bursts_apart`: no two bursts of up to 5 bits in a block have the same syndrome, so each of them
  can be found and taken back.
- The reference cases (`cases.lean`): the syndrome and the data of every block.

Not proved:
- That the search finds the right start in noise, where a wrong one can look right, or that
  `algorithm.rhai` computes this model.
-/

namespace Algoglyph.RdsBlockSync

/-- The generator without its highest term. -/
def generator : BitVec 10 := 0x1B9#10

/-- One more bit into the remainder. -/
def feed (r : BitVec 10) (b : Bool) : BitVec 10 :=
  (r <<< 1) ^^^ (if b then 1#10 else 0#10) ^^^ (if r.msb then generator else 0#10)

/-- The remainder of a word, its first bit the highest. -/
def syndrome (w : List Bool) : BitVec 10 := w.foldl feed 0#10

/-- Two words added bit by bit. -/
def add (v w : List Bool) : List Bool := List.zipWith xor v w

theorem feed_xor (r s : BitVec 10) (b c : Bool) :
    feed (r ^^^ s) (xor b c) = feed r b ^^^ feed s c := by
  unfold feed
  rw [BitVec.shiftLeft_xor_distrib, BitVec.msb_xor]
  cases b <;> cases c <;> cases r.msb <;> cases s.msb <;>
    simp only [Bool.xor_true, Bool.xor_false, Bool.not_true, Bool.not_false, Bool.false_eq_true, ite_true,
      ite_false, BitVec.xor_zero] <;>
    (ext i hi; simp only [BitVec.getElem_xor]; grind)

theorem fold_xor (v w : List Bool) (h : v.length = w.length) (r s : BitVec 10) :
    (add v w).foldl feed (r ^^^ s) = v.foldl feed r ^^^ w.foldl feed s := by
  induction v generalizing w r s with
  | nil => cases w with
    | nil => rfl
    | cons => simp at h
  | cons b v ih => cases w with
    | nil => simp at h
    | cons c w =>
      simp only [add, List.zipWith_cons_cons, List.foldl_cons]
      rw [feed_xor]
      exact ih w (by simpa using h) _ _

theorem syndrome_xor (v w : List Bool) (h : v.length = w.length) :
    syndrome (add v w) = syndrome v ^^^ syndrome w := by
  have := fold_xor v w h 0#10 0#10
  rwa [BitVec.xor_self] at this

/-- Ten bits as a word, the highest first. -/
def word (c : BitVec 10) : List Bool := (List.range 10).map fun i => c.getLsbD (9 - i)

/-- What the station sends: the data, and the check bits with the offset word added. -/
def block (data : List Bool) (offset : BitVec 10) : List Bool :=
  data ++ word (syndrome (data ++ word 0#10) ^^^ offset)

theorem word_alone : ∀ c : BitVec 10, (word c).foldl feed 0#10 = c := by decide +kernel

theorem fold_word (r c : BitVec 10) : (word c).foldl feed r = (word 0#10).foldl feed r ^^^ c := by
  have e : word c = add (word 0#10) (word c) := by
    simp only [word, add, List.range, List.range.loop, List.map_cons, List.map_nil, List.zipWith_cons_cons,
      List.zipWith_nil_right, BitVec.getLsbD_zero, Bool.false_xor]
  have := fold_xor (word 0#10) (word c) (by simp [word]) r 0#10
  rw [← e, word_alone, BitVec.xor_zero] at this
  exact this

theorem sent (data : List Bool) (offset : BitVec 10) : syndrome (block data offset) = offset := by
  unfold block syndrome
  rw [List.foldl_append, fold_word, List.foldl_append, ← BitVec.xor_assoc, BitVec.xor_self, BitVec.zero_xor]

theorem received (data errors : List Bool) (offset : BitVec 10)
    (h : (block data offset).length = errors.length) :
    syndrome (add (block data offset) errors) = offset ^^^ syndrome errors := by
  rw [syndrome_xor _ _ h, sent]

/-- The offset words A, B, C, C' and D. -/
def offsets : List (BitVec 10) := [0x0FC#10, 0x198#10, 0x168#10, 0x350#10, 0x1B4#10]

theorem offsets_apart : offsets.Nodup := by decide +kernel

/-- A burst: `len` bits of which the first and the last are wrong, `mid` saying which between them, with
`after` right bits behind it. -/
def burst (len mid after : Nat) : List Bool :=
  (List.range len).map (fun i => i == 0 || i + 1 == len || mid.testBit (i - 1)) ++ List.replicate after false

theorem bursts_seen : ∀ len, len < 11 → 0 < len → ∀ mid, mid < 2 ^ (len - 2) → ∀ after, after < 27 - len →
    syndrome (burst len mid after) ≠ 0#10 := by decide +kernel

/-- The syndromes of every burst of up to 5 bits in a block. -/
def shortBursts : List Nat :=
  (List.range 5).flatMap fun l => (List.range (2 ^ (l - 1))).flatMap fun mid =>
    (List.range (26 - l)).map fun after => (syndrome (burst (l + 1) mid after)).toNat

theorem short_bursts_apart : shortBursts.Nodup := by decide +kernel

/-! ## The reference cases -/

/-- The number a word stands for. -/
def value (w : List Bool) : Nat := w.foldl (fun v b => 2 * v + b.toNat) 0

/-- What a case states: the block at each of these places has this syndrome and carries this data. -/
def Answers (bits : List Nat) (at_ syndromes data : List Nat) : Prop :=
  ∀ k, k < at_.length →
    let w := ((bits.drop (at_.getD k 0)).take 26).map (· == 1)
    (syndrome w).toNat = syndromes.getD k 0 ∧ value (w.take 16) = data.getD k 0

end Algoglyph.RdsBlockSync
