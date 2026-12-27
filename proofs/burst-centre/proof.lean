/-!
# The middle of the band in the burst receiver

The model is `swing` and `find` of `crates/algoglyph-kernels/src/dsp/burst.rs` over whole numbers: a bin's
magnitude from frame to frame, and what of it may explain splatter.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `steady`: what keeps its magnitude, an offset or a carrier, explains nothing, however strong it is.
- `hides_none`: so every positive power stands over what a steady middle explains.
- `keyed_in_full`: a signal keyed on from nothing explains its whole power.
- `no_more_than_there`: the middle never explains more than stands there.

Not proved:
- That `burst.rs` computes these definitions: it is Rust, and no proof connects them; its tests hold the same
  cases on whole signals.
- The rounding of the floating-point code, and the time for which the receiver holds a swing;
- How far the splatter of a real keying reaches, and that a burst is found: the receiver's tests measure it.
-/
namespace BurstCentre

/-- How far a magnitude moved from one frame to the next, as a power. -/
def moved (before now : Int) : Int := (now - before) * (now - before)

/-- The most it moved over the frames after the first. -/
def swing : List Int → Int
  | a :: b :: rest => max (moved a b) (swing (b :: rest))
  | _ => 0

/-- What the middle explains: no more than it swung, and no more than stands there now. -/
def keyed (power swung : Int) : Int := min power swung

/-- An offset or a steady carrier keeps its magnitude `m`, so it explains nothing, however strong, -/
theorem steady (m : Int) : ∀ n, swing (List.replicate n m) = 0
  | 0 => rfl
  | 1 => rfl
  | n + 2 => by
    have h := steady m (n + 1)
    simp only [List.replicate_succ] at h ⊢
    simp [swing, moved, h]

/-- and so it hides no burst: every positive power stands over what it explains. -/
theorem hides_none (m p power : Int) (n : Nat) (hp : 0 < p) :
    keyed power (swing (List.replicate n m)) < p := by
  rw [steady]; unfold keyed; omega

/-- A signal keyed on from nothing swings by its whole power, so its splatter is explained by all of it, -/
theorem keyed_in_full (a : Int) (rest : List Int) :
    keyed (a * a) (swing (0 :: a :: rest)) = a * a := by
  simp only [keyed, swing, moved, Int.sub_zero]; omega

/-- and never by more than is there. -/
theorem no_more_than_there (power swung : Int) : keyed power swung ≤ power := by
  unfold keyed; omega

#guard swing [5, 5, 5, 5] = 0
#guard swing [0, 5, 5, 0] = 25
#guard keyed 9 (swing [0, 5, 3]) = 9

end BurstCentre
