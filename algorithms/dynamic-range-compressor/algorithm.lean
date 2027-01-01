/-!
# The dynamic range compressor, in Lean 4

What `algorithm.rhai` rests on, over fractions, in Lean 4 core (no Mathlib): a curve that says how far a level
above a threshold is turned down, and a follower that goes there at one pace up and another down. `run` is the
script's loop over the levels. Levels are in decibels. The logarithm that makes a level of a sample and the
power that makes a gain of a reduction are parameters; what is asked of them is written with each theorem.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- The curve, that is what a level is asked to become once the follower has arrived:
  `quiet_untouched`: a level at or below the threshold is not turned down. `ratio_kept`: above it, `ratio`
  decibels more coming in are one more going out. `order_kept`: a louder level is not given a softer one, for a
  ratio of one or more.
- The loop:
  `between`: a sample moves the reduction towards its goal and never past it.
  `held_bounds`: from no reduction on, the one in force is never negative and never above the largest asked for.
  `constant_level_run`: while the level stays the same, the loop keeps the share it chose at the first sample,
  attack or release, and its distance from the goal is the first distance times that share to the power `n`.
  `reaches_the_curve`: so with shares below 1 it comes as near to the curve as one likes.
  `louder_reduces_more`: of two signals the one with the higher levels never has the smaller reduction.
- `gain_never_amplifies`: if the gain of a reduction that is not negative lies from 0 to 1, every sample that goes
  out has the sign of the one that came in, or is zero, and is no larger.
- `gap_shrinks`: the same power for a follower with one fixed share.
- The reference cases (`cases.lean`): the reduction at every sample, exactly.

Not proved:
- That a level in decibels is what the script's logarithm gives, that its power gives a gain from 0 to 1, how the
  times relate to the shares, or that `algorithm.rhai` computes this model.
- That a quiet sample goes out as it came: after a loud passage it is still turned down while the reduction is
  released.
-/

namespace Algoglyph.DynamicRangeCompressor

/-- By how much a level is turned down: nothing up to the threshold, then all but one part in `ratio`. -/
def reduction (threshold ratio level : Rat) : Rat :=
  if level ≤ threshold then 0 else (level - threshold) * (1 - 1 / ratio)

/-- What goes out. -/
def out (threshold ratio level : Rat) : Rat := level - reduction threshold ratio level

theorem quiet_untouched (t r l : Rat) (h : l ≤ t) : out t r l = l := by
  unfold out reduction; rw [ite_eq_left h]; grind

theorem ratio_kept (t r l : Rat) (hr : 0 < r) (h : t < l) : out t r (l + r) = out t r l + 1 := by
  have a : ¬ l ≤ t := by grind
  have b : ¬ l + r ≤ t := by grind
  unfold out reduction; rw [ite_eq_right a, ite_eq_right b]
  have : r * (1 / r) = 1 := by grind
  grind

theorem order_kept (t r l m : Rat) (hr : 1 ≤ r) (h : l ≤ m) : out t r l ≤ out t r m := by
  have pos : 0 < 1 / r := by
    have : 0 < r := by grind
    rw [Rat.div_def]; have := Rat.inv_pos.mpr this; grind
  unfold out reduction
  by_cases a : l ≤ t
  · by_cases b : m ≤ t
    · rw [ite_eq_left a, ite_eq_left b]; grind
    · rw [ite_eq_left a, ite_eq_right b]
      have : 0 ≤ (m - t) * (1 / r) := Rat.mul_nonneg (by grind) (by grind)
      grind
  · have b : ¬ m ≤ t := by grind
    rw [ite_eq_right a, ite_eq_right b]
    have : 0 ≤ (m - l) * (1 / r) := Rat.mul_nonneg (by grind) (by grind)
    grind

/-- One sample of the follower: it keeps the share `k` of where it was. -/
def follow (k was goal : Rat) : Rat := k * was + (1 - k) * goal

theorem between (k was goal : Rat) (h0 : 0 ≤ k) (h1 : k ≤ 1) :
    min was goal ≤ follow k was goal ∧ follow k was goal ≤ max was goal := by
  unfold follow
  by_cases c : was ≤ goal
  · have a : 0 ≤ (1 - k) * (goal - was) := Rat.mul_nonneg (by grind) (by grind)
    have b : 0 ≤ k * (goal - was) := Rat.mul_nonneg h0 (by grind)
    constructor <;> grind
  · have a : 0 ≤ (1 - k) * (was - goal) := Rat.mul_nonneg (by grind) (by grind)
    have b : 0 ≤ k * (was - goal) := Rat.mul_nonneg h0 (by grind)
    constructor <;> grind

/-- `n` samples with one goal. -/
def held (k was goal : Rat) : Nat → Rat
  | 0 => was
  | n + 1 => follow k (held k was goal n) goal

theorem gap_shrinks (k was goal : Rat) (n : Nat) : held k was goal n - goal = k ^ n * (was - goal) := by
  induction n with
  | zero => simp [held]
  | succ n ih => simp only [held, follow, Rat.pow_succ]; grind

/-! ## The loop -/

/-- The reduction after each level, from none: one share kept on the way down, another on the way back. -/
def run (threshold ratio attack release : Rat) : Rat → List Rat → List Rat
  | _, [] => []
  | was, l :: ls =>
    let goal := reduction threshold ratio l
    let now := follow (if was < goal then attack else release) was goal
    now :: run threshold ratio attack release now ls

/-- A number from 0 to 1. -/
def Share (k : Rat) : Prop := 0 ≤ k ∧ k ≤ 1

theorem reduction_nonneg (t r l : Rat) (hr : 1 ≤ r) : 0 ≤ reduction t r l := by
  unfold reduction
  by_cases h : l ≤ t
  · rw [ite_eq_left h]; exact Rat.le_refl
  · rw [ite_eq_right h]
    have p : 0 < r⁻¹ := Rat.inv_pos.mpr (by grind)
    have m : r⁻¹ * r = 1 := Rat.inv_mul_cancel r (by grind)
    have q := Rat.mul_nonneg (Rat.le_of_lt p) (show 0 ≤ r - 1 by grind)
    refine Rat.mul_nonneg (by grind) ?_
    rw [Rat.div_def]; grind

theorem step_bounds {k was goal top : Rat} (hk : Share k) (hw : 0 ≤ was ∧ was ≤ top) (hg : 0 ≤ goal ∧ goal ≤ top) :
    0 ≤ follow k was goal ∧ follow k was goal ≤ top := by
  obtain ⟨h₀, h₁⟩ := hk
  have a := Rat.mul_nonneg h₀ hw.1
  have b := Rat.mul_nonneg (show 0 ≤ 1 - k by grind) hg.1
  have c := Rat.mul_nonneg h₀ (show 0 ≤ top - was by grind)
  have d := Rat.mul_nonneg (show 0 ≤ 1 - k by grind) (show 0 ≤ top - goal by grind)
  unfold follow; constructor <;> grind

theorem share_of {attack release : Rat} (ha : Share attack) (hr : Share release) (was goal : Rat) :
    Share (if was < goal then attack else release) := by split <;> assumption

theorem held_bounds {t r attack release top : Rat} (hr : 1 ≤ r) (ha : Share attack) (hl : Share release)
    (levels : List Rat) (asked : ∀ l ∈ levels, reduction t r l ≤ top) (was : Rat) (hw : 0 ≤ was ∧ was ≤ top) :
    ∀ h ∈ run t r attack release was levels, 0 ≤ h ∧ h ≤ top := by
  induction levels generalizing was with
  | nil => simp [run]
  | cons l ls ih =>
    have now := step_bounds (share_of ha hl was (reduction t r l)) hw
      ⟨reduction_nonneg t r l hr, asked l List.mem_cons_self⟩
    intro h hh
    simp only [run] at hh
    rcases List.mem_cons.1 hh with rfl | hh
    · exact now
    · exact ih (fun l h => asked l (List.mem_cons_of_mem _ h)) _ now h hh

/-- The reductions of `n` samples of one level. -/
theorem constant_level_run (t r attack release was level : Rat) (ha : 0 ≤ attack) (hr : 0 ≤ release)
    (n : Nat) :
    let goal := reduction t r level
    let k := if was < goal then attack else release
    run t r attack release was (List.replicate n level) =
      (List.range n).map fun i => goal + k ^ (i + 1) * (was - goal) := by
  intro goal k
  -- after some samples the distance is `c` times a power: the branch taken is the first one, or both agree
  have go : ∀ (n i : Nat) (now : Rat), now = goal + k ^ i * (was - goal) →
      run t r attack release now (List.replicate n level) =
        (List.range n).map fun j => goal + k ^ (i + j + 1) * (was - goal) := by
    intro n
    induction n with
    | zero => intros; rfl
    | succ n ih =>
      intro i now hnow
      have next : follow (if now < goal then attack else release) now goal =
          goal + k ^ (i + 1) * (was - goal) := by
        rw [Rat.pow_succ]
        by_cases hw : was < goal
        · have hk : k = attack := ite_eq_left hw
          have p : 0 ≤ k ^ i := Rat.pow_nonneg (by rw [hk]; exact ha)
          by_cases hz : k ^ i = 0
          · have e : now = goal := by rw [hnow, hz]; grind
            rw [e, hz]; unfold follow; grind
          · have q := Rat.mul_pos (show 0 < k ^ i by grind) (show 0 < goal - was by grind)
            rw [ite_eq_left (by grind), ← hk]; unfold follow; grind
        · have hk : k = release := ite_eq_right hw
          have p : 0 ≤ k ^ i := Rat.pow_nonneg (by rw [hk]; exact hr)
          have q := Rat.mul_nonneg p (show 0 ≤ was - goal by grind)
          rw [ite_eq_right (by grind), ← hk]; unfold follow; grind
      rw [List.replicate_succ, run, List.range_succ_eq_map, List.map_cons, List.map_map]
      change follow (if now < goal then attack else release) now goal ::
        run t r attack release (follow (if now < goal then attack else release) now goal) _ = _
      rw [next, ih (i + 1) _ rfl]
      congr 1
      apply List.map_congr_left
      intro j _
      simp only [Function.comp]
      rw [show i + 1 + j + 1 = i + (j + 1) + 1 by omega]
  have := go n 0 was (by rw [Rat.pow_zero]; grind)
  simpa using this

/-- The powers of a share below 1 fall below every bound. -/
theorem powers_vanish {r : Rat} (h₀ : 0 ≤ r) (h₁ : r < 1) (c : Rat) (hc : 0 ≤ c) {d : Rat} (hd : 0 < d) :
    ∃ N : Nat, ∀ n, N ≤ n → r ^ n * c < d := by
  have sq := Rat.mul_nonneg (show 0 ≤ 1 - r by grind) (show 0 ≤ 1 - r by grind)
  have bern : ∀ n : Nat, r ^ n * (1 + n * (1 - r)) ≤ 1 := by
    intro n
    induction n with
    | zero => rw [Rat.pow_zero]; grind
    | succ n ih =>
      rw [Rat.pow_succ, Rat.natCast_add]
      have p := Rat.pow_nonneg (n := n) h₀
      have q := Rat.mul_nonneg p (Rat.mul_nonneg (show 0 ≤ (n : Rat) + 1 by
        have := Rat.natCast_nonneg (a := n); grind) sq)
      grind
  have hs : 0 < d * (1 - r) := Rat.mul_pos hd (by grind)
  refine ⟨(c / (d * (1 - r))).ceil.toNat, fun n hn => ?_⟩
  have big : c ≤ n * (d * (1 - r)) := by
    have a : c / (d * (1 - r)) ≤ ((c / (d * (1 - r))).ceil : Rat) := Rat.le_ceil
    have b : (c / (d * (1 - r))).ceil ≤ (n : Int) := by omega
    have b' : ((c / (d * (1 - r))).ceil : Rat) ≤ ((n : Int) : Rat) := Rat.intCast_le_intCast.2 b
    rw [Rat.intCast_natCast] at b'
    have := Rat.mul_le_mul_of_nonneg_right (Rat.le_trans a b') (Rat.le_of_lt hs)
    rwa [Rat.div_mul_cancel (by grind)] at this
  have p := Rat.pow_nonneg (n := n) h₀
  have k := Rat.mul_le_mul_of_nonneg_right (bern n) hc
  have m := Rat.mul_le_mul_of_nonneg_left big p
  have nn := Rat.natCast_nonneg (a := n)
  have t : 0 < 1 + (n : Rat) * (1 - r) := by
    have := Rat.mul_nonneg nn (show 0 ≤ 1 - r by grind); grind
  apply (Rat.mul_lt_mul_right t).1
  grind

/-- On a level that stays, every reduction from some sample on is within `ε` of the one asked for. -/
theorem reaches_the_curve (t r attack release was level : Rat) (ha : 0 ≤ attack ∧ attack < 1)
    (hr : 0 ≤ release ∧ release < 1) {ε : Rat} (hε : 0 < ε) :
    ∃ N : Nat, ∀ n i : Nat, N ≤ i → ∀ h : Rat, (run t r attack release was (List.replicate n level))[i]? = some h →
      -ε < h - reduction t r level ∧ h - reduction t r level < ε := by
  have all := constant_level_run t r attack release was level ha.1 hr.1
  have hk : 0 ≤ (if was < reduction t r level then attack else release) ∧
      (if was < reduction t r level then attack else release) < 1 := by split <;> assumption
  simp only [] at all
  generalize (if was < reduction t r level then attack else release) = k at all hk
  generalize reduction t r level = goal at all ⊢
  obtain ⟨d, h₀, h₁, h₂⟩ : ∃ d : Rat, 0 ≤ d ∧ was - goal ≤ d ∧ -d ≤ was - goal := by
    rcases Rat.le_total (a := 0) (b := was - goal) with h | h
    · exact ⟨was - goal, h, Rat.le_refl, by grind⟩
    · exact ⟨-(was - goal), by grind, by grind, by grind⟩
  obtain ⟨N, hN⟩ := powers_vanish hk.1 hk.2 d h₀ hε
  refine ⟨N, fun n i hi h hh => ?_⟩
  rw [all n, List.getElem?_map] at hh
  obtain ⟨j, hj, rfl⟩ := Option.map_eq_some_iff.1 hh
  have : j = i := by
    obtain ⟨_, e⟩ := List.getElem?_eq_some_iff.1 hj
    simpa using e.symm
  subst this
  have s := hN (j + 1) (by omega)
  have p := Rat.pow_nonneg (n := j + 1) hk.1
  have u := Rat.mul_nonneg p (show 0 ≤ d - (was - goal) by grind)
  have v := Rat.mul_nonneg p (show 0 ≤ d + (was - goal) by grind)
  constructor <;> grind

theorem reduction_grows (t r l m : Rat) (hr : 1 ≤ r) (h : l ≤ m) : reduction t r l ≤ reduction t r m := by
  by_cases a : l ≤ t
  · have := reduction_nonneg t r m hr
    have e : reduction t r l = 0 := by unfold reduction; rw [ite_eq_left a]
    rw [e]; exact this
  · have p : 0 < r⁻¹ := Rat.inv_pos.mpr (by grind)
    have q : r⁻¹ * r = 1 := Rat.inv_mul_cancel r (by grind)
    have s := Rat.mul_nonneg (Rat.le_of_lt p) (show 0 ≤ r - 1 by grind)
    have u := Rat.mul_nonneg (show 0 ≤ m - l by grind) (show 0 ≤ 1 - r⁻¹ by grind)
    unfold reduction
    rw [ite_eq_right a, ite_eq_right (by grind), Rat.div_def]; grind

/-- One sample keeps the order of two followers, whichever shares they choose. -/
theorem step_order {attack release was was' goal goal' : Rat} (ha : Share attack) (hr : Share release)
    (hw : was ≤ was') (hg : goal ≤ goal') :
    follow (if was < goal then attack else release) was goal ≤
      follow (if was' < goal' then attack else release) was' goal' := by
  have same : ∀ k, Share k → follow k was goal ≤ follow k was' goal' := by
    intro k ⟨h₀, h₁⟩
    have a := Rat.mul_nonneg h₀ (show 0 ≤ was' - was by grind)
    have b := Rat.mul_nonneg (show 0 ≤ 1 - k by grind) (show 0 ≤ goal' - goal by grind)
    unfold follow; grind
  by_cases a : was < goal <;> by_cases b : was' < goal'
  · rw [ite_eq_left a, ite_eq_left b]; exact same _ ha
  · rw [ite_eq_left a, ite_eq_right b]
    have c := Rat.mul_nonneg ha.1 (show 0 ≤ goal - was by grind)
    have d := Rat.mul_nonneg hr.1 (show 0 ≤ was' - goal' by grind)
    unfold follow; grind
  · rw [ite_eq_right a, ite_eq_left b]
    have c := Rat.mul_nonneg (show 0 ≤ 1 - release by grind [hr.2]) (show 0 ≤ was - goal by grind)
    have d := Rat.mul_nonneg (show 0 ≤ 1 - attack by grind [ha.2]) (show 0 ≤ goal' - was' by grind)
    unfold follow; grind
  · rw [ite_eq_right a, ite_eq_right b]; exact same _ hr

/-- Two lists of one length, the first nowhere above the second. -/
inductive Below : List Rat → List Rat → Prop
  | nil : Below [] []
  | cons {a b : Rat} {as bs : List Rat} : a ≤ b → Below as bs → Below (a :: as) (b :: bs)

theorem louder_reduces_more {t r attack release : Rat} (h : 1 ≤ r) (ha : Share attack) (hr : Share release)
    {soft loud : List Rat} (hl : Below soft loud) {was was' : Rat} (hw : was ≤ was') :
    Below (run t r attack release was soft) (run t r attack release was' loud) := by
  induction hl generalizing was was' with
  | nil => exact .nil
  | cons hab _ ih =>
    have now := step_order ha hr hw (reduction_grows t r _ _ h hab)
    exact .cons now (ih now)

/-- What goes out: each sample times the gain of the reduction then in force. `level` is the script's level of a
sample, `gain` its `10 ^ (-held / 20)`. -/
def values (level gain : Rat → Rat) (t r attack release : Rat) (samples : List Rat) : List Rat :=
  List.zipWith (fun x h => x * gain h) samples (run t r attack release 0 (samples.map level))

theorem run_length (t r attack release : Rat) (levels : List Rat) (was : Rat) :
    (run t r attack release was levels).length = levels.length := by
  induction levels generalizing was with
  | nil => rfl
  | cons l ls ih => simp only [run, List.length_cons, ih]

theorem gain_never_amplifies {level gain : Rat → Rat} (hg : ∀ h, 0 ≤ h → 0 ≤ gain h ∧ gain h ≤ 1)
    {t r attack release : Rat} (hr : 1 ≤ r) (ha : Share attack) (hl : Share release) (samples : List Rat) :
    (values level gain t r attack release samples).length = samples.length ∧
    ∀ (n : Nat) (x v : Rat), samples[n]? = some x → (values level gain t r attack release samples)[n]? = some v →
      (0 ≤ x → 0 ≤ v ∧ v ≤ x) ∧ (x ≤ 0 → x ≤ v ∧ v ≤ 0) := by
  have pos : ∀ (levels : List Rat) (was : Rat), 0 ≤ was → ∀ h ∈ run t r attack release was levels, 0 ≤ h := by
    intro levels
    induction levels with
    | nil => simp [run]
    | cons l ls ih =>
      intro was hw h hh
      have s := share_of ha hl was (reduction t r l)
      have now : 0 ≤ follow (if was < reduction t r l then attack else release) was (reduction t r l) := by
        have a := Rat.mul_nonneg s.1 hw
        have b := Rat.mul_nonneg (show 0 ≤ 1 - (if was < reduction t r l then attack else release) by grind [s.2])
          (reduction_nonneg t r l hr)
        unfold follow; grind
      simp only [run] at hh
      rcases List.mem_cons.1 hh with rfl | hh
      · exact now
      · exact ih _ now h hh
  refine ⟨by simp [values, run_length], fun n x v hx hv => ?_⟩
  simp only [values, List.getElem?_zipWith, hx] at hv
  cases hh : (run t r attack release 0 (samples.map level))[n]? with
  | none => rw [hh] at hv; simp at hv
  | some h =>
    rw [hh] at hv
    have e : x * gain h = v := by simpa using hv
    obtain ⟨g₀, g₁⟩ := hg h (pos _ 0 Rat.le_refl h (List.mem_of_getElem? hh))
    subst e
    refine ⟨fun p => ?_, fun p => ?_⟩
    · have a := Rat.mul_nonneg p g₀
      have b := Rat.mul_nonneg p (show 0 ≤ 1 - gain h by grind)
      constructor <;> grind
    · have a := Rat.mul_nonneg (show 0 ≤ -x by grind) g₀
      have b := Rat.mul_nonneg (show 0 ≤ -x by grind) (show 0 ≤ 1 - gain h by grind)
      constructor <;> grind

/-! ## The reference cases -/

/-- What a case states: whole levels, a threshold, a ratio and the two shares as fractions, and every
reduction as a fraction. -/
def Answers (threshold : Int) (ratio attack release : List Int) (levels nums dens : List Int) : Prop :=
  (ratio.length = 2 ∧ attack.length = 2 ∧ release.length = 2 ∧
    (∀ v ∈ ratio, 0 < v) ∧ 0 < attack.getD 1 0 ∧ 0 < release.getD 1 0) ∧
  (levels.length = nums.length ∧ nums.length = dens.length ∧ ∀ d ∈ dens, 0 < d) ∧
  let f := fun (l : List Int) => ((l.getD 0 0 : Int) : Rat) / ((l.getD 1 1 : Int) : Rat)
  run threshold (f ratio) (f attack) (f release) 0 (levels.map fun (l : Int) => (l : Rat))
    = List.zipWith (fun (n d : Int) => (n : Rat) / (d : Rat)) nums dens

example : Answers (-20) [4, 1] [1, 2] [3, 4] [0, 0, -40] [15, 45, 135] [2, 4, 16] := by
  unfold Answers; decide +kernel

end Algoglyph.DynamicRangeCompressor
