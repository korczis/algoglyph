/-!
# Knuth–Morris–Pratt, in Lean 4

Texts and patterns are lists of characters. `IsBorder w k` says that the first `k` characters of
`w` are also its last `k`, with `k` shorter than `w`: a proper border. `bestBorder w` is the longest
proper border, found by trying every length, and `piSpec p` is the prefix function that definition
gives: the best border of every prefix of `p`. `kmpPi` and `kmpMatches` are the algorithm as
`algorithm.rhai` runs it: the prefix function filled by matching the pattern against itself, then
one pass over the text that after a mismatch falls back to `pi[q − 1]` matched characters and never
moves back in the text. `naiveMatches` tries every shift.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `bestBorder_isBorder`: for every non-empty `w`, `bestBorder w` is a proper border of `w`.
- `le_bestBorder`: no proper border of `w` is longer than `bestBorder w`, so it is the longest.
- `piSpec_length`: the prefix function has one entry per character of the pattern.
- `mem_naiveMatches`: a shift is a naive match exactly when it is in range and the pattern occurs
  there.
- The reference cases of `cases.json`, stated in the derived `cases.lean`: on each of them the
  KMP model's matches are the expected ones and equal the naive scan's, and the prefix function
  KMP fills by matching the pattern against itself equals the longest-border definition.

Not proved:
- That `algorithm.rhai` computes these definitions: the script works on arrays of characters and
  no proof connects it to this model. The package tests and the independent oracle compare its
  output with a naive scan, the borders tried by length and a reference KMP instead.
- That `kmpPi` equals `piSpec`, or `kmpMatches` equals `naiveMatches`, for every pattern and text:
  both are checked on the reference cases only, by the kernel.
- The comparison counts and their bounds (at most 2m in the prefix function, n to 2n in the
  search) and the slide rows are checked by the oracle, not proved.
-/

namespace Algoglyph.KnuthMorrisPratt

/-- `k` is the length of a proper border of `w`: shorter than `w`, its first `k` characters are its last `k`. -/
def IsBorder (w : List Char) (k : Nat) : Prop := k < w.length ∧ w.take k = w.drop (w.length - k)

/-- The best border found among the lengths `0, …, n − 1`, keeping the longest that holds. -/
def bestUpTo (w : List Char) : Nat → Nat
  | 0 => 0
  | k + 1 => if w.take k = w.drop (w.length - k) then max k (bestUpTo w k) else bestUpTo w k

/-- The longest proper border of `w`, by trying every length below its own. -/
def bestBorder (w : List Char) : Nat := bestUpTo w w.length

/-- The prefix function by definition: the longest proper border of every prefix of `p`. -/
def piSpec (p : List Char) : List Nat := (List.range p.length).map (fun q => bestBorder (p.take (q + 1)))

/-- Every shift at which the pattern occurs in the text, by trying each one. -/
def naiveMatches (t p : List Char) : List Nat :=
  if p.length ≤ t.length then
    (List.range (t.length - p.length + 1)).filter (fun s => (t.drop s).take p.length == p)
  else []

/-- One step of the automaton: with `k` characters matched, read `c`; on a mismatch fall back to
`pi[k − 1]` and try again, until a match or nothing matched is left (`fuel` bounds the fallbacks). -/
def step (p : List Char) (pi : List Nat) (c : Char) : Nat → Nat → Nat
  | 0, k => k
  | f + 1, k =>
    if p.getD k ' ' = c ∧ k < p.length then k + 1
    else if k = 0 then 0 else step p pi c f (pi.getD (k - 1) 0)

/-- The prefix function as KMP fills it: `pattern[q]` read by the automaton of `pattern[0..q)`. -/
def kmpPiFrom (p : List Char) : Nat → List Nat → Nat → List Nat
  | 0, pi, _ => pi
  | f + 1, pi, k =>
    let q := pi.length
    if q < p.length then
      let k' := step p pi (p.getD q ' ') (q + 1) k
      kmpPiFrom p f (pi ++ [k']) k'
    else pi

/-- KMP's prefix function of `p`, `pi[0] = 0` and each later entry by matching `p` against itself. -/
def kmpPi (p : List Char) : List Nat := if p = [] then [] else kmpPiFrom p p.length [0] 0

/-- KMP's search: one pass over the text, a match recorded whenever all of the pattern is matched. -/
def kmpSearch (p : List Char) (pi : List Nat) : List Char → Nat → Nat → List Nat
  | [], _, _ => []
  | c :: cs, i, q =>
    let q' := step p pi c (p.length + 1) q
    if q' = p.length then (i + 1 - p.length) :: kmpSearch p pi cs (i + 1) (pi.getD (p.length - 1) 0)
    else kmpSearch p pi cs (i + 1) q'

/-- The matches KMP reports for text `t` and a non-empty pattern `p`. -/
def kmpMatches (t p : List Char) : List Nat := if p = [] then [] else kmpSearch p (kmpPi p) t 0 0

theorem bestUpTo_lt (w : List Char) (n : Nat) (hn : 0 < n) : bestUpTo w n < n := by
  induction n with
  | zero => omega
  | succ k ih =>
    unfold bestUpTo
    rcases Nat.eq_zero_or_pos k with rfl | hk
    · simp [bestUpTo]
    · have := ih hk
      split <;> omega

theorem bestUpTo_border (w : List Char) (n : Nat) :
    w.take (bestUpTo w n) = w.drop (w.length - bestUpTo w n) := by
  induction n with
  | zero => simp [bestUpTo]
  | succ k ih =>
    unfold bestUpTo
    split
    · next h =>
      rcases Nat.le_total k (bestUpTo w k) with hle | hle
      · rw [Nat.max_eq_right hle]; exact ih
      · rw [Nat.max_eq_left hle]; exact h
    · exact ih

theorem le_bestUpTo (w : List Char) (n k : Nat) (hk : k < n) (h : w.take k = w.drop (w.length - k)) :
    k ≤ bestUpTo w n := by
  induction n with
  | zero => omega
  | succ m ih =>
    unfold bestUpTo
    rcases Nat.lt_or_ge k m with hlt | hge
    · have := ih hlt
      split <;> omega
    · have hkm : k = m := by omega
      subst hkm
      simp only [h, ite_true]
      exact Nat.le_max_left _ _

theorem bestBorder_isBorder (w : List Char) (hw : w ≠ []) : IsBorder w (bestBorder w) := by
  have hpos : 0 < w.length := List.length_pos_iff.mpr hw
  exact ⟨bestUpTo_lt w w.length hpos, bestUpTo_border w w.length⟩

theorem le_bestBorder (w : List Char) (k : Nat) (h : IsBorder w k) : k ≤ bestBorder w :=
  le_bestUpTo w w.length k h.1 h.2

theorem piSpec_length (p : List Char) : (piSpec p).length = p.length := by
  simp [piSpec]

theorem mem_naiveMatches (t p : List Char) (s : Nat) :
    s ∈ naiveMatches t p ↔ p.length ≤ t.length ∧ s < t.length - p.length + 1 ∧ (t.drop s).take p.length = p := by
  unfold naiveMatches
  split
  · next h => simp [h]
  · next h => simp [h]

end Algoglyph.KnuthMorrisPratt
