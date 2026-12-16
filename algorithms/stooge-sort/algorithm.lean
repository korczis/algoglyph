/-!
# Stooge sort, in Lean 4

`stoogeSort` is stooge sort on a list: `swapEnds` puts the first and last keys in order, and from
three keys on the list is sorted again on its first two thirds, its last two thirds and its first
two thirds, the third `⌊n/3⌋` rounded down as `algorithm.rhai` rounds it. The recursion carries a
fuel argument, the list's length, so that the kernel can evaluate it on the reference cases; every
call shortens its range, so that fuel is never the bound that stops it. `calls n` is the number of
calls, one comparison each, that stooge sort makes on n keys.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `swapEnds_perm`: putting the two ends in order is a permutation.
- `stoogeSort_perm`: the output is a permutation of the input, `(stoogeSort l).Perm l`, whatever
  the fuel: every step reorders keys and never loses or invents one.
- `stoogeSort_count` and `stoogeSort_length`: every key comes out exactly as often as it went in,
  and the length is the input's.
- `calls_rec`: the comparisons follow C(n) = 1 + 3·C(n − ⌊n/3⌋) for n ≥ 3, with C(2) = 1 and no
  comparison below two keys (`calls_two`, `calls_lt_two`).
- `calls_three_halves`: C(3m) = 3·C(2m) + 1 for m ≥ 1, that is C(1.5n) = 3·C(n) + 1 for even n.
- The reference cases of `cases.json`, stated in the derived `cases.lean`: on each of them
  `stoogeSort` returns the expected sorted list and `calls` the expected comparisons.

Not proved:
- That `stoogeSort` returns an ascending list on every input. The classical proof by induction on
  the thirds (after the second call the largest third is in place) is not formalised here; the
  output is shown ascending only on the reference cases, by evaluation.
- That `algorithm.rhai` computes `stoogeSort`: the script sorts an array of 64-bit integers in
  place with an explicit stack of ranges, and no proof connects it to this list definition, nor its
  `calls` count to the script's counter. The package tests and the independent oracle compare its
  output, comparisons, depth and swap rows with a reference sort, the recurrences and a reference
  stooge sort instead.
- The swaps: that they never outnumber the inversions of the input, or the depth of the recursion.
-/

namespace Algoglyph.StoogeSort

/-- Put the first and the last key of a list in order, leaving the keys between them alone. -/
def swapEnds : List Int → List Int
  | x :: y :: rest =>
    if (y :: rest).getLast (List.cons_ne_nil y rest) < x then
      (y :: rest).getLast (List.cons_ne_nil y rest) :: ((y :: rest).dropLast ++ [x])
    else x :: y :: rest
  | l => l

/-- Stooge sort with `fuel` levels of recursion left. -/
def stoogeAux : Nat → List Int → List Int
  | 0, l => l
  | k + 1, l =>
    let l1 := swapEnds l
    if l.length < 3 then l1 else
      let t := l.length / 3
      let a := l.length - t
      let s1 := stoogeAux k (l1.take a) ++ l1.drop a
      let s2 := s1.take t ++ stoogeAux k (s1.drop t)
      stoogeAux k (s2.take a) ++ s2.drop a

/-- Stooge sort: as many levels of recursion as keys, more than it ever uses. -/
def stoogeSort (l : List Int) : List Int := stoogeAux l.length l

theorem swapEnds_perm (l : List Int) : (swapEnds l).Perm l := by
  match l with
  | [] => exact List.Perm.refl _
  | [x] => exact List.Perm.refl _
  | x :: y :: rest =>
    simp only [swapEnds]
    split
    · have hl := List.dropLast_concat_getLast (List.cons_ne_nil y rest)
      generalize hz : (y :: rest).getLast (List.cons_ne_nil y rest) = z at hl
      generalize hm : (y :: rest).dropLast = mid at hl
      rw [← hl]
      refine (List.Perm.cons z (List.perm_append_singleton x mid)).trans ?_
      refine (List.Perm.swap x z mid).trans ?_
      exact List.Perm.cons x (List.perm_append_singleton z mid).symm
    · exact List.Perm.refl _

/-- Sorting a prefix in place is a permutation when the sort of the prefix is one. -/
theorem prefix_perm (f : List Int → List Int) (hf : ∀ x, (f x).Perm x) (l : List Int) (a : Nat) :
    (f (l.take a) ++ l.drop a).Perm l := by
  have h := (hf (l.take a)).append_right (l.drop a)
  rwa [List.take_append_drop] at h

/-- Sorting a suffix in place is a permutation when the sort of the suffix is one. -/
theorem suffix_perm (f : List Int → List Int) (hf : ∀ x, (f x).Perm x) (l : List Int) (t : Nat) :
    (l.take t ++ f (l.drop t)).Perm l := by
  have h := (hf (l.drop t)).append_left (l.take t)
  rwa [List.take_append_drop] at h

theorem stoogeAux_perm (k : Nat) : ∀ l : List Int, (stoogeAux k l).Perm l := by
  induction k with
  | zero => intro l; exact List.Perm.refl _
  | succ k ih =>
    intro l
    simp only [stoogeAux]
    split
    · exact swapEnds_perm l
    · refine (prefix_perm (stoogeAux k) ih _ _).trans ?_
      refine (suffix_perm (stoogeAux k) ih _ _).trans ?_
      refine (prefix_perm (stoogeAux k) ih _ _).trans ?_
      exact swapEnds_perm l

theorem stoogeSort_perm (l : List Int) : (stoogeSort l).Perm l := stoogeAux_perm _ l

/-- What `fn check` tallies: every key comes out exactly as often as it went in. -/
theorem stoogeSort_count (l : List Int) (x : Int) : (stoogeSort l).count x = l.count x :=
  (stoogeSort_perm l).count_eq x

theorem stoogeSort_length (l : List Int) : (stoogeSort l).length = l.length :=
  (stoogeSort_perm l).length_eq

/-- The calls on n keys with `fuel` levels left: one comparison per call. -/
def callsAux : Nat → Nat → Nat
  | 0, _ => 0
  | k + 1, n => if n < 2 then 0 else if n < 3 then 1 else 1 + 3 * callsAux k (n - n / 3)

/-- The comparisons stooge sort makes on n keys. -/
def calls (n : Nat) : Nat := callsAux n n

/-- Enough fuel gives the same count: a call on n ≥ 3 keys recurses on n − ⌊n/3⌋ < n keys. -/
theorem callsAux_fuel (k k' n : Nat) (hk : n ≤ k) (hk' : n ≤ k') :
    callsAux k n = callsAux k' n := by
  induction k generalizing k' n with
  | zero =>
    have : n = 0 := by omega
    subst this
    cases k' <;> simp [callsAux]
  | succ k ih =>
    cases k' with
    | zero =>
      have : n = 0 := by omega
      subst this
      simp [callsAux]
    | succ k' =>
      simp only [callsAux]
      split
      · rfl
      · split
        · rfl
        · have h3 : n / 3 ≥ 1 := by omega
          rw [ih k' (n - n / 3) (by omega) (by omega)]

theorem calls_lt_two (n : Nat) (h : n < 2) : calls n = 0 := by
  have : n = 0 ∨ n = 1 := by omega
  rcases this with rfl | rfl <;> decide

theorem calls_two : calls 2 = 1 := by decide

theorem calls_rec (n : Nat) (h : 3 ≤ n) : calls n = 1 + 3 * calls (n - n / 3) := by
  unfold calls
  obtain ⟨k, rfl⟩ : ∃ k, n = k + 1 := ⟨n - 1, by omega⟩
  simp only [callsAux]
  have h1 : ¬ (k + 1 < 2) := by omega
  have h2 : ¬ (k + 1 < 3) := by omega
  simp only [h1, h2, ↓reduceIte]
  have h3 : (k + 1) / 3 ≥ 1 := by omega
  rw [callsAux_fuel k (k + 1 - (k + 1) / 3) _ (by omega) (Nat.le_refl _)]

theorem calls_three_halves (m : Nat) (h : 1 ≤ m) : calls (3 * m) = 3 * calls (2 * m) + 1 := by
  rw [calls_rec (3 * m) (by omega)]
  have : 3 * m - 3 * m / 3 = 2 * m := by omega
  rw [this]
  omega

end Algoglyph.StoogeSort
