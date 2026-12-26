/-!
# The arithmetic of the burst receivers, in Lean 4

What the receivers of keyed bursts in `crates/algoglyph-kernels/src/dsp/` stand on, over integers, in
Lean 4 core (no Mathlib): the slicer with a dead zone (`slice.rs`) that both take their runs from, the
framing of the stream (`gate.rs`), and the two tones of frequency keying (`fsk.rs`, `two_tone.rs`).

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `runs_positive`: every run of the slicer is one sample long or longer, whatever the samples.
- `runs_alternate`: two runs in turn are never of the same level.
- `runs_fill`: the lengths of the runs add up to the number of samples.
- `lead_and_marks`: what `two_tone.rs` makes of them, the time before the first mark and the runs from
  it on, still adds up to the number of samples, and what is left begins with a mark.
- `noise_makes_no_run`: samples that never leave the dead zone make one run, however often they cross
  its middle.
- `pieces_change_no_frame`: a stream cut into pieces of any lengths gives the same frames, and the
  same samples left over, as the stream in one piece.
- `pieces_change_no_answer`: so does any receiver that sees the stream only frame by frame.
- `frames_are_whole`: every frame has exactly the size asked for, and what waits is shorter.
- `one_middle_one_deviation`: two tones are the middle less and plus the deviation of exactly one pair
  of a middle and a deviation.
- `one_place_reads_a_burst`: of two places further apart than 200 kHz at most one lies within 20 kHz of
  the span of two tones, if their deviation is 80 kHz or less.
- `examples_hold`, `frames_of_an_example`: the definitions give the runs and the frames of small
  examples worked by hand.

Not proved:
- The demodulator: that the frequency read from the noisy samples of a burst is near its tones, that
  the stretch it is read over is the right one, that the runs are the ones sent, or that anything
  else than keying is refused. Those are measured, by the tests of `fsk.rs` and `burst.rs`.
- That the Rust computes these definitions: they follow it by hand. `slice.rs` works on floating
  point and places an edge between two samples by a straight line; here an edge lies at the sample
  after the crossing. The package has no `algorithm.rhai`; its kernel is Rust.
- What `burst.rs` does to its runs after the slicer: it joins runs shorter than 40 µs to their
  neighbours and leaves out a pulse cut off by either end of the record.
- `one_place_reads_a_burst` for a deviation from 80 to 90 kHz, which `two_tone.rs` still takes: the
  span is then wider than 200 kHz, and two places may read the same burst.
-/

namespace Algoglyph.Bursts

/-! ## The slicer -/

/-- A run: its level, high or not, and its length in samples. -/
abbrev Run := Bool × Nat

/-- The slicer from its sample `i` on. `on` is the level of the run under way and `last` where it
began; `above` says whether the sample before was over the middle, `crossed` where the samples last
crossed it. A sample beyond the dead zone on the other side ends the run where they last crossed. -/
def slice (mid dead : Int) (on above : Bool) (i crossed last : Nat) : List Int → List Run
  | [] => [(on, i - last)]
  | v :: rest =>
    let over := decide (mid < v)
    let crossed := if above = over then crossed else i
    if (on = false ∧ mid + dead < v) ∨ (on = true ∧ v < mid - dead) then
      (on, crossed - last) :: slice mid dead (!on) over (i + 1) crossed crossed rest
    else slice mid dead on over (i + 1) crossed last rest

/-- The runs of a record: its first sample decides the level it begins with. -/
def runs (mid dead : Int) : List Int → List Run
  | [] => []
  | v :: rest => slice mid dead (decide (mid < v)) (decide (mid < v)) 1 0 0 rest

/-- What holds before every sample: the run under way began before it, and once the samples lie on
the other side of the middle they crossed it after the run began. -/
def Good (on above : Bool) (i crossed last : Nat) : Prop :=
  last ≤ crossed ∧ crossed < i ∧ (above = on ∨ last < crossed)

theorem good_step {on above : Bool} {i crossed last : Nat} (over : Bool)
    (g : Good on above i crossed last) :
    Good on over (i + 1) (if above = over then crossed else i) last := by
  obtain ⟨a, b, c⟩ := g
  unfold Good
  cases on <;> cases above <;> cases over <;> simp_all <;> omega

/-- A sample that ends a run lies on the other side of the middle, so the run has a length. -/
theorem good_turn {mid dead : Int} (hd : 0 ≤ dead) {on above : Bool} {i crossed last : Nat} {v : Int}
    (g : Good on above i crossed last)
    (h : (on = false ∧ mid + dead < v) ∨ (on = true ∧ v < mid - dead)) :
    let over := decide (mid < v)
    let c := if above = over then crossed else i
    last < c ∧ Good (!on) over (i + 1) c c := by
  have g' := good_step (decide (mid < v)) g
  have side : decide (mid < v) = !on := by
    rcases h with ⟨rfl, h⟩ | ⟨rfl, h⟩
    · simpa using (by omega : mid < v)
    · simpa using (by omega : v ≤ mid)
  obtain ⟨_, b, c⟩ := g'
  refine ⟨?_, Nat.le_refl _, b, Or.inl side⟩
  rcases c with c | c
  · rw [side] at c
    cases on <;> simp at c
  · exact c

/-- Two runs in turn have different levels, and the first is of level `on`. -/
def Alternate (on : Bool) : List Run → Prop
  | [] => True
  | r :: rest => r.1 = on ∧ Alternate (!on) rest

/-- The samples in some runs. -/
def total (rs : List Run) : Nat := (rs.map (·.2)).sum

theorem slice_good {mid dead : Int} (hd : 0 ≤ dead) (vs : List Int) {on above : Bool}
    {i crossed last : Nat} (g : Good on above i crossed last) :
    (∀ r ∈ slice mid dead on above i crossed last vs, 0 < r.2) ∧
      Alternate on (slice mid dead on above i crossed last vs) ∧
      total (slice mid dead on above i crossed last vs) + last = i + vs.length := by
  induction vs generalizing on above i crossed last with
  | nil =>
    obtain ⟨a, b, _⟩ := g
    simp [slice, Alternate, total]
    omega
  | cons v rest ih =>
    unfold slice
    by_cases h : (on = false ∧ mid + dead < v) ∨ (on = true ∧ v < mid - dead)
    · obtain ⟨long, g'⟩ := good_turn hd g h
      obtain ⟨p, q, s⟩ := ih g'
      simp only [h, ite_true]
      refine ⟨?_, ⟨rfl, q⟩, ?_⟩
      · intro r hr
        rcases List.mem_cons.mp hr with rfl | hr
        · exact Nat.sub_pos_of_lt long
        · exact p r hr
      · simp only [total, List.map_cons, List.sum_cons, List.length_cons] at s ⊢
        omega
    · obtain ⟨p, q, s⟩ := ih (good_step (decide (mid < v)) g)
      simp only [h, ite_false]
      refine ⟨p, q, ?_⟩
      simp only [List.length_cons]
      omega

theorem begins_good (b : Bool) : Good b b 1 0 0 := by simp [Good]

theorem runs_positive (mid dead : Int) (hd : 0 ≤ dead) (vs : List Int) :
    ∀ r ∈ runs mid dead vs, 0 < r.2 := by
  cases vs with
  | nil => simp [runs]
  | cons v rest => exact (slice_good hd rest (begins_good _)).1

/-- The level a record begins with. -/
def first (mid : Int) (vs : List Int) : Bool := decide (mid < vs.headD mid)

theorem runs_alternate (mid dead : Int) (hd : 0 ≤ dead) (vs : List Int) :
    Alternate (first mid vs) (runs mid dead vs) := by
  cases vs with
  | nil => trivial
  | cons v rest => exact (slice_good hd rest (begins_good _)).2.1

theorem runs_fill (mid dead : Int) (hd : 0 ≤ dead) (vs : List Int) :
    total (runs mid dead vs) = vs.length := by
  cases vs with
  | nil => rfl
  | cons v rest =>
    have := (slice_good (mid := mid) hd rest (begins_good (decide (mid < v)))).2.2
    simp only [runs, List.length_cons]
    omega

/-- The time before the first mark, and the runs from it on. -/
def fromMark : List Run → Nat × List Run
  | (false, n) :: rest => (n, rest)
  | rs => (0, rs)

theorem lead_and_marks (mid dead : Int) (hd : 0 ≤ dead) (vs : List Int) :
    (fromMark (runs mid dead vs)).1 + total (fromMark (runs mid dead vs)).2 = vs.length ∧
      Alternate true (fromMark (runs mid dead vs)).2 := by
  have fill := runs_fill mid dead hd vs
  have alt := runs_alternate mid dead hd vs
  generalize first mid vs = b at alt
  generalize runs mid dead vs = rs at *
  match rs, fill, alt with
  | [], fill, _ => exact ⟨by simpa [fromMark, total] using fill, trivial⟩
  | (false, n) :: rest, fill, alt =>
    obtain ⟨rfl, alt⟩ := alt
    exact ⟨by simpa [fromMark, total] using fill, alt⟩
  | (true, n) :: rest, fill, alt =>
    obtain ⟨rfl, alt⟩ := alt
    exact ⟨by simpa [fromMark, total] using fill, rfl, alt⟩

theorem quiet {mid dead : Int} (vs : List Int) (h : ∀ v ∈ vs, mid - dead ≤ v ∧ v ≤ mid + dead)
    (on above : Bool) (i crossed last : Nat) :
    slice mid dead on above i crossed last vs = [(on, i + vs.length - last)] := by
  induction vs generalizing above i crossed with
  | nil => rfl
  | cons v rest ih =>
    have hv := h v (List.mem_cons_self ..)
    have no : ¬((on = false ∧ mid + dead < v) ∨ (on = true ∧ v < mid - dead)) := by omega
    unfold slice
    simp only [no, ite_false]
    rw [ih (fun w hw => h w (List.mem_cons_of_mem _ hw)), List.length_cons]
    congr 3
    omega

theorem noise_makes_no_run (mid dead : Int) (v : Int) (rest : List Int)
    (h : ∀ w ∈ rest, mid - dead ≤ w ∧ w ≤ mid + dead) :
    runs mid dead (v :: rest) = [(decide (mid < v), rest.length + 1)] := by
  show slice mid dead (decide (mid < v)) (decide (mid < v)) 1 0 0 rest = _
  rw [quiet rest h]
  congr 2
  omega

/-! ## The frames

`held` is what waits for a whole frame. A piece gives the frame what it has room for, and the rest of
the piece goes on, as `fill` and the loop about it do. -/

variable {α : Type}

/-- Feed a piece: the frames it completed, and what waits after it. -/
def feed (size : Nat) (hs : 0 < size) (held : List α) (piece : List α) : List (List α) × List α :=
  if _whole : 0 < size - held.length ∧ size - held.length ≤ piece.length then
    let more := feed size hs [] (piece.drop (size - held.length))
    ((held ++ piece.take (size - held.length)) :: more.1, more.2)
  else ([], held ++ piece)
termination_by piece.length
decreasing_by simp only [List.length_drop]; omega

/-- Feed pieces one after another. -/
def feedAll (size : Nat) (hs : 0 < size) (held : List α) : List (List α) → List (List α) × List α
  | [] => ([], held)
  | p :: ps =>
    let now := feed size hs held p
    let later := feedAll size hs now.2 ps
    (now.1 ++ later.1, later.2)

theorem feed_short (size : Nat) (hs : 0 < size) (piece held : List α) (h : held.length < size) :
    (feed size hs held piece).2.length < size ∧
      ∀ f ∈ (feed size hs held piece).1, f.length = size := by
  induction hn : piece.length using Nat.strongRecOn generalizing piece held with
  | _ n ih =>
    rw [feed]
    split
    · rename_i w
      have := ih (piece.drop (size - held.length)).length (by simp only [List.length_drop]; omega)
        (piece.drop (size - held.length)) [] hs rfl
      refine ⟨this.1, fun f hf => ?_⟩
      rcases List.mem_cons.mp hf with rfl | hf
      · simp only [List.length_append, List.length_take]
        omega
      · exact this.2 f hf
    · simp only [List.length_append, List.not_mem_nil, false_implies, implies_true, and_true]
      omega

/-- Two pieces are fed as the one they make. -/
theorem feed_append (size : Nat) (hs : 0 < size) (a b held : List α) (h : held.length < size) :
    feed size hs held (a ++ b) =
      ((feed size hs held a).1 ++ (feed size hs (feed size hs held a).2 b).1,
        (feed size hs (feed size hs held a).2 b).2) := by
  induction hn : a.length using Nat.strongRecOn generalizing a held with
  | _ n ih =>
    by_cases w : size - held.length ≤ a.length
    · -- `a` completes the frame: both sides go on with what is left of it
      have wa : 0 < size - held.length ∧ size - held.length ≤ a.length := ⟨by omega, w⟩
      have wab : 0 < size - held.length ∧ size - held.length ≤ (a ++ b).length := by
        simp only [List.length_append]; omega
      have more := ih (a.drop (size - held.length)).length (by simp only [List.length_drop]; omega)
        (a.drop (size - held.length)) [] hs rfl
      rw [feed, dite_eq_left wab, List.drop_append_of_le_length w, List.take_append_of_le_length w, more]
      conv => rhs; rw [feed, dite_eq_left wa]
      rfl
    · -- `a` only waits: `b` finds it held
      have wa : ¬(0 < size - held.length ∧ size - held.length ≤ a.length) := fun c => w c.2
      have ha : feed size hs held a = ([], held ++ a) := by rw [feed, dite_eq_right wa]
      rw [ha]
      simp only [List.nil_append]
      by_cases wb : size - held.length ≤ (a ++ b).length
      · have wab : 0 < size - held.length ∧ size - held.length ≤ (a ++ b).length := ⟨by omega, wb⟩
        have wb' : 0 < size - (held ++ a).length ∧ size - (held ++ a).length ≤ b.length := by
          simp only [List.length_append] at wb ⊢; omega
        have rest : size - (held ++ a).length = size - held.length - a.length := by
          simp only [List.length_append]; omega
        rw [feed, dite_eq_left wab]
        conv => rhs; rw [feed, dite_eq_left wb']
        rw [rest, List.drop_append, List.take_append, List.drop_eq_nil_of_le (by omega),
          List.take_of_length_le (by omega)]
        simp only [List.nil_append, List.append_assoc]
      · have wab : ¬(0 < size - held.length ∧ size - held.length ≤ (a ++ b).length) := fun c => wb c.2
        have wb' : ¬(0 < size - (held ++ a).length ∧ size - (held ++ a).length ≤ b.length) := by
          simp only [List.length_append] at wb ⊢; omega
        rw [feed, dite_eq_right wab, feed, dite_eq_right wb', List.append_assoc]

theorem pieces_from (size : Nat) (hs : 0 < size) (pieces : List (List α)) (held : List α)
    (h : held.length < size) :
    feedAll size hs held pieces = feed size hs held pieces.flatten := by
  induction pieces generalizing held with
  | nil =>
    have no : ¬(0 < size - held.length ∧ size - held.length ≤ ([] : List α).length) := by simp; omega
    rw [List.flatten_nil, feed, dite_eq_right no, List.append_nil]
    rfl
  | cons p ps ih =>
    rw [List.flatten_cons, feed_append size hs p ps.flatten held h, ← ih _ (feed_short size hs p held h).1]
    rfl

theorem pieces_change_no_frame (size : Nat) (hs : 0 < size) (pieces : List (List α)) :
    feedAll size hs [] pieces = feed size hs [] pieces.flatten :=
  pieces_from size hs pieces [] hs

/-- A receiver: a state that a frame changes. -/
def receive {σ : Type} (frame : σ → List α → σ) (start : σ) (fed : List (List α) × List α) : σ :=
  fed.1.foldl frame start

theorem pieces_change_no_answer {σ : Type} (frame : σ → List α → σ) (start : σ) (size : Nat)
    (hs : 0 < size) (some other : List (List α)) (same : some.flatten = other.flatten) :
    receive frame start (feedAll size hs [] some) = receive frame start (feedAll size hs [] other) := by
  rw [pieces_change_no_frame, pieces_change_no_frame, same]

theorem frames_are_whole (size : Nat) (hs : 0 < size) (stream : List α) :
    (∀ f ∈ (feed size hs [] stream).1, f.length = size) ∧
      (feed size hs [] stream).2.length < size :=
  ⟨(feed_short size hs stream [] hs).2, (feed_short size hs stream [] hs).1⟩

/-! ## The tones, in Hz -/

theorem one_middle_one_deviation (m d m' d' : Int) (mark : m + d = m' + d')
    (space : m - d = m' - d') : m = m' ∧ d = d' := by omega

/-- A place lies near enough to a burst's tones to read it. -/
def Reads (place m d : Int) : Prop := m - d - 20000 ≤ place ∧ place ≤ m + d + 20000

theorem one_place_reads_a_burst (m d p q : Int) (wide : d ≤ 80000) (hp : Reads p m d)
    (apart : 200000 < p - q ∨ 200000 < q - p) : ¬Reads q m d := by
  unfold Reads at *
  omega

/-! ## Small examples -/

theorem examples_hold :
    runs 0 2 [-5, -5, 1, -1, 5, 5, 5, -1, 1, -5] = [(false, 4), (true, 5), (false, 1)] ∧
      runs 0 2 [5, -5, 5] = [(true, 1), (false, 1), (true, 1)] ∧
      fromMark (runs 0 2 [-5, -5, 5]) = (2, [(true, 1)]) := by decide

theorem frames_of_an_example :
    feedAll 3 (by decide) [] [[1, 2], [3, 4, 5, 6, 7], [], [8]] = ([[1, 2, 3], [4, 5, 6]], [7, 8]) := by
  simp [feedAll, feed]

end Algoglyph.Bursts
