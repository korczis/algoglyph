/-!
# Filtering forwards and backwards, in Lean 4

A model of `algorithm.rhai` over fractions, in Lean 4 core (no Mathlib). A filter is a row of sections with two numbers
of memory each. The signal goes through it from its first sample to its last, and what comes out goes through it once
more from the last to the first, every section wired the other way round and the last section first.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own), for every signal and every row:
- `there_at`: one section forwards gives at every sample the value its five factors ask for, from the numbers it
  remembers (`kept`); `difference`: so from silence its output is the recursion it is known by,
  `y[n] + a1 · y[n-1] + a2 · y[n-2] = b0 · x[n] + b1 · x[n-1] + b2 · x[n-2]`, at every sample.
- `backward_same_row`: from silence the way back of the whole row is the way there of the signal read from its end, read
  from its end again, although the sections are wired differently and come in the other order (`any_order`).
- `settled_forward` and `settled_backward`: taking the first value off and giving its share back afterwards is the same as a
  row in which every section starts as if its own first value had been there for ever; the way back likewise from the
  last value. This needs `1 + a1 + a2` other than 0 in every section, which a section that settles has.
- `turned`: from silence the way back is the way there turned over: what the forward pass of `u` has in common
  with `v` is what `u` has in common with the backward pass of `v`.
- `even_handed`: so from silence the two passes together are symmetric: `u` against the filtered `v` is `v` against the
  filtered `u`. What a click at one sample leaves at another is what one there would leave here.
- `energy_paid`: from silence a signal against its filtered self is the energy of the forward pass, which is never below
  zero (`never_against`).
- `as_ever` and `constant_whole`: with a settled start a constant comes out as itself times the squared gain, at both
  ends too.
- The reference cases (`cases.lean`): both passes of every sample, exactly.

Not proved, and in part not so:
- That an event keeps its place or its sign. In a short recording a click near an end does not even keep its middle, and
  single samples can change their sign; that delays cancel is a statement about tones in a signal without ends.
- Which frequencies pass and how strongly, that a section settles, or what is left at the ends of a signal that is no
  constant.
- The energy the script reports, anything about rounding, or that `algorithm.rhai` computes this model.
-/

namespace Algoglyph.ZeroPhaseFiltfilt

/-- One section: three factors for what comes in, two for what is remembered. -/
structure Section where
  b0 : Rat
  b1 : Rat
  b2 : Rat
  a1 : Rat
  a2 : Rat

def dot : List Rat → List Rat → Rat
  | u :: us, v :: vs => u * v + dot us vs
  | _, _ => 0

/-- Forwards: one line with two numbers, fed and read. -/
def there (c : Section) : Rat → Rat → List Rat → List Rat
  | _, _, [] => []
  | w1, w2, x :: xs =>
    let w := x - c.a1 * w1 - c.a2 * w2
    (c.b0 * w + c.b1 * w1 + c.b2 * w2) :: there c w w1 xs

/-- Backwards, the last sample first: the same section turned over. The two numbers are what it holds. -/
def back (c : Section) : List Rat → List Rat × Rat × Rat
  | [] => ([], 0, 0)
  | y :: ys =>
    let r := back c ys
    let z := c.b0 * y + r.2.1
    (z :: r.1, c.b1 * y - c.a1 * z + r.2.2, c.b2 * y - c.a2 * z)

theorem there_length (c : Section) (w1 w2 : Rat) (xs : List Rat) : (there c w1 w2 xs).length = xs.length := by
  induction xs generalizing w1 w2 with
  | nil => rfl
  | cons x xs ih => simp only [there, List.length_cons, ih]

theorem back_length (c : Section) (ys : List Rat) : (back c ys).1.length = ys.length := by
  induction ys with
  | nil => rfl
  | cons y ys ih => simp only [back, List.length_cons, ih]

theorem turned_section (c : Section) (u v : List Rat) (h : u.length = v.length) (w1 w2 : Rat) :
    dot (there c w1 w2 u) v = dot u (back c v).1 + w1 * (back c v).2.1 + w2 * (back c v).2.2 := by
  induction u generalizing v w1 w2 with
  | nil =>
    cases v with
    | nil => simp only [there, back, dot]; grind
    | cons v vs => simp only [List.length_nil, List.length_cons] at h; omega
  | cons x xs ih =>
    cases v with
    | nil => simp only [List.length_nil, List.length_cons] at h; omega
    | cons v vs =>
      have := ih vs (by simpa only [List.length_cons, Nat.add_right_cancel_iff] using h) (x - c.a1 * w1 - c.a2 * w2) w1
      simp only [there, back, dot, this]
      generalize dot xs (back c vs).1 = d
      generalize (back c vs).2.1 = r1
      generalize (back c vs).2.2 = r2
      grind

/-- All sections forwards, and all of them backwards, the last one first. -/
def forward : List Section → List Rat → List Rat
  | [], xs => xs
  | c :: cs, xs => forward cs (there c 0 0 xs)

def backward : List Section → List Rat → List Rat
  | [], ys => ys
  | c :: cs, ys => (back c (backward cs ys)).1

def both (cs : List Section) (xs : List Rat) : List Rat := backward cs (forward cs xs)

theorem forward_length (cs : List Section) (xs : List Rat) : (forward cs xs).length = xs.length := by
  induction cs generalizing xs with
  | nil => rfl
  | cons c cs ih => simp only [forward, ih, there_length]

theorem backward_length (cs : List Section) (ys : List Rat) : (backward cs ys).length = ys.length := by
  induction cs with
  | nil => rfl
  | cons c cs ih => simp only [backward, back_length, ih]

theorem turned (cs : List Section) (u v : List Rat) (h : u.length = v.length) :
    dot (forward cs u) v = dot u (backward cs v) := by
  induction cs generalizing u with
  | nil => rfl
  | cons c cs ih =>
    have one := turned_section c u (backward cs v) (by rw [backward_length, h]) 0 0
    simp only [forward, backward, ih (there c 0 0 u) (by rw [there_length, h]), one]
    grind

theorem dot_comm (u v : List Rat) : dot u v = dot v u := by
  induction u generalizing v with
  | nil => cases v <;> simp only [dot]
  | cons u us ih => cases v with
    | nil => simp only [dot]
    | cons v vs => simp only [dot, ih vs]; grind

theorem even_handed (cs : List Section) (u v : List Rat) (h : u.length = v.length) :
    dot u (both cs v) = dot v (both cs u) := by
  have a := turned cs u (forward cs v) (by rw [forward_length, h])
  have b := turned cs v (forward cs u) (by rw [forward_length, h])
  simp only [both, ← a, ← b]
  exact dot_comm _ _

theorem energy_paid (cs : List Section) (u : List Rat) :
    dot u (both cs u) = dot (forward cs u) (forward cs u) :=
  (turned cs u (forward cs u) (by rw [forward_length])).symm

theorem never_against (cs : List Section) (u : List Rat) : 0 ≤ dot u (both cs u) := by
  rw [energy_paid]
  generalize forward cs u = y
  induction y with
  | nil => simp only [dot]; grind
  | cons v vs ih =>
    have sq : 0 ≤ v * v := by
      by_cases h : 0 ≤ v
      · exact Rat.mul_nonneg h h
      · have := Rat.mul_nonneg (show 0 ≤ -v by grind) (show 0 ≤ -v by grind)
        grind
    simp only [dot]; grind

/-- What a constant is multiplied by. -/
def Section.gain (c : Section) : Rat := (c.b0 + c.b1 + c.b2) / (1 + c.a1 + c.a2)
def gain (cs : List Section) : Rat := cs.foldr (fun c g => c.gain * g) 1

/-- `s` is what the line holds when `x` has come in for ever. -/
theorem as_ever (c : Section) (x s : Rat) (hs : s * (1 + c.a1 + c.a2) = x) (nz : 1 + c.a1 + c.a2 ≠ 0)
    (xs : List Rat) (w1 w2 : Rat) :
    there c (w1 + s) (w2 + s) xs = (there c w1 w2 (xs.map (· - x))).map (· + c.gain * x) := by
  have g : c.gain * x = (c.b0 + c.b1 + c.b2) * s := by
    have e : c.gain * (1 + c.a1 + c.a2) = c.b0 + c.b1 + c.b2 := Rat.div_mul_cancel nz
    rw [← hs, ← e]; grind
  induction xs generalizing w1 w2 with
  | nil => rfl
  | cons v vs ih =>
    have w : v - c.a1 * (w1 + s) - c.a2 * (w2 + s) = (v - x - c.a1 * w1 - c.a2 * w2) + s := by grind
    simp only [there, List.map_cons, w, ih]
    congr 1
    rw [g]; grind

/-- Both passes with the first and the last value taken off before and given back after. -/
def settledForward (cs : List Section) (xs : List Rat) : List Rat :=
  (forward cs (xs.map (· - xs.headD 0))).map (· + gain cs * xs.headD 0)

def settledBackward (cs : List Section) (ys : List Rat) : List Rat :=
  (backward cs (ys.map (· - ys.getLastD 0))).map (· + gain cs * ys.getLastD 0)

theorem there_silent (c : Section) (n : Nat) : there c 0 0 (List.replicate n 0) = List.replicate n 0 := by
  induction n with
  | zero => rfl
  | succ n ih =>
    have w : (0 : Rat) - c.a1 * 0 - c.a2 * 0 = 0 := by grind
    have y : c.b0 * 0 + c.b1 * 0 + c.b2 * 0 = 0 := by grind
    simp only [List.replicate_succ, there, w, y, ih]

theorem back_silent (c : Section) (n : Nat) : back c (List.replicate n 0) = (List.replicate n 0, 0, 0) := by
  induction n with
  | zero => rfl
  | succ n ih =>
    have z : c.b0 * 0 + (0 : Rat) = 0 := by grind
    have p : c.b1 * 0 - c.a1 * 0 + (0 : Rat) = 0 := by grind
    have q : c.b2 * 0 - c.a2 * (0 : Rat) = 0 := by grind
    simp only [List.replicate_succ, back, ih, z, p, q]

theorem forward_silent (cs : List Section) (n : Nat) : forward cs (List.replicate n 0) = List.replicate n 0 := by
  induction cs with
  | nil => rfl
  | cons c cs ih => simp only [forward, there_silent, ih]

theorem backward_silent (cs : List Section) (n : Nat) : backward cs (List.replicate n 0) = List.replicate n 0 := by
  induction cs with
  | nil => rfl
  | cons c cs ih => simp only [backward, ih, back_silent]

theorem constant_whole (cs : List Section) (n : Nat) (x : Rat) :
    settledBackward cs (settledForward cs (List.replicate (n + 1) x))
      = List.replicate (n + 1) (gain cs * (gain cs * x)) := by
  have f : settledForward cs (List.replicate (n + 1) x) = List.replicate (n + 1) (gain cs * x) := by
    have h : (List.replicate (n + 1) x).headD 0 = x := rfl
    have z : x - x = 0 := by grind
    have o : 0 + gain cs * x = gain cs * x := by grind
    simp only [settledForward, h, List.map_replicate, z, forward_silent, o]
  have l : ∀ y : Rat, (List.replicate (n + 1) y).getLastD 0 = y := by
    intro y
    rw [List.getLastD_eq_getLast?, List.getLast?_replicate]; rfl
  have z : gain cs * x - gain cs * x = 0 := by grind
  have o : 0 + gain cs * (gain cs * x) = gain cs * (gain cs * x) := by grind
  rw [f]
  simp only [settledBackward, l, List.map_replicate, z, backward_silent, o]

/-! ## The way back is the way there, from the other end -/

/-- What a section holds once a signal has gone through. -/
def ends (c : Section) : Rat → Rat → List Rat → Rat × Rat
  | w1, w2, [] => (w1, w2)
  | w1, w2, x :: xs => ends c (x - c.a1 * w1 - c.a2 * w2) w1 xs

theorem ends_snoc (c : Section) (w1 w2 x : Rat) (xs : List Rat) :
    ends c w1 w2 (xs ++ [x]) =
      (x - c.a1 * (ends c w1 w2 xs).1 - c.a2 * (ends c w1 w2 xs).2, (ends c w1 w2 xs).1) := by
  induction xs generalizing w1 w2 with
  | nil => rfl
  | cons y ys ih => rw [List.cons_append, ends, ih, ends]

theorem there_snoc (c : Section) (w1 w2 x : Rat) (xs : List Rat) :
    there c w1 w2 (xs ++ [x]) = there c w1 w2 xs ++
      [c.b0 * (ends c w1 w2 (xs ++ [x])).1 + c.b1 * (ends c w1 w2 xs).1 + c.b2 * (ends c w1 w2 xs).2] := by
  induction xs generalizing w1 w2 with
  | nil => rfl
  | cons y ys ih => simp only [List.cons_append, there, ends, ih]

theorem back_holds (c : Section) (ys : List Rat) :
    let e := ends c 0 0 ys.reverse
    (back c ys).1.reverse = there c 0 0 ys.reverse ∧
      (back c ys).2.1 = (c.b1 - c.a1 * c.b0) * e.1 + (c.b2 - c.a2 * c.b0) * e.2 ∧
      (back c ys).2.2 = (c.b2 - c.a2 * c.b0) * e.1 + (c.a1 * c.b2 - c.a2 * c.b1) * e.2 := by
  induction ys with
  | nil => refine ⟨rfl, ?_, ?_⟩ <;> simp only [back, ends, List.reverse_nil] <;> grind
  | cons y ys ih =>
    obtain ⟨h, h1, h2⟩ := ih
    simp only [back, List.reverse_cons, there_snoc, ends_snoc, h, h1, h2]
    generalize (ends c 0 0 ys.reverse).1 = w1
    generalize (ends c 0 0 ys.reverse).2 = w2
    refine ⟨?_, ?_, ?_⟩
    · congr 2; grind
    · grind
    · grind

theorem back_is_there (c : Section) (ys : List Rat) : (back c ys).1 = (there c 0 0 ys.reverse).reverse := by
  rw [← (back_holds c ys).1, List.reverse_reverse]

/-- Two sections one after the other give the same in either order; `t1` to `t4` are what one line for both would hold. -/
theorem swapped (c d : Section) (xs : List Rat) (t1 t2 t3 t4 : Rat) :
    there c (d.b0 * t1 + d.b1 * t2 + d.b2 * t3) (d.b0 * t2 + d.b1 * t3 + d.b2 * t4)
        (there d (t1 + c.a1 * t2 + c.a2 * t3) (t2 + c.a1 * t3 + c.a2 * t4) xs)
      = there d (c.b0 * t1 + c.b1 * t2 + c.b2 * t3) (c.b0 * t2 + c.b1 * t3 + c.b2 * t4)
        (there c (t1 + d.a1 * t2 + d.a2 * t3) (t2 + d.a1 * t3 + d.a2 * t4) xs) := by
  induction xs generalizing t1 t2 t3 t4 with
  | nil => rfl
  | cons x xs ih =>
    obtain ⟨t0, h⟩ : ∃ t0, t0 = x - d.a1 * (t1 + c.a1 * t2 + c.a2 * t3) - d.a2 * (t2 + c.a1 * t3 + c.a2 * t4)
      - c.a1 * t1 - c.a2 * t2 := ⟨_, rfl⟩
    have p : x - d.a1 * (t1 + c.a1 * t2 + c.a2 * t3) - d.a2 * (t2 + c.a1 * t3 + c.a2 * t4) = t0 + c.a1 * t1 + c.a2 * t2 := by grind
    have q : x - c.a1 * (t1 + d.a1 * t2 + d.a2 * t3) - c.a2 * (t2 + d.a1 * t3 + d.a2 * t4) = t0 + d.a1 * t1 + d.a2 * t2 := by grind
    have next := ih t0 t1 t2 t3
    simp only [there, p, q]
    have a : d.b0 * (t0 + c.a1 * t1 + c.a2 * t2) + d.b1 * (t1 + c.a1 * t2 + c.a2 * t3) + d.b2 * (t2 + c.a1 * t3 + c.a2 * t4)
        - c.a1 * (d.b0 * t1 + d.b1 * t2 + d.b2 * t3) - c.a2 * (d.b0 * t2 + d.b1 * t3 + d.b2 * t4)
        = d.b0 * t0 + d.b1 * t1 + d.b2 * t2 := by grind
    have b : c.b0 * (t0 + d.a1 * t1 + d.a2 * t2) + c.b1 * (t1 + d.a1 * t2 + d.a2 * t3) + c.b2 * (t2 + d.a1 * t3 + d.a2 * t4)
        - d.a1 * (c.b0 * t1 + c.b1 * t2 + c.b2 * t3) - d.a2 * (c.b0 * t2 + c.b1 * t3 + c.b2 * t4)
        = c.b0 * t0 + c.b1 * t1 + c.b2 * t2 := by grind
    rw [a, b, next]
    congr 1; grind

theorem any_order (c : Section) (cs : List Section) (xs : List Rat) :
    forward cs (there c 0 0 xs) = there c 0 0 (forward cs xs) := by
  induction cs generalizing xs with
  | nil => rfl
  | cons d cs ih =>
    have s := swapped d c xs 0 0 0 0
    simp only [Rat.mul_zero, Rat.add_zero] at s
    rw [forward, s, ih, forward]

/-- So the whole row backwards is the whole row forwards over the signal read from its end, read from its end again. -/
theorem backward_same_row (cs : List Section) (ys : List Rat) : backward cs ys = (forward cs ys.reverse).reverse := by
  induction cs with
  | nil => simp only [backward, forward, List.reverse_reverse]
  | cons c cs ih => rw [backward, back_is_there, ih, List.reverse_reverse, forward, any_order]

/-- A pass in which every section starts as if its first value had been there for ever. -/
def pass (cs : List Section) (xs : List Rat) : List Rat :=
  cs.foldl (fun ys c => there c (ys.headD 0 / (1 + c.a1 + c.a2)) (ys.headD 0 / (1 + c.a1 + c.a2)) ys) xs

theorem settled_forward (cs : List Section) (xs : List Rat) (h : ∀ c ∈ cs, 1 + c.a1 + c.a2 ≠ 0) :
    settledForward cs xs = pass cs xs := by
  induction cs generalizing xs with
  | nil =>
    have : ∀ g : Rat, (fun v : Rat => v - g + 1 * g) = id := by intro g; funext v; simp only [id]; grind
    simp only [settledForward, forward, gain, List.foldr_nil, pass, List.foldl_nil, List.map_map]
    show xs.map (fun v => v - xs.headD 0 + 1 * xs.headD 0) = xs
    rw [this, List.map_id]
  | cons c cs ih =>
    have nz := h c (by simp)
    have e := as_ever c (xs.headD 0) (xs.headD 0 / (1 + c.a1 + c.a2)) (Rat.div_mul_cancel nz) nz xs 0 0
    simp only [Rat.zero_add] at e
    have p : pass (c :: cs) xs = pass cs (there c (xs.headD 0 / (1 + c.a1 + c.a2)) (xs.headD 0 / (1 + c.a1 + c.a2)) xs) := rfl
    rw [p, ← ih _ fun d m => h d (by simp [m]), e]
    cases xs with
    | nil => simp [settledForward, there, List.length_eq_zero_iff.1 (forward_length (c :: cs) []),
        List.length_eq_zero_iff.1 (forward_length cs [])]
    | cons x xs =>
      have first : ((there c 0 0 ((x :: xs).map (· - (x :: xs).headD 0))).map (· + c.gain * (x :: xs).headD 0)).headD 0 = c.gain * x := by
        simp only [List.map_cons, there, List.headD_cons]; grind
      simp only [settledForward, first, List.map_map]
      have back : (fun v : Rat => v - c.gain * x) ∘ (fun v => v + c.gain * (x :: xs).headD 0) = id := by
        funext v; simp only [Function.comp, List.headD_cons, id]; grind
      rw [back, List.map_id]
      have g : gain (c :: cs) = c.gain * gain cs := rfl
      rw [g]; show List.map _ (forward cs (there c 0 0 _)) = _
      congr 1; funext v; simp only [List.headD_cons]; grind

/-- With a settled start too the way back is the way there from the other end, each section started by itself. -/
theorem settled_backward (cs : List Section) (ys : List Rat) (h : ∀ c ∈ cs, 1 + c.a1 + c.a2 ≠ 0) :
    settledBackward cs ys = (pass cs ys.reverse).reverse := by
  have l : ys.reverse.headD 0 = ys.getLastD 0 := by
    rw [List.headD_eq_head?_getD, List.head?_reverse, List.getLastD_eq_getLast?]
  rw [← settled_forward cs _ h, settledForward, settledBackward, backward_same_row, l, List.map_reverse, List.map_reverse]

/-! ## The recursion of a section -/

/-- What a section remembers before sample `n`, the newer number first. -/
def kept (c : Section) (w1 w2 : Rat) (xs : List Rat) : Nat → Rat × Rat
  | 0 => (w1, w2)
  | n + 1 =>
    let k := kept c w1 w2 xs n
    (xs.getD n 0 - c.a1 * k.1 - c.a2 * k.2, k.1)

theorem kept_later (c : Section) (w1 w2 x : Rat) (xs : List Rat) (n : Nat) :
    kept c w1 w2 (x :: xs) (n + 1) = kept c (x - c.a1 * w1 - c.a2 * w2) w1 xs n := by
  induction n with
  | zero => rfl
  | succ n ih => rw [kept, ih, kept, List.getD_cons_succ]

theorem there_at (c : Section) (xs : List Rat) (w1 w2 : Rat) (n : Nat) (h : n < xs.length) :
    (there c w1 w2 xs).getD n 0 = c.b0 * (kept c w1 w2 xs (n + 1)).1 + c.b1 * (kept c w1 w2 xs n).1
      + c.b2 * (kept c w1 w2 xs n).2 := by
  induction xs generalizing w1 w2 n with
  | nil => simp at h
  | cons x xs ih =>
    cases n with
    | zero => rfl
    | succ n => rw [there, List.getD_cons_succ, ih _ _ n (by simpa using h), kept_later, kept_later]

/-- The value `k` samples before sample `n`, silence before the first. -/
def ago (xs : List Rat) (n k : Nat) : Rat := if k ≤ n then xs.getD (n - k) 0 else 0

theorem difference (c : Section) (xs : List Rat) (n : Nat) (h : n < xs.length) :
    let y := there c 0 0 xs
    ago y n 0 + c.a1 * ago y n 1 + c.a2 * ago y n 2 = c.b0 * ago xs n 0 + c.b1 * ago xs n 1 + c.b2 * ago xs n 2 := by
  intro y
  have at' : ∀ k, k < xs.length → y.getD k 0 = c.b0 * (kept c 0 0 xs (k + 1)).1 + c.b1 * (kept c 0 0 xs k).1
      + c.b2 * (kept c 0 0 xs k).2 := there_at c xs 0 0
  match n with
  | 0 => simp only [ago, at' 0 h, kept]; simp; grind
  | 1 =>
    simp only [ago, Nat.sub_zero, Nat.sub_self, at' 1 h, at' 0 (by omega), kept]; simp; grind
  | n + 2 =>
    have e0 := at' (n + 2) h
    have e1 := at' (n + 1) (by omega)
    have e2 := at' n (by omega)
    simp only [ago, Nat.le_add_left, ite_true, Nat.sub_zero, Nat.add_sub_cancel,
      show 1 ≤ n + 2 by omega, show n + 2 - 1 = n + 1 by omega, e0, e1, e2, kept]
    grind

/-! ## The reference cases -/

/-- Numerators and as many denominators, all above zero. -/
def Proper (nums dens : List Int) : Prop := nums.length = dens.length ∧ ∀ d ∈ dens, 0 < d

instance (nums dens : List Int) : Decidable (Proper nums dens) := inferInstanceAs (Decidable (_ ∧ _))

/-- Six whole numbers for each section: five factors and what they are all over. -/
def sections : List Int → List Section
  | b0 :: b1 :: b2 :: a1 :: a2 :: d :: rest => ⟨b0 / d, b1 / d, b2 / d, a1 / d, a2 / d⟩ :: sections rest
  | _ => []

/-- What a case states: the sections, 1 for a settled start or 0 for a silent one, whole samples, and as
fractions what the forward pass gives and then what both give. -/
def Answers (rows : List Int) (settled : Nat) (samples forwards forwardDens values valueDens : List Int) : Prop :=
  let cs := sections rows
  let xs := samples.map fun (v : Int) => (v : Rat)
  let ys := if settled = 1 then settledForward cs xs else forward cs xs
  let zs := if settled = 1 then settledBackward cs ys else backward cs ys
  (0 < samples.length ∧ 0 < cs.length ∧ ∀ c ∈ cs, c.a2 < 1 ∧ -c.a2 < 1 ∧ c.a1 < 1 + c.a2 ∧ -c.a1 < 1 + c.a2) ∧
  (rows.length = 6 * cs.length ∧ settled ≤ 1 ∧ forwards.length = samples.length ∧ values.length = samples.length) ∧
  (Proper forwards forwardDens ∧ Proper values valueDens) ∧
  ys = List.zipWith (fun (n d : Int) => (n : Rat) / (d : Rat)) forwards forwardDens
    ∧ zs = List.zipWith (fun (n d : Int) => (n : Rat) / (d : Rat)) values valueDens

example : Answers [1, 0, 0, -1, 0, 2] 0 [8, 0] [4, 2] [1, 1] [5, 1] [2, 1] := by unfold Answers; decide +kernel

end Algoglyph.ZeroPhaseFiltfilt
