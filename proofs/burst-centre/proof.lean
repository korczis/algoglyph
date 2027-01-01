/-!
# The middle of the band in the burst receiver, and what it opens

The model is `swing`, `find` and `settle` of `crates/algoglyph-kernels/src/dsp/burst.rs` over whole numbers,
frame by frame: how far the middle bins moved, what of it may explain splatter, which bins open a burst, and
when the noise is learnt anew.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `le_most`, `most_le`: of the bins in the middle the one that moved most counts, whichever it is.
- `steady`: what keeps its magnitudes, an offset or a carrier, explains nothing, however strong it is.
- `holds`, `lets_go`: a swing is kept unchanged through a pause of up to `quiet` frames, and is gone after one
  frame more.
- `keyed_on`: when a bin of the middle is keyed on from nothing, the middle explains at least its power, whatever
  the receiver held before; `no_more_than_there`: and never more than stands there now.
- `find_apart`, `find_room`: what is opened lies farther apart than `apart`, and there is never more than room for.
- `find_rest`: when `find` ends with room left, every bin that stood out is near an open one or is splatter.
- `strongest_is_opened`: the strongest bin that stands, if no other is as strong, is opened whenever there is room.
- `steady_middle_changes_nothing`: two bands that differ only in how strong a steady middle is open the same bins;
  `steady_middle_hides_none`: with one, a bin that stands out is hidden by nothing but a stronger bin outside the
  middle, a near open one or the lack of room.
- `splatter_opens_nothing`: what is weaker than the middle's splatter may be opens no burst.
- `not_learnt_early`: the noise of a neighbourhood is not learnt anew before half of `rises` frames showed it risen,
  so never while a bin stands out of it in each frame (`a_peak_is_not_learnt`); `learnt_in_time`: after `rises`
  such frames in a row it has been.

Not proved:
- That `burst.rs` computes these definitions: it is Rust, and no proof connects them; its tests hold the same
  cases on whole signals.
- The rounding of the floating-point code. The model's thresholds are whole numbers, so that `opens` is 20 where
  the code has 19.95, and a splatter of a thousandth is written as a product.
- The noise of a bin as a number: how `learn` follows it, that it at most doubles in a second under a sender, and
  the level `settle` gives it. The model takes the noise of a frame as given.
- What is done with a place once it is open: when it closes, and `peaks`, `sent` and `give_way`, by which one that
  only clicks opened gives no burst and no hindrance. The model's `find` begins with the places that are left.
- What a frame shows while a signal is keyed: how far real splatter reaches, how often noise itself stands out,
  and so that a burst is found. The receiver's tests measure it.
-/
namespace BurstCentre

/-! ## How far the middle moves -/

/-- How far apart two whole numbers are. -/
def dist (a b : Nat) : Nat := a - b + (b - a)

/-- How far a magnitude moved from one frame to the next, as a power. -/
def moved (before now : Nat) : Nat := dist before now * dist before now

/-- The greatest movement of the bins in the middle. -/
def most : List Nat → List Nat → Nat
  | b :: bs, n :: ns => max (moved b n) (most bs ns)
  | _, _ => 0

/-- No bin moved more, -/
theorem le_most : ∀ (bs ns : List Nat) (i b n : Nat),
    bs[i]? = some b → ns[i]? = some n → moved b n ≤ most bs ns
  | [], _, _, _, _, h, _ => by simp at h
  | _ :: _, [], _, _, _, _, h => by simp at h
  | b' :: bs, n' :: ns, 0, b, n, hb, hn => by
    simp at hb hn; subst hb; subst hn; simp only [most]; omega
  | b' :: bs, n' :: ns, i + 1, b, n, hb, hn => by
    have := le_most bs ns i b n (by simpa using hb) (by simpa using hn)
    simp only [most]; omega

/-- and where there was a movement, one bin moved as much. -/
theorem most_le : ∀ bs ns : List Nat, most bs ns = 0 ∨
    ∃ (i b n : Nat), bs[i]? = some b ∧ ns[i]? = some n ∧ most bs ns = moved b n
  | [], _ => by simp [most]
  | _ :: _, [] => by simp [most]
  | b :: bs, n :: ns => by
    simp only [most]
    by_cases h : most bs ns ≤ moved b n
    · exact .inr ⟨0, b, n, by simp, by simp, by omega⟩
    · rcases most_le bs ns with h0 | ⟨i, b', n', hb, hn, hm⟩
      · omega
      · exact .inr ⟨i + 1, b', n', by simpa using hb, by simpa using hn, by omega⟩

theorem most_self : ∀ m : List Nat, most m m = 0
  | [] => rfl
  | a :: m => by simp [most, moved, dist, most_self m]

/-- What the receiver holds of it: the swing, and the frames since the middle last moved like it. -/
structure Held where
  swing : Nat
  still : Nat

/-- One frame whose greatest movement is `m`: a movement of over half the swing renews it, and after more than
`quiet` frames without one it falls to what there is now. -/
def step (quiet : Nat) (s : Held) (m : Nat) : Held :=
  if s.swing < 2 * m then ⟨max s.swing m, 0⟩
  else if quiet < s.still + 1 then ⟨m, 0⟩
  else ⟨s.swing, s.still + 1⟩

/-- The frames `frames` after the frame `before`. -/
def run (quiet : Nat) (before : List Nat) (s : Held) : List (List Nat) → Held
  | [] => s
  | now :: rest => run quiet now (step quiet s (most before now)) rest

/-- What keeps its magnitudes swings by nothing, for as long as it stays. -/
theorem steady (quiet : Nat) (m : List Nat) : ∀ n still : Nat,
    (run quiet m ⟨0, still⟩ (List.replicate n m)).swing = 0
  | 0, _ => rfl
  | n + 1, still => by
    simp only [List.replicate_succ, run, most_self, step]
    split
    · exact steady quiet m n 0
    · split
      · exact steady quiet m n 0
      · exact steady quiet m n (still + 1)

/-- Through a pause no longer than `quiet` frames a swing is held, -/
theorem holds (quiet : Nat) (m : List Nat) : ∀ (n : Nat) (s : Held), s.still + n ≤ quiet →
    (run quiet m s (List.replicate n m)).swing = s.swing
  | 0, _, _ => rfl
  | n + 1, s, h => by
    have h1 : ¬ s.swing < 2 * 0 := by omega
    have h2 : ¬ quiet < s.still + 1 := by omega
    simp only [List.replicate_succ, run, most_self, step, ite_eq_right h1, ite_eq_right h2]
    exact holds quiet m n ⟨s.swing, s.still + 1⟩ (by simp only; omega)

/-- and a middle that then still stands has none: whatever it was, it is let go. -/
theorem lets_go (quiet : Nat) (m : List Nat) : ∀ (n : Nat) (s : Held), s.still ≤ quiet →
    quiet < s.still + n → (run quiet m s (List.replicate n m)).swing = 0
  | 0, _, h, h' => by omega
  | n + 1, s, h, h' => by
    have h1 : ¬ s.swing < 2 * 0 := by omega
    simp only [List.replicate_succ, run, most_self, step, ite_eq_right h1]
    split
    · exact steady quiet m n 0
    · exact lets_go quiet m n ⟨s.swing, s.still + 1⟩ (by simp only; omega) (by simp only; omega)

/-- After a frame the swing is at least what moved in it. -/
theorem le_step (quiet : Nat) (s : Held) (m : Nat) : m ≤ (step quiet s m).swing := by
  unfold step
  split
  · simp only; omega
  · split
    · exact Nat.le_refl _
    · simp only; omega

/-- The power of the strongest bin in the middle. -/
def top : List Nat → Nat
  | [] => 0
  | a :: m => max (a * a) (top m)

theorem le_top : ∀ (m : List Nat) (i a : Nat), m[i]? = some a → a * a ≤ top m
  | [], _, _, h => by simp at h
  | _ :: _, 0, _, h => by simp at h; subst h; simp only [top]; omega
  | _ :: m, i + 1, a, h => by
    have := le_top m i a (by simpa using h)
    simp only [top]; omega

/-- What the middle explains: no more than it swung, and no more than stands there now. -/
def keyed (now : List Nat) (swung : Nat) : Nat := min (top now) swung

/-- A bin keyed on from nothing explains its whole power, whatever the other bins do and whatever was held, -/
theorem keyed_on (quiet : Nat) (s : Held) (before now : List Nat) (i a : Nat)
    (hb : before[i]? = some 0) (hn : now[i]? = some a) :
    a * a ≤ keyed now (step quiet s (most before now)).swing := by
  have h1 := le_most before now i 0 a hb hn
  have h2 := le_step quiet s (most before now)
  have h3 := le_top now i a hn
  simp only [moved, dist, Nat.zero_sub, Nat.sub_zero, Nat.zero_add] at h1
  unfold keyed; omega

/-- and never by more than is there: once it is off again it explains nothing. -/
theorem no_more_than_there (now : List Nat) (swung : Nat) : keyed now swung ≤ top now := by
  unfold keyed; omega

/-! ## Which bins open a burst -/

/-- A frame of the band: how many bins, which are the middle, and the power and noise of each. -/
structure Band where
  size : Nat
  middle : Nat → Bool
  power : Nat → Nat
  noise : Nat → Nat
  /-- How many times its noise a bin must be. -/
  opens : Nat
  /-- Two places no farther apart than this are one. -/
  apart : Nat

/-- The greatest `f` of the first `n` bins for which `p` holds. -/
def greatest (p : Nat → Bool) (f : Nat → Nat) : Nat → Nat
  | 0 => 0
  | n + 1 => if p n then max (greatest p f n) (f n) else greatest p f n

/-- The first of the first `n` bins for which `p` holds and no such bin has a greater `f`. -/
def best (p : Nat → Bool) (f : Nat → Nat) : Nat → Option Nat
  | 0 => none
  | n + 1 => match best p f n with
    | none => if p n then some n else none
    | some b => if p n && decide (f b < f n) then some n else some b

/-- A bin outside the middle stands out of its noise. -/
def out (b : Band) (k : Nat) : Bool := !b.middle k && decide (b.opens * b.noise k < b.power k)

/-- The strongest thing that splatters, when the middle explains `swung`. -/
def strongest (b : Band) (swung : Nat) : Nat := max swung (greatest (out b) b.power b.size)

/-- A bin may open a burst: it stands out, by more than the splatter of the strongest, far from each open one. -/
def stands (b : Band) (swung : Nat) (opened : List Nat) (k : Nat) : Bool :=
  out b k && decide (strongest b swung < 1000 * b.power k) && opened.all fun a => decide (b.apart < dist a k)

/-- Open the strongest that stands, as long as one does and there is room for `room` more. -/
def find (b : Band) (swung : Nat) : Nat → List Nat → List Nat
  | 0, opened => opened
  | room + 1, opened => match best (stands b swung opened) b.power b.size with
    | none => opened
    | some k => find b swung room (k :: opened)

theorem best_some (p : Nat → Bool) (f : Nat → Nat) : ∀ n k, best p f n = some k →
    k < n ∧ p k = true ∧ ∀ j, j < n → p j = true → f j ≤ f k
  | 0, _, h => by simp [best] at h
  | n + 1, k, h => by
    unfold best at h
    split at h
    · rename_i hb
      split at h
      · rename_i hp
        simp at h; subst h
        refine ⟨by omega, hp, fun j hj hpj => ?_⟩
        by_cases e : j = n
        · subst e; exact Nat.le_refl _
        · exact absurd hpj (by simp [best_none p f n hb j (by omega)])
      · simp at h
    · rename_i b hb
      have ⟨h1, h2, h3⟩ := best_some p f n b hb
      split at h
      · rename_i hp
        simp at h hp; subst h
        refine ⟨by omega, hp.1, fun j hj hpj => ?_⟩
        by_cases e : j = n
        · subst e; exact Nat.le_refl _
        · have := h3 j (by omega) hpj; omega
      · rename_i hp
        simp at h hp; subst h
        refine ⟨by omega, h2, fun j hj hpj => ?_⟩
        by_cases e : j = n
        · subst e; exact hp hpj
        · exact h3 j (by omega) hpj
where
  best_none (p : Nat → Bool) (f : Nat → Nat) : ∀ n, best p f n = none → ∀ j, j < n → p j = false
    | 0, _, _, hj => by omega
    | n + 1, h, j, hj => by
      unfold best at h
      split at h
      · rename_i hb
        split at h
        · simp at h
        · rename_i hp
          by_cases e : j = n
          · subst e; simpa using hp
          · exact best_none p f n hb j (by omega)
      · split at h <;> simp at h

/-- Only what the choice reads matters to it. -/
theorem best_congr (p q : Nat → Bool) (f g : Nat → Nat) : ∀ n,
    (∀ k, k < n → p k = q k) → (∀ k, k < n → p k = true → f k = g k) → best p f n = best q g n
  | 0, _, _ => rfl
  | n + 1, hp, hf => by
    have ih := best_congr p q f g n (fun k h => hp k (by omega)) (fun k h => hf k (by omega))
    unfold best
    rw [← ih, ← hp n (by omega)]
    split
    · rfl
    · rename_i b hb
      have ⟨h1, h2, _⟩ := best_some p f n b hb
      cases hn : p n
      · rfl
      · rw [hf b (by omega) h2, hf n (by omega) hn]

theorem stands_out {b : Band} {swung : Nat} {opened : List Nat} {k : Nat}
    (h : stands b swung opened k = true) :
    out b k = true ∧ strongest b swung < 1000 * b.power k ∧ ∀ a ∈ opened, b.apart < dist a k := by
  simpa [stands, and_assoc] using h

/-- What is open stays open. -/
theorem find_keeps (b : Band) (swung : Nat) : ∀ room opened, ∀ a ∈ opened, a ∈ find b swung room opened
  | 0, _, _, h => h
  | room + 1, opened, a, h => by
    unfold find
    split
    · exact h
    · exact find_keeps b swung room _ a (List.mem_cons_of_mem _ h)

/-- No two places are nearer than `apart`, if none were. -/
theorem find_apart (b : Band) (swung : Nat) : ∀ room opened,
    opened.Pairwise (fun k a => b.apart < dist a k) →
    (find b swung room opened).Pairwise (fun k a => b.apart < dist a k)
  | 0, _, h => h
  | room + 1, opened, h => by
    unfold find
    split
    · exact h
    · rename_i k hk
      have ⟨_, hs, _⟩ := best_some _ _ _ _ hk
      exact find_apart b swung room _ (List.pairwise_cons.mpr ⟨(stands_out hs).2.2, h⟩)

/-- No more are opened than there is room for. -/
theorem find_room (b : Band) (swung : Nat) : ∀ room opened,
    (find b swung room opened).length ≤ room + opened.length
  | 0, _ => by simp [find]
  | room + 1, opened => by
    unfold find
    split
    · omega
    · have := find_room b swung room
      rename_i k _
      have := this (k :: opened)
      simp only [List.length_cons] at this; omega

/-- It ends with every place taken, or with no bin left that stands. -/
theorem find_all (b : Band) (swung : Nat) : ∀ room opened,
    (find b swung room opened).length = room + opened.length ∨
    ∀ j, j < b.size → stands b swung (find b swung room opened) j = false
  | 0, _ => by simp [find]
  | room + 1, opened => by
    unfold find
    split
    · rename_i h; exact .inr (best_some.best_none _ _ _ h)
    · rename_i k _
      rcases find_all b swung room (k :: opened) with h | h
      · left; simp only [List.length_cons] at h; omega
      · exact .inr h

/-- So with room left, a bin that stood out is near an open one, or no more than the strongest's splatter. -/
theorem find_rest (b : Band) (swung room : Nat) (opened : List Nat) (k : Nat) (hk : k < b.size)
    (ho : out b k = true) (hroom : (find b swung room opened).length < room + opened.length) :
    (∃ a ∈ find b swung room opened, dist a k ≤ b.apart) ∨ 1000 * b.power k ≤ strongest b swung := by
  rcases find_all b swung room opened with h | h
  · omega
  · have := h k hk
    by_cases hs : strongest b swung < 1000 * b.power k
    · left
      simpa [stands, ho, hs] using this
    · exact .inr (by omega)

/-- The strongest bin that stands is opened as soon as there is room for one, if no other is as strong. -/
theorem strongest_is_opened (b : Band) (swung room : Nat) (opened : List Nat) (k : Nat) (hk : k < b.size)
    (hs : stands b swung opened k = true)
    (hm : ∀ j, j < b.size → j ≠ k → stands b swung opened j = true → b.power j < b.power k) :
    k ∈ find b swung (room + 1) opened := by
  unfold find
  split
  · rename_i h
    have := best_some.best_none _ _ _ h k hk
    simp [hs] at this
  · rename_i c hc
    have ⟨h1, h2, h3⟩ := best_some _ _ _ _ hc
    have : c = k := by
      have a := h3 k hk hs
      exact Decidable.byContradiction fun e => by have := hm c h1 e h2; omega
    subst this
    exact find_keeps b swung room _ c (by simp)

/-- What is no stronger than the splatter of what the middle explains opens nothing. -/
theorem splatter_opens_nothing (b : Band) (swung k : Nat) (h : 1000 * b.power k ≤ swung) :
    ∀ room opened, k ∈ find b swung room opened → k ∈ opened
  | 0, _, hk => hk
  | room + 1, opened, hk => by
    unfold find at hk
    split at hk
    · exact hk
    · rename_i c hc
      have := splatter_opens_nothing b swung k h room _ hk
      rcases List.mem_cons.mp this with e | h'
      · subst e
        have ⟨_, hs, _⟩ := best_some _ _ _ _ hc
        have := (stands_out hs).2.1
        unfold strongest at this; omega
      · exact h'

/-- The same band with other powers in its middle. -/
def Band.withMiddle (b : Band) (strong : Nat → Nat) : Band :=
  { b with power := fun k => if b.middle k then strong k else b.power k }

theorem greatest_congr (p : Nat → Bool) (f g : Nat → Nat) (h : ∀ k, p k = true → f k = g k) :
    ∀ n, greatest p f n = greatest p g n
  | 0 => rfl
  | n + 1 => by
    unfold greatest
    rw [greatest_congr p f g h n]
    split
    · rename_i hp; rw [h n hp]
    · rfl

/-- However strong a middle that stands still is, the same bins open. -/
theorem steady_middle_changes_nothing (b : Band) (strong : Nat → Nat) (swung : Nat) : ∀ room opened,
    find (b.withMiddle strong) swung room opened = find b swung room opened := by
  have hout : out (b.withMiddle strong) = out b := by
    funext k; cases h : b.middle k <;> simp [out, Band.withMiddle, h]
  have hp : ∀ k, out b k = true → (b.withMiddle strong).power k = b.power k := by
    intro k h
    have : b.middle k = false := by simp [out] at h; exact h.1
    simp [Band.withMiddle, this]
  have hst : ∀ opened, stands (b.withMiddle strong) swung opened = stands b swung opened := by
    intro opened; funext k
    have hg : strongest (b.withMiddle strong) swung = strongest b swung := by
      unfold strongest; rw [hout]
      exact congrArg _ (greatest_congr _ _ _ hp _)
    unfold stands; rw [hout, hg]
    cases h : out b k
    · rfl
    · rw [hp k h]; rfl
  intro room
  induction room with
  | zero => intro _; rfl
  | succ room ih =>
    intro opened
    have : best (stands (b.withMiddle strong) swung opened) (b.withMiddle strong).power (b.withMiddle strong).size
        = best (stands b swung opened) b.power b.size := by
      rw [hst]
      exact best_congr _ _ _ _ _ (fun _ _ => rfl) fun k _ h => hp k (stands_out h).1
    unfold find
    rw [this]
    split
    · rfl
    · exact ih _

/-- From rest, a middle that kept its magnitudes for any number of frames explains nothing, so that with room left a
bin that stands out is near an open one or under the splatter of a bin outside the middle. -/
theorem steady_middle_hides_none (b : Band) (quiet n still room : Nat) (m opened : List Nat) (k : Nat)
    (hk : k < b.size) (ho : out b k = true) :
    let swung := keyed m (run quiet m ⟨0, still⟩ (List.replicate n m)).swing
    (find b swung room opened).length < room + opened.length →
    (∃ a ∈ find b swung room opened, dist a k ≤ b.apart) ∨
      1000 * b.power k ≤ greatest (out b) b.power b.size := by
  intro swung hroom
  have h0 : swung = 0 := by simp only [swung, steady, keyed]; omega
  rcases find_rest b swung room opened k hk ho hroom with h | h
  · exact .inl h
  · right; unfold strongest at h; omega

/-! ## When the noise is learnt anew -/

/-- A frame shows the noise of a neighbourhood risen: over half its bins stand over `risen` times theirs, and none
stands over `peak` times the `level` of them all. -/
def shows (power noise : List Nat) (risen peak level : Nat) : Bool :=
  decide (power.length < 2 * ((power.zip noise).filter fun x => decide (risen * x.2 < x.1)).length)
    && power.all fun p => decide (p ≤ peak * level)

/-- One frame of a neighbourhood: the count of frames that showed its noise risen, less those that did not, and how
often it was learnt anew. That happens at `rises`, or at half of it when `other`, another neighbourhood, is there. -/
def tick (rises : Nat) (s : Nat × Nat) (shown other : Bool) : Nat × Nat :=
  let c := if shown then s.1 + 1 else s.1 - 1
  if (rises + 1) / 2 ≤ c ∧ (other = true ∨ rises ≤ c) then (0, s.2 + 1) else (c, s.2)

/-- The frames in turn, each with what it shows and whether another neighbourhood is at `rises`. -/
def count (rises : Nat) : Nat × Nat → List (Bool × Bool) → Nat × Nat
  | s, [] => s
  | s, f :: rest => count rises (tick rises s f.1 f.2) rest

/-- Nothing is learnt anew before half of `rises` frames showed it, whatever its neighbours do. -/
theorem not_learnt_early (rises : Nat) : ∀ (frames : List (Bool × Bool)) (c t : Nat),
    c + (frames.filter fun f => f.1).length < (rises + 1) / 2 → (count rises (c, t) frames).2 = t
  | [], _, _, _ => rfl
  | (true, o) :: rest, c, t, h => by
    simp only [List.filter_cons, ite_true, List.length_cons] at h
    have e : tick rises (c, t) true o = (c + 1, t) := by
      simp only [tick, ite_true]; exact ite_eq_right (by omega)
    simp only [count, e]
    exact not_learnt_early rises rest (c + 1) t (by omega)
  | (false, o) :: rest, c, t, h => by
    simp only [List.filter_cons, Bool.false_eq_true, ite_false] at h
    have e : tick rises (c, t) false o = (c - 1, t) := by
      simp only [tick, Bool.false_eq_true, ite_false]; exact ite_eq_right (by omega)
    simp only [count, e]
    exact not_learnt_early rises rest (c - 1) t (by omega)

/-- So a neighbourhood in which some bin stands out in every frame, as someone sending does, never is. -/
theorem a_peak_is_not_learnt (rises risen peak : Nat) (hr : 0 < rises)
    (frames : List ((List Nat × List Nat × Nat) × Bool))
    (h : ∀ f ∈ frames, ∃ p ∈ f.1.1, peak * f.1.2.2 < p) :
    (count rises (0, 0) (frames.map fun f => (shows f.1.1 f.1.2.1 risen peak f.1.2.2, f.2))).2 = 0 := by
  refine not_learnt_early rises _ 0 0 ?_
  have : (frames.map fun f => (shows f.1.1 f.1.2.1 risen peak f.1.2.2, f.2)).filter (fun f => f.1) = [] := by
    rw [List.filter_eq_nil_iff]
    intro x hx
    obtain ⟨f, hf, e⟩ := List.mem_map.mp hx
    obtain ⟨p, hp, hlt⟩ := h f hf
    have hall : (f.1.1.all fun p => decide (p ≤ peak * f.1.2.2)) = false := by
      rw [List.all_eq_false]; exact ⟨p, hp, by simpa using hlt⟩
    rw [← e]; simp [shows, hall]
  rw [this]; simp only [List.length_nil]; omega

theorem count_grows (rises : Nat) : ∀ (frames : List (Bool × Bool)) (s : Nat × Nat), s.2 ≤ (count rises s frames).2
  | [], _ => Nat.le_refl _
  | f :: rest, s => by
    have h1 : s.2 ≤ (tick rises s f.1 f.2).2 := by
      unfold tick; simp only
      split <;> split <;> first | exact Nat.le_succ _ | exact Nat.le_refl _
    exact Nat.le_trans h1 (count_grows rises rest _)

/-- And `rises` frames in a row that show it are enough, whatever was counted before and whatever its neighbours do. -/
theorem learnt_in_time (rises : Nat) : ∀ (frames : List (Bool × Bool)) (c t : Nat), frames ≠ [] →
    (∀ f ∈ frames, f.1 = true) → rises ≤ c + frames.length → t < (count rises (c, t) frames).2
  | [], _, _, h, _, _ => absurd rfl h
  | (shown, o) :: rest, c, t, _, h, hn => by
    have hs : shown = true := h (shown, o) (by simp)
    subst hs
    simp only [count, List.length_cons] at hn ⊢
    by_cases hc : (rises + 1) / 2 ≤ c + 1 ∧ (o = true ∨ rises ≤ c + 1)
    · have e : tick rises (c, t) true o = (0, t + 1) := by
        simp only [tick, ite_true]; exact ite_eq_left hc
      rw [e]
      exact Nat.lt_of_lt_of_le (Nat.lt_succ_self t) (count_grows rises rest (0, t + 1))
    · have e : tick rises (c, t) true o = (c + 1, t) := by
        simp only [tick, ite_true]; exact ite_eq_right hc
      rw [e]
      cases rest with
      | nil => exact absurd ⟨by simp only [List.length_nil] at hn; omega, .inr (by simpa using hn)⟩ hc
      | cons g rest =>
        exact learnt_in_time rises (g :: rest) (c + 1) t (by simp) (fun f hf => h f (List.mem_cons_of_mem _ hf))
          (by omega)

/-! ## The same steps, run -/

-- one bin of five moves; the swing is held for two frames, and gone with the third
#guard most [9, 9, 0, 9, 9] [9, 9, 5, 9, 8] = 25
#guard (run 2 [5] ⟨0, 0⟩ [[0], [0], [0]]).swing = 25
#guard (run 2 [5] ⟨0, 0⟩ [[0], [0], [0], [0]]).swing = 0
-- keyed off again it explains nothing, though the swing is held
#guard keyed [0] (run 2 [0] ⟨0, 0⟩ [[5], [0]]).swing = 0

/-- Ten bins, 4 and 5 the middle: two senders, one of them with a skirt, and splatter at bin 9. -/
private def ten : Band where
  size := 10
  middle k := k == 4 || k == 5
  power k := [1, 9000, 8000, 1, 70000, 70000, 1, 30000, 1, 25][k]!
  noise _ := 1
  opens := 20
  apart := 1

#guard find ten 0 8 [] = [1, 7]
#guard find ten 0 1 [] = [7]
#guard find (ten.withMiddle fun _ => 0) 0 8 [] = find ten 0 8 []
-- while the middle is keyed, what is under a thousandth of it opens nothing
#guard find ten 10000000 8 [] = [7]
#guard shows [5, 5, 4, 5] [1, 1, 1, 9] 2 10 3
#guard !shows [5, 5, 99, 5] [1, 1, 1, 9] 2 10 3
#guard (count 3 (0, 0) [(true, false), (true, false), (false, false), (true, false), (true, false)]).2 = 1
#guard (count 3 (0, 0) [(true, true), (true, true)]).2 = 1

end BurstCentre
