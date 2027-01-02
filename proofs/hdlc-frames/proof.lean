/-!
# The frames of HDLC, as packet radio and AIS send them

The model is of `crates/algoglyph-kernels/src/dsp/modem/hdlc.rs`. The sender is `levels`: the check behind the
bytes, each byte's lowest bit first, a zero put in after five ones, a flag behind each frame, a zero said by a
change of level (NRZI). The receiver is `Frames::process`, bit for bit: `Heard` holds its `open`, `ones` and the
bits since the last flag, `step` has the branches of its loop, and `accept` is what `flag` does with the bits.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `payloads`: of any payloads of the least length or longer, sent one behind the other, the receiver gives exactly
  those, in their order, and refuses none: through the check, the bytes, the stuffing and the flags.
- `residue`: the check's own two bytes leave 0xF0B8 behind any bytes, which is what the receiver asks for.
- `start_up`: a receiver as `Frames::new` makes it, and a sender that opens with two flags at any level: whether
  or not it knows that level, or which tone is which, at most an empty frame comes first, which `accept` refuses
  (`empty_refused`), and then exactly the frames. `from_anywhere` says the same of any state and one flag: at most
  two pieces of what was before come first.
- `over_levels`, `either_tone`: the frames come through the levels, and through every level exchanged.
- `cut_anywhere`: bits heard in two pieces give what they give in one.
- `no_flag`: the bits sent between two flags never have six ones in a row, as a flag has.
- `given_up`: after seven ones nothing is given and the receiver stays closed for as long as no flag comes,
  whatever else does.
- `grows_little`: `n` bits become no more than `6 n / 5`.

Not proved:
- That `hdlc.rs` computes these definitions: it is Rust, and no proof connects them; its tests hold frames of
  only ones, of flags and of every byte, whole and cut into pieces of 1 and of 7 bits.
- What a frame longer than the greatest length does: the program stops listening until the next flag. The model
  has no greatest length, so `payloads` says nothing of it, nor of the program's count of damaged frames.
- The program counts ones in 32 bits; the model's count has no end. A level is a soft value over zero; the model
  begins where that is decided.
- Anything about a bit received wrong, and how seldom the check lets a damaged frame through.
-/
namespace HdlcFrames

/-- What is sent for `bits` after `k` ones in a row: a zero follows every fifth one. -/
def stuff : Nat → List Bool → List Bool
  | _, [] => []
  | _, false :: rest => false :: stuff 0 rest
  | k, true :: rest => if k = 4 then true :: false :: stuff 0 rest else true :: stuff (k + 1) rest

/-- What stands between two frames. -/
def flag : List Bool := [false, true, true, true, true, true, true, false]

/-- Frames one behind the other, each closed by a flag. -/
def sent : List (List Bool) → List Bool
  | [] => []
  | frame :: rest => stuff 0 frame ++ flag ++ sent rest

/-- What the receiver holds: whether it is behind a flag, the ones in a row, and the bits since that flag. -/
structure Heard where
  isOpen : Bool
  ones : Nat
  bits : List Bool

def Heard.push (h : Heard) (bit : Bool) : List Bool := if h.isOpen then h.bits ++ [bit] else h.bits

/-- One bit: what the receiver holds then, and the frame it gives, if it gives one. -/
def step (h : Heard) : Bool → Heard × List (List Bool)
  | true =>
    if h.ones < 5 then (⟨h.isOpen, h.ones + 1, h.push true⟩, [])
    else if h.ones = 5 then (⟨h.isOpen, 6, h.bits⟩, [])
    else (⟨false, h.ones + 1, h.bits⟩, [])
  | false =>
    if h.ones = 5 then (⟨h.isOpen, 0, h.bits⟩, [])
    else if h.ones = 6 then (⟨true, 0, []⟩, if h.isOpen then [h.bits.take (h.bits.length - 6)] else [])
    else (⟨h.isOpen, 0, h.push false⟩, [])

/-- Every frame it gives over a row of bits. -/
def run (h : Heard) : List Bool → List (List Bool)
  | [] => []
  | bit :: rest => (step h bit).2 ++ run (step h bit).1 rest

/-- What the receiver holds just behind a flag. -/
def fresh : Heard := ⟨true, 0, []⟩

/-- Six bits of the flag were taken for bits of the frame, and are cut off again. -/
theorem cut (g : List Bool) :
    (g ++ [false, true, true, true, true, true]).take ((g ++ [false, true, true, true, true, true]).length - 6) = g := by
  simp

/-- A flag behind bits `g` gives them, and the receiver begins anew. -/
theorem closes (g rest : List Bool) (k : Nat) (hk : k < 5) :
    run ⟨true, k, g⟩ (flag ++ rest) = g :: run fresh rest := by
  have h5 : k ≠ 5 := by omega
  have h6 : k ≠ 6 := by omega
  simp [flag, run, step, Heard.push, h5, h6, fresh]

/-- What was put in is taken out, and nothing else, whatever the bits. -/
theorem one_frame : ∀ (bits g rest : List Bool) (k : Nat), k < 5 →
    run ⟨true, k, g⟩ (stuff k bits ++ flag ++ rest) = (g ++ bits) :: run fresh rest
  | [], g, rest, k, hk => by simpa [stuff] using closes g rest k hk
  | false :: more, g, rest, k, hk => by
    have h5 : k ≠ 5 := by omega
    have h6 : k ≠ 6 := by omega
    have := one_frame more (g ++ [false]) rest 0 (by omega)
    simp only [List.append_assoc] at this
    simp [stuff, run, step, Heard.push, h5, h6, this]
  | true :: more, g, rest, k, hk => by
    by_cases h4 : k = 4
    · subst h4
      have := one_frame more (g ++ [true]) rest 0 (by omega)
      simp only [List.append_assoc] at this
      simp [stuff, run, step, Heard.push, this]
    · have := one_frame more (g ++ [true]) rest (k + 1) (by omega)
      simp only [List.append_assoc] at this
      simp [stuff, run, step, Heard.push, h4, hk, this]

/-- Of any frames sent one behind the other the receiver gives exactly those, in their order, -/
theorem each_frame : ∀ frames : List (List Bool), run fresh (sent frames) = frames
  | [] => rfl
  | frame :: rest => by
    have := one_frame frame [] (sent rest) 0 (by omega)
    simp only [List.nil_append] at this
    simp only [sent, fresh]
    rw [this, each_frame rest]

/-- and one flag is enough to begin, whatever was heard before it. -/
theorem from_anywhere (h : Heard) (frames : List (List Bool)) :
    ∃ before, before.length ≤ 2 ∧ run h (flag ++ sent frames) = before ++ frames := by
  have key : ∀ (o : Bool) (g : List Bool), ∃ b, b.length ≤ 1 ∧
      run ⟨o, 0, g⟩ ([true, true, true, true, true, true, false] ++ sent frames) = b ++ frames := by
    intro o g
    have e := each_frame frames
    unfold fresh at e
    cases o
    · exact ⟨[], by simp, by simp [run, step, Heard.push, e]⟩
    · exact ⟨[(g ++ [true, true, true, true, true]).take ((g ++ [true, true, true, true, true]).length - 6)],
        by simp, by simp [run, step, Heard.push, e]⟩
  obtain ⟨b, hb, eb⟩ := key (step h false).1.isOpen (step h false).1.bits
  have zero : (step h false).1.ones = 0 := by
    simp only [step]; split <;> (try split) <;> rfl
  have same : (step h false).1 = ⟨(step h false).1.isOpen, 0, (step h false).1.bits⟩ := by
    rw [← zero]
  have few : (step h false).2.length ≤ 1 := by
    simp only [step]; split <;> (try split) <;> (try split) <;> simp
  refine ⟨(step h false).2 ++ b, by simp only [List.length_append]; omega, ?_⟩
  show (step h false).2 ++ run (step h false).1 ([true, true, true, true, true, true, false] ++ sent frames) = _
  rw [same, eb, List.append_assoc]

/-- What the receiver holds after a row of bits. -/
def after (h : Heard) : List Bool → Heard
  | [] => h
  | bit :: rest => after (step h bit).1 rest

/-- Bits heard in two pieces give what they give in one. -/
theorem cut_anywhere (h : Heard) (a b : List Bool) : run h (a ++ b) = run h a ++ run (after h a) b := by
  induction a generalizing h with
  | nil => rfl
  | cons bit rest ih => simp [run, after, ih]

/-- A closed receiver behind a zero and `k` ones, or behind seven ones or more, before any flag. -/
theorem closed_until_flag : ∀ (bits g : List Bool) (k : Nat),
    (k ≤ 6 → ¬ flag <:+: false :: (List.replicate k true ++ bits)) → (6 < k → ¬ flag <:+: bits) →
    run ⟨false, k, g⟩ bits = [] ∧ (after ⟨false, k, g⟩ bits).isOpen = false
  | [], _, _, _, _ => by simp [run, after]
  | true :: rest, g, k, few, many => by
    have mono : ∀ {l : List Bool}, ¬ flag <:+: l → ∀ {m : List Bool}, m <:+: l → ¬ flag <:+: m :=
      fun h _ hm hf => h (hf.trans hm)
    have next : (step ⟨false, k, g⟩ true) = (⟨false, k + 1, g⟩, []) := by
      by_cases a : k < 5
      · simp [step, Heard.push, a]
      · by_cases b : k = 5
        · simp [step, b]
        · simp [step, a, b]
    have ih := closed_until_flag rest g (k + 1)
      (fun le => by
        have := few (by omega)
        rwa [show List.replicate k true ++ true :: rest = List.replicate (k + 1) true ++ rest by
          rw [List.replicate_succ', List.append_assoc]; rfl] at this)
      (fun lt => by
        by_cases c : k ≤ 6
        · exact mono (few c) ⟨false :: (List.replicate k true ++ [true]), [], by simp⟩
        · exact mono (many (by omega)) ⟨[true], [], by simp⟩)
    simp only [run, after, next, List.nil_append]
    exact ih
  | false :: rest, g, k, few, many => by
    have no6 : k ≠ 6 := by
      rintro rfl
      exact few (by omega) ⟨[], rest, by simp [flag, List.replicate]⟩
    have next : (step ⟨false, k, g⟩ false) = (⟨false, 0, g⟩, []) := by
      by_cases b : k = 5
      · simp [step, b]
      · simp [step, Heard.push, b, no6]
    have ih := closed_until_flag rest g 0
      (fun _ hf => by
        by_cases c : k ≤ 6
        · exact few c (hf.trans ⟨false :: List.replicate k true, [], by simp⟩)
        · exact many (by omega) (by simpa using hf))
      (fun lt => by omega)
    simp only [run, after, next, List.nil_append]
    exact ih

/-- After seven ones the sender has given the frame up: nothing is given, and the receiver stays closed, for as
long as no flag comes, whatever it held and whatever else comes. -/
theorem given_up (o : Bool) (k : Nat) (g bits : List Bool) (none : ¬ flag <:+: bits) :
    run (step ⟨o, k + 6, g⟩ true).1 bits = [] ∧ (after (step ⟨o, k + 6, g⟩ true).1 bits).isOpen = false := by
  have next : (step ⟨o, k + 6, g⟩ true).1 = ⟨false, k + 7, g⟩ := by
    have a : ¬ k + 6 < 5 := by omega
    simp [step, a]
  rw [next]
  exact closed_until_flag bits g (k + 7) (fun h => by omega) (fun _ => none)

/-- After `k` ones, no more than five in a row. -/
def short : Nat → List Bool → Bool
  | _, [] => true
  | _, false :: rest => short 0 rest
  | k, true :: rest => decide (k < 5) && short (k + 1) rest

/-- Six ones in a row never stand in what is sent for the bits. -/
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

theorem read_key : ∀ (bits : List Bool) (level : Bool), read level (key level bits) = bits
  | [], _ => rfl
  | bit :: rest, level => by
    simp only [key, read, read_key rest]
    cases level <;> cases bit <;> rfl

theorem read_turned : ∀ (bits : List Bool) (level : Bool),
    read (!level) ((key level bits).map (!·)) = bits
  | [], _ => rfl
  | bit :: rest, level => by
    simp only [key, read, List.map_cons, read_turned rest]
    cases level <;> cases bit <;> rfl

/-- The frames come through the levels, -/
theorem over_levels (frames : List (List Bool)) (level : Bool) :
    run fresh (read level (key level (sent frames))) = frames := by
  rw [read_key, each_frame]

/-- and the same ones with every level exchanged: it need not be known which tone is which. -/
theorem either_tone (frames : List (List Bool)) (level : Bool) :
    run fresh (read (!level) ((key level (sent frames)).map (!·))) = frames := by
  rw [read_turned, each_frame]

/-- Levels read from a level that was not the sender's: only the first bit can be wrong, -/
theorem read_from (before level bit : Bool) (rest : List Bool) :
    ∃ first, read before (key level (bit :: rest)) = first :: rest := by
  refine ⟨(level == bit) == before, ?_⟩
  simp only [key, read, read_key]

/-- and so it is with every level exchanged. -/
theorem read_from_turned (before level bit : Bool) (rest : List Bool) :
    ∃ first, read before ((key level (bit :: rest)).map (!·)) = first :: rest := by
  refine ⟨(!(level == bit)) == before, ?_⟩
  simp only [key, read, List.map_cons, read_turned]

/-- What `Frames::new` holds. -/
def new : Heard := ⟨false, 0, []⟩

theorem opened (first : Bool) (frames : List (List Bool)) :
    ∃ before, (before = [] ∨ before = [[]]) ∧
      run new (first :: ([true, true, true, true, true, true, false] ++ (flag ++ sent frames))) = before ++ frames := by
  have e := each_frame frames
  unfold fresh at e
  cases first
  · exact ⟨[[]], Or.inr rfl, by simp [new, run, step, Heard.push, flag, e]⟩
  · exact ⟨[], Or.inl rfl, by simp [new, run, step, Heard.push, flag, e]⟩

/-- A new receiver, and a sender whose level it does not know: two flags are enough to begin, and so they are
where the two tones are exchanged. -/
theorem start_up (before level : Bool) (frames : List (List Bool)) :
    (∃ b, (b = [] ∨ b = [[]]) ∧ run new (read before (key level (flag ++ (flag ++ sent frames)))) = b ++ frames) ∧
    (∃ b, (b = [] ∨ b = [[]]) ∧
      run new (read before ((key level (flag ++ (flag ++ sent frames))).map (!·))) = b ++ frames) := by
  have e : flag ++ (flag ++ sent frames) =
      false :: ([true, true, true, true, true, true, false] ++ (flag ++ sent frames)) := rfl
  constructor
  · obtain ⟨first, h⟩ := read_from before level false ([true, true, true, true, true, true, false] ++ (flag ++ sent frames))
    rw [e, h]; exact opened first frames
  · obtain ⟨first, h⟩ := read_from_turned before level false ([true, true, true, true, true, true, false] ++ (flag ++ sent frames))
    rw [e, h]; exact opened first frames

/-! ## The bytes and their check -/

abbrev Byte := BitVec 8

/-- One bit of the check, and a byte of it. -/
def shift (c : BitVec 16) : BitVec 16 := if c.getLsbD 0 then (c >>> 1) ^^^ 0x8408#16 else c >>> 1

def byte (c : BitVec 16) (b : Byte) : BitVec 16 :=
  shift (shift (shift (shift (shift (shift (shift (shift (c ^^^ b.zeroExtend 16))))))))

/-- The check of some bytes, before the sender turns it over. -/
def check (bytes : List Byte) : BitVec 16 := bytes.foldl byte 0xFFFF#16

/-- The two bytes the sender puts behind them: the check turned over, its low byte first. -/
def tail (c : BitVec 16) : List Byte := [(~~~c).truncate 8, ((~~~c) >>> 8).truncate 8]

/-- A byte with eight ones below it. -/
def beside (h : Byte) : BitVec 16 := (h.zeroExtend 16 <<< 8) ||| 0xFF#16

theorem ones : ∀ j : Fin 16, (0xFF#16)[j] = decide (j.val < 8) := by decide

/-- After the low byte only the check's high byte matters, -/
theorem low_gone (c : BitVec 16) :
    c ^^^ ((~~~c).truncate 8).zeroExtend 16 = beside ((c >>> 8).truncate 8) := by
  ext i hi
  have one : (0xFF#16)[i] = decide (i < 8) := ones ⟨i, hi⟩
  have bit : c.getLsbD i = c[i] := BitVec.getLsbD_eq_getElem hi
  by_cases h : i < 8
  · simp [beside, h, one, bit]
  · have : i - 8 < 8 := by omega
    simp [beside, h, one, bit, this, show 8 + (i - 8) = i by omega]

theorem high_byte (c : BitVec 16) : ((~~~c) >>> 8).truncate 8 = ~~~((c >>> 8).truncate 8 : Byte) := by
  ext i hi
  have : 8 + i < 16 := by omega
  simp [this]

/-- and with its high byte turned over nothing of it is left. All 256 are looked at. -/
theorem settled : ∀ h : Fin 256,
    byte (shift (shift (shift (shift (shift (shift (shift (shift (beside (BitVec.ofFin h)))))))))) (~~~(BitVec.ofFin h : Byte))
      = 0xF0B8#16 := by decide +kernel

theorem residue (bytes : List Byte) : check (bytes ++ tail (check bytes)) = 0xF0B8#16 := by
  have h := settled ((check bytes >>> 8).truncate 8 : Byte).toFin
  simp only [check, List.foldl_append] at h ⊢
  generalize bytes.foldl byte 0xFFFF#16 = c at h ⊢
  simp only [tail, List.foldl_cons, List.foldl_nil]
  rw [high_byte]
  conv => lhs; arg 1; unfold byte
  rw [low_gone]
  exact h

/-- A byte on the air: its lowest bit first. -/
def bitsOf (b : Byte) : List Bool := [b[0], b[1], b[2], b[3], b[4], b[5], b[6], b[7]]

/-- The byte of eight bits, the first the lowest. -/
def join (b0 b1 b2 b3 b4 b5 b6 b7 : Bool) : Byte := BitVec.ofBoolListLE [b0, b1, b2, b3, b4, b5, b6, b7]

/-- Eight bits at a time, the first the lowest; nothing where a bit is left over. -/
def pack : List Bool → Option (List Byte)
  | [] => some []
  | b0 :: b1 :: b2 :: b3 :: b4 :: b5 :: b6 :: b7 :: rest =>
    (pack rest).map (join b0 b1 b2 b3 b4 b5 b6 b7 :: ·)
  | _ => none

theorem byte_back (b : Byte) : join b[0] b[1] b[2] b[3] b[4] b[5] b[6] b[7] = b := by
  have : ∀ v : Fin 256, (fun b : Byte => join b[0] b[1] b[2] b[3] b[4] b[5] b[6] b[7]) (BitVec.ofFin v) = BitVec.ofFin v := by
    decide +kernel
  exact this b.toFin

theorem packed : ∀ bytes : List Byte, pack (bytes.flatMap bitsOf) = some bytes
  | [] => rfl
  | b :: rest => by
    have e : (b :: rest).flatMap bitsOf = bitsOf b ++ rest.flatMap bitsOf := rfl
    rw [e]
    simp only [bitsOf, List.cons_append, List.nil_append, pack, packed rest, Option.map_some, byte_back b]

/-- What the program makes of the bits a flag closes: whole bytes, enough of them, and the check right. -/
def accept (least : Nat) (bits : List Bool) : Option (List Byte) :=
  match pack bits with
  | some bytes => if least + 2 ≤ bytes.length ∧ check bytes = 0xF0B8#16 then some (bytes.take (bytes.length - 2)) else none
  | none => none

/-- A payload as its sender's bits, before the stuffing. -/
def framed (payload : List Byte) : List Bool := (payload ++ tail (check payload)).flatMap bitsOf

theorem accepted (least : Nat) (payload : List Byte) (long : least ≤ payload.length) :
    accept least (framed payload) = some payload := by
  have two : (tail (check payload)).length = 2 := rfl
  simp only [accept, framed, packed, residue]
  simp [two, long]

/-- What is left of the flags before the first frame is no frame. -/
theorem empty_refused (least : Nat) : accept least [] = none := by simp [accept, pack]

/-- Every payload that is long enough comes out, once, in its order, and nothing else does. -/
theorem payloads (least : Nat) (all : List (List Byte)) (long : ∀ p ∈ all, least ≤ p.length) :
    (run fresh (sent (all.map framed))).filterMap (accept least) = all := by
  rw [each_frame]
  induction all with
  | nil => rfl
  | cons p rest ih =>
    rw [List.map_cons, List.filterMap_cons, accepted least p (long p (List.mem_cons_self ..)),
      ih (fun q hq => long q (List.mem_cons_of_mem _ hq))]

#guard stuff 0 [true, true, true, true, true, true] = [true, true, true, true, true, false, true]
#guard run ⟨false, 9, []⟩ (flag ++ sent [[true, true, true, true, true, true], [false]])
  = [[true, true, true, true, true, true], [false]]
#guard run fresh (stuff 0 [true, false] ++ List.replicate 7 true ++ flag) = []
#guard short 0 flag = false
-- the check's published example, before it is turned over
#guard ~~~check ("123456789".toUTF8.toList.map (·.toBitVec)) = 0x906E#16
#guard accept 3 (framed [0x7E#8, 0xFF#8]) = none
#guard accept 2 (framed [0x7E#8, 0xFF#8]) = some [0x7E#8, 0xFF#8]
#guard key false [false, true, false] = [true, true, false]

end HdlcFrames
