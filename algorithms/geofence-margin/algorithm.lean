/-!
# Signed margin to a geofence, in Lean 4

The decision a margin leads to, and the geometry it rests on, over exact rationals. `classify` is
the rule `algorithm.rhai` and the Rust kernel apply: inside above the band of hysteresis plus
accuracy, outside below its negative, unknown otherwise. `clampedParameter` is the foot of the
perpendicular they clamp to the segment, and `sizeMargin` the margin of a circle or a corridor: a
radius or a half width minus the smallest of a list of distances.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `classify_inside_iff`, `classify_outside_iff`: the two decided sides are exactly the margins
  beyond the band, on either end; a margin on the end of the band is unknown.
- `sides_exclude`: no margin is beyond both ends, for any hysteresis and accuracy not below 0.
- `accuracy_only_blurs`: with a larger accuracy error a decided side either stays or becomes
  unknown. It never becomes the opposite side, and an unknown never becomes a side.
- `true_position_inside`, `true_position_outside`: if the margin is 1-Lipschitz (it changes by no
  more than the distance moved; a hypothesis, stated in the theorem) and the true position is
  within `accuracy` of the measured one, then a decided side holds at the true position, and by
  more than the hysteresis.
- `sizeMargin_lipschitz`: that hypothesis holds for a circle and for a corridor whenever every one
  of their distances is 1-Lipschitz, as a distance in a metric is; `distance_lipschitz` derives it
  for the distance to a fixed point from symmetry and the triangle inequality.
- `sizeMargin_mono`: the margin of a circle or a corridor does not fall when its radius or half
  width grows.
- `nearest_le_every_point`, `nearest_le_ends`: the point at the clamped parameter is no farther
  than any other point of the segment, and so no farther than either end; a segment whose ends
  coincide is included.
- `settled_of_ends`, `answersAt_sound`: the side at a stated margin holds at every margin within the
  tolerance, decided at the two ends. The reference cases are proved by it; where the band is
  narrower than the tolerance (the circle of no size) only the side at the stated margin is. The
  margins are taken from `cases.json`: no theorem computes one from a shape.

Not proved:
- Anything about `algorithm.rhai` or the Rust kernel themselves: they compute in 64-bit floating
  point, and this file is a model over exact rationals. No proof bounds their rounding; the tests
  compare the two bit by bit, and the contract's oracle compares them with other formulas.
- That the polygon's margin is 1-Lipschitz, that even-odd containment is topological containment,
  or that the sign of the polygon's margin is right. The theorems about a true position apply to a
  polygon only under the stated hypothesis.
- That the haversine distance is a metric, and how far the planar frames are from the sphere. In
  a corridor each segment has its own frame, so its distances meet the hypothesis only
  approximately.
- The trigonometry, its error bound, and the refusal of shapes at a pole or the antimeridian.
-/

namespace Algoglyph.GeofenceMargin

inductive Side where
  | inside
  | outside
  | unknown
deriving DecidableEq, Repr

/-- Inside or outside only beyond the band of hysteresis plus accuracy. -/
def classify (margin hysteresis accuracy : Rat) : Side :=
  if hysteresis + accuracy < margin then .inside
  else if margin < -(hysteresis + accuracy) then .outside
  else .unknown

theorem classify_inside_iff (m h a : Rat) : classify m h a = .inside ↔ h + a < m := by
  unfold classify; split <;> (try split) <;> simp_all

theorem classify_outside_iff {m h a : Rat} (hh : 0 ≤ h) (ha : 0 ≤ a) :
    classify m h a = .outside ↔ m < -(h + a) := by
  unfold classify
  split
  · constructor
    · intro e; cases e
    · intro e; grind
  · split <;> simp_all

theorem sides_exclude {m h a : Rat} (hh : 0 ≤ h) (ha : 0 ≤ a) :
    ¬(h + a < m ∧ m < -(h + a)) := by
  grind

theorem accuracy_only_blurs {m h a a' : Rat} (hh : 0 ≤ h) (ha : 0 ≤ a) (le : a ≤ a') :
    classify m h a' = classify m h a ∨ classify m h a' = .unknown := by
  unfold classify
  grind

/-- A function of a position that changes by no more than the distance moved. -/
def Lipschitz {P : Type} (dist : P → P → Rat) (f : P → Rat) : Prop :=
  ∀ p q, f p ≤ f q + dist p q ∧ f q ≤ f p + dist p q

theorem true_position_inside {P : Type} {dist : P → P → Rat} {margin : P → Rat}
    (lip : Lipschitz dist margin) {truth measured : P} {h a : Rat}
    (near : dist truth measured ≤ a) (side : classify (margin measured) h a = .inside) :
    h < margin truth := by
  have b := (classify_inside_iff _ _ _).mp side
  have l := (lip truth measured).2
  grind

theorem true_position_outside {P : Type} {dist : P → P → Rat} {margin : P → Rat}
    (lip : Lipschitz dist margin) {truth measured : P} {h a : Rat} (hh : 0 ≤ h) (ha : 0 ≤ a)
    (near : dist truth measured ≤ a) (side : classify (margin measured) h a = .outside) :
    margin truth < -h := by
  have b := (classify_outside_iff hh ha).mp side
  have l := (lip truth measured).1
  grind

/-- The smallest of a first distance and the rest, as the loop over the edges keeps it. -/
def smallest (d : Rat) : List Rat → Rat
  | [] => d
  | e :: es => smallest (if e < d then e else d) es

/-- The margin of a circle (one distance) or a corridor (one for each segment). -/
def sizeMargin (size d : Rat) (ds : List Rat) : Rat := size - smallest d ds

theorem sizeMargin_mono {size size' : Rat} (le : size ≤ size') (d : Rat) (ds : List Rat) :
    sizeMargin size d ds ≤ sizeMargin size' d ds := by
  unfold sizeMargin; grind

theorem distance_lipschitz {P : Type} {dist : P → P → Rat} (symm : ∀ p q, dist p q = dist q p)
    (triangle : ∀ p q r, dist p r ≤ dist p q + dist q r) (c : P) :
    Lipschitz dist (fun p => dist c p) := by
  intro p q
  have h1 := triangle c q p
  have h2 := triangle c p q
  have h3 := symm p q
  grind

theorem smaller_lipschitz {P : Type} {dist : P → P → Rat} {f g : P → Rat}
    (hf : Lipschitz dist f) (hg : Lipschitz dist g) :
    Lipschitz dist (fun p => if g p < f p then g p else f p) := by
  intro p q
  have h1 := hf p q
  have h2 := hg p q
  grind

theorem smallest_lipschitz {P : Type} {dist : P → P → Rat} (fs : List (P → Rat)) :
    ∀ f : P → Rat, Lipschitz dist f → (∀ g ∈ fs, Lipschitz dist g) →
      Lipschitz dist (fun p => smallest (f p) (fs.map (· p))) := by
  induction fs with
  | nil => intro f hf _; exact hf
  | cons g gs ih =>
    intro f hf hgs
    exact ih _ (smaller_lipschitz hf (hgs g (by simp))) (fun k hk => hgs k (by simp [hk]))

theorem sizeMargin_lipschitz {P : Type} {dist : P → P → Rat} (size : Rat) (f : P → Rat)
    (fs : List (P → Rat)) (hf : Lipschitz dist f) (hfs : ∀ g ∈ fs, Lipschitz dist g) :
    Lipschitz dist (fun p => sizeMargin size (f p) (fs.map (· p))) := by
  intro p q
  have h := smallest_lipschitz fs f hf hfs p q
  simp only [sizeMargin] at *
  grind

/-- The squared distance from `p` to the point at parameter `t` of the segment from `a` to `b`. -/
def distSq (px py ax ay bx b_y t : Rat) : Rat :=
  (ax + t * (bx - ax) - px) * (ax + t * (bx - ax) - px)
    + (ay + t * (b_y - ay) - py) * (ay + t * (b_y - ay) - py)

/-- The foot of the perpendicular from `p`, clamped to the segment: 0 is `a` and 1 is `b`. -/
def clampedParameter (px py ax ay bx b_y : Rat) : Rat :=
  let len2 := (bx - ax) * (bx - ax) + (b_y - ay) * (b_y - ay)
  if len2 = 0 then 0
  else
    let t := ((px - ax) * (bx - ax) + (py - ay) * (b_y - ay)) / len2
    if t < 0 then 0 else if 1 < t then 1 else t

theorem square_nonneg (x : Rat) : 0 ≤ x * x := by
  rcases Rat.le_total (a := 0) (b := x) with h | h
  · exact Rat.mul_nonneg h h
  · have := Rat.mul_nonneg (a := -x) (b := -x) (by grind) (by grind)
    grind

/-- With `u` the projection times the squared length `l`, the clamped `t` is a minimum over [0, 1]:
`l·(s − t)² + 2·(s − t)·(l·t − u)` is what moving from `t` to `s` adds. -/
theorem clamped_minimum {l u s : Rat} (hl : 0 ≤ l) (s0 : 0 ≤ s) (s1 : s ≤ 1)
    (degenerate : l = 0 → u = 0) :
    let t := if l = 0 then 0 else if u / l < 0 then 0 else if 1 < u / l then 1 else u / l
    0 ≤ l * ((s - t) * (s - t)) + 2 * ((s - t) * (l * t - u)) := by
  intro t
  have sq := Rat.mul_nonneg hl (square_nonneg (s - t))
  suffices 0 ≤ (s - t) * (l * t - u) by grind
  by_cases h : l = 0
  · have := degenerate h
    have : l * t - u = 0 := by grind
    rw [this]; grind
  · have e : u / l * l = u := Rat.div_mul_cancel h
    by_cases lo : u / l < 0
    · have ht : t = 0 := by simp [t, h, lo]
      have := Rat.mul_nonneg hl (a := l) (b := -(u / l)) (by grind)
      have := Rat.mul_nonneg s0 (b := -u) (by grind)
      rw [ht]; grind
    · by_cases hi : 1 < u / l
      · have ht : t = 1 := by simp [t, h, lo, hi]
        have := Rat.mul_nonneg hl (b := u / l - 1) (by grind)
        have := Rat.mul_nonneg (a := 1 - s) (b := u - l) (by grind) (by grind)
        rw [ht]; grind
      · have ht : t = u / l := by simp [t, h, lo, hi]
        have : l * t - u = 0 := by rw [ht]; grind
        rw [this]; grind

theorem nearest_le_every_point (px py ax ay bx b_y s : Rat) (s0 : 0 ≤ s) (s1 : s ≤ 1) :
    distSq px py ax ay bx b_y (clampedParameter px py ax ay bx b_y)
      ≤ distSq px py ax ay bx b_y s := by
  have hx := square_nonneg (bx - ax)
  have hy := square_nonneg (b_y - ay)
  have key := clamped_minimum (l := (bx - ax) * (bx - ax) + (b_y - ay) * (b_y - ay))
    (u := (px - ax) * (bx - ax) + (py - ay) * (b_y - ay)) (s := s) (by grind) s0 s1 (by
      intro h
      have zx : (bx - ax) * (bx - ax) = 0 := by grind
      have zy : (b_y - ay) * (b_y - ay) = 0 := by grind
      have zx' : bx - ax = 0 := by rcases Rat.mul_eq_zero.mp zx with h | h <;> exact h
      have zy' : b_y - ay = 0 := by rcases Rat.mul_eq_zero.mp zy with h | h <;> exact h
      rw [zx', zy']; grind)
  simp only at key
  have same : clampedParameter px py ax ay bx b_y = _ := rfl
  unfold clampedParameter at same ⊢
  simp only at same ⊢
  generalize (if (bx - ax) * (bx - ax) + (b_y - ay) * (b_y - ay) = 0 then (0 : Rat) else _) = t at key ⊢
  unfold distSq
  grind

/-- The nearest point of a segment is no farther than either end. -/
theorem nearest_le_ends (px py ax ay bx b_y : Rat) :
    distSq px py ax ay bx b_y (clampedParameter px py ax ay bx b_y)
        ≤ (ax - px) * (ax - px) + (ay - py) * (ay - py)
      ∧ distSq px py ax ay bx b_y (clampedParameter px py ax ay bx b_y)
        ≤ (bx - px) * (bx - px) + (b_y - py) * (b_y - py) := by
  have a := nearest_le_every_point px py ax ay bx b_y 0 (by grind) (by grind)
  have b := nearest_le_every_point px py ax ay bx b_y 1 (by grind) (by grind)
  constructor
  · have : distSq px py ax ay bx b_y 0 = (ax - px) * (ax - px) + (ay - py) * (ay - py) := by
      unfold distSq; grind
    grind
  · have : distSq px py ax ay bx b_y 1 = (bx - px) * (bx - px) + (b_y - py) * (b_y - py) := by
      unfold distSq; grind
    grind

/-! ## An answer and its tolerance -/

/-- The name cases.json gives a side; no other name is one. -/
def named : String → Option Side
  | "inside" => some .inside
  | "outside" => some .outside
  | "unknown" => some .unknown
  | _ => none

/-- The side `name` is the answer at every margin within `tolerance` of the stated one, so neither
the rounding of the margin nor an error of that size can change it. -/
def Settled (margin tolerance hysteresis accuracy : Rat) (name : String) : Prop :=
  ∀ m, margin - tolerance ≤ m → m ≤ margin + tolerance →
    some (classify m hysteresis accuracy) = named name

/-- The side at a margin lies between the sides at a smaller and at a larger one. -/
theorem classify_between {l m u h a : Rat} (hh : 0 ≤ h) (ha : 0 ≤ a) (lm : l ≤ m) (mu : m ≤ u)
    (same : classify l h a = classify u h a) : classify m h a = classify l h a := by
  cases hl : classify l h a with
  | inside => rw [classify_inside_iff] at hl ⊢; grind
  | outside =>
    rw [hl] at same
    rw [eq_comm, classify_outside_iff hh ha] at same
    rw [classify_outside_iff hh ha]; grind
  | unknown =>
    have nl : classify u h a ≠ .inside := by rw [← same, hl]; simp
    have nu : classify l h a ≠ .outside := by rw [hl]; simp
    rw [Ne, classify_inside_iff] at nl
    rw [Ne, classify_outside_iff hh ha] at nu
    cases hm : classify m h a with
    | unknown => rfl
    | inside => rw [classify_inside_iff] at hm; grind
    | outside => rw [classify_outside_iff hh ha] at hm; grind

/-- Two margins decide it: the stated one less the tolerance, and plus the tolerance. -/
theorem settled_of_ends {margin tolerance h a : Rat} {name : String}
    (c : 0 ≤ h ∧ 0 ≤ a ∧ some (classify (margin - tolerance) h a) = named name ∧
      some (classify (margin + tolerance) h a) = named name) :
    Settled margin tolerance h a name := by
  intro m lm mu
  rw [classify_between c.1 c.2.1 lm mu (Option.some.inj (c.2.2.1.trans c.2.2.2.symm))]
  exact c.2.2.1

/-- What an answer states: its side is the side at its margin, and no error within the tolerance
changes it, unless the band of hysteresis plus accuracy is narrower than the tolerance itself. -/
def Answers (margin tolerance hysteresis accuracy : Rat) (name : String) : Prop :=
  some (classify margin hysteresis accuracy) = named name ∧
    (Settled margin tolerance hysteresis accuracy name ∨ hysteresis + accuracy < tolerance)

/-- The check at three margins and the band. -/
def answersAt (margin tolerance h a : Rat) (name : String) : Bool :=
  decide (some (classify margin h a) = named name) &&
    (decide (0 ≤ h ∧ 0 ≤ a ∧ some (classify (margin - tolerance) h a) = named name ∧
      some (classify (margin + tolerance) h a) = named name) || decide (h + a < tolerance))

theorem answersAt_sound {margin tolerance h a : Rat} {name : String}
    (c : answersAt margin tolerance h a name = true) : Answers margin tolerance h a name := by
  simp only [answersAt, Bool.and_eq_true, Bool.or_eq_true, decide_eq_true_eq] at c
  exact ⟨c.1, c.2.imp settled_of_ends id⟩

end Algoglyph.GeofenceMargin
