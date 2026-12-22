/-!
# Rabin–Karp, in Lean 4

A text and a pattern are lists of character values (`codes`, each character's Unicode code point,
as `algorithm.rhai` reads them). `horner r q w` is the hash of a window `w`: its characters read as
a base-`r` number modulo `q`, by Horner's rule. `rkHits` are the shifts whose window hashes like the
pattern; `rkMatches` keeps the hits whose characters equal the pattern's, which is the script's rule
that a hash hit is confirmed character by character before it is reported. `naiveMatches` tries
every shift without hashing. `rollHashes` computes the window hashes the way the script does, by
rolling: drop the leaving character's weight `r^(m-1) mod q`, multiply by `r`, add the entering one.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `horner_eq_value_mod`: the hash Horner's rule computes with a reduction at every step is the
  window's whole base-`r` value reduced once, `horner r q w = value r w % q`, for every `q`.
- `rkMatches_eq_naive`: for every radix and modulus, the matches the hash filter confirms are
  exactly the shifts a naive scan finds: a hash hit is never reported unconfirmed, and no match is
  lost, because equal windows hash equally.
- `mem_rkMatches`: a shift is reported exactly when it is in range and its window is the pattern.
- `rkMatches_sub_hits`: every reported match is a hash hit.
- The reference cases of `cases.json`, stated in the derived `cases.lean`: on each of them the
  matches and the number of hash hits are the expected ones, and the rolled window hashes equal the
  hashes computed afresh by Horner's rule.

Not proved:
- That `algorithm.rhai` computes these definitions: the script works on 64-bit integers over
  characters, and no proof connects it to this model. The package tests and the independent oracle
  compare its output with a naive scan and with every hash recomputed instead.
- That rolling is correct in general (`rollHashes` equals Horner's hash of every window for every
  text, radix and modulus): it is checked on the reference cases only, by the kernel.
- The counts in the result: the n + m hash updates, the characters compared per hit and the
  spurious hits are checked by the oracle, not proved; nothing here bounds how many hits a modulus
  makes.
-/

namespace Algoglyph.RabinKarp

/-- The characters of a string as the values the hash reads: Unicode code points. -/
def codes (s : String) : List Nat := s.toList.map Char.toNat

/-- Horner's rule modulo `q`: the hash of a window, reduced at every step. -/
def horner (r q : Nat) (w : List Nat) : Nat := w.foldl (fun h c => (h * r + c) % q) 0

/-- The window's whole base-`r` value, never reduced. -/
def value (r : Nat) (w : List Nat) : Nat := w.foldl (fun h c => h * r + c) 0

/-- The window of `m` characters starting at shift `s`. -/
def window (t : List Nat) (s m : Nat) : List Nat := (t.drop s).take m

/-- Every shift at which a window of the pattern's length fits in the text. -/
def shifts (t p : List Nat) : List Nat :=
  if p.length ≤ t.length then List.range (t.length - p.length + 1) else []

/-- The shifts tried without hashing: the window equals the pattern. -/
def naiveMatches (t p : List Nat) : List Nat :=
  (shifts t p).filter (fun s => window t s p.length == p)

/-- The hash hits: the shifts whose window hashes like the pattern. -/
def rkHits (r q : Nat) (t p : List Nat) : List Nat :=
  (shifts t p).filter (fun s => horner r q (window t s p.length) == horner r q p)

/-- Rabin–Karp's matches: a hash hit, confirmed character by character. -/
def rkMatches (r q : Nat) (t p : List Nat) : List Nat :=
  (shifts t p).filter (fun s => horner r q (window t s p.length) == horner r q p && window t s p.length == p)

/-- The window hashes from shift `s` on, by rolling from the hash `h` of the window at `s`. -/
def rollFrom (r q rm m : Nat) (t : List Nat) (h : Nat) : Nat → Nat → List Nat
  | 0, _ => []
  | k + 1, s =>
    let next := ((h + q - (rm * t.getD s 0) % q) % q * r + t.getD (s + m) 0) % q
    h :: (if k = 0 then [] else rollFrom r q rm m t next k (s + 1))

/-- Every window's hash as the script computes it: the first by Horner's rule, the rest by rolling. -/
def rollHashes (r q : Nat) (t : List Nat) (m : Nat) : List Nat :=
  if m ≤ t.length then
    rollFrom r q (r ^ (m - 1) % q) m t (horner r q (t.take m)) (t.length - m + 1) 0
  else []

/-- Every window's hash computed afresh by Horner's rule. -/
def windowHashes (r q : Nat) (t : List Nat) (m : Nat) : List Nat :=
  if m ≤ t.length then (List.range (t.length - m + 1)).map (fun s => horner r q (window t s m)) else []

theorem horner_foldl (r q : Nat) (w : List Nat) (a b : Nat) (h : a % q = b % q) :
    w.foldl (fun h c => (h * r + c) % q) a % q = w.foldl (fun h c => h * r + c) b % q := by
  induction w generalizing a b with
  | nil => simpa using h
  | cons c cs ih =>
    simp only [List.foldl_cons]
    apply ih
    rw [Nat.mod_mod, Nat.add_mod, Nat.mul_mod, h, ← Nat.mul_mod, ← Nat.add_mod]

theorem horner_eq_value_mod (r q : Nat) (w : List Nat) : horner r q w = value r w % q := by
  unfold horner value
  cases w with
  | nil => simp
  | cons c cs =>
    simp only [List.foldl_cons]
    have hstep := horner_foldl r q cs ((0 * r + c) % q) (0 * r + c) (Nat.mod_mod _ _)
    rw [← hstep]
    -- the reduced fold already lies below q: one more reduction changes nothing
    have hlt : ∀ (l : List Nat) (a : Nat), a < q → l.foldl (fun h c => (h * r + c) % q) a < q := by
      intro l
      induction l with
      | nil => intro a ha; simpa using ha
      | cons d ds ih' => intro a _; exact ih' _ (Nat.mod_lt _ (by omega))
    rcases Nat.eq_zero_or_pos q with hq | hq
    · subst hq; simp
    · exact (Nat.mod_eq_of_lt (hlt cs _ (Nat.mod_lt _ hq))).symm

theorem rkMatches_eq_naive (r q : Nat) (t p : List Nat) : rkMatches r q t p = naiveMatches t p := by
  unfold rkMatches naiveMatches
  apply List.filter_congr
  intro s _
  cases h : (window t s p.length == p) with
  | false => simp
  | true =>
    have he : window t s p.length = p := by simpa using h
    simp [he]

theorem mem_rkMatches (r q : Nat) (t p : List Nat) (s : Nat) :
    s ∈ rkMatches r q t p ↔ s ∈ shifts t p ∧ window t s p.length = p := by
  rw [rkMatches_eq_naive]
  simp [naiveMatches]

theorem rkMatches_sub_hits (r q : Nat) (t p : List Nat) : ∀ s ∈ rkMatches r q t p, s ∈ rkHits r q t p := by
  intro s hs
  unfold rkMatches at hs
  unfold rkHits
  rw [List.mem_filter] at hs ⊢
  refine ⟨hs.1, ?_⟩
  have := hs.2
  simp only [Bool.and_eq_true] at this
  exact this.1

end Algoglyph.RabinKarp
