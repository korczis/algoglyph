/-!
# The middle of the band in the burst receiver, what it opens, and when it learns its noise anew

The model is `swing`, `keyed`, `find`, `settle` and `learn` of `crates/algoglyph-kernels/src/dsp/burst.rs` over whole
numbers, frame by frame: how far the middle bins moved, what of it may explain splatter, which bins open a burst,
and when the noise of a neighbourhood is learnt anew and what is then written.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `le_most`, `most_le`: of the bins in the middle the one that moved most counts, whichever it is.
- `steady`: what keeps its magnitudes, an offset or a carrier, swings by nothing, however strong it is.
- `holds`, `lets_go`: a swing is kept unchanged through a pause of up to `quiet` frames, and is gone after one
  frame more, if the magnitudes stay exactly the same through it.
- `keyed_on`: when a bin of the middle is keyed on from nothing, the middle explains at least its power, whatever
  the receiver held before; `no_more_than_there`: and never more than the strongest bin of the middle is now. One bin
  that goes off while another stands may leave the other explaining something.
- `find_apart`, `find_room`: what is opened lies farther apart than `apart`, and there is never more than room for.
- `find_rest`: when `find` ends with room left, every bin that stood out is near an open one or is splatter.
- `strongest_is_opened`: the strongest bin that stands, if no other is as strong, is opened whenever there is room;
  `best_first`: of several as strong the first is chosen.
- `splatter_opens_nothing`: what is weaker than the middle's splatter may be opens no burst.
- `steady_middle_changes_nothing`: two bands that differ only in the magnitudes of their middles open the same bins,
  if each middle stands (`Standing`): it kept its magnitudes since the stream's first frame, or, after anything, for
  more than `quiet` frames. What each explains is taken from its own frames. `steady_middle_hides_none`: with such a
  middle and room left, a bin that stands out is hidden by nothing but a stronger bin outside the middle or a near
  open one.
- `settle_ticks`: the counter of each neighbourhood goes by `tick`, all of them before any is set back;
  `not_learnt_early`, `learnt_in_time`: such a counter does nothing before half of `rises` frames showed the noise
  risen, and has acted after `rises` in a row.
- `median_halves`: what is taken for the median is one.
- `settle_writes`: a bin keeps its noise or takes the greatest level of the neighbourhoods about it that are learnt
  anew, so it is never raised over the median of the mean powers of late in one of them, and never lowered.
- `settle_peak_protects_bin`: from counters at nothing, if in every frame that is not silent each neighbourhood that
  holds a bin has a peak outside the middle of the band, `settle` never writes to that bin.
- `settle_within_bound`: `rises` frames in a row that are not silent and show the noise of a neighbourhood risen have
  it learnt anew, and each of its bins then has at least its level; `within_51_ms`: those frames last no more than
  51 milliseconds.
- `held_noise_growth`: the noise of a bin that something stands on in every frame is at most what slow growth makes
  of what it was, or of the greatest level written about it; `sender_grows_slowly`, `sender_at_most_doubles`: where
  there is such a peak in each frame as well, slow growth is all there is, twofold in a second if that is what
  slow growth does.

Not proved:
- That `burst.rs` computes these definitions: it is Rust, and no proof connects them; its tests hold the same
  cases on whole signals.
- Anything of floating-point numbers. The thresholds here are whole numbers, so that `opens` is 20 where the code has
  19.95, and a splatter of a thousandth is written as a product. `peak / unit` stands for 10 over the logarithm of 2,
  and the rounding of the means (`mean`), the growth under a sender (`grow`) and the noise that follows its power
  (`follow`) are any functions; only where it is said is `grow` taken to keep the order, never to lower, and to at
  most double in a second.
- That noise which rose shows it in `rises` frames in a row, or ever. `settle_within_bound` holds for frames that do.
  Where every other frame does not, the counter goes up and down and nothing is learnt anew.
- That a sender is a peak in every frame and in every neighbourhood. Where one is not, as a carrier among clicks that
  lift every bin alike, its bin may be raised at once to the level about it. What is in the middle of the band is no
  peak, whatever its power.
- Counters that begin elsewhere: `settle_peak_protects_bin` says nothing of a neighbourhood already on its way.
- `begin`, which fills the noise in the stream's first frames and in the first after silence, and the sixteen frames
  before anything may open. The order of a frame is `swing`, `begin`, `settle`, `see`, the open places, `find`,
  `learn`; here `settle` and `learn` follow one another, the places open at the end of a frame are given, and the
  noise that `find` reads is given too.
- What is done with a place once it is open: when it closes, and `peaks`, `sent` and `give_way`, by which one that
  only clicks opened gives no burst and no hindrance. The model's `find` begins with the places that are left.
- The middle as five bins: the lists may have any length, and of two that differ the longer is cut (`most`). The code
  has five of both. The first frame, in which the code sees no movement, is here one with the same magnitudes before.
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

/-- and never by more than the strongest bin of the middle is now: once nothing stands there it explains nothing. One
bin that goes off is not enough, if another stands: see the run below. -/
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

/-- Of several as great, the first is chosen. -/
theorem best_first (p : Nat → Bool) (f : Nat → Nat) : ∀ n k, best p f n = some k →
    ∀ j, j < k → p j = true → f j < f k
  | 0, _, h => by simp [best] at h
  | n + 1, k, h => by
    intro j hj hp
    unfold best at h
    split at h
    · rename_i hb
      split at h
      · simp at h; subst h
        exact absurd hp (by simp [best_some.best_none p f n hb j hj])
      · simp at h
    · rename_i b hb
      split at h
      · rename_i hlt
        simp at h hlt; subst h
        have := (best_some p f n b hb).2.2 j hj hp; omega
      · simp at h; subst h
        exact best_first p f n b hb j hj hp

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

/-- Of the middle the search reads only what it explains: the same swing, the same bins. -/
theorem same_swing_same_bins (b : Band) (strong : Nat → Nat) (swung : Nat) : ∀ room opened,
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

/-! ### The middle as the receiver follows it -/

theorem run_append (quiet : Nat) : ∀ (h : List (List Nat)) (before m : List Nat) (rest : List (List Nat)) (s : Held),
    ∃ b, run quiet before s (h ++ m :: rest) = run quiet m (step quiet (run quiet before s h) (most b m)) rest
  | [], before, _, _, _ => ⟨before, rfl⟩
  | now :: h, before, m, rest, s => run_append quiet h now m rest (step quiet s (most before now))

theorem still_le (quiet : Nat) : ∀ (fs : List (List Nat)) (before : List Nat) (s : Held), s.still ≤ quiet →
    (run quiet before s fs).still ≤ quiet
  | [], _, _, h => h
  | now :: fs, before, s, h => still_le quiet fs now _ (by
      unfold step; split
      · simp only; omega
      · split <;> simp only <;> omega)

/-- A middle that stands at the magnitudes `m`: since the stream's first frame, which shows no movement, or, after
whatever else, for more than `quiet` frames beyond its first. -/
inductive Standing (quiet : Nat) (m : List Nat) : Held → Prop
  | always (n : Nat) : Standing quiet m (run quiet m ⟨0, 0⟩ (List.replicate n m))
  | again (before : List Nat) (earlier : List (List Nat)) (n : Nat) (h : quiet < n) :
      Standing quiet m (run quiet before ⟨0, 0⟩ (earlier ++ m :: List.replicate n m))

/-- What stands explains nothing. -/
theorem Standing.explains_nothing {quiet : Nat} {m : List Nat} {s : Held} (h : Standing quiet m s) :
    keyed m s.swing = 0 := by
  have : s.swing = 0 := by
    cases h with
    | always n => exact steady quiet m n 0
    | again before earlier n h =>
      obtain ⟨b, e⟩ := run_append quiet earlier before m (List.replicate n m) ⟨0, 0⟩
      rw [e]
      have hstep : ∀ x, (step quiet (run quiet before ⟨0, 0⟩ earlier) x).still ≤ quiet := by
        intro x
        have := still_le quiet earlier before ⟨0, 0⟩ (Nat.zero_le _)
        unfold step; split
        · simp only; omega
        · split <;> simp only <;> omega
      exact lets_go quiet m n _ (hstep _) (by omega)
  unfold keyed; omega

/-- The band whose middle is the bins from `first` on, with the magnitudes `m`. -/
def Band.around (b : Band) (first : Nat) (m : List Nat) : Band :=
  { b with
    middle := fun k => decide (first ≤ k ∧ k < first + m.length)
    power := fun k => if first ≤ k ∧ k < first + m.length then m[k - first]?.getD 0 * m[k - first]?.getD 0
      else b.power k }

/-- However strong a middle that stands is, the same bins open: what each middle explains is taken from its own
frames, and so is the power of its bins. -/
theorem steady_middle_changes_nothing (b : Band) (quiet first : Nat) (m m' : List Nat) (hl : m.length = m'.length)
    (s s' : Held) (h : Standing quiet m s) (h' : Standing quiet m' s') (room : Nat) (opened : List Nat) :
    find (b.around first m) (keyed m s.swing) room opened
      = find (b.around first m') (keyed m' s'.swing) room opened := by
  rw [h.explains_nothing, h'.explains_nothing]
  have e : b.around first m
      = (b.around first m').withMiddle fun k => m[k - first]?.getD 0 * m[k - first]?.getD 0 := by
    simp only [Band.around, Band.withMiddle, hl, Band.mk.injEq, true_and, and_true, decide_eq_true_eq]
    funext k; split <;> rfl
  rw [e]
  exact same_swing_same_bins _ _ 0 room opened

/-- With a middle that stands and room left, a bin that stands out is near an open one or under the splatter of a bin
outside the middle. -/
theorem steady_middle_hides_none (b : Band) (quiet first room : Nat) (m opened : List Nat) (s : Held)
    (h : Standing quiet m s) (k : Nat) (hk : k < b.size) (ho : out (b.around first m) k = true)
    (hroom : (find (b.around first m) (keyed m s.swing) room opened).length < room + opened.length) :
    (∃ a ∈ find (b.around first m) (keyed m s.swing) room opened, dist a k ≤ b.apart) ∨
      1000 * (b.around first m).power k
        ≤ greatest (out (b.around first m)) (b.around first m).power b.size := by
  have h0 := h.explains_nothing
  rcases find_rest (b.around first m) _ room opened k hk ho hroom with h | h
  · exact .inl h
  · right; unfold strongest at h
    have e : (b.around first m).size = b.size := rfl
    rw [e] at h; omega

/-! ## When the noise is learnt anew -/

/-- One frame of a neighbourhood's counter: the frames that showed its noise risen, less those that did not, and how
often it was learnt anew. That happens at `rises`, or at half of it when `other`, some neighbourhood, is there. -/
def tick (rises : Nat) (s : Nat × Nat) (shown other : Bool) : Nat × Nat :=
  let c := if shown then s.1 + 1 else s.1 - 1
  if (rises + 1) / 2 ≤ c ∧ (other = true ∨ rises ≤ c) then (0, s.2 + 1) else (c, s.2)

/-- The frames in turn, each with what it shows and whether some neighbourhood is at `rises`. -/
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

/-- The value with as many below it as above: of an even number the upper of the two in the middle. -/
def median (v : List Nat) : Nat := (v.mergeSort (· ≤ ·))[v.length / 2]?.getD 0

/-- More than half of the values are no greater than the median, and at least half are no less. -/
theorem median_halves (v : List Nat) (hv : v ≠ []) : median v ∈ v ∧
    v.length < 2 * v.countP (· ≤ median v) ∧ v.length ≤ 2 * v.countP (median v ≤ ·) := by
  have hlen : 0 < v.length := List.length_pos_iff.mpr hv
  have hperm := List.mergeSort_perm v (fun a b => decide (a ≤ b))
  have hl := List.length_mergeSort (le := fun a b => decide (a ≤ b)) v
  have hsort := List.pairwise_mergeSort (le := fun a b : Nat => decide (a ≤ b))
    (fun a b c h1 h2 => by simp at *; omega) (fun a b => by simp; omega) v
  unfold median
  generalize hs : v.mergeSort (fun a b => decide (a ≤ b)) = s at hperm hl hsort
  have hi : v.length / 2 < s.length := by omega
  rw [List.getElem?_eq_getElem hi, Option.getD_some, ← hperm.countP_eq, ← hperm.countP_eq]
  rw [List.pairwise_iff_getElem] at hsort
  refine ⟨hperm.mem_iff.mp (List.getElem_mem hi), ?_, ?_⟩
  · have h1 : (s.take (v.length / 2 + 1)).countP (· ≤ s[v.length / 2]) = v.length / 2 + 1 := by
      rw [List.countP_eq_length.mpr, List.length_take]
      · omega
      · intro a ha
        obtain ⟨j, hj, rfl⟩ := List.getElem_of_mem ha
        rw [List.length_take] at hj
        rw [List.getElem_take]
        by_cases e : j = v.length / 2
        · subst e; simp
        · exact hsort j _ (by omega) hi (by omega)
    have h2 : s.countP (· ≤ s[v.length / 2]) = (s.take (v.length / 2 + 1)).countP (· ≤ s[v.length / 2])
        + (s.drop (v.length / 2 + 1)).countP (· ≤ s[v.length / 2]) := by
      rw [← List.countP_append, List.take_append_drop]
    omega
  · have h1 : (s.drop (v.length / 2)).countP (s[v.length / 2] ≤ ·) = s.length - v.length / 2 := by
      rw [List.countP_eq_length.mpr, List.length_drop]
      intro a ha
      obtain ⟨j, hj, rfl⟩ := List.getElem_of_mem ha
      rw [List.length_drop] at hj
      rw [List.getElem_drop]
      by_cases e : j = 0
      · subst e; simp
      · exact hsort _ _ hi (by omega) (by omega)
    have h2 : s.countP (s[v.length / 2] ≤ ·) = (s.take (v.length / 2)).countP (s[v.length / 2] ≤ ·)
        + (s.drop (v.length / 2)).countP (s[v.length / 2] ≤ ·) := by
      rw [← List.countP_append, List.take_append_drop]
    omega

/-- What the receiver is made with. -/
structure Rule where
  size : Nat
  /-- A neighbourhood reaches this many bins to each side, and there is one about every `step`th bin. -/
  apart : Nat
  step : Nat
  middle : Nat → Bool
  /-- A bin over this many times its noise stands over it. -/
  risen : Nat
  /-- `peak / unit` times the median stands out of the rest: for `PEAK` over the logarithm of 2. -/
  peak : Nat
  unit : Nat
  rises : Nat
  /-- The mean with one more power, whichever way it is rounded: of how many, the mean before, the power. -/
  mean : Nat → Nat → Nat → Nat
  opens : Nat
  /-- The noise of a bin one frame later where something stands on it, and where nothing does, by its power. -/
  grow : Nat → Nat
  follow : Nat → Nat → Nat

/-- What it holds of the noise: that of each bin, the mean powers of late and of how many frames, and for each
neighbourhood its counter. -/
structure State where
  noise : Nat → Nat
  lately : Nat → Nat
  meant : Nat
  counter : Nat → Nat

/-- A frame: the power of each bin, and the bins of the places that are open at its end. -/
structure Frame where
  power : Nat → Nat
  opened : List Nat

/-- Nothing at all came in. -/
def silent (r : Rule) (power : Nat → Nat) : Bool := (List.range r.size).all fun k => power k == 0

/-- The bins of the neighbourhood about `bin`, and its powers without the middle of the band. -/
def about (r : Rule) (bin : Nat) : List Nat := (List.range r.size).filter fun k => decide (dist bin k ≤ r.apart)
def beside (r : Rule) (power : Nat → Nat) (bin : Nat) : List Nat :=
  ((about r bin).filter fun k => !r.middle k).map power

/-- The neighbourhoods, the `i`th about bin `i * step`. -/
def places (r : Rule) : List Nat := (List.range r.size).filter fun i => decide (i * r.step < r.size)

/-- A frame shows the noise about `bin` risen: over half the bins there stand over theirs, those in the middle of the
band too, and outside the middle none stands out of the rest. -/
def shows (r : Rule) (noise power : Nat → Nat) (bin : Nat) : Bool :=
  decide ((about r bin).length < 2 * ((about r bin).filter fun k => decide (r.risen * noise k < power k)).length)
    && (beside r power bin).all fun p => decide (r.unit * p ≤ r.peak * median (beside r power bin))

/-- Every counter with this frame, before any is set back. -/
def counted (r : Rule) (s : State) (power : Nat → Nat) (i : Nat) : Nat :=
  if shows r s.noise power (i * r.step) then s.counter i + 1 else s.counter i - 1

/-- Some neighbourhood is sure. -/
def anew (r : Rule) (s : State) (power : Nat → Nat) : Bool :=
  (places r).any fun i => decide (r.rises ≤ counted r s power i)

/-- The `i`th is learnt anew in this frame: one is sure, and it is at least halfway. -/
def resets (r : Rule) (s : State) (power : Nat → Nat) (i : Nat) : Bool :=
  !silent r power && anew r s power && decide ((r.rises + 1) / 2 ≤ counted r s power i)

/-- The mean powers with this frame, and their median in the `i`th neighbourhood: here the middle counts. -/
def later (r : Rule) (s : State) (power : Nat → Nat) (k : Nat) : Nat :=
  r.mean (min (s.meant + 1) 64) (s.lately k) (power k)
def level (r : Rule) (s : State) (power : Nat → Nat) (i : Nat) : Nat :=
  median ((about r (i * r.step)).map (later r s power))

/-- Every bin of the `i`th neighbourhood is given at least its level. -/
def write (r : Rule) (s : State) (power : Nat → Nat) (noise : Nat → Nat) (i : Nat) (k : Nat) : Nat :=
  if k ∈ about r (i * r.step) then max (noise k) (level r s power i) else noise k

/-- `settle`: a silent frame changes nothing; else the means, all counters, and then one neighbourhood after another
that is learnt anew writes its level into its bins, over what the one before it wrote. -/
def settle (r : Rule) (s : State) (power : Nat → Nat) : State :=
  if silent r power then s else
  { noise := ((places r).filter (resets r s power)).foldl (write r s power) s.noise
    lately := later r s power
    meant := min (s.meant + 1) 64
    counter := fun i => if resets r s power i then 0 else counted r s power i }

/-- Something stands on a bin: it is over its opening, or near an open place. -/
def held (r : Rule) (noise : Nat → Nat) (f : Frame) (k : Nat) : Bool :=
  decide (r.opens * noise k < f.power k) || f.opened.any fun a => decide (dist a k ≤ r.apart)

/-- `learn`, by which the noise follows the power, or grows slowly under what stands on it. -/
def learn (r : Rule) (noise : Nat → Nat) (f : Frame) (k : Nat) : Nat :=
  if silent r f.power then noise k
  else if held r noise f k then r.grow (noise k) else r.follow (noise k) (f.power k)

/-- A whole frame: `settle`, and then `learn`. -/
def frame (r : Rule) (s : State) (f : Frame) : State :=
  { settle r s f.power with noise := learn r (settle r s f.power).noise f }

def frames (r : Rule) : State → List Frame → State := List.foldl (frame r)

/-- `P` holds of each frame and of the state it is met in. -/
def Along (r : Rule) (P : State → Frame → Prop) : State → List Frame → Prop
  | _, [] => True
  | s, f :: rest => P s f ∧ Along r P (frame r s f) rest

theorem mem_places {r : Rule} {i : Nat} (h : i ∈ places r) : i * r.step < r.size := by
  simp [places] at h; exact h.2

/-- The counters of `settle` go by `tick`, so what is proved of `count` holds of each neighbourhood. -/
theorem settle_ticks (r : Rule) (s : State) (power : Nat → Nat) (i t : Nat) (hi : i ∈ places r)
    (hs : silent r power = false) :
    tick r.rises (s.counter i, t) (shows r s.noise power (i * r.step)) (anew r s power)
      = ((settle r s power).counter i, t + if resets r s power i then 1 else 0) := by
  have ha : r.rises ≤ counted r s power i → anew r s power = true := fun h =>
    List.any_eq_true.mpr ⟨i, hi, by simpa using h⟩
  have hc : (if shows r s.noise power (i * r.step) then s.counter i + 1 else s.counter i - 1)
      = counted r s power i := rfl
  simp only [tick, hc, settle, hs, Bool.false_eq_true, ite_false]
  by_cases h : resets r s power i = true
  · have h' := h
    simp only [resets, hs, Bool.not_false, Bool.true_and, Bool.and_eq_true, decide_eq_true_eq] at h'
    rw [ite_eq_left ⟨h'.2, .inl h'.1⟩]; simp [h]
  · have h' := h
    simp only [resets, hs, Bool.not_false, Bool.true_and, Bool.and_eq_true, decide_eq_true_eq] at h'
    rw [ite_eq_right (fun hh => h' ⟨hh.2.elim id ha, hh.1⟩)]; simp [h]

theorem write_all (r : Rule) (s : State) (power : Nat → Nat) (k : Nat) : ∀ (l : List Nat) (noise : Nat → Nat),
    l.foldl (write r s power) noise k
      = ((l.filter fun i => decide (k ∈ about r (i * r.step))).map (level r s power)).foldl max (noise k)
  | [], _ => rfl
  | i :: l, noise => by
    rw [List.foldl_cons, write_all r s power k l]
    by_cases h : k ∈ about r (i * r.step) <;> simp [write, h]

theorem foldl_max : ∀ (l : List Nat) (a : Nat), a ≤ l.foldl max a ∧ (∀ x ∈ l, x ≤ l.foldl max a) ∧
    (l.foldl max a = a ∨ l.foldl max a ∈ l)
  | [], a => by simp
  | x :: l, a => by
    have ⟨h1, h2, h3⟩ := foldl_max l (max a x)
    simp only [List.foldl_cons, List.mem_cons]
    refine ⟨by omega, fun y hy => ?_, ?_⟩
    · rcases hy with rfl | hy
      · omega
      · exact h2 y hy
    · rcases h3 with h3 | h3
      · rw [h3]; omega
      · exact .inr (.inr h3)

/-- What is written: a bin keeps its noise, or takes the level of a neighbourhood about it that is learnt anew, the
greatest of them. So no bin is raised over the median of the powers of late about it, and none is lowered. -/
theorem settle_writes (r : Rule) (s : State) (power : Nat → Nat) (k : Nat) :
    s.noise k ≤ (settle r s power).noise k ∧
    (∀ i ∈ places r, resets r s power i = true → k ∈ about r (i * r.step) →
      level r s power i ≤ (settle r s power).noise k) ∧
    ((settle r s power).noise k = s.noise k ∨
      ∃ i ∈ places r, resets r s power i = true ∧ k ∈ about r (i * r.step) ∧
        (settle r s power).noise k = level r s power i) := by
  cases hs : silent r power
  · have e : (settle r s power).noise k
        = ((places r).filter (resets r s power)).foldl (write r s power) s.noise k := by
      simp only [settle, hs, Bool.false_eq_true, ite_false]
    rw [e, write_all]
    have ⟨h1, h2, h3⟩ := foldl_max
      (((((places r).filter (resets r s power)).filter fun i => decide (k ∈ about r (i * r.step))).map
        (level r s power))) (s.noise k)
    refine ⟨h1, fun i hi hr hk => h2 _ (List.mem_map.mpr ⟨i, by simp [hi, hr, hk], rfl⟩), ?_⟩
    rcases h3 with h3 | h3
    · exact .inl h3
    · obtain ⟨i, hi, hl⟩ := List.mem_map.mp h3
      simp only [List.mem_filter, decide_eq_true_eq] at hi
      exact .inr ⟨i, hi.1.1, hi.1.2, hi.2, hl.symm⟩
  · have hr : ∀ i, resets r s power i = false := by intro i; simp [resets, hs]
    have e : settle r s power = s := by simp [settle, hs]
    rw [e]
    exact ⟨Nat.le_refl _, fun i _ h => by simp [hr i] at h, .inl rfl⟩

/-- A bin outside the middle stands out of the neighbourhood about `bin`, as where someone sends. -/
def Peak (r : Rule) (power : Nat → Nat) (bin : Nat) : Prop :=
  ∃ j ∈ about r bin, r.middle j = false ∧ r.peak * median (beside r power bin) < r.unit * power j

theorem peak_shows_nothing {r : Rule} {power : Nat → Nat} {bin : Nat} (h : Peak r power bin) (noise : Nat → Nat) :
    shows r noise power bin = false := by
  obtain ⟨j, hj, hm, hlt⟩ := h
  have : (beside r power bin).all (fun p => decide (r.unit * p ≤ r.peak * median (beside r power bin))) = false := by
    rw [List.all_eq_false]
    exact ⟨power j, List.mem_map.mpr ⟨j, by simp [hj, hm], rfl⟩, by simpa using hlt⟩
  simp [shows, this]

/-- Each frame that is not silent has a peak in every neighbourhood that holds bin `k`. -/
def Peaks (r : Rule) (k : Nat) (fs : List Frame) : Prop :=
  ∀ f ∈ fs, silent r f.power = false → ∀ i ∈ places r, k ∈ about r (i * r.step) → Peak r f.power (i * r.step)

/-- From counters at nothing, where each frame has a peak in every neighbourhood that holds a bin, `settle` never
writes to that bin's noise. -/
theorem settle_peak_protects_bin (r : Rule) (hr : 0 < r.rises) (k : Nat) : ∀ (fs : List Frame) (s : State),
    (∀ i ∈ places r, k ∈ about r (i * r.step) → s.counter i = 0) → Peaks r k fs →
    Along r (fun s f => (settle r s f.power).noise k = s.noise k) s fs
  | [], _, _, _ => trivial
  | f :: rest, s, h0, hp => by
    have hc : silent r f.power = false → ∀ i ∈ places r, k ∈ about r (i * r.step) → counted r s f.power i = 0 := by
      intro hs i hi hk
      simp [counted, peak_shows_nothing (hp f (by simp) hs i hi hk), h0 i hi hk]
    refine ⟨?_, settle_peak_protects_bin r hr k rest _ ?_ fun g hg => hp g (List.mem_cons_of_mem _ hg)⟩
    · rcases (settle_writes r s f.power k).2.2 with h | ⟨i, hi, hres, hk, _⟩
      · exact h
      · simp only [resets, Bool.and_eq_true, Bool.not_eq_true', decide_eq_true_eq] at hres
        have := hc hres.1.1 i hi hk
        omega
    · intro i hi hk
      show (settle r s f.power).counter i = 0
      cases hs : silent r f.power
      · simp only [settle, hs, Bool.false_eq_true, ite_false, hc hs i hi hk]
        split <;> rfl
      · simp only [settle, hs, ite_true]; exact h0 i hi hk

/-- As many frames as `rises` in a row that are not silent and show the noise of the `i`th neighbourhood risen: in one
of them it is learnt anew, and each of its bins then has at least its level. It holds whatever was counted before. -/
theorem settle_within_bound (r : Rule) (i : Nat) (hi : i ∈ places r) : ∀ (fs : List Frame) (s : State), fs ≠ [] →
    r.rises ≤ s.counter i + fs.length →
    Along r (fun s f => silent r f.power = false ∧ shows r s.noise f.power (i * r.step) = true) s fs →
    ∃ before f after, fs = before ++ f :: after ∧ resets r (frames r s before) f.power i = true ∧
      ∀ k ∈ about r (i * r.step),
        level r (frames r s before) f.power i ≤ (settle r (frames r s before) f.power).noise k
  | [], _, h, _, _ => absurd rfl h
  | f :: rest, s, _, hn, ⟨⟨hs, hshow⟩, hrest⟩ => by
    cases hres : resets r s f.power i
    · have hc : counted r s f.power i = s.counter i + 1 := by simp [counted, hshow]
      have hlt : ¬ r.rises ≤ counted r s f.power i := by
        intro h
        have ha : anew r s f.power = true := List.any_eq_true.mpr ⟨i, hi, by simpa using h⟩
        simp [resets, hs, ha] at hres; omega
      have hcount : (frame r s f).counter i = s.counter i + 1 := by
        show (settle r s f.power).counter i = _
        simp [settle, hs, hres, hc]
      simp only [List.length_cons] at hn
      have hne : rest ≠ [] := by
        intro e; subst e; simp only [List.length_nil] at hn; omega
      obtain ⟨before, g, after, e, h1, h2⟩ :=
        settle_within_bound r i hi rest (frame r s f) hne (by omega) hrest
      exact ⟨f :: before, g, after, by rw [e]; rfl, h1, h2⟩
    · exact ⟨[], f, rest, rfl, hres, fun k hk => (settle_writes r s f.power k).2.1 i hi hres hk⟩

/-- As time: with `rises` a twentieth of a second in frames, rounded up, and frames of `size` samples no longer than a
millisecond, those frames last at most 51 milliseconds. -/
theorem within_51_ms (rate size rises : Nat) (hs : 0 < size) (hr : rises = (rate + (20 * size - 1)) / (20 * size))
    (hf : 1000 * size ≤ rate) : 1000 * (rises * size) ≤ 51 * rate := by
  have h := Nat.div_mul_le_self (rate + (20 * size - 1)) (20 * size)
  rw [← hr, Nat.mul_left_comm] at h
  omega

/-- `n` times over. -/
def times (g : Nat → Nat) : Nat → Nat → Nat
  | 0, a => a
  | n + 1, a => times g n (g a)

theorem times_mono {g : Nat → Nat} (hg : ∀ a b, a ≤ b → g a ≤ g b) : ∀ n a b, a ≤ b → times g n a ≤ times g n b
  | 0, _, _, h => h
  | n + 1, _, _, h => times_mono hg n _ _ (hg _ _ h)

/-- A bin something stands on in every frame, silence apart, never has more noise than slow growth from what it had,
or from the greatest level of a neighbourhood learnt anew about it, would give it. -/
theorem held_noise_growth (r : Rule) (hm : ∀ a b, a ≤ b → r.grow a ≤ r.grow b) (hg : ∀ a, a ≤ r.grow a)
    (k most : Nat) : ∀ (fs : List Frame) (s : State),
    Along r (fun s f => silent r f.power = false → held r (settle r s f.power).noise f k = true ∧
      ∀ i ∈ places r, resets r s f.power i = true → k ∈ about r (i * r.step) → level r s f.power i ≤ most) s fs →
    (frames r s fs).noise k ≤ times r.grow fs.length (max (s.noise k) most)
  | [], s, _ => by simp only [frames, List.foldl_nil, List.length_nil, times]; omega
  | f :: rest, s, ⟨h, hrest⟩ => by
    have ih := held_noise_growth r hm hg k most rest (frame r s f) hrest
    refine Nat.le_trans ih (times_mono hm _ _ _ ?_)
    have hb : (frame r s f).noise k ≤ r.grow (max (s.noise k) most) := by
      show learn r (settle r s f.power).noise f k ≤ _
      cases hs : silent r f.power
      · have ⟨hh, hl⟩ := h hs
        simp only [learn, hs, hh, Bool.false_eq_true, ite_false, ite_true]
        refine hm _ _ ?_
        rcases (settle_writes r s f.power k).2.2 with e | ⟨i, hi, hres, hk, e⟩
        · omega
        · have := hl i hi hres hk; omega
      · have := hg (max (s.noise k) most)
        simp only [learn, hs, ite_true, settle]; omega
    have := hg (max (s.noise k) most)
    omega

/-- So under a sender that is a peak of every neighbourhood about the bin, from counters at nothing, the noise grows
slowly and by nothing else, once in each frame that is not silent. -/
theorem sender_grows_slowly (r : Rule) (hr : 0 < r.rises) (k : Nat) : ∀ (fs : List Frame) (s : State),
    (∀ i ∈ places r, k ∈ about r (i * r.step) → s.counter i = 0) → Peaks r k fs →
    Along r (fun s f => silent r f.power = false → held r (settle r s f.power).noise f k = true) s fs →
    (frames r s fs).noise k = times r.grow (fs.filter fun f => !silent r f.power).length (s.noise k)
  | [], _, _, _, _ => rfl
  | f :: rest, s, h0, hp, ⟨hh, hrest⟩ => by
    have hkeep := (settle_peak_protects_bin r hr k (f :: rest) s h0 hp).1
    have h0' : ∀ i ∈ places r, k ∈ about r (i * r.step) → (frame r s f).counter i = 0 := by
      intro i hi hk
      show (settle r s f.power).counter i = 0
      cases hs : silent r f.power
      · have : counted r s f.power i = 0 := by
          simp [counted, peak_shows_nothing (hp f (by simp) hs i hi hk), h0 i hi hk]
        simp only [settle, hs, Bool.false_eq_true, ite_false, this]
        split <;> rfl
      · simp only [settle, hs, ite_true]; exact h0 i hi hk
    have ih := sender_grows_slowly r hr k rest (frame r s f) h0' (fun g hg => hp g (List.mem_cons_of_mem _ hg)) hrest
    show (frames r (frame r s f) rest).noise k = _
    rw [ih]
    have e : (frame r s f).noise k = learn r (settle r s f.power).noise f k := rfl
    cases hs : silent r f.power
    · simp [e, learn, hs, hh hs, hkeep, times]
    · simp [e, learn, hs, hkeep]

/-- Where slow growth at most doubles a noise in `second` frames, so does a sender in that time. -/
theorem sender_at_most_doubles (r : Rule) (hr : 0 < r.rises) (hg : ∀ a, a ≤ r.grow a) (second : Nat)
    (h2 : ∀ a, times r.grow second a ≤ 2 * a) (k : Nat) (fs : List Frame) (s : State) (hn : fs.length ≤ second)
    (h0 : ∀ i ∈ places r, k ∈ about r (i * r.step) → s.counter i = 0) (hp : Peaks r k fs)
    (hh : Along r (fun s f => silent r f.power = false → held r (settle r s f.power).noise f k = true) s fs) :
    (frames r s fs).noise k ≤ 2 * s.noise k := by
  have more : ∀ n a, a ≤ times r.grow n a := by
    intro n
    induction n with
    | zero => exact fun a => Nat.le_refl a
    | succ n ih => exact fun a => Nat.le_trans (hg a) (ih _)
  have add : ∀ m n a, times r.grow (m + n) a = times r.grow n (times r.grow m a) := by
    intro m
    induction m with
    | zero => intro n a; simp [times]
    | succ m ih => intro n a; rw [Nat.succ_add]; exact ih n _
  rw [sender_grows_slowly r hr k fs s h0 hp hh]
  have hl := List.length_filter_le (fun f => !silent r f.power) fs
  have := more (second - (fs.filter fun f => !silent r f.power).length)
    (times r.grow (fs.filter fun f => !silent r f.power).length (s.noise k))
  rw [← add] at this
  have e : (fs.filter fun f => !silent r f.power).length
      + (second - (fs.filter fun f => !silent r f.power).length) = second := by omega
  rw [e] at this
  exact Nat.le_trans this (h2 _)

/-! ## The same steps, run -/

-- one bin of five moves; the swing is held for two frames, and gone with the third
#guard most [9, 9, 0, 9, 9] [9, 9, 5, 9, 8] = 25
#guard (run 2 [5] ⟨0, 0⟩ [[0], [0], [0]]).swing = 25
#guard (run 2 [5] ⟨0, 0⟩ [[0], [0], [0], [0]]).swing = 0
-- keyed off again it explains nothing, though the swing is held
#guard keyed [0] (run 2 [0] ⟨0, 0⟩ [[5], [0]]).swing = 0
-- but not where another bin of the middle stands: one going off is not enough
#guard keyed [0, 5] (run 2 [0, 5] ⟨0, 0⟩ [[4, 5], [0, 5]]).swing = 16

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
#guard find (ten.around 4 [300, 0]) 0 8 [] = find ten 0 8 []
-- while the middle is keyed, what is under a thousandth of it opens nothing
#guard find ten 10000000 8 [] = [7]

#guard median [3, 1, 2] = 2
#guard median [4, 1, 3, 2] = 3

/-- Twelve bins with the middle at 5 and 6, a neighbourhood of two bins to each side about every other bin. -/
private def twelve : Rule where
  size := 12
  apart := 2
  step := 2
  middle k := k == 5 || k == 6
  risen := 2
  peak := 14
  unit := 1
  rises := 4
  mean n l p := (l * (n - 1) + p) / n
  opens := 20
  grow n := n + n / 1000
  follow n p := n + p / 64 - n / 64

/-- What a state holds of the twelve bins and the six neighbourhoods, reckoned once. -/
private def table (f : Nat → Nat) : Array Nat := ((List.range 12).map f).toArray
private def kept (s : State) : Array Nat × Array Nat × Nat × Array Nat :=
  (table s.noise, table s.lately, s.meant, table s.counter)
private def back (t : Array Nat × Array Nat × Nat × Array Nat) : State :=
  ⟨fun k => t.1[k]!, fun k => t.2.1[k]!, t.2.2.1, fun i => t.2.2.2[i]!⟩

/-- The same power in every frame, from a noise of 1000 in each bin. -/
private def after (n : Nat) (power : Nat → Nat) : State :=
  back ((List.replicate n (Frame.mk power [])).foldl (fun t f => kept (frame twelve (back t) f))
    (kept ⟨fun _ => 1000, fun _ => 0, 0, fun _ => 0⟩))

/-- Noise 30 times as strong. -/
private def risen (_ : Nat) : Nat := 30000

#guard (after 3 risen).noise 9 < 1010
#guard (after 4 risen).noise 9 = 30000
-- someone sends at bin 9: nothing is learnt anew where they are heard
#guard (after 9 fun k => if k = 9 then 900000 else 30000).noise 9 < 1010
#guard (after 9 fun k => if k = 9 then 900000 else 30000).noise 2 = 30000
-- a carrier in the middle hinders nothing, and gets the level of the noise about it, no more
#guard (after 4 fun k => if k = 5 then 900000 else 30000).noise 5 = 30030
#guard (settle twelve (after 3 fun k => if k = 5 then 900000 else 30000)
  fun k => if k = 5 then 900000 else 30000).noise 5 = 30000
-- silence counts for nothing
#guard (after 9 fun _ => 0).noise 9 = 1000

end BurstCentre
